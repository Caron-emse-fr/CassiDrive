import mimetypes
import shutil
from pathlib import Path

from fastapi import APIRouter, File, HTTPException, UploadFile
from pydantic import BaseModel

from config import STORAGE_DIR
from storage import detect_kind, remove_path, resolve_safe_path

router = APIRouter(prefix="/api", tags=["files"])


class MkdirPayload(BaseModel):
    path: str = ""
    name: str


class MovePayload(BaseModel):
    src_path: str
    dest_dir: str = ""


@router.get("/files")
def list_files(path: str = ""):
    folder = resolve_safe_path(path)
    if not folder.exists() or not folder.is_dir():
        raise HTTPException(status_code=404, detail="Dossier introuvable")

    items = []
    for entry in sorted(folder.iterdir(), key=lambda p: (not p.is_dir(), p.name.lower())):
        stat = entry.stat()
        rel = entry.relative_to(STORAGE_DIR).as_posix()
        mime = mimetypes.guess_type(entry.name)[0] or "application/octet-stream"
        items.append(
            {
                "name": entry.name,
                "path": rel,
                "is_dir": entry.is_dir(),
                "kind": detect_kind(entry, mime),
                "size": 0 if entry.is_dir() else stat.st_size,
                "modified": stat.st_mtime,
                "mime": mime,
            }
        )
    return {"current": path.strip("/"), "items": items}


@router.post("/mkdir")
def make_dir(payload: MkdirPayload):
    safe_name = Path(payload.name).name.strip()
    if not safe_name or safe_name in {".", ".."}:
        raise HTTPException(status_code=400, detail="Nom de dossier invalide")
    parent = resolve_safe_path(payload.path)
    parent.mkdir(parents=True, exist_ok=True)
    target = resolve_safe_path(f"{payload.path}/{safe_name}")
    target.mkdir(parents=True, exist_ok=True)
    return {"created": target.name}


@router.post("/move")
def move_item(payload: MovePayload):
    src = resolve_safe_path(payload.src_path)
    if src == STORAGE_DIR or not src.exists():
        raise HTTPException(status_code=404, detail="Élément source introuvable")

    dest_folder = resolve_safe_path(payload.dest_dir)
    if not dest_folder.exists() or not dest_folder.is_dir():
        raise HTTPException(status_code=404, detail="Dossier cible introuvable")

    target = dest_folder / src.name
    if target == src:
        return {"moved": payload.src_path, "dest": payload.dest_dir}

    if src.is_dir() and (target == src or src in target.parents):
        raise HTTPException(
            status_code=400, detail="Impossible de déplacer un dossier dans lui-même"
        )

    if target.exists():
        raise HTTPException(status_code=409, detail="Un élément du même nom existe déjà")

    if src.is_dir():
        shutil.copytree(src, target)
    else:
        shutil.copy2(src, target)

    if not target.exists():
        raise HTTPException(status_code=500, detail="Échec de la copie vers la destination")

    try:
        remove_path(src)
    except PermissionError:
        raise HTTPException(
            status_code=423,
            detail="Fichier copié dans la cible, mais verrouillé en suppression dans le dossier source.",
        )

    if src.exists():
        raise HTTPException(
            status_code=500,
            detail="Fichier copié dans la cible, mais impossible de supprimer l'original.",
        )

    return {"moved": payload.src_path, "dest": payload.dest_dir}


@router.post("/upload")
async def upload_file(file: UploadFile = File(...), path: str = ""):
    folder = resolve_safe_path(path)
    folder.mkdir(parents=True, exist_ok=True)
    safe_filename = Path(file.filename or "upload.bin").name
    dest = resolve_safe_path(f"{path}/{safe_filename}")

    with dest.open("wb") as buffer:
        shutil.copyfileobj(file.file, buffer)
    return {"uploaded": dest.name}


@router.delete("/files")
def delete_file(path: str):
    target = resolve_safe_path(path)
    if target == STORAGE_DIR or not target.exists():
        raise HTTPException(status_code=404, detail="Élément introuvable")
    remove_path(target)
    return {"deleted": path}
