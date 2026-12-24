import mimetypes
import os
import threading
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent
STATIC_DIR = BASE_DIR / "static"
INDEX_FILE = STATIC_DIR / "index.html"

STORAGE_DIR = Path(os.getenv("STORAGE_DIR", "/data")).resolve()
STORAGE_DIR.mkdir(parents=True, exist_ok=True)

PREVIEW_CACHE_DIR = Path(os.getenv("PREVIEW_CACHE_DIR", "/tmp/nas-previews")).resolve()
PREVIEW_CACHE_DIR.mkdir(parents=True, exist_ok=True)

# Sérialise les conversions LibreOffice pour éviter les collisions de profil/mémoire
LIBREOFFICE_LOCK = threading.Lock()

mimetypes.add_type("image/webp", ".webp")
mimetypes.add_type("image/avif", ".avif")
mimetypes.add_type("application/vnd.ms-powerpoint", ".ppt")
mimetypes.add_type(
    "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    ".pptx",
)
mimetypes.add_type("application/vnd.oasis.opendocument.presentation", ".odp")
mimetypes.add_type("application/vnd.ms-excel", ".xls")
mimetypes.add_type(
    "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    ".xlsx",
)
mimetypes.add_type("application/vnd.oasis.opendocument.spreadsheet", ".ods")
mimetypes.add_type(
    "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    ".docx",
)
mimetypes.add_type("application/vnd.oasis.opendocument.text", ".odt")

IMAGE_EXTS = {
    ".jpg", ".jpeg", ".png", ".gif", ".webp", ".avif",
    ".bmp", ".svg", ".ico", ".heic", ".heif",
}
VIDEO_EXTS = {".mp4", ".webm", ".ogg", ".mov", ".mkv", ".avi", ".m4v"}
AUDIO_EXTS = {".mp3", ".wav", ".ogg", ".flac", ".m4a", ".aac", ".wma"}

PRESENTATION_EXTS = {".ppt", ".pptx", ".pptm", ".odp", ".key", ".pps", ".ppsx"}
SPREADSHEET_EXTS = {".xls", ".xlsx", ".xlsm", ".xlsb", ".ods", ".csv", ".tsv", ".numbers"}
DOCUMENT_EXTS = {".doc", ".docx", ".docm", ".odt", ".rtf", ".pages"}
TEXT_EXTS = {
    ".txt", ".md", ".log", ".json", ".yaml", ".yml",
    ".py", ".js", ".ts", ".jsx", ".tsx", ".html", ".css",
    ".sh", ".ps1", ".bat", ".env", ".xml", ".ini", ".toml", ".sql",
}

CONVERTIBLE_EXTS = {
    ".ppt", ".pptx", ".pptm", ".pps", ".ppsx", ".odp",
    ".xls", ".xlsx", ".xlsm", ".ods", ".csv", ".tsv",
    ".doc", ".docx", ".odt", ".rtf",
}
