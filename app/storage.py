import hashlib
import shutil
from pathlib import Path
from urllib.parse import unquote

from fastapi import HTTPException

from config import (
    AUDIO_EXTS,
    DOCUMENT_EXTS,
    IMAGE_EXTS,
    PRESENTATION_EXTS,
    SPREADSHEET_EXTS,
    STORAGE_DIR,
    TEXT_EXTS,
    VIDEO_EXTS,
)


def resolve_safe_path(rel_path: str = "") -> Path:
    cleaned = unquote(rel_path).strip("/")
    target = (STORAGE_DIR / cleaned).resolve()
    if target != STORAGE_DIR and STORAGE_DIR not in target.parents:
        raise HTTPException(status_code=400, detail="Chemin invalide")
    return target


def detect_kind(entry: Path, mime: str) -> str:
    if entry.is_dir():
        return "folder"
    ext = entry.suffix.lower()
    if ext in PRESENTATION_EXTS:
        return "presentation"
    if ext in SPREADSHEET_EXTS:
        return "spreadsheet"
    if ext in DOCUMENT_EXTS:
        return "document"
    if mime == "application/pdf" or ext == ".pdf":
        return "pdf"
    if mime.startswith("image/") or ext in IMAGE_EXTS:
        return "image"
    if mime.startswith("video/") or ext in VIDEO_EXTS:
        return "video"
    if mime.startswith("audio/") or ext in AUDIO_EXTS:
        return "audio"
    if mime.startswith("text/") or ext in TEXT_EXTS:
        return "text"
    return "other"


def remove_path(path: Path) -> None:
    if path.is_dir():
        shutil.rmtree(path)
    elif path.exists():
        path.unlink()


def cache_key(target: Path) -> str:
    stat = target.stat()
    raw = f"{target.resolve()}|{stat.st_size}|{stat.st_mtime_ns}".encode("utf-8")
    return hashlib.sha256(raw).hexdigest()
