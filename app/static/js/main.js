import {
  createFolder,
  deleteItemApi,
  fetchFiles,
  moveItemApi,
  rawFileUrl,
  uploadFileApi,
} from "./api.js";
import { attachFolderDropTargets, initDragAndDrop } from "./dnd.js";
import { initMoveModalEvents, openMoveDialog } from "./move-modal.js";
import { dom, state } from "./state.js";
import { buildThumb, fmtSize, getTypeEmoji, stripExtension } from "./thumbs.js";
import { initViewerEvents, openItem } from "./viewer.js";

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("theme", theme);
  dom.themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
}

function initTheme() {
  applyTheme(localStorage.getItem("theme") || "light");
  dom.themeToggle.addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });
}

async function handleMove(srcPath, destDir) {
  try {
    await moveItemApi(srcPath, destDir);
    await loadFiles();
  } catch (err) {
    alert(err.message);
  } finally {
    state.draggedItemPath = null;
  }
}

async function handleUpload(fileList, targetDir = state.currentPath) {
  for (const file of fileList) {
    try {
      await uploadFileApi(file, targetDir);
    } catch (err) {
      alert(err.message);
    }
  }
  await loadFiles();
}

function renderBreadcrumbs() {
  dom.breadcrumbs.innerHTML = "";

  const rootBtn = document.createElement("button");
  rootBtn.textContent = "🏠 Home";
  rootBtn.onclick = () => {
    state.currentPath = "";
    loadFiles();
  };
  attachFolderDropTargets(rootBtn, "", { onMove: handleMove, onUpload: handleUpload });
  dom.breadcrumbs.appendChild(rootBtn);

  if (!state.currentPath) return;

  const parts = state.currentPath.split("/").filter(Boolean);
  let acc = "";
  for (const p of parts) {
    acc = acc ? `${acc}/${p}` : p;
    const target = acc;
    const sep = document.createElement("span");
    sep.textContent = "/";
    const btn = document.createElement("button");
    btn.textContent = p;
    btn.onclick = () => {
      state.currentPath = target;
      loadFiles();
    };
    attachFolderDropTargets(btn, target, { onMove: handleMove, onUpload: handleUpload });
    dom.breadcrumbs.append(sep, btn);
  }
}

