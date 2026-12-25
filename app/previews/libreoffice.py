import logging
import os
import shutil
import subprocess
from pathlib import Path

from fastapi import HTTPException

from config import CONVERTIBLE_EXTS, LIBREOFFICE_LOCK, PREVIEW_CACHE_DIR
from observability import PREVIEW_CACHE_EVENTS_TOTAL
from storage import cache_key

logger = logging.getLogger("mini-nas.libreoffice")


def find_libreoffice_binary() -> str | None:
    for candidate in ("libreoffice", "soffice"):
        found = shutil.which(candidate)
        if found:
            return found
    return None


def ensure_pdf_preview(target: Path) -> Path:
    ext = target.suffix.lower()
    if ext == ".pdf":
        return target

    if ext not in CONVERTIBLE_EXTS:
        raise HTTPException(status_code=415, detail="Conversion non supportée pour ce format")

    soffice = find_libreoffice_binary()
    if not soffice:
        raise HTTPException(
            status_code=503,
            detail="LibreOffice n'est pas installé dans le conteneur.",
        )

    key = cache_key(target)
    out_dir = PREVIEW_CACHE_DIR / key
    cached_pdf = out_dir / f"{target.stem}.pdf"

    if cached_pdf.exists():
        PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="pdf", result="hit").inc()
    else:
        PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="pdf", result="miss").inc()
        with LIBREOFFICE_LOCK:
            if not cached_pdf.exists():
                out_dir.mkdir(parents=True, exist_ok=True)
                profile_dir = PREVIEW_CACHE_DIR / f"lo_profile_{key}"
                profile_dir.mkdir(parents=True, exist_ok=True)

                env = os.environ.copy()
                env["HOME"] = str(profile_dir)
                env["TMPDIR"] = str(profile_dir)

                cmd = [
                    soffice,
                    "--headless",
                    "--nologo",
                    "--nofirststartwizard",
                    f"-env:UserInstallation=file://{profile_dir.as_posix()}",
                    "--convert-to",
                    "pdf",
                    "--outdir",
                    str(out_dir),
                    str(target),
                ]
                try:
                    subprocess.run(
                        cmd,
                        check=True,
                        timeout=60,
                        env=env,
                        stdout=subprocess.PIPE,
                        stderr=subprocess.PIPE,
                    )
                except subprocess.TimeoutExpired:
                    raise HTTPException(status_code=504, detail="Conversion LibreOffice expirée")
                except subprocess.CalledProcessError as exc:
                    err = (exc.stderr or b"").decode("utf-8", errors="replace")[:400]
                    logger.error("LibreOffice failed for %s: %s", target.name, err)
                    raise HTTPException(
                        status_code=500, detail="Échec de conversion LibreOffice"
                    )
                finally:
                    shutil.rmtree(profile_dir, ignore_errors=True)

    if not cached_pdf.exists():
        raise HTTPException(status_code=500, detail="PDF généré introuvable")
    return cached_pdf


def generate_thumbnail(target: Path) -> Path:
    pdftoppm = shutil.which("pdftoppm")
    if not pdftoppm:
        raise HTTPException(
            status_code=503, detail="poppler-utils (pdftoppm) n'est pas installé."
        )

    key = cache_key(target)
    thumb_dir = PREVIEW_CACHE_DIR / key
    thumb_dir.mkdir(parents=True, exist_ok=True)
    thumb_png = thumb_dir / "thumb.png"

    if thumb_png.exists():
        PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="thumbnail", result="hit").inc()
    else:
        PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="thumbnail", result="miss").inc()
        pdf_path = ensure_pdf_preview(target)
        prefix = thumb_dir / "thumb"
        cmd = [
            pdftoppm,
            "-png",
            "-f",
            "1",
            "-l",
            "1",
            "-singlefile",
            "-scale-to",
            "640",
            str(pdf_path),
            str(prefix),
        ]
        try:
            subprocess.run(
                cmd,
                check=True,
                timeout=30,
                stdout=subprocess.PIPE,
                stderr=subprocess.PIPE,
            )
        except subprocess.CalledProcessError as exc:
            err = (exc.stderr or b"").decode("utf-8", errors="replace")[:400]
            logger.error("pdftoppm failed for %s: %s", target.name, err)
            raise HTTPException(status_code=500, detail="Échec de génération de miniature")

    if not thumb_png.exists():
        raise HTTPException(status_code=500, detail="Miniature introuvable")
    return thumb_png