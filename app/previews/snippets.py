import csv
import xml.etree.ElementTree as ET
import zipfile
from pathlib import Path


def extract_odf_text(target: Path, max_chars: int) -> str:
    try:
        with zipfile.ZipFile(target) as zf:
            xml_bytes = zf.read("content.xml")
        root = ET.fromstring(xml_bytes)
        texts = [t.strip() for t in root.itertext() if t and t.strip()]
        return " | ".join(texts)[:max_chars] or "(Document ODF vide)"
    except Exception:
        return "Aperçu ODF indisponible"


def build_snippet(target: Path, max_chars: int = 900) -> str:
    max_chars = max(100, min(max_chars, 4000))
    ext = target.suffix.lower()

    if ext in {".csv", ".tsv"}:
        delim = "\t" if ext == ".tsv" else ","
        try:
            with target.open("r", encoding="utf-8", errors="replace", newline="") as f:
                rows = list(csv.reader(f, delimiter=delim))[:12]
            return "\n".join(" | ".join(r[:6]) for r in rows)[:max_chars] or "(Tableur vide)"
        except Exception:
            return "Aperçu CSV/TSV indisponible"

    if ext in {".xlsx", ".xlsm"}:
        try:
            import openpyxl

            wb = openpyxl.load_workbook(target, read_only=True, data_only=True)
            ws = wb.active
            lines = [f"[Feuille: {ws.title}]"]
            for i, row in enumerate(ws.iter_rows(values_only=True)):
                if i >= 12:
                    break
                lines.append(" | ".join("" if v is None else str(v) for v in row[:6]))
            wb.close()
            return "\n".join(lines)[:max_chars]
        except Exception:
            return "Aperçu XLSX indisponible"

    if ext == ".xls":
        try:
            import xlrd

            book = xlrd.open_workbook(target)
            sheet = book.sheet_by_index(0)
            lines = [f"[Feuille: {sheet.name}]"]
            for r in range(min(sheet.nrows, 12)):
                vals = [str(sheet.cell_value(r, c)) for c in range(min(sheet.ncols, 6))]
                lines.append(" | ".join(vals))
            return "\n".join(lines)[:max_chars]
        except Exception:
            return "Aperçu XLS indisponible"

    if ext == ".ods":
        return extract_odf_text(target, max_chars)

    if ext in {".pptx", ".pptm", ".ppsx"}:
        try:
            from pptx import Presentation

            prs = Presentation(target)
            lines = [f"[Diapositives: {len(prs.slides)}]"]
            for idx, slide in enumerate(prs.slides[:6], start=1):
                texts = [
                    shape.text.strip().replace("\n", " ")
                    for shape in slide.shapes
                    if getattr(shape, "has_text_frame", False) and shape.text.strip()
                ]
                if texts:
                    lines.append(f"#{idx}: " + " / ".join(texts[:2]))
            return "\n".join(lines)[:max_chars] or "(Présentation sans texte)"
        except Exception:
            return "Aperçu PPTX indisponible"

    if ext in {".odp", ".odt"}:
        return extract_odf_text(target, max_chars)

    if ext in {".docx", ".docm"}:
        try:
            import docx

            doc = docx.Document(target)
            text = "\n".join(p.text for p in doc.paragraphs[:15] if p.text.strip())
            return (text or "(Document Word vide)")[:max_chars]
        except Exception:
            return "Aperçu DOCX indisponible"

    if ext in {".ppt", ".doc", ".xlsb", ".key", ".numbers", ".pages"}:
        return f"Format propriétaire ({ext}) : aperçu texte limité, ouvre ou télécharge le fichier."

    with target.open("r", encoding="utf-8", errors="replace") as f:
        return f.read(max_chars)
