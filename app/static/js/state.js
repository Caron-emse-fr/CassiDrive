export const UNSUPPORTED_PREVIEW_EXTS = new Set([".pages", ".key", ".numbers", ".xlsb"]);

export const state = {
  currentPath: "",
  draggedItemPath: null,
  dropzoneDragDepth: 0,
  scrollRafId: null,
  scrollSpeed: 0,
};

export const dom = {
  grid: document.getElementById("grid"),
  dropzone: document.getElementById("dropzone"),
  breadcrumbs: document.getElementById("breadcrumbs"),
  themeToggle: document.getElementById("themeToggle"),
  mkdirBtn: document.getElementById("mkdirBtn"),
  fileInput: document.getElementById("fileInput"),
  topScrollZone: document.getElementById("topScrollZone"),
  mediaDialog: document.getElementById("mediaDialog"),
  mediaTitle: document.getElementById("mediaTitle"),
  mediaContent: document.getElementById("mediaContent"),
  closeMedia: document.getElementById("closeMedia"),
  infoDialog: document.getElementById("infoDialog"),
  infoList: document.getElementById("infoList"),
  closeInfo: document.getElementById("closeInfo"),
  moveDialog: document.getElementById("moveDialog"),
  moveSourceLabel: document.getElementById("moveSourceLabel"),
  moveFolderList: document.getElementById("moveFolderList"),
  cancelMove: document.getElementById("cancelMove"),
};
