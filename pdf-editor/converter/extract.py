"""PDF extraction with a visual source preview and a native Word model."""
import base64
import csv
import io
import math
import re
import subprocess
from collections import defaultdict
from contextlib import closing

import pdfplumber
import pypdfium2 as pdfium
from PIL import ImageOps
from pdfminer.pdfdocument import PDFPasswordIncorrect

from .scan import ruler_table

MAX_PAGES = 60
MAX_BLOCKS = 5000
FONT_MAP = {"Helvetica": "Liberation Sans", "Times": "Liberation Serif", "Courier": "Liberation Mono"}


def encode_image(image, format="JPEG"):
    output = io.BytesIO()
    image.save(output, format=format)
    return base64.b64encode(output.getvalue()).decode()


def render(page, dpi=112, max_pixels=1_100_000):
    width, height = page.get_size()
    bitmap = page.render(scale=min(dpi / 72, math.sqrt(max_pixels / (width * height))))
    try:
        return bitmap.to_pil().convert("RGB")
    finally:
        bitmap.close()


def color(value):
    if isinstance(value, (int, float)):
        value = (value,) * 3
    if not isinstance(value, (tuple, list)):
        return "000000"
    if len(value) == 1:
        value = tuple(value) * 3
    if len(value) == 4:
        c, m, y, k = value
        value = [(1 - item) * (1 - k) for item in (c,m,y)]
    if len(value) != 3:
        return "000000"
    return "".join(f"{round(max(0, min(1, item)) * 255):02X}" for item in value)


def box(char):
    return [char["x0"], char["top"], char["x1"], char["bottom"]]


def contains(bounds, item):
    x = (item[0]+item[2])/2
    y = (item[1]+item[3])/2
    return bounds[0] <= x < bounds[2] and bounds[1] <= y < bounds[3]


def run(char, fonts):
    name = re.sub(r"^[A-Z]{6}\+", "", char.get("fontname") or "")
    family = re.sub(r"[-,]?(BoldItalic|BoldOblique|Bold|Italic|Oblique|Regular|Roman|PSMT|MT)+$", "", name, flags=re.I)
    font = FONT_MAP.get(family, family or "DejaVu Sans")
    if family != font:
        fonts.add(f"{family or 'PDF'} → {font}")
    return {"text": char["text"], "size": round(max(4, min(100, char["size"])), 1),
            "font": font, "bold": "bold" in name.lower(),
            "italic": bool(re.search("italic|oblique", name, re.I)),
            "color": color(char.get("non_stroking_color"))}


def line_groups(chars):
    lines = []
    for char in sorted(chars, key=lambda c: (c["bottom"], c["x0"])):
        if not lines or abs(char["bottom"] - lines[-1][0]["bottom"]) > 3:
            lines.append([])
        lines[-1].append(char)
    return [sorted(line, key=lambda c: c["x0"]) for line in lines]


def line_runs(chars, fonts):
    result, previous = [], None
    for char in chars:
        current = run(char, fonts)
        spacing = previous is not None and char["x0"] - previous["x1"] > current["size"] * .18
        if spacing and result and not result[-1]["text"].endswith(" ") and not current["text"].isspace():
            current["text"] = " " + current["text"]
        if result and all(result[-1][key] == value for key, value in current.items() if key != "text"):
            result[-1]["text"] += current["text"]
        else:
            result.append(current)
        previous = char
    return result


def text_blocks(chars, fonts):
    blocks = []
    for line in line_groups(chars):
        segments = [[]]
        for char in line:
            if segments[-1] and char["x0"] - segments[-1][-1]["x1"] > max(22, char["size"] * 2.8):
                segments.append([])
            segments[-1].append(char)
        for part in segments:
            runs = line_runs(part, fonts)
            text = "".join(r["text"] for r in runs).strip()
            if text:
                bounds = [min(c["x0"] for c in part), min(c["top"] for c in part),
                          max(c["x1"] for c in part), max(c["bottom"] for c in part)]
                blocks.append({**runs[0], "type": "text", "text": text, "box": bounds, "runs": runs,
                               "heading": max(item["size"] for item in runs) >= 16 and len(text) < 100})
    return blocks


def table_blocks(page, chars, fonts, borderless):
    selected = {id(char) for char in chars}
    visible = page.filter(lambda item: item["object_type"] != "char" or id(item) in selected)
    tables = visible.find_tables()[:16]
    if borderless and not tables:
        tables = [table for table in visible.find_tables({"vertical_strategy": "text", "horizontal_strategy": "text",
                   "min_words_vertical": 4, "min_words_horizontal": 3})
                  if len(table.rows) >= 4 and len(table.columns) >= 3][:12]
    output = []
    for table in tables:
        xs = sorted({x for cell in table.cells for x in (cell[0],cell[2])})
        ys = sorted({y for cell in table.cells for y in (cell[1],cell[3])})
        if len(xs) < 2 or len(ys) < 2 or (len(xs)-1)*(len(ys)-1) > 1600:
            continue
        cells, table_chars = [], [char for char in chars if contains(table.bbox, box(char))]
        for x0,y0,x1,y1 in table.cells:
            runs = [line_runs(line, fonts) for line in line_groups(
                [char for char in table_chars if contains((x0,y0,x1,y1), box(char))])]
            cells.append({"row": ys.index(y0), "col": xs.index(x0), "height": ys.index(y1)-ys.index(y0),
                          "width": xs.index(x1)-xs.index(x0), "runs": runs,
                          "text": "\n".join("".join(r["text"] for r in line).strip() for line in runs)})
        if any(cell["text"] for cell in cells):
            output.append({"type": "table", "box": table.bbox, "xs": xs, "ys": ys, "cells": cells})
    return output