async function loadFiles() {
  const data = await fetchFiles(state.currentPath);
  state.currentPath = (data.current || "").replace(/^\/+|\/+$/g, "");
  renderBreadcrumbs();

  dom.grid.innerHTML = "";
  for (const item of data.items || []) {
    const card = document.createElement("article");
    card.className = "card";
    card.draggable = true;

    card.addEventListener("dragstart", (e) => {
      state.draggedItemPath = item.path;
      e.dataTransfer.effectAllowed = "move";
      e.dataTransfer.setData("text/plain", item.path);
    });
    card.addEventListener("dragend", () => {
      state.draggedItemPath = null;
      document
        .querySelectorAll(".drop-target")
        .forEach((el) => el.classList.remove("drop-target"));
    });

    const header = document.createElement("div");
    header.className = "card-header";

    const displayName = item.is_dir ? item.name : stripExtension(item.name);
    const emoji = getTypeEmoji(item);

    const title = document.createElement("div");
    title.className = `card-title ${item.is_dir ? "dir" : ""}`;
    title.textContent = `${emoji} ${displayName}`;
    title.title = item.name;
    title.onclick = () => openItem(item, (dirPath) => {
      state.currentPath = dirPath;
      loadFiles();
    });

    const menuBtn = document.createElement("button");
    menuBtn.className = "menu-btn";
    menuBtn.textContent = "⋮";
    menuBtn.setAttribute("aria-label", "Options");

    const menu = document.createElement("div");
    menu.className = "menu";

    const infoBtn = document.createElement("button");
    infoBtn.textContent = "Infos";
    infoBtn.onclick = () => {
      menu.classList.remove("open");
      const mod = new Date(item.modified * 1000).toLocaleString("fr-FR");
      dom.infoList.innerHTML = `
        <dt>Nom</dt><dd>${item.name}</dd>
        <dt>Chemin</dt><dd>/${item.path}</dd>
        <dt>Type</dt><dd>${item.is_dir ? "Dossier" : item.mime}</dd>
        <dt>Taille</dt><dd>${fmtSize(item.size)}</dd>
        <dt>Modifié</dt><dd>${mod}</dd>
      `;
      dom.infoDialog.showModal();
    };
    menu.appendChild(infoBtn);

    if (!item.is_dir) {
      const dl = document.createElement("a");
      dl.href = rawFileUrl(item.path, true);
      dl.textContent = "Télécharger";
      menu.appendChild(dl);
    }

    const moveBtn = document.createElement("button");
    moveBtn.textContent = "Déplacer vers…";
    moveBtn.onclick = () => {
      menu.classList.remove("open");
      openMoveDialog(item, handleMove);
    };
    menu.appendChild(moveBtn);

    const delBtn = document.createElement("button");
    delBtn.className = "danger";
    delBtn.textContent = "Supprimer";
    function closeDeleteDialog() {
  state.pendingDeleteItem = null;
  if (dom.deleteDialog.open) dom.deleteDialog.close();
}

function openDeleteDialog(item) {
  state.pendingDeleteItem = item;
  const label = item.is_dir ? "le dossier" : "le fichier";
  dom.deleteMessage.innerHTML = `Supprimer ${label} <strong>"${item.name}"</strong> ?`;
  dom.deleteHint.textContent = item.is_dir
    ? "Tout le contenu de ce dossier sera supprimé définitivement."
    : "Cette action est irréversible.";
  dom.deleteDialog.showModal();
}

dom.cancelDelete.onclick = closeDeleteDialog;

dom.deleteDialog.addEventListener("click", (e) => {
  if (e.target === dom.deleteDialog) closeDeleteDialog();
});

dom.confirmDelete.onclick = async () => {
  const item = state.pendingDeleteItem;
  if (!item) return;

  dom.confirmDelete.disabled = true;
  try {
    await deleteItemApi(item.path);
    closeDeleteDialog();
    await loadFiles();
  } catch (err) {
    alert(err.message);
  } finally {
    dom.confirmDelete.disabled = false;
  }
};
    delBtn.onclick = () => {
      menu.classList.remove("open");
      openDeleteDialog(item);
    };

    menu.appendChild(delBtn);

    menuBtn.onclick = (e) => {
      e.stopPropagation();
      document.querySelectorAll(".menu.open").forEach((m) => {
        if (m !== menu) m.classList.remove("open");
      });
      menu.classList.toggle("open");
    };

    header.append(title, menuBtn);
    const thumb = buildThumb(item, (opened) => {
      if (opened.is_dir) {
        state.currentPath = opened.path;
        loadFiles();
      } else {
        openItem(opened, (dirPath) => {
          state.currentPath = dirPath;
          loadFiles();
        });
      }
    });
    card.append(header, thumb, menu);

    if (item.is_dir) {
      attachFolderDropTargets(card, item.path, { onMove: handleMove, onUpload: handleUpload });
    }

    dom.grid.appendChild(card);
  }
}

document.addEventListener("click", () => {
  document.querySelectorAll(".menu.open").forEach((m) => m.classList.remove("open"));
});

dom.closeInfo.onclick = () => dom.infoDialog.close();

function closeMkdirDialog() {
  dom.mkdirForm.reset();
  if (dom.mkdirDialog.open) dom.mkdirDialog.close();
}

dom.mkdirBtn.onclick = () => {
  dom.mkdirInput.value = "";
  dom.mkdirDialog.showModal();
  dom.mkdirInput.focus();
};

dom.cancelMkdir.onclick = closeMkdirDialog;

dom.mkdirDialog.addEventListener("click", (e) => {
  if (e.target === dom.mkdirDialog) closeMkdirDialog();
});

dom.mkdirForm.addEventListener("submit", async (e) => {
  e.preventDefault();
  const name = dom.mkdirInput.value.trim();
  if (!name) return;
  try {
    await createFolder(state.currentPath, name);
    closeMkdirDialog();
    await loadFiles();
  } catch (err) {
    alert(err.message);
  }
});

dom.fileInput.onchange = (e) => {
  if (e.target.files.length) handleUpload(e.target.files, state.currentPath);
  e.target.value = "";
};

initTheme();
initViewerEvents();
initMoveModalEvents();
initDragAndDrop({ onMove: handleMove, onUpload: handleUpload });
loadFiles();
