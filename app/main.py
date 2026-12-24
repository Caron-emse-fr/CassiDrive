import logging

from fastapi import FastAPI, HTTPException
from fastapi.responses import HTMLResponse
from fastapi.staticfiles import StaticFiles

from config import INDEX_FILE, STATIC_DIR
from routes import files_router, previews_router

logging.basicConfig(level=logging.INFO)

app = FastAPI(title="CassiDrive — Mini NAS Web")
app.mount("/static", StaticFiles(directory=str(STATIC_DIR)), name="static")

app.include_router(files_router)
app.include_router(previews_router)

@app.get("/", response_class=HTMLResponse)
def index():
    if not INDEX_FILE.exists():
        raise HTTPException(status_code=500, detail="index.html introuvable")
    return INDEX_FILE.read_text(encoding="utf-8")