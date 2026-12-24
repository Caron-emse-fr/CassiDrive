FROM python:3.12-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
    libreoffice-calc \
    libreoffice-impress \
    libreoffice-writer \
    fonts-dejavu-core \
    poppler-utils \
    && rm -rf /var/lib/apt/lists/*

RUN pip install --no-cache-dir \
    fastapi \
    uvicorn \
    python-multipart \
    openpyxl \
    xlrd \
    python-docx \
    python-pptx

COPY main.py /app/main.py
COPY static /app/static

ENV STORAGE_DIR=/data
ENV PREVIEW_CACHE_DIR=/tmp/nas-previews
EXPOSE 8080

CMD ["uvicorn", "main:app", "--host", "0.0.0.0", "--port", "8080"]
