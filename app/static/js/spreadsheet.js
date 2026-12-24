import { fetchSpreadsheet, previewPdfUrl } from "./api.js";
import { dom } from "./state.js";
import { openFallbackPreview } from "./viewer.js";

function colLetter(index) {
  let s = "";
  let n = index;
  while (n >= 0) {
    s = String.fromCharCode((n % 26) + 65) + s;
    n = Math.floor(n / 26) - 1;
  }
  return s;
}

function normalizeCell(raw) {
  if (raw && typeof raw === "object" && "v" in raw) {
    return { v: raw.v ?? "", s: raw.s || {} };
  }
  return { v: raw ?? "", s: {} };
}

export async function openSpreadsheet(item) {
  dom.mediaTitle.textContent = `${item.name} — Tableur`;
  dom.mediaContent.innerHTML = `<div style="padding:20px;">Chargement du tableur…</div>`;
  if (!dom.mediaDialog.open) dom.mediaDialog.showModal();

  let res;
  try {
    res = await fetchSpreadsheet(item.path);
  } catch {
    openFallbackPreview(item, "Impossible de contacter le serveur pour charger le tableur.");
    return;
  }

  if (!res.ok) {
    dom.mediaContent.innerHTML = `<iframe class="doc-frame" src="${previewPdfUrl(item.path)}" title="${item.name}"></iframe>`;
    return;
  }

  let data;
  try {
    data = await res.json();
  } catch {
    openFallbackPreview(item, "Réponse tableur invalide.");
    return;
  }

  const sheets = Array.isArray(data.sheets) ? data.sheets : [];
  if (!sheets.length) {
    dom.mediaContent.innerHTML = `<div style="padding:20px;">Tableur vide.</div>`;
    return;
  }

  const viewer = document.createElement("div");
  viewer.className = "sheet-viewer";

  const tabs = document.createElement("div");
  tabs.className = "sheet-tabs";

  const scroll = document.createElement("div");
  scroll.className = "sheet-scroll";

  function renderSheet(idx) {
    Array.from(tabs.children).forEach((b, i) => b.classList.toggle("active", i === idx));
    const rawRows = Array.isArray(sheets[idx]?.rows) ? sheets[idx].rows : [];
    const rows = rawRows.map((r) => (Array.isArray(r) ? r.map(normalizeCell) : []));
    const maxCols = rows.reduce((m, r) => Math.max(m, r.length), 0);

    if (!rows.length || maxCols === 0) {
      scroll.innerHTML = `<div style="padding:20px;">Feuille vide.</div>`;
      return;
    }

    const table = document.createElement("table");
    table.className = "sheet-table";

    const thead = document.createElement("thead");
    const hr = document.createElement("tr");
    const corner = document.createElement("th");
    corner.className = "corner";
    hr.appendChild(corner);
    for (let c = 0; c < maxCols; c++) {
      const th = document.createElement("th");
      th.textContent = colLetter(c);
      hr.appendChild(th);
    }
    thead.appendChild(hr);
    table.appendChild(thead);

    const tbody = document.createElement("tbody");
    for (let r = 0; r < rows.length; r++) {
      const tr = document.createElement("tr");
      const rth = document.createElement("th");
      rth.className = "row-num";
      rth.textContent = String(r + 1);
      tr.appendChild(rth);

      for (let c = 0; c < maxCols; c++) {
        const td = document.createElement("td");
        const cell = rows[r][c] || { v: "", s: {} };
        const val = String(cell.v ?? "");
        const s = cell.s || {};

        td.textContent = val;
        td.title = val;

        if (s.bg) td.style.backgroundColor = s.bg;
        if (s.color) td.style.color = s.color;
        if (s.bold) td.style.fontWeight = "700";
        if (s.italic) td.style.fontStyle = "italic";
        if (s.align) td.style.textAlign = s.align;

        tr.appendChild(td);
      }
      tbody.appendChild(tr);
    }
    table.appendChild(tbody);
    scroll.innerHTML = "";
    scroll.appendChild(table);
  }

  sheets.forEach((s, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "sheet-tab";
    btn.textContent = s.name || `Feuille ${idx + 1}`;
    btn.onclick = () => renderSheet(idx);
    tabs.appendChild(btn);
  });

  viewer.append(tabs, scroll);
  dom.mediaContent.innerHTML = "";
  dom.mediaContent.appendChild(viewer);
  renderSheet(0);
}