def ocr(image, bounds, language, folder):
    filename = folder / "ocr.png"
    ImageOps.autocontrast(ImageOps.grayscale(image)).save(filename)
    try:
        result = subprocess.run(["tesseract", str(filename), "stdout", "-l", language, "--psm", "3", "tsv"],
                                check=True, capture_output=True, timeout=28)
    except (OSError, subprocess.SubprocessError):
        return [],None
    finally:
        filename.unlink(missing_ok=True)
    words = defaultdict(list)
    for word in csv.DictReader(result.stdout.decode("utf-8").splitlines(), delimiter="\t"):
        if word.get("level") == "5" and word.get("text", "").strip():
            words[(word["block_num"], word["par_num"], word["line_num"])].append(word)
    sx,sy = (bounds[2]-bounds[0])/image.width,(bounds[3]-bounds[1])/image.height
    indexed = []
    for group,items in words.items():
        for word in items:
            indexed.append({"text":word["text"],"line":group,"confidence":float(word["conf"]),
                            "center":[bounds[0]+(int(word["left"])+int(word["width"])/2)*sx,
                                      bounds[1]+(int(word["top"])+int(word["height"])/2)*sy]})
    grid = ruler_table(image,bounds,indexed)
    if grid:
        table,used = grid
        keep = [(word["line"],word["center"]) for i,word in enumerate(indexed) if i not in used]
    else:
        table = None
        keep = None
    output = []
    for group,line in words.items():
        if keep is not None:
            outside = {center[0] for code,center in keep if code == group}
            line = [word for word in line if bounds[0]+(int(word["left"])+int(word["width"])/2)*sx in outside]
            if not line:
                continue
        x = min(int(w["left"]) for w in line)
        y = min(int(w["top"]) for w in line)
        right = max(int(w["left"])+int(w["width"]) for w in line)
        bottom = max(int(w["top"])+int(w["height"]) for w in line)
        output.append({"type":"text", "text":" ".join(w["text"] for w in line), "font":"DejaVu Sans",
                       "size":round(max(5,min(72,(bottom-y)*sy)),1), "color":"000000",
                       "box":[bounds[0]+x*sx,bounds[1]+y*sy,bounds[0]+right*sx,bounds[1]+bottom*sy],
                       "confidence":round(min(float(w["conf"]) for w in line),1)})
    return output,table


def visible_chars(page, raster, bounds):
    sx,sy = raster.width/(bounds[2]-bounds[0]),raster.height/(bounds[3]-bounds[1])
    gray = ImageOps.grayscale(raster)
    annotations = []
    for annotation in page.annots or []:
        subtype = annotation.get("data", {}).get("Subtype")
        if getattr(subtype, "name", "") == "Redact":
            annotations.append(box(annotation))
    output = []
    for char in page.chars:
        region = box(char)
        if not contains(bounds, region) or any(contains(mask, region) for mask in annotations):
            continue
        x0,y0,x1,y1 = region
        pixels = (max(0,math.floor((x0-bounds[0])*sx)),max(0,math.floor((y0-bounds[1])*sy)),
                  min(raster.width,math.ceil((x1-bounds[0])*sx)),min(raster.height,math.ceil((y1-bounds[1])*sy)))
        if pixels[0] < pixels[2] and pixels[1] < pixels[3]:
            lo,hi = gray.crop(pixels).getextrema()
            if hi-lo >= 16 or char["text"].isspace():
                output.append(char)
    return output, annotations


