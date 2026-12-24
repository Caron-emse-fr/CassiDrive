import { fetchFiles } from "./api.js";
import { dom } from "./state.js";

async function collectFolders(basePath = "", acc = []) {
  try {
    const data = await fetchFiles(basePath);
    for (const item of data.items || []) {
      if (item.is_dir) {
        acc.push(item.path);
        await collectFolders(item.path, acc);
      }
    }
  } catch {
    return acc;
  }
  return acc;
}

export function openMoveDialog(item, onMove) {
  dom.moveSourceLabel.textContent = `Élément : /${item.path}`;
  dom.moveFolderList.innerHTML = `<div class="muted">Chargement des dossiers…</div>`;
  dom.moveDialog.showModal();

  collectFolders("").then((allFolders) => {
    const currentParent = item.path.includes("/")
      ? item.path.slice(0, item.path.lastIndexOf("/"))
      : "";
    const candidates = ["", ...allFolders].filter((folderPath) => {
      if (folderPath === item.path) return false;
      if (item.is_dir && folderPath.startsWith(`${item.path}/`)) return false;
      return folderPath !== currentParent;
    });

    dom.moveFolderList.innerHTML = "";
    if (!candidates.length) {
      dom.moveFolderList.innerHTML = `<div class="muted">Aucun autre dossier disponible.</div>`;
      return;
    }

    for (const folderPath of candidates) {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "move-item";
      btn.textContent = folderPath ? `📁 /${folderPath}` : "📁 / (CassiDrive)";
      btn.onclick = async () => {
        dom.moveDialog.close();
        await onMove(item.path, folderPath);
      };
      dom.moveFolderList.appendChild(btn);
    }
  });
}

export function initMoveModalEvents() {
  dom.cancelMove.onclick = () => dom.moveDialog.close();
}
