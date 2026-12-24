import { dom, state } from "./state.js";

export function isExternalFileDrop(e) {
  return Boolean(e.dataTransfer && Array.from(e.dataTransfer.types || []).includes("Files"));
}

function tickAutoScroll() {
  if (state.scrollSpeed > 0 && window.scrollY > 0) {
    window.scrollBy(0, -state.scrollSpeed);
    state.scrollRafId = requestAnimationFrame(tickAutoScroll);
  } else {
    state.scrollRafId = null;
  }
}

export function startAutoScrollZone() {
  dom.topScrollZone.classList.add("active");
}

export function stopAutoScrollZone() {
  dom.topScrollZone.classList.remove("active");
  state.scrollSpeed = 0;
  if (state.scrollRafId) {
    cancelAnimationFrame(state.scrollRafId);
    state.scrollRafId = null;
  }
}

export function attachFolderDropTargets(el, targetDir, { onMove, onUpload }) {
  el.addEventListener("dragover", (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.classList.add("drop-target");
  });
  el.addEventListener("dragleave", (e) => {
    if (!el.contains(e.relatedTarget)) el.classList.remove("drop-target");
  });
  el.addEventListener("drop", async (e) => {
    e.preventDefault();
    e.stopPropagation();
    el.classList.remove("drop-target");
    state.dropzoneDragDepth = 0;
    dom.dropzone.classList.remove("dragover");
    stopAutoScrollZone();

    const src = state.draggedItemPath || e.dataTransfer?.getData("text/plain") || "";
    if (src && src !== targetDir) {
      await onMove(src, targetDir);
      return;
    }

    if (isExternalFileDrop(e) && e.dataTransfer.files.length) {
      await onUpload(e.dataTransfer.files, targetDir);
    }
  });
}

export function initDragAndDrop({ onMove, onUpload }) {
  dom.topScrollZone.addEventListener("dragover", (e) => {
    e.preventDefault();
    const rect = dom.topScrollZone.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (rect.bottom - e.clientY) / rect.height));
    state.scrollSpeed = Math.max(6, Math.round(ratio * 26));
    if (!state.scrollRafId) state.scrollRafId = requestAnimationFrame(tickAutoScroll);
  });

  dom.topScrollZone.addEventListener("dragleave", (e) => {
    if (!dom.topScrollZone.contains(e.relatedTarget)) {
      state.scrollSpeed = 0;
    }
  });

  dom.topScrollZone.addEventListener("drop", async (e) => {
    e.preventDefault();
    stopAutoScrollZone();
    const src = state.draggedItemPath || e.dataTransfer?.getData("text/plain") || "";
    if (src) {
      const parentDir = src.includes("/") ? src.slice(0, src.lastIndexOf("/")) : "";
      if (parentDir !== src) await onMove(src, parentDir);
      return;
    }
    if (isExternalFileDrop(e) && e.dataTransfer.files.length) {
      await onUpload(e.dataTransfer.files, state.currentPath);
    }
  });

  document.addEventListener("dragstart", () => startAutoScrollZone());
  document.addEventListener("dragend", () => {
    stopAutoScrollZone();
    state.dropzoneDragDepth = 0;
    dom.dropzone.classList.remove("dragover");
  });
  document.addEventListener("drop", () => {
    stopAutoScrollZone();
    state.dropzoneDragDepth = 0;
    dom.dropzone.classList.remove("dragover");
  });

  window.addEventListener("dragover", (e) => {
    if (isExternalFileDrop(e)) {
      e.preventDefault();
      startAutoScrollZone();
    }
  });
  window.addEventListener("drop", (e) => {
    if (isExternalFileDrop(e)) e.preventDefault();
  });

  dom.dropzone.addEventListener("dragenter", (e) => {
    if (!isExternalFileDrop(e) && !state.draggedItemPath) return;
    e.preventDefault();
    state.dropzoneDragDepth += 1;
    if (isExternalFileDrop(e)) {
      startAutoScrollZone();
      dom.dropzone.classList.add("dragover");
    }
  });

  dom.dropzone.addEventListener("dragover", (e) => {
    if (!isExternalFileDrop(e) && !state.draggedItemPath) return;
    e.preventDefault();
    if (isExternalFileDrop(e)) {
      dom.dropzone.classList.add("dragover");
    }
  });

  dom.dropzone.addEventListener("dragleave", (e) => {
    if (e.target !== dom.dropzone && dom.dropzone.contains(e.relatedTarget)) return;
    state.dropzoneDragDepth = Math.max(0, state.dropzoneDragDepth - 1);
    if (state.dropzoneDragDepth === 0) {
      dom.dropzone.classList.remove("dragover");
    }
  });

  dom.dropzone.addEventListener("drop", async (e) => {
    e.preventDefault();
    state.dropzoneDragDepth = 0;
    dom.dropzone.classList.remove("dragover");
    stopAutoScrollZone();

    if (isExternalFileDrop(e) && e.dataTransfer.files.length) {
      await onUpload(e.dataTransfer.files, state.currentPath);
    }
  });
}
