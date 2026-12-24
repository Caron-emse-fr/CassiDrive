from fastapi import APIRouter, HTTPException
from fastapi.responses import FileResponse, PlainTextResponse

from previews import (
    build_snippet,
    build_spreadsheet_payload,
    ensure_pdf_preview,
    generate_thumbnail,
)
from storage import resolve_safe_path

router = APIRouter(prefix="/api", tags=["previews"])


@router.get("/snippet", response_class=PlainTextResponse)
def file_snippet(path: str, max_chars: int = 900):
    target = resolve_safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    return build_snippet(target, max_chars=max_chars)


@router.get("/raw")
def raw_file(path: str, download: bool = False):
    target = resolve_safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    disposition = "attachment" if download else "inline"
    headers = {"Content-Disposition": f'{disposition}; filename="{target.name}"'}
    return FileResponse(path=target, headers=headers)


@router.get("/preview-pdf")
def preview_pdf(path: str):
    target = resolve_safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    pdf_path = ensure_pdf_preview(target)
    return FileResponse(
        path=pdf_path,
        media_type="application/pdf",
        headers={"Content-Disposition": f'inline; filename="{target.stem}.pdf"'},
    )


@router.get("/thumbnail")
def file_thumbnail(path: str):
    target = resolve_safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    thumb_png = generate_thumbnail(target)
    return FileResponse(path=thumb_png, media_type="image/png")


@router.get("/spreadsheet")
def spreadsheet_data(path: str, max_rows: int = 300, max_cols: int = 40):
    target = resolve_safe_path(path)
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Fichier introuvable")
    return build_spreadsheet_payload(target, max_rows=max_rows, max_cols=max_cols)
