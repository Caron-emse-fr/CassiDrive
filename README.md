# CassiDrive

Mini NAS web auto-hébergé en **FastAPI** et **vanilla JavaScript (ES Modules)**, conteneurisé avec **Docker** et propulsé par **LibreOffice** / **Poppler** pour les aperçus et miniatures.

## Fonctionnalités

* **Navigation & organisation** : arborescence de dossiers, fil d'Ariane cliquable, création/suppression de dossiers et modale « Déplacer vers… ».
* **Drag-and-drop complet** : déplacement interne vers les dossiers/fil d'Ariane, zone de dépôt globale sur toute la fenêtre sous l'en-tête pour l'import de fichiers et auto-scroll en haut de page.
* **Miniatures visuelles** : génération de miniatures PNG (page 1) via LibreOffice + `pdftoppm` (`poppler-utils`) pour les PDF, documents et présentations, avec mise en cache dans `/tmp/nas-previews`.
* **Visionneuse multimédia** : lecture directe des images, vidéos et fichiers audio, aperçu PDF intégré pour les documents/présentations et fallbacks propres avec bouton de téléchargement pour les formats non supportés (`.pages`, `.key`, `.numbers`, `.xlsb`).
* **Affichage tableur interactif** : rendu en grille avec onglets de feuilles, en-têtes de colonnes (`A, B, C…`), numéros de lignes, extraction des styles/couleurs (`.xlsx`, `.xlsm`, `.xls`, `.csv`, `.tsv`) et mise en cache JSON.
* **Thème clair / sombre** : bascule instantanée persistée dans `localStorage`.

![image](assets/ui-compare.gif)
## Structure du projet

```text
app/
├── Dockerfile
├── main.py                  # Point d'entrée FastAPI + montage static & routes
├── config.py                # Constantes, extensions et chemins de stockage/cache
├── storage.py               # Résolution sécurisée des chemins, détection de type, cache_key
├── previews/
│   ├── __init__.py
│   ├── libreoffice.py       # Conversion PDF et génération de miniatures PNG
│   ├── snippets.py          # Extraits texte / ODF / DOCX / PPTX / CSV / XLS / XLSX
│   └── spreadsheets.py      # Extraction JSON + styles + cache (openpyxl / xlrd / CSV)
├── routes/
│   ├── __init__.py
│   ├── files.py             # Endpoints /api/files, /mkdir, /move, /upload, DELETE
│   └── previews.py          # Endpoints /api/raw, /snippet, /preview-pdf, /thumbnail, /spreadsheet
└── static/
    ├── index.html
    ├── styles.css
    └── js/
        ├── main.js          # Init, thème, chargement grille, actions globales
        ├── api.js           # Appels fetch centralisés (/api/*)
        ├── state.js         # État partagé et références DOM
        ├── dnd.js           # Drag-and-drop et auto-scroll
        ├── thumbs.js        # Miniatures et fallbacks icônes/extensions
        ├── viewer.js        # Modale média, aperçu PDF et fallback téléchargement
        ├── spreadsheet.js   # Grille tableur interactive avec styles
        └── move-modal.js    # Modale « Déplacer vers… »
data/                        # Dossier qui contient le contenu du NAS
compose.yaml                 # Configuration Docker production
compose-dev.yaml             # Configuration Docker développement (hot-reload)
```

## Démarrage

### Développement (hot-reload)

Le bind mount `./app:/app` permet de recharger automatiquement le backend (Uvicorn `--reload`) et le frontend sans rebuild (sauf modification du `Dockerfile`).

```bash
docker compose -f compose-dev.yaml up -d --build
```

### Production

```bash
docker compose up -d --build
```

L'interface est accessible sur `http://localhost:8080`.
