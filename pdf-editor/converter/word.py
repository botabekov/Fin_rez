"""Create an editable DOCX using Word's paragraph, image and table elements."""
import base64
import io
import re

from docx import Document
from docx.enum.section import WD_ORIENT, WD_SECTION_START
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.shared import Pt, RGBColor

XML_INVALID = re.compile(r"[^\x09\x0A\x0D\x20-\uD7FF\uE000-\uFFFD\U00010000-\U0010FFFF]")


def add_text(paragraph, runs):
    for item in runs:
        text = XML_INVALID.sub("", item.get("text",""))
        run = paragraph.add_run(text)
        run.font.name = item.get("font") or "DejaVu Sans"
        run.font.size = Pt(item.get("size",11))
        run.font.color.rgb = RGBColor.from_string(item.get("color","000000"))
        run.bold = item.get("bold",False)
        run.italic = item.get("italic",False)


def spacing(paragraph, before=0, after=0):
    paragraph.paragraph_format.space_before = Pt(before)
    paragraph.paragraph_format.space_after = Pt(after)
    paragraph.paragraph_format.keep_with_next = False
    paragraph.paragraph_format.widow_control = False


def table(document, block, edits, available, logical):
    rows,columns = len(block["ys"])-1,len(block["xs"])-1
    result = document.add_table(rows=rows,cols=columns)
    result.style = "Table Grid"
    result.autofit = False
    widths = [b-a for a,b in zip(block["xs"],block["xs"][1:])]
    ratio = min(1,available/max(1,sum(widths)))
    grid = [list(row.cells) for row in result.rows]
    for i,width in enumerate(widths):
        result.columns[i].width = Pt(width*ratio)
        for row in grid:
            row[i].width = Pt(width*ratio)
    for i,row in enumerate(result.rows):
        if not logical:
            row.height = Pt(block["ys"][i+1]-block["ys"][i])
    for cell in block["cells"]:
        r,c = cell["row"],cell["col"]
        target = grid[r][c]
        if cell["width"] > 1 or cell["height"] > 1:
            target = target.merge(grid[r+cell["height"]-1][c+cell["width"]-1])
        target.text = ""
        target.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
        change = edits.get(f"{r}:{c}")
        if change is not None:
            first = next((item for line in cell["runs"] for item in line),{"size":9})
            add_text(target.paragraphs[0],[{**first,"text":change}])
            spacing(target.paragraphs[0])
        else:
            for i,line in enumerate(cell["runs"]):
                paragraph = target.paragraphs[0] if i == 0 else target.add_paragraph()
                add_text(paragraph,line)
                spacing(paragraph)


def write_docx(model, edits, target, gap_factor=1):
    doc = Document()
    logical = model["mode"] == "editable"
    written = 0
    for page in model["pages"]:
        change = edits.get(str(page["number"]),{})
        if change.get("remove"):
            continue
        section = doc.sections[0] if written == 0 else doc.add_section(WD_SECTION_START.NEW_PAGE)
        written += 1
        width,height = page["width"],page["height"]
        landscape = change.get("landscape")
        if landscape is not None and landscape != (width > height):
            width,height = height,width
        section.orientation = WD_ORIENT.LANDSCAPE if width > height else WD_ORIENT.PORTRAIT
        section.page_width,section.page_height = Pt(width),Pt(height)
        margin = min(34 if logical else 18,width/8,height/8)
        section.left_margin = section.right_margin = section.top_margin = section.bottom_margin = Pt(margin)
        cursor = margin
        for i,block in enumerate(page["blocks"]):
            edits_for_block = change.get("blocks",{}).get(str(i),{})
            if edits_for_block.get("remove"):
                continue
            x0,y0,x1,y1 = block["box"]
            gap = 0 if logical else min(120,max(0,y0-cursor)*gap_factor)
            indent = 0 if logical else max(0,min(width-2*margin-10,x0-margin))
            if block["type"] == "table":
                if gap >= 5:
                    p = doc.add_paragraph()
                    spacing(p)
                    p.paragraph_format.line_spacing = Pt(gap)
                table(doc,block,edits_for_block.get("cells",{}),width-2*margin,logical)
            else:
                style = "Heading 1" if model["mode"] != "visual" and block.get("heading") else "Normal"
                paragraph = doc.add_paragraph(style=style)
                spacing(paragraph,gap,2 if logical else 0)
                paragraph.paragraph_format.left_indent = Pt(indent)
                if block["type"] == "text":
                    fields = {"text","font","size","color"}
                    runs = block.get("runs") or [block]
                    if fields & edits_for_block.keys():
                        runs = [{**block,**edits_for_block}]
                    add_text(paragraph,runs)
                    if abs((x0+x1)/2-width/2) < 6 and y0 < height*.2:
                        paragraph.paragraph_format.left_indent = Pt(0)
                        paragraph.alignment = WD_ALIGN_PARAGRAPH.CENTER
                else:
                    dimension = max(1,min(width-2*margin-indent,x1-x0))
                    paragraph.add_run().add_picture(io.BytesIO(base64.b64decode(block["image"])),width=Pt(dimension))
            cursor = max(cursor,y1)
        if change.get("append"):
            for line in change["append"].splitlines():
                add_text(doc.add_paragraph(),[{"text":line}])
    doc.save(target)
