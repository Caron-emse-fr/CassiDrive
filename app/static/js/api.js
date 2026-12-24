export function rawFileUrl(path, download = false) {
  const q = new URLSearchParams({ path });
  if (download) q.set("download", "1");
  return `/api/raw?${q.toString()}`;
}

export function previewPdfUrl(path) {
  return `/api/preview-pdf?path=${encodeURIComponent(path)}`;
}

export function thumbnailUrl(path) {
  return `/api/thumbnail?path=${encodeURIComponent(path)}`;
}

export function snippetUrl(path, maxChars = 600) {
  return `/api/snippet?path=${encodeURIComponent(path)}&max_chars=${maxChars}`;
}

export async function fetchFiles(path = "") {
  const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`);
  if (!res.ok) throw new Error(`Erreur chargement (${res.status})`);
  return res.json();
}

export async function fetchSpreadsheet(path) {
  return fetch(`/api/spreadsheet?path=${encodeURIComponent(path)}`);
}

export async function createFolder(path, name) {
  const res = await fetch("/api/mkdir", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ path, name }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Erreur création dossier (${res.status})`);
  }
}

export async function moveItemApi(srcPath, destDir) {
  const res = await fetch("/api/move", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ src_path: srcPath, dest_dir: destDir }),
  });
  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(err.detail || `Erreur déplacement (${res.status})`);
  }
}

export async function uploadFileApi(file, targetDir) {
  const form = new FormData();
  form.append("file", file);
  const res = await fetch(`/api/upload?path=${encodeURIComponent(targetDir)}`, {
    method: "POST",
    body: form,
  });
  if (!res.ok) {
    throw new Error(`Échec de l'envoi de ${file.name}`);
  }
}

export async function deleteItemApi(path) {
  const res = await fetch(`/api/files?path=${encodeURIComponent(path)}`, {
    method: "DELETE",
  });
  if (!res.ok) {
    throw new Error(`Échec de la suppression (${res.status})`);
  }
}
