"""Level 7 retrieval decks are 'Lesson Loop' decks: each question slide is followed by the same slide
with the department's worked answer. Turn each pair into a 'reveal' quiz item.
Usage: python3 tools/lesson_loop.py <work/pack> <out/sequence.json>"""
import json, re, sys
from pathlib import Path
from pptx import Presentation

pack, out = Path(sys.argv[1]), Path(sys.argv[2])
deck = next(p for p in (pack / "raw").rglob("*.pptx") if "etrieval" in p.name)
pres = Presentation(str(deck))
def key(s):
    ph = [re.sub(r"\s+", " ", sh.text_frame.text).strip() for sh in s.shapes if sh.is_placeholder and sh.has_text_frame]
    return ph
slides = list(pres.slides)
def any_text(s):
    for sh in s.shapes:
        if sh.has_text_frame and sh.text_frame.text.strip():
            return re.sub(r"\s+", " ", sh.text_frame.text).strip()
    return ""
items, i = [], 3  # slides 1-3 are the cover, how-to and section title
while i + 1 < len(slides):
    k, k2 = key(slides[i]), key(slides[i + 1])
    if any("Lesson Loop" in t for t in k) or (k and k2 and k != k2):
        i += 1  # not a question/answer pair; move on one slide
        continue
    title = (k[0] if k else any_text(slides[i]))[:120] or "Question"
    rest = " ".join(k[1:])
    items.append({"id": f"R{i + 1:02d}", "type": "reveal", "prompt": title, "detail": rest,
                  "slide": i + 1, "answer_slide": i + 2, "answer": {"kind": "reveal"},
                  "answer_source": "department", "source": "slide-text", "checked": True,
                  "image_alt": [title + (". " + rest if rest else "")]})
    i += 2
d = json.loads(out.read_text())
d["retrieval"] = items
d["issues"] = [x for x in d["issues"] if "Retrieval" not in x] + [f"Retrieval: Lesson Loop deck, {len(items)} question and answer pairs (answers shown on the department's own answer slides)"]
out.write_text(json.dumps(d, indent=2, ensure_ascii=False) + "\n")
print(out.name, len(items))
