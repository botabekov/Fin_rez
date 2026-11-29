"""Local HTTP service with bounded temporary document sessions."""
import asyncio
import base64
import json
import os
import re
import shutil
import signal
import sys
import tempfile
import time
from contextlib import asynccontextmanager, suppress
from dataclasses import dataclass
from pathlib import Path
from typing import Literal
from urllib.parse import quote,unquote
from uuid import uuid4

from fastapi import FastAPI, HTTPException, Request
from fastapi.responses import FileResponse, RedirectResponse, Response
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel, Field, ValidationError

STATIC = Path(__file__).parent/"static"
LIMIT = 40*1024*1024
TTL = 20*60
MAX_SESSIONS = 4


class Settings(BaseModel):
    mode: Literal["visual","editable","balanced"] = "balanced"
    lang: Literal["rus","kaz","eng","rus+kaz+eng"] = "rus+kaz+eng"
    ocr: bool = True
    borderless: bool = False
    password: str = Field(default="",max_length=128)
    pages: list[int] = Field(default_factory=list,max_length=60)


class BlockEdit(BaseModel):
    text: str | None = Field(default=None,max_length=24000)
    font: str | None = Field(default=None,max_length=80)
    size: float | None = Field(default=None,ge=4,le=100)
    color: str | None = Field(default=None,pattern=r"^[0-9a-fA-F]{6}$")
    cells: dict[str,str] = Field(default_factory=dict,max_length=1600)
    remove: bool = False


class PageEdit(BaseModel):
    blocks: dict[str,BlockEdit] = Field(default_factory=dict,max_length=5000)
    append: str = Field(default="",max_length=24000)
    landscape: bool | None = None
    remove: bool = False


class Edits(BaseModel):
    pages: dict[str,PageEdit] = Field(default_factory=dict,max_length=60)


@dataclass
class Job:
    path: Path
    filename: str
    touched: float
    state: str = "upload"
    error: str = ""
    task: asyncio.Task | None = None


jobs: dict[str,Job] = {}
slots = asyncio.Semaphore(2)


async def erase(key):
    job = jobs.pop(key,None)
    if not job:
        return
    if job.task and not job.task.done():
        job.task.cancel()
        with suppress(asyncio.CancelledError):
            await job.task
    shutil.rmtree(job.path,ignore_errors=True)


async def cleanup():
    while True:
        await asyncio.sleep(30)
        for key,job in list(jobs.items()):
            if job.state in {"ready","error"} and time.monotonic()-job.touched >= TTL:
                await erase(key)


@asynccontextmanager
async def lifespan(_app):
    task = asyncio.create_task(cleanup())
    try:
        yield
    finally:
        task.cancel()
        with suppress(asyncio.CancelledError):
            await task
        for key in list(jobs):
            await erase(key)


app = FastAPI(title="PDF в Word",version="1.0",lifespan=lifespan,docs_url=None,redoc_url=None)
app.mount("/assets",StaticFiles(directory=STATIC),name="assets")


@app.middleware("http")
async def headers(request,call_next):
    response = await call_next(request)
    response.headers["Cache-Control"] = "no-store"
    response.headers["X-Content-Type-Options"] = "nosniff"
    response.headers["Referrer-Policy"] = "no-referrer"
    response.headers["Content-Security-Policy"] = (
        "default-src 'self'; img-src 'self' data:; style-src 'self' 'unsafe-inline'; "
        "object-src 'none'; base-uri 'none'; frame-ancestors 'none'; form-action 'self'")
    return response


@app.get("/",include_in_schema=False)
@app.get("/pdf-editor/",include_in_schema=False)
async def index():
    return FileResponse(STATIC/"index.html")


@app.get("/pdf-editor",include_in_schema=False)
async def redirect():
    return RedirectResponse("/pdf-editor/")


@app.get("/health")
async def health():
    return {"status":"ok"}


def find(key):
    job = jobs.get(key)
    if not job:
        raise HTTPException(404,"Сессия удалена или истекла. Загрузите PDF снова.")
    job.touched = time.monotonic()
    return job


async def run_worker(folder,action,options):
    process = await asyncio.create_subprocess_exec(
        sys.executable,"-m","converter.worker",str(folder),action,start_new_session=True,
        stdin=asyncio.subprocess.PIPE,stdout=asyncio.subprocess.DEVNULL,stderr=asyncio.subprocess.DEVNULL)
    try:
        await asyncio.wait_for(process.communicate(json.dumps(options).encode()),timeout=180)
    finally:
        if process.returncode is None:
            with suppress(ProcessLookupError):
                os.killpg(process.pid,signal.SIGKILL)
            await process.wait()
    return process.returncode


async def process(job,action,options):
    revision = action == "export"
    folder = job.path/"revision" if revision else job.path
    try:
        async with slots:
            if revision:
                folder.mkdir()
                shutil.copyfile(job.path/"model.json",folder/"model.json")
            result = await run_worker(folder,action,options)
            if result:
                detail = folder/"error"
                job.error = detail.read_text(encoding="utf-8") if detail.is_file() else "Рабочий процесс остановлен."
                job.state = "ready" if revision else "error"
                return
            if revision:
                for name in ("result.docx","result.pdf","quality.json"):
                    artifact = folder/name
                    target = job.path/name
                    if artifact.is_file():
                        artifact.replace(target)
                    else:
                        target.unlink(missing_ok=True)
            job.state = "ready"
    except asyncio.TimeoutError:
        job.error = "Превышено время обработки. Выберите меньший диапазон страниц."
        job.state = "ready" if revision else "error"
    except OSError:
        job.error = "Сбой обработки. Попробуйте обработать меньше страниц."
        job.state = "ready" if revision else "error"
    finally:
        if revision:
            shutil.rmtree(folder,ignore_errors=True)
        else:
            (folder/"source.pdf").unlink(missing_ok=True)
            (folder/"ocr.png").unlink(missing_ok=True)
            shutil.rmtree(folder/"office-profile",ignore_errors=True)
        job.touched = time.monotonic()


