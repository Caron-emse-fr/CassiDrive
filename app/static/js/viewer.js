import { previewPdfUrl, rawFileUrl } from "./api.js";
import { openSpreadsheet } from "./spreadsheet.js";
import { dom, UNSUPPORTED_PREVIEW_EXTS } from "./state.js";
import { getExtension, getFileIcon } from "./thumbs.js";

export function closeMediaDialog() {
  dom.mediaContent.innerHTML = "";
  if (dom.mediaDialog.open) dom.mediaDialog.close();
}

export function openFallbackPreview(item, reason = "Aperçu indisponible pour ce format.") {
  const downloadUrl = rawFileUrl(item.path, true);
  dom.mediaTitle.textContent = item.name;
  dom.mediaContent.innerHTML = `
    <div class="preview-fallback">
      <span class="icon">${getFileIcon(item)}</span>
      <strong>${item.name}</strong>
      <p>${reason}</p>
      <a class="download-link" href="${downloadUrl}">Télécharger le fichier</a>
    </div>
  `;
  if (!dom.mediaDialog.open) dom.mediaDialog.showModal();
}

export async function openItem(item, onOpenDir) {
  if (item.is_dir) {
    onOpenDir(item.path);
    return;
  }

  const ext = getExtension(item.name);

  if (item.kind === "image") {
    dom.mediaTitle.textContent = item.name;
    dom.mediaContent.innerHTML = `<img src="${rawFileUrl(item.path)}" alt="${item.name}" />`;
    dom.mediaDialog.showModal();
  } else if (item.kind === "video") {
    dom.mediaTitle.textContent = item.name;
    dom.mediaContent.innerHTML = `<video src="${rawFileUrl(item.path)}" controls autoplay></video>`;
    dom.mediaDialog.showModal();
  } else if (item.kind === "audio") {
    dom.mediaTitle.textContent = item.name;
    dom.mediaContent.innerHTML = `<audio src="${rawFileUrl(item.path)}" controls autoplay></audio>`;
    dom.mediaDialog.showModal();
  } else if (item.kind === "spreadsheet" && !UNSUPPORTED_PREVIEW_EXTS.has(ext)) {
    openSpreadsheet(item);
  } else if (["pdf", "presentation", "document"].includes(item.kind) && !UNSUPPORTED_PREVIEW_EXTS.has(ext)) {
    dom.mediaTitle.textContent = `${item.name} — Aperçu`;
    dom.mediaContent.innerHTML = `
      <iframe
        class="doc-frame"
        src="${previewPdfUrl(item.path)}"
        title="${item.name}"
      ></iframe>
    `;
    dom.mediaDialog.showModal();
  } else {
    openFallbackPreview(item, "Aperçu non pris en charge dans le navigateur pour ce format.");
  }
}

export function initViewerEvents() {
  dom.closeMedia.onclick = closeMediaDialog;
  dom.mediaDialog.addEventListener("click", (e) => {
    if (e.target === dom.mediaDialog) closeMediaDialog();
  });
  dom.mediaDialog.addEventListener("cancel", () => {
    dom.mediaContent.innerHTML = "";
  });
}
