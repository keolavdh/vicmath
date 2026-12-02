# VicMath

<img src="site/assets/logo-full.svg" alt="VicMath" width="420">

A lesson app for children, built from the Victorian Department of Education mathematics sequence packs. It is a static site (no server, no accounts, no tracking) published with GitHub Pages.

First release: **Level 2** (8 Level 2 sequences, plus the Levels 2–6 Addition, Subtraction, Multiplication and Division sequences).

## Putting it on GitHub

1. Make a new repository (private is fine) and upload everything in this zip, keeping the folders as they are. Include the hidden `.github` and `.gitignore`.
2. In the repository, go to **Settings → Pages** and set **Source** to **GitHub Actions**.
3. Each push to `main` runs **Check and publish VicMath**. It checks the lesson data first and only publishes if the check passes. The site address appears in the Pages settings and on the workflow run.

To try it on your own computer: `python3 -m http.server -d site` then open http://localhost:8000.

## The logo

The logo is drawn as SVG, so it stays sharp at any size:

- `site/assets/logo.svg`: the picture on its own (header, browser tab, home-screen icon).
- `site/assets/logo-full.svg`: the picture with the VicMath name (About page).
- `site/assets/icon-180.png` and `icon-512.png`: PNG copies for phones that don't take SVG icons.

`tools/make_logo.py` draws both SVGs (the lettering uses the bundled Lexend font, turned into shapes, so no font is needed to show it). If you change the logo, bump `VERSION` in `site/sw.js` so devices that have already opened the app pick it up.

## Folders

| Folder | What is in it |
|---|---|
| `site/` | The published app: `index.html`, `style.css`, `js/`, `data/` (lesson JSON), `assets/` (quiz slide pictures, logo), `vendor/` (self-hosted fonts and KaTeX with their licences). |
| `content/` | Things written by hand for VicMath: quiz answers (`authored/`), child-friendly wording, worked examples and extra-practice recipes. All marked `checked: false` until a grown-up has reviewed them. |
| `tools/` | The pipeline that turns sequence packs into `site/data/`. |
| `schema/` | The JSON schema the data is checked against. |
| `docs/` | The build guide. |
| `REVIEW.md` | Everything written for VicMath or flagged by the checks, to tick off. Rebuild it with `python3 tools/review_report.py .` |

## Adding the next lot of sequence packs

The department's zips are never committed (see `.gitignore`). On a computer with Python 3, LibreOffice and `pip install 'markitdown[docx,pptx]' python-pptx python-docx pdfplumber pillow jsonschema`:

1. Unzip each pack into `work/<pack>/raw/`.
2. `python3 tools/to_md.py work/<pack>` – converts Word and PDF files.
3. `python3 tools/extract.py work/<pack> out --extracted-at YYYY-MM-DD` – writes one JSON per sequence and lists anything that failed a check.
4. Write quiz answers in `content/authored/<sequence id>.json`, and child wording and worked examples in `content/child_wording.py` and `content/lesson_extras.py`.
5. `python3 tools/build_content.py out .` – builds `site/data/` and `review.json`.
   Then `python3 tools/render_slides.py work/<pack> <sequence id> site` for the quiz slide pictures.
6. `python3 tools/validate.py .` – the same check GitHub runs.

## Licence and attribution

Lesson content © State of Victoria (Department of Education), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It has been reformatted, and interactive practice, simpler wording and worked examples have been added. VicMath is not made or endorsed by the department. Fonts (Lexend, Inter, JetBrains Mono) are under the SIL Open Font Licence, and KaTeX under the MIT licence; their licence files are in `site/vendor/`.
