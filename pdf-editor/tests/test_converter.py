import io
import shutil
import tempfile
import time
import unittest
from pathlib import Path

from docx import Document
from fastapi.testclient import TestClient
from PIL import Image, ImageDraw, ImageFont

from converter.api import app
from converter.extract import extract_pdf
from converter.scan import ruler_table
from converter.worker import process


def text_pdf():
    content = b"""1 w 50 570 m 350 570 l S 50 550 m 350 550 l S 50 530 m 350 530 l S
50 570 m 50 530 l S 200 570 m 200 530 l S 350 570 m 350 530 l S
BT /F1 18 Tf 52 640 Td (Portfolio statement) Tj ET
BT /F1 10 Tf 59 556 Td (Ticker) Tj ET
BT /F1 10 Tf 209 556 Td (Amount) Tj ET
BT /F1 10 Tf 59 536 Td (0960) Tj ET
BT /F1 10 Tf 209 536 Td (000123.40) Tj ET
"""
    objects = [
        b"<< /Type /Catalog /Pages 2 0 R >>",
        b"<< /Type /Pages /Kids [3 0 R] /Count 1 >>",
        b"<< /Type /Page /Parent 2 0 R /MediaBox [0 0 420 700] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>",
        b"<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
        b"<< /Length %d >>\nstream\n" % len(content) + content + b"endstream",
    ]
    out = bytearray(b"%PDF-1.4\n")
    offsets = [0]
    for i,obj in enumerate(objects,1):
        offsets.append(len(out))
        out.extend(b"%d 0 obj\n" % i + obj + b"\nendobj\n")
    start = len(out)
    out.extend(b"xref\n0 6\n0000000000 65535 f \n")
    for offset in offsets[1:]:
        out.extend(b"%010d 00000 n \n" % offset)
    out.extend(b"trailer\n<< /Root 1 0 R /Size 6 >>\nstartxref\n%d\n%%%%EOF\n" % start)
    return bytes(out)


def wait_ready(client, url):
    for _ in range(250):
        reply = client.get(url).json()
        if reply["error"]:
            raise AssertionError(reply["error"])
        if reply["state"] == "ready":
            return
        time.sleep(.15)
    raise AssertionError("No result within 37.5 seconds")


class ConverterTest(unittest.TestCase):
    def test_processing_and_rendering(self):
        with tempfile.TemporaryDirectory() as location:
            work = Path(location)
            (work/"source.pdf").write_bytes(text_pdf())
            process(work,"convert",{"password":"","pages":[],"mode":"balanced","ocr":False,
                                    "borderless":False,"lang":"eng"})
            self.assertTrue((work/"result.docx").is_file())

    def test_scan_grid_keeps_cell_values(self):
        image = Image.new("RGB",(600,750),"white")
        draw = ImageDraw.Draw(image)
        for x in (70,300,530):
            draw.line((x,200,x,340),fill="black",width=3)
        for y in (200,270,340):
            draw.line((70,y,530,y),fill="black",width=3)
        words = [{"text":value,"center":center,"line":line,"confidence":90} for value,center,line in
                 [("Ticker",(135,225),1),("Amount",(365,225),1),("0960",(135,299),2),("000123.40",(365,299),2)]]
        match = ruler_table(image,(0,0,600,750),words)
        self.assertIsNotNone(match)
        grid,used = match
        self.assertEqual(len(used),4)
        self.assertEqual(grid["cells"][-1]["text"],"000123.40")

    def test_pdf_over_http_and_edited_word(self):
        with TestClient(app) as client:
            self.assertEqual(client.get("/pdf-editor/").status_code,200)
            self.assertEqual(client.post("/api/jobs",content=b"broken",headers={"Content-Type":"application/pdf"}).status_code,415)
            response = client.post("/api/jobs",content=text_pdf(),headers={"Content-Type":"application/pdf"})
            self.assertEqual(response.status_code,202,response.text)
            path = "/api/jobs/"+response.json()["id"]
            wait_ready(client,path)
            result = client.get(path+"/result").json()
            docx = client.get(path+"/download/docx")
            self.assertEqual(docx.status_code,200,docx.text[:300] if docx.status_code != 200 else "")
            word = Document(io.BytesIO(docx.content))
            self.assertIn("Portfolio statement",[p.text for p in word.paragraphs])
            self.assertEqual(word.tables[0].cell(1,0).text,"0960")
            self.assertEqual(word.tables[0].cell(1,1).text,"000123.40")
            if shutil.which("soffice"):
                self.assertIsNotNone(result["quality"]["ssim"])
                self.assertEqual(result["quality"]["wordPages"],1)
                self.assertTrue(result["quality"]["numbersMatch"])
            page = result["document"]["pages"][0]
            index = str(next(i for i, b in enumerate(page["blocks"]) if b["type"] == "table"))
            change = {"pages":{"1":{"blocks":{index:{"cells":{"1:1":"000999.01"}}}}}}
            self.assertEqual(client.post(path+"/export",json=change).status_code,202)
            wait_ready(client,path)
            updated = Document(io.BytesIO(client.get(path+"/download/docx").content))
            self.assertEqual(updated.tables[0].cell(1,1).text,"000999.01")
            self.assertEqual(client.delete(path).status_code,204)
            self.assertEqual(client.get(path).status_code,404)

    @unittest.skipUnless(shutil.which("tesseract"),"Tesseract not installed")
    def test_scan_produces_editable_text(self):
        with tempfile.TemporaryDirectory() as location:
            work = Path(location)
            pdf = work/"scan.pdf"
            picture = Image.new("RGB",(1000,1300),"white")
            font = ImageFont.truetype("DejaVuSans.ttf",50)
            ImageDraw.Draw(picture).text((95,180),"PORTFOLIO REPORT\nAccount 00123456\nTotal 123.45",fill="black",font=font)
            picture.save(pdf,resolution=130)
            model = extract_pdf(pdf,{"password":"","pages":[],"mode":"balanced","ocr":True,"borderless":False,
                                     "lang":"eng"},work,lambda _value:None)
            page = model["pages"][0]
            self.assertEqual(page["kind"],"scan")
            self.assertIn("00123456"," ".join(block.get("text","") for block in page["blocks"]))
            self.assertTrue(all(block["type"] == "text" for block in page["blocks"]))


if __name__ == "__main__":
    unittest.main()
