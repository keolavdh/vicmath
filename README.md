# VicMath

<img src="site/assets/logo-full.svg" alt="VicMath" width="420">

A lesson app for children, built from the Victorian Department of Education mathematics sequence packs. It is a static site (no server, no accounts, no tracking) published with GitHub Pages.

Foundation (Levels A, B, C, D and Foundation) to Level 10: 149 sequences and 1093 lessons. Level 2 has the most hand-checking (child wording, worked examples, extra practice). Foundation and Levels 1 and 3 have child wording, and Levels 1 and 3 have some extra practice. Levels 4–10 use the department's own student wording. The Level 10A sequences sit under Level 10, marked (10A). The Levels 2–6 Addition, Subtraction, Multiplication and Division sequences appear at each of those levels.

## Read aloud

Child mode has a 🔊 button that reads the screen in Australian English (`utterance.lang = 'en-AU'`, preferring an en-AU voice). It only uses voices that run on the device (`voice.localService`), so no text is sent to an online speech service; if the device has no on-device English voice, the button is hidden. On "Words to know" screens each word can be tapped to hear it. Foundation lessons (Foundation and Foundation Levels A–D) read each screen aloud automatically; other levels wait for 🔊 (a grown-up can turn the automatic reading off in Settings). Settings → Read aloud shows which voice the device is using, has a Test button, and explains how to install an English (Australia) voice when there isn't one.

## Working alone, then checking with a grown-up

Child-mode lessons include on-screen materials wherever the lesson plan uses them: counters and ten-frames, paper shapes, a fraction wall, number lines, dice, base-10 blocks, arrays, bar models, spinners, money and a whiteboard. At the end of each lesson and quiz the child sees "Show your grown-up", which opens the **Progress** page (behind the grown-up question). It lists each lesson and quiz worked on, every answer given next to the right answer, the child's "I can" ticks and any whiteboard drawing, and lets the grown-up mark it as reviewed. Progress is saved on the device by default (a grown-up can turn saving off in Settings, which also deletes what was saved); whiteboard drawings are never saved.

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
   Then `python3 tools/render_slides.py work/<pack> <sequence id> site --out out` for the quiz slide pictures.
   For Level 7–10 'Lesson Loop' decks, run `python3 tools/lesson_loop.py work/<pack> out/<sequence id>.json` before rendering; it pairs each question slide with the department's answer slide.
   Quiz answers in a deck's slide notes are used as the department's answers. Others go in `content/authored/`.
6. `python3 tools/validate.py .` – the same check GitHub runs.

## Licence and attribution

Lesson content © State of Victoria (Department of Education), used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). It has been reformatted, and interactive practice, simpler wording and worked examples have been added. VicMath is not made or endorsed by the department. Fonts (Lexend, Inter, JetBrains Mono) are under the SIL Open Font Licence, and KaTeX under the MIT licence; their licence files are in `site/vendor/`.