def extract_pdf(path, config, folder, progress):
    pages, fonts = [], set()
    password = config["password"]
    try:
        with pdfplumber.open(path, password=password) as parsed, pdfium.PdfDocument(path, password=password or None) as pdf:
            numbers = config["pages"] or list(range(1,len(pdf)+1))
            if not numbers or len(numbers) > MAX_PAGES or min(numbers) < 1 or max(numbers) > len(pdf):
                raise ValueError("Выберите от 1 до 60 существующих страниц PDF.")
            total_blocks = 0
            for ordinal, number in enumerate(numbers, 1):
                progress(f"Анализ PDF, таблиц и OCR · {ordinal} / {len(numbers)}")
                page = parsed.pages[number-1]
                bounds = page.cropbox or page.bbox
                width,height = bounds[2]-bounds[0],bounds[3]-bounds[1]
                if min(width,height) < 24 or max(width,height) > 2500:
                    raise ValueError("Размер одной из страниц выходит за диапазон 24–2500 pt.")
                with closing(pdf[number-1]) as source:
                    image = render(source)
                    if len(page.chars) > 35000 or len(page.edges) > 10000:
                        raise ValueError("Страница содержит слишком много объектов.")
                    chars, redactions = visible_chars(page,image,bounds)
                    if redactions:
                        raise ValueError("PDF содержит неприменённую аннотацию редактирования. Сначала примените её в исходном PDF.")
                    tables = table_blocks(page,chars,fonts,config["borderless"])
                    blocks = text_blocks([c for c in chars if not any(contains(t["box"],box(c)) for t in tables)],fonts)
                    kind,warnings = "text",[]
                    large_image = any(i["width"]*i["height"] > width*height*.36 for i in page.images)
                    if sum(not c["text"].isspace() for c in chars) < 12 or large_image:
                        kind = "mixed" if blocks or tables else "scan"
                        if config["ocr"]:
                            recognized, detected_grid = ocr(render(source,235,4_000_000),bounds,config["lang"],folder)
                            existing = blocks+tables
                            blocks += [b for b in recognized if not any(contains(b["box"],e["box"]) or
                                       contains(e["box"],b["box"]) for e in existing)]
                            if detected_grid and not tables and kind == "scan":
                                tables.append(detected_grid)
                                warnings.append("Сетка таблицы восстановлена по скану. Проверьте значения ячеек.")
                            elif detected_grid:
                                # Keep OCR cell values even when a grid competes with PDF elements.
                                blocks += [{"type":"text","text":cell["text"],"font":"DejaVu Sans","size":9,
                                            "color":"000000","confidence":cell["confidence"],
                                            "box":[detected_grid["xs"][cell["col"]],detected_grid["ys"][cell["row"]],
                                                   detected_grid["xs"][cell["col"]+1],detected_grid["ys"][cell["row"]+1]]}
                                           for cell in detected_grid["cells"] if cell["text"] and not any(
                                               contains(old["box"],[detected_grid["xs"][cell["col"]],detected_grid["ys"][cell["row"]],
                                                   detected_grid["xs"][cell["col"]+1],detected_grid["ys"][cell["row"]+1]])
                                               for old in existing)]
                            if not recognized and not detected_grid:
                                warnings.append("OCR не вернул текст. Проверьте язык и качество скана.")
                            elif kind == "scan":
                                warnings.append("Проверьте текст и структуру таблиц на скане.")
                        elif kind == "scan":
                            warnings.append("OCR для сканов отключён.")
                    if kind != "scan":
                        sx,sy = image.width/width,image.height/height
                        for graphic in page.images[:16]:
                            x0,y0,x1,y1 = box(graphic)
                            x0,y0,x1,y1 = max(bounds[0],x0),max(bounds[1],y0),min(bounds[2],x1),min(bounds[3],y1)
                            if (x1-x0)*(y1-y0) > width*height*.60 or min(x1-x0,y1-y0) < 10:
                                continue
                            if any(contains((x0,y0,x1,y1),box(char)) for char in chars):
                                warnings.append("Изображение под текстом пропущено.")
                                continue
                            pixels = tuple(round(v) for v in ((x0-bounds[0])*sx,(y0-bounds[1])*sy,
                                                               (x1-bounds[0])*sx,(y1-bounds[1])*sy))
                            blocks.append({"type":"image","box":[x0,y0,x1,y1],
                                           "image":encode_image(image.crop(pixels),"PNG")})
                    blocks.extend(tables)
                    blocks.sort(key=lambda item:(round(item["box"][1]/3),item["box"][0]))
                    if config["mode"] == "editable" and len(blocks) >= 8:
                        middle = bounds[0]+width/2
                        left = [b for b in blocks if b["box"][2] < middle]
                        right = [b for b in blocks if b["box"][0] > middle]
                        if min(len(left),len(right)) >= 4 and len(left)+len(right) == len(blocks):
                            blocks = left+right
                    if page.rotation or page.curves:
                        warnings.append("Проверьте положение элементов и векторную графику.")
                    if not blocks:
                        warnings.append("Редактируемые элементы не найдены.")
                    for block in blocks:
                        block["box"] = [point - bounds[i%2] for i,point in enumerate(block["box"])]
                    pages.append({"number":number,"width":width,"height":height,"blocks":blocks,
                                  "source":encode_image(image),"kind":kind,"warnings":list(dict.fromkeys(warnings))})
                    total_blocks += len(blocks)
                    if total_blocks > MAX_BLOCKS:
                        raise ValueError("Слишком много объектов. Выберите меньший диапазон страниц.")
                page.close()
    except PDFPasswordIncorrect as error:
        raise ValueError("Введите корректный пароль PDF.") from error
    return {"pages":pages,"fonts":sorted(fonts),"mode":config["mode"]}