@app.post("/api/jobs",status_code=202)
async def create(request: Request):
    if len(jobs) >= MAX_SESSIONS:
        raise HTTPException(429,"Закройте предыдущую сессию или дождитесь её завершения.")
    if request.headers.get("content-type","").split(";")[0] != "application/pdf":
        raise HTTPException(415,"Выберите PDF-файл.")
    try:
        raw = request.headers.get("X-Conversion-Options","")
        if len(raw) > 4096:
            raise ValueError()
        config = Settings.model_validate_json(base64.b64decode(raw,validate=True) if raw else b"{}")
        if len(config.pages) != len(set(config.pages)):
            raise ValueError()
        config.pages.sort()
    except (ValidationError,ValueError):
        raise HTTPException(400,"Проверьте параметры конвертации.") from None
    name = re.sub(r"[/\\\x00-\x1f]","_",unquote(request.headers.get("X-File-Name","document.pdf")))[:160]
    key = uuid4().hex
    job = Job(Path(tempfile.mkdtemp(prefix="pdfword-")),name or "document.pdf",time.monotonic())
    jobs[key] = job
    try:
        length,prefix = 0,bytearray()
        with (job.path/"source.pdf").open("wb") as target:
            async with asyncio.timeout(90):
                async for chunk in request.stream():
                    length += len(chunk)
                    if length > LIMIT:
                        raise HTTPException(413,"Максимальный размер PDF — 40 МБ.")
                    prefix.extend(chunk[:max(0,1024-len(prefix))])
                    target.write(chunk)
        if b"%PDF-" not in prefix:
            raise HTTPException(415,"Файл пуст или не является PDF.")
        job.state = "running"
        job.task = asyncio.create_task(process(job,"convert",config.model_dump()))
        return {"id":key}
    except asyncio.TimeoutError:
        await erase(key)
        raise HTTPException(408,"Загрузка прервана. Повторите попытку.") from None
    except BaseException:
        await erase(key)
        raise


@app.get("/api/jobs/{key}")
async def status(key: str):
    job = find(key)
    filename = job.path/("revision/stage" if (job.path/"revision").is_dir() else "stage")
    try:
        stage = filename.read_text(encoding="utf-8")
    except FileNotFoundError:
        stage = "Ожидаем обработки"
    return {"state":job.state,"stage":stage,"error":job.error}


def ready(key):
    job = find(key)
    if job.state != "ready":
        raise HTTPException(409,"Результат ещё не готов.")
    return job


@app.get("/api/jobs/{key}/result")
async def result(key: str):
    job = ready(key)
    document = json.loads((job.path/"model.json").read_text(encoding="utf-8"))
    for page in document["pages"]:
        for block in page["blocks"]:
            block.pop("runs",None)
            block.pop("image",None)
            for cell in block.get("cells",[]):
                cell.pop("runs",None)
    quality = json.loads((job.path/"quality.json").read_text(encoding="utf-8"))
    return {"document":document,"quality":quality,"filename":job.filename}


@app.post("/api/jobs/{key}/export", status_code=202)
async def export(key: str, request: Request):
    job = ready(key)
    body = bytearray()
    try:
        async with asyncio.timeout(20):
            async for chunk in request.stream():
                if len(body)+len(chunk) > 2*1024*1024:
                    raise HTTPException(413,"Слишком много изменений за один запрос.")
                body.extend(chunk)
    except asyncio.TimeoutError:
        raise HTTPException(408,"Загрузка изменений прервана.") from None
    if ready(key) is not job:
        raise HTTPException(409,"Сессия изменилась.")
    try:
        edits = Edits.model_validate_json(body).model_dump(exclude_none=True,exclude_unset=True).get("pages",{})
    except ValidationError:
        raise HTTPException(400,"Проверьте поля редактирования.") from None
    pages = json.loads((job.path/"model.json").read_text(encoding="utf-8"))["pages"]
    numbers = {str(page["number"]) for page in pages}
    if not edits.keys() <= numbers or all(edits.get(n,{}).get("remove") for n in numbers):
        raise HTTPException(400,"В документе должна остаться хотя бы одна существующая страница.")
    for page in pages:
        valid_blocks = {str(i) for i in range(len(page["blocks"]))}
        if not edits.get(str(page["number"]),{}).get("blocks",{}).keys() <= valid_blocks:
            raise HTTPException(400,"Документ изменился. Проверьте выбранный элемент.")
    job.state,job.error = "running",""
    job.task = asyncio.create_task(process(job,"export",{"edits":edits}))
    return {"id":key}


@app.get("/api/jobs/{key}/download/{ext}")
async def download(key: str,ext: Literal["docx","pdf"]):
    job = ready(key)
    path = job.path/f"result.{ext}"
    if not path.is_file():
        raise HTTPException(404,"Результат рендеринга недоступен. Проверьте LibreOffice.")
    name = re.sub(r"\.pdf$","",job.filename,flags=re.I)
    media = "application/pdf" if ext == "pdf" else "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
    return Response(path.read_bytes(),media_type=media,
                    headers={"Content-Disposition":f"attachment; filename*=UTF-8''{quote(name)}.{ext}"})


@app.delete("/api/jobs/{key}",status_code=204)
async def delete(key: str):
    await erase(key)
    return Response(status_code=204)
