"""Render the retrieval slides that quiz items need into WebP pictures.
Usage: python3 tools/render_slides.py <work/pack> <sequence id> <site dir> R07 R08 ...
(or with no R numbers: every item in site/data/sequences/<id>.json)
Needs LibreOffice (soffice) and poppler (pdftoppm) on the PATH."""
import json, subprocess, sys, tempfile, shutil
from pathlib import Path
from PIL import Image

pack, sid, site = Path(sys.argv[1]), sys.argv[2], Path(sys.argv[3])
args = sys.argv[4:]
outdir = Path("out")
if "--out" in args:
    i = args.index("--out"); outdir = Path(args[i + 1]); del args[i:i + 2]
want = args
deck = next(p for p in (pack / "raw").rglob("*.pptx") if "etrieval" in p.name)
items = {r["id"]: r for r in json.loads((outdir / f"{sid}.json").read_text())["retrieval"]} if (outdir / f"{sid}.json").exists() else {}
if not want:
    want = list(items)
out = site / "assets" / sid / "retrieval"; out.mkdir(parents=True, exist_ok=True)
with tempfile.TemporaryDirectory() as tmp:
    shutil.copy(deck, Path(tmp) / "deck.pptx")
    subprocess.run(["soffice", f"-env:UserInstallation=file://{tmp}/lo", "--headless", "--convert-to", "pdf", "--outdir", tmp, str(Path(tmp) / "deck.pptx")], check=True, capture_output=True)
    jobs = []
    for rid in want:
        jobs.append((rid, items[rid]["slide"] if rid in items else int(rid[1:])))
        if rid in items and items[rid].get("answer_slide"):
            jobs.append((rid + "-answer", items[rid]["answer_slide"]))
    for rid, slide in jobs:
        stem = Path(tmp) / f"s{slide:02d}"
        subprocess.run(["pdftoppm", "-r", "110", "-f", str(slide), "-l", str(slide), "-png", "-singlefile", str(Path(tmp) / "deck.pdf"), str(stem)], check=True)
        im = Image.open(f"{stem}.png").convert("RGB")
        im = im.crop((0, 0, im.width, int(im.height * 0.94)))  # drop the footer strip
        if im.width > 1280: im = im.resize((1280, round(im.height * 1280 / im.width)), Image.LANCZOS)
        im.save(out / f"{rid}.webp", "WEBP", quality=80, method=6)
        print("wrote", out / f"{rid}.webp")
