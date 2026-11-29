FROM python:3.12-slim-bookworm
ENV PYTHONUNBUFFERED=1 PYTHONDONTWRITEBYTECODE=1
RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-writer tesseract-ocr tesseract-ocr-eng tesseract-ocr-rus tesseract-ocr-kaz \
    fonts-liberation2 fonts-dejavu-core \
    && rm -rf /var/lib/apt/lists/* && useradd -M -d /tmp -u 10001 converter
WORKDIR /app
COPY requirements.txt .
RUN pip install --no-cache-dir -r requirements.txt
COPY converter ./converter
USER 10001
EXPOSE 8000
CMD ["python","-m","uvicorn","converter.api:app","--host","0.0.0.0","--port","8000","--no-access-log"]
