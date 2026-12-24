import { rawFileUrl, snippetUrl, thumbnailUrl } from "./api.js";
import { UNSUPPORTED_PREVIEW_EXTS } from "./state.js";

export function fmtSize(n) {
  if (!n) return "—";
  const units = ["o", "Ko", "Mo", "Go", "To"];
  let i = 0;
  while (n >= 1024 && i < units.length - 1) {
    n /= 1024;
    i++;
  }
  return `${n.toFixed(1)} ${units[i]}`;
}

export function getExtension(name = "") {
  const idx = name.lastIndexOf(".");
  return idx >= 0 ? name.slice(idx).toLowerCase() : "";
}

export function getFileIcon(item) {
  const ext = getExtension(item.name);
  if (ext === ".pages") return "📘";
  if (ext === ".key") return "📊";
  if (ext === ".numbers") return "🧮";
  if (item.kind === "audio") return "🎵";
  if (item.kind === "presentation") return "📽️";
  if (item.kind === "spreadsheet") return "📊";
  if (item.kind === "document") return "📝";
  return "📄";
}

export function renderFallbackThumb(thumb, item) {
  const ext = getExtension(item.name).replace(".", "").toUpperCase() || "FICHIER";
  thumb.innerHTML = `
    <div class="thumb-fallback">
      <span class="icon">${getFileIcon(item)}</span>
      <span class="ext">${ext}</span>
    </div>
  `;
}

export function buildThumb(item, onOpen) {
  const thumb = document.createElement("div");
  thumb.className = "thumb";
  const ext = getExtension(item.name);

  if (item.kind === "folder") {
    thumb.innerHTML = `<span class="badge">📁</span>`;
  } else if (item.kind === "image") {
    const img = document.createElement("img");
    img.src = rawFileUrl(item.path);
    img.loading = "lazy";
    img.alt = item.name;
    img.onerror = () => renderFallbackThumb(thumb, item);
    thumb.appendChild(img);
  } else if (item.kind === "video") {
    const video = document.createElement("video");
    video.src = rawFileUrl(item.path);
    video.muted = true;
    video.preload = "metadata";
    video.onerror = () => renderFallbackThumb(thumb, item);
    thumb.appendChild(video);
  } else if (UNSUPPORTED_PREVIEW_EXTS.has(ext)) {
    renderFallbackThumb(thumb, item);
  } else if (["pdf", "presentation", "spreadsheet", "document"].includes(item.kind)) {
    const img = document.createElement("img");
    img.src = thumbnailUrl(item.path);
    img.loading = "lazy";
    img.alt = item.name;
    img.onerror = () => renderFallbackThumb(thumb, item);
    thumb.appendChild(img);
  } else if (item.kind === "text") {
    const pre = document.createElement("pre");
    pre.textContent = "Chargement…";
    thumb.appendChild(pre);
    fetch(snippetUrl(item.path, 600))
      .then((r) => (r.ok ? r.text() : Promise.reject()))
      .then((t) => {
        pre.textContent = t;
      })
      .catch(() => renderFallbackThumb(thumb, item));
  } else {
    renderFallbackThumb(thumb, item);
  }

  thumb.onclick = () => onOpen(item);
  return thumb;
}

const ARCHIVE_EXTS = new Set([".zip", ".rar", ".7z", ".tar", ".gz", ".bz2", ".xz"]);
const PRESENTATION_EXTS = new Set([".ppt", ".pptx", ".odp", ".key"]);

export function stripExtension(name = "") {
  const idx = name.lastIndexOf(".");
  // Évite de couper les fichiers cachés type ".env" ou ".gitignore"
  if (idx <= 0) return name;
  return name.slice(0, idx);
}

export function getTypeEmoji(item) {
  if (item.is_dir || item.kind === "folder") return "📁";

  const ext = getExtension(item.name);

  if (item.kind === "video") return "🎥";
  if (item.kind === "image") return "📷";
  if (item.kind === "pdf") return "📕";
  if (item.kind === "presentation" || PRESENTATION_EXTS.has(ext)) return "👩‍🎓";
  if (item.kind === "document" || item.kind === "text" || [".doc", ".docx", ".odt", ".txt", ".md", ".rtf"].includes(ext)) {
    return "📘";
  }
  if (item.kind === "spreadsheet") return "📊";
  if (ARCHIVE_EXTS.has(ext)) return "📂⛓️";
  if (item.kind === "audio") return "🎶";

  return "📄";
}
