"""Render the retrieval slides that quiz items need into WebP pictures.
Usage: python3 tools/render_slides.py <work/pack> <sequence id> <site dir> R07 R08 ...
(or with no R numbers: every item in site/data/sequences/<id>.json)
Needs LibreOffice (soffice) and poppler (pdftoppm) on the PATH."""
import json, subprocess, sys, tempfile, shutil
from pathlib import Path
from PIL import Image

pack, sid, site = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
want = sys.argv[4:]
if not want:
    want = [r["id"] for r in json.loads((site / "data" / "sequences" / f"{sid}.json").read_text()).get("retrieval", [])]
deck = next(p for p in (pack / "raw").rglob("*.pptx") if "etrieval" in p.name)
items = {r["id"]: r for r in json.loads(next(Path("out").glob(f"{sid}.json")).read_text())["retrieval"]} if Path("out").exists() else {}
out = site / "assets" / sid / "retrieval"; out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    shutil.copy(deck, Path(tmp) / "deck.pptx")
    subprocess.run(["soffice", "--headless", "--convert-to", "pdf", "--outdir", tmp, str(Path(tmp) / "deck.pptx")], check=True, capture_output=True)
    for rid in want:
        slide = items[rid]["slide"] if rid in items else int(rid[1:])
        stem = Path(tmp) / f"s{slide:02d}"
        subprocess.run(["pdftoppm", "-r", "110", "-f", str(slide), "-l", str(slide), "-png", "-singlefile", str(Path(tmp) / "deck.pdf"), str(stem)], check=True)
        im = Image.open(f"{stem}.png").convert("RGB")
        im = im.crop((0, 0, im.width, int(im.height * 0.94)))  # drop the footer strip
        if im.width > 1280: im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
        im.save(out / f"{rid}.webp", "WEBP", quality=80, method=6)
        print("wrote", out / f"{rid}.webp")
