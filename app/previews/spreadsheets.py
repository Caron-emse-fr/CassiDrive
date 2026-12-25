import csv
import json
from pathlib import Path
from typing import Any

from fastapi import HTTPException

from config import PREVIEW_CACHE_DIR
from storage import cache_key
from observability import PREVIEW_CACHE_EVENTS_TOTAL


def _color_to_hex(color) -> str | None:
    if not color:
        return None
    if getattr(color, "type", None) == "rgb" and color.rgb:
        rgb = str(color.rgb)
        if len(rgb) == 8:
            rgb = rgb[2:]
        return f"#{rgb}" if len(rgb) == 6 else None
    return None


def _spreadsheet_cache_path(target: Path) -> Path:
    key = cache_key(target)
    return PREVIEW_CACHE_DIR / key / "spreadsheet_styled.json"


def build_spreadsheet_payload(
    target: Path, max_rows: int = 300, max_cols: int = 40
) -> dict[str, Any]:
    max_rows = max(1, min(max_rows, 1000))
    max_cols = max(1, min(max_cols, 100))
    ext = target.suffix.lower()

    cache_file = _spreadsheet_cache_path(target)
    if cache_file.exists():
        PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="spreadsheet", result="hit").inc()
        return json.loads(cache_file.read_text(encoding="utf-8"))
    
    PREVIEW_CACHE_EVENTS_TOTAL.labels(kind="spreadsheet", result="miss").inc()

    if cache_file.exists():
        return json.loads(cache_file.read_text(encoding="utf-8"))

    sheets: list[dict[str, Any]] = []

    if ext in {".csv", ".tsv"}:
        delim = "\t" if ext == ".tsv" else ","
        with target.open("r", encoding="utf-8", errors="replace", newline="") as f:
            rows = []
            for r_idx, row in enumerate(csv.reader(f, delimiter=delim)):
                if r_idx >= max_rows:
                    break
                rows.append([{"v": c} for c in row[:max_cols]])
        payload = {"name": target.name, "sheets": [{"name": target.stem, "rows": rows}]}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        return payload

    if ext in {".xlsx", ".xlsm"}:
        import openpyxl

        wb = openpyxl.load_workbook(target, data_only=True)
        for sheet_name in wb.sheetnames:
            ws = wb[sheet_name]
            max_r = min(ws.max_row or 0, max_rows)
            max_c = min(ws.max_column or 0, max_cols)
            rows = []

            for r in range(1, max_r + 1):
                row_cells = []
                for c in range(1, max_c + 1):
                    cell = ws.cell(row=r, column=c)
                    val = "" if cell.value is None else str(cell.value)

                    style: dict[str, Any] = {}
                    fill = cell.fill
                    if fill and fill.fill_type == "solid":
                        bg = _color_to_hex(fill.fgColor)
                        if bg:
                            style["bg"] = bg

                    font = cell.font
                    if font:
                        fg = _color_to_hex(font.color)
                        if fg:
                            style["color"] = fg
                        if font.bold:
                            style["bold"] = True
                        if font.italic:
                            style["italic"] = True

                    align = cell.alignment
                    if align and align.horizontal in {"left", "center", "right"}:
                        style["align"] = align.horizontal

                    row_cells.append({"v": val, "s": style})
                rows.append(row_cells)

            sheets.append({"name": sheet_name, "rows": rows})
        wb.close()

        payload = {"name": target.name, "sheets": sheets}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        return payload

    if ext == ".xls":
        import xlrd

        try:
            book = xlrd.open_workbook(target, formatting_info=True)
            has_formatting = True
        except Exception:
            book = xlrd.open_workbook(target)
            has_formatting = False

        for sheet_name in book.sheet_names():
            sheet = book.sheet_by_name(sheet_name)
            rows = []
            for r in range(min(sheet.nrows, max_rows)):
                row_cells = []
                for c in range(min(sheet.ncols, max_cols)):
                    val = str(sheet.cell_value(r, c))
                    style: dict[str, Any] = {}
                    if has_formatting:
                        try:
                            xf = book.xf_list[sheet.cell_xf_index(r, c)]
                            bg_idx = xf.background.pattern_colour_index
                            rgb = book.colour_map.get(bg_idx)
                            if rgb and xf.background.fill_pattern > 0:
                                style["bg"] = "#{:02x}{:02x}{:02x}".format(*rgb)
                            font = book.font_list[xf.font_index]
                            if font.bold:
                                style["bold"] = True
                            if font.italic:
                                style["italic"] = True
                            fg_rgb = book.colour_map.get(font.colour_index)
                            if fg_rgb:
                                style["color"] = "#{:02x}{:02x}{:02x}".format(*fg_rgb)
                        except Exception:
                            pass
                    row_cells.append({"v": val, "s": style})
                rows.append(row_cells)
            sheets.append({"name": sheet_name, "rows": rows})

        payload = {"name": target.name, "sheets": sheets}
        cache_file.parent.mkdir(parents=True, exist_ok=True)
        cache_file.write_text(json.dumps(payload, ensure_ascii=False), encoding="utf-8")
        return payload

    raise HTTPException(
        status_code=415,
        detail="Format tableur non supporté en vue grille (fallback PDF disponible).",
    )
