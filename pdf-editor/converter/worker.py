"""Isolated conversion, Word rendering and real quality measurement."""
import base64
import io
import json
import re
import subprocess
import sys
from collections import Counter
from contextlib import closing
from pathlib import Path

import pdfplumber
import pypdfium2 as pdfium
from docx import Document
from PIL import Image, ImageChops, ImageOps, ImageStat

from .extract import encode_image, extract_pdf, render
from .word import write_docx


def progress(folder,message):
    stage = folder/"stage.tmp"
    stage.write_text(message,encoding="utf-8")
    stage.replace(folder/"stage")


def render_docx(folder, docx):
    profile = (folder/"office-profile").as_uri()
    pdf = docx.with_suffix(".pdf")
    try:
        subprocess.run(["soffice",f"-env:UserInstallation={profile}","--headless","--convert-to","pdf",
                        "--outdir",str(folder),str(docx)],check=True,capture_output=True,timeout=45)
    except (OSError,subprocess.SubprocessError):
        return None
    return pdf if pdf.is_file() else None


def ssim(first,second):
    a,b = [ImageOps.pad(img.convert("L"),(240,320),color=255) for img in (first,second)]
    difference = ImageChops.difference(a,b)
    scores = []
    for x in range(0,240,8):
        for y in range(0,320,8):
            rect = (x,y,x+8,y+8)
            sa,sb,sd = [ImageStat.Stat(img.crop(rect)) for img in (a,b,difference)]
            m1,m2 = sa.mean[0],sb.mean[0]
            v1,v2 = sa.var[0],sb.var[0]
            cov = (v1+v2+(m1-m2)**2-sd.rms[0]**2)/2
            scores.append((2*m1*m2+6.5025)*(2*cov+58.5225)/((m1*m1+m2*m2+6.5025)*(v1+v2+58.5225)))
    return round(100*max(0,min(1,sum(scores)/len(scores))),2)


def multiline_text(model,edits):
    values = []
    for page in model["pages"]:
        change = edits.get(str(page["number"]),{})
        if change.get("remove"):
            continue
        for i,item in enumerate(page["blocks"]):
            custom = change.get("blocks",{}).get(str(i),{})
            if custom.get("remove"):
                continue
            if item["type"] == "text":
                values.append(custom.get("text",item["text"]))
            if item["type"] == "table":
                replacements = custom.get("cells",{})
                values.extend(replacements.get(f"{c['row']}:{c['col']}",c["text"]) for c in item["cells"])
        if change.get("append"):
            values.append(change["append"])
    return "\n".join(values)


def compare(model,edits,docx,pdf):
    document = Document(docx)
    pages = [p for p in model["pages"] if not edits.get(str(p["number"]),{}).get("remove")]
    results = {"tables":len(document.tables),"images":len(document.inline_shapes),"pages":[],
               "wordPages":None,"ssim":None,"coverage":None,"numbersMatch":None}
    if not pdf:
        return results
    original_text = multiline_text(model,edits)
    with pdfium.PdfDocument(pdf) as rendered, pdfplumber.open(pdf) as parsed:
        results["wordPages"] = len(rendered)
        for index,page in enumerate(pages):
            row = {"number":page["number"],"score":None}
            if index < len(rendered):
                with closing(rendered[index]) as word:
                    preview = render(word)
                with Image.open(io.BytesIO(base64.b64decode(page["source"]))) as original:
                    row["score"] = ssim(original,preview)
                    if row["score"] < 92:
                        a,b = [ImageOps.pad(img.convert("L"),(420,594),color=255) for img in (original,preview)]
                        error = ImageChops.difference(a,b).point(lambda pixel:255 if pixel > 32 else 0)
                        row["diff"] = encode_image(Image.composite(Image.new("RGB",a.size,"#da2d49"),
                                                                      a.convert("RGB"),error),"PNG")
                row["word"] = encode_image(preview)
            results["pages"].append(row)
        score_total = sum((row["score"] or 0) for row in results["pages"])
        results["ssim"] = round(score_total/max(len(pages),len(rendered),1),2)
        output_text = "\n".join(p.extract_text() or "" for p in parsed.pages)
        expected = Counter(re.findall(r"\S+",original_text))
        rendered_tokens = Counter(re.findall(r"\S+",output_text))
        if expected:
            results["coverage"] = round(sum((expected & rendered_tokens).values())/sum(expected.values())*100,2)
        numeric = r"(?<!\w)[+-]?\d+(?:[.,]\d+)*(?!\w)"
        results["numbersMatch"] = Counter(re.findall(numeric,original_text)) == Counter(re.findall(numeric,output_text))
    return results


def process(folder,action,config):
    model_path = folder/"model.json"
    if action == "convert":
        model = extract_pdf(folder/"source.pdf",config,folder,lambda message:progress(folder,message))
        model_path.write_text(json.dumps(model,ensure_ascii=False),encoding="utf-8")
    else:
        model = json.loads(model_path.read_text(encoding="utf-8"))
    edits = config.get("edits",{})
    target = folder/"result.docx"
    progress(folder,"Формирование редактируемого DOCX")
    write_docx(model,edits,target)
    progress(folder,"Рендеринг Word и сравнение страниц")
    results = compare(model,edits,target,render_docx(folder,target))
    if (not edits and model["mode"] != "editable" and results["wordPages"] is not None and
            results["wordPages"] > len(model["pages"])):
        alternative = folder/"adjusted.docx"
        write_docx(model,edits,alternative,gap_factor=.7)
        alternative_pdf = render_docx(folder,alternative)
        adjusted = compare(model,edits,alternative,alternative_pdf)
        if (adjusted["ssim"] is not None and adjusted["ssim"] > results["ssim"] and
                (adjusted["coverage"] or 0) >= (results["coverage"] or 0) and
                (not results["numbersMatch"] or adjusted["numbersMatch"])):
            alternative.replace(target)
            alternative_pdf.replace(folder/"result.pdf")
            results = adjusted
        alternative.unlink(missing_ok=True)
        (folder/"adjusted.pdf").unlink(missing_ok=True)
    (folder/"quality.json").write_text(json.dumps(results,ensure_ascii=False),encoding="utf-8")


def main():
    folder = Path(sys.argv[1])
    try:
        process(folder,sys.argv[2],json.load(sys.stdin))
        return 0
    except ValueError as error:
        message = str(error)
        if not message.startswith(("Введите корректный","Выберите от","Размер одной","Слишком много","Страница содержит","PDF содержит")):
            message = "Не удалось обработать документ. Проверьте формат и диапазон страниц."
    except Exception:
        message = "Не удалось обработать документ. Проверьте файл или выберите меньше страниц."
    (folder/"error").write_text(message,encoding="utf-8")
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
