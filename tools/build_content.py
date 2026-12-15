"""Assemble the app's data from the extracted packs plus the authored layer (build guide §2.2 step 8).

Usage: python3 -I build_content.py <extracted_dir> <repo_root>
Reads   <extracted_dir>/*.json                (extract.py output)
        content/child_wording.py, content/lesson_extras.py, content/authored/<id>.json, content/mockup_division.json
Writes  site/data/sequences/<id>.json, site/data/catalogue.json, site/data/review.json
"""
import sys, json, pathlib, re, copy, datetime

root = pathlib.Path(sys.argv[2]).resolve()
sys.path.insert(0, str(root / "tools")); sys.path.insert(0, str(root / "content"))
from worked import column_add, column_sub, column_mul  # noqa: E402
from child_wording import CW  # noqa: E402
from child_wording_l1 import CW as CW1  # noqa: E402
from child_wording_l3 import CW as CW3  # noqa: E402
from child_wording_lf import CW as CWF  # noqa: E402
from lesson_tools import tools_for  # noqa: E402
from child_stages import add_child_stages  # noqa: E402
CW = {**CW, **CW1, **CW3, **CWF}
from lesson_extras import EXTRAS, COL  # noqa: E402
from lesson_extras_more import E as _E2  # noqa: E402
EXTRAS = {**EXTRAS, **_E2}

ext = pathlib.Path(sys.argv[1])
site = root / "site"
(site / "data" / "sequences").mkdir(parents=True, exist_ok=True)
mock = json.loads((root / "content" / "mockup_division.json").read_text())

# Fixes signed off by hand, each recorded in the sequence's issues list
LEVEL_FIX = {("M-ASMD-subtraction", 2): [2, 3]}  # docx says 'Level: 1-6'; overview says Levels 2–3

catalogue, review = [], {"retrieval": [], "child_wording": 0, "worked_examples": [], "rejected_practice": [], "issues": {}, "dept_vs_mine": []}
def qkey(seq, r):
    return (seq["pack_level"], r.get("prompt"), tuple(o["text"] for o in r.get("options", [])), tuple(r.get("image_alt", []))[:1])
# A question that appears in more than one sequence's deck stays only where it sits earliest in the deck
# (some decks repeat other sequences' questions at the end).
home_q = {}
for f in sorted(ext.glob("*.json")):
    _s = json.loads(f.read_text())
    for r in _s.get("retrieval", []):
        if r.get("type") != "reveal" and r.get("prompt"):
            k = qkey(_s, r)
            if k not in home_q or r["slide"] < home_q[k][0]:
                home_q[k] = (r["slide"], _s["id"])

def is_template(r):
    opts = [o["text"] for o in r.get("options", [])]
    p = r.get("prompt") or ""
    return "Add text" in p or (opts and all("Add text" in o for o in opts)) or opts[:4] == ["Th", "H", "T", "O"] or (not p and r.get("answer_source") != "department" and not r.get("image_alt"))

for f in sorted(ext.glob("*.json")):
    seq = json.loads(f.read_text())
    sid = seq["id"]
    authored = json.loads((root / "content" / "authored" / f"{sid}.json").read_text()) if (root / "content" / "authored" / f"{sid}.json").exists() else {}
    seq.pop("inventory", None)
    for (fs, fn), fl in LEVEL_FIX.items():
        if fs == sid:
            les = next(l for l in seq["lessons"] if l["n"] == fn)
            seq["issues"].append(f"LP{fn:02d}: level changed from {les['levels']} to {fl} to match the overview (fixed by hand)")
            les["levels"] = fl
    src = seq["source"]
    if not src.get("copyright"):
        src["source_year"] = int((src.get("source_modified") or src["extracted_at"])[:4])
        src["copyright"] = "© State of Victoria (Department of Education)"
        seq["issues"].append("No copyright line found in the files; used '© State of Victoria (Department of Education)'")
    for les in seq["lessons"]:
        if not les.get("of"):
            les["of"] = len(seq["lessons"])
        if not les.get("levels"):
            les["levels"] = [seq["pack_level"], seq["pack_level"]]
            seq["issues"].append(f"LP{les['n']:02d}: no level in the lesson plan; used the sequence's level ({seq['pack_level']})")
    seq["level_span"] = [min(l["levels"][0] for l in seq["lessons"]), max(l["levels"][1] for l in seq["lessons"])]
    for les in seq["lessons"]:
        n = les["n"]
        les["id"] = f"{sid}/LP{n:02d}"
        les["later_level"] = les["levels"][0] > seq["pack_level"]
        les["vocabulary"] = [v.rstrip(" .;,") for v in les["vocabulary"] if v.strip(" .;,")]
        cw = CW.get(sid, {}).get(n)
        if cw:
            les["objective_child"] = cw[0]
            les["success_criteria_child"] = cw[1]
            les["child_wording_checked"] = False
            review["child_wording"] += 1
        tl = tools_for(seq, les)
        if tl:
            les["tools"] = tl
        add_child_stages(les)  # child-facing steps + what a grown-up should check afterwards
        ex = EXTRAS.get(sid, {}).get(n, {})
        wes = []
        we = ex.get("we")
        if isinstance(we, tuple) and we[0] == COL:
            _, op, nums = we
            w = column_add(nums) if op == "+" else column_sub(*nums) if op == "-" else column_mul(*nums)
            w.update(source="generated", checked=False)
            wes.append(w)
        elif isinstance(we, dict):
            w = dict(we); w.update(source="authored", checked=False); wes.append(w)
        if sid == "M-ASMD-division" and str(n) in mock:
            w = dict(mock[str(n)]); w.update(source="mockup", checked=False); wes.append(w)
        les["worked_examples"] = wes
        for w in wes:
            review["worked_examples"].append({"lesson": les["id"], "equation": w.get("equation"), "steps": len(w["steps"]), "source": w["source"]})
            if len(w["steps"]) < 2 or not all(s.get("note") for s in w["steps"]):
                seq["issues"].append(f"Check 8: LP{n:02d} worked example '{w.get('equation')}' has <2 steps or a step without a note")
        if ex.get("hint"):
            les["hint"] = ex["hint"]
        if ex.get("gen"):
            les["generator"] = ex["gen"]
        for p in les.get("practice_rejected", []):
            review["rejected_practice"].append({"lesson": les["id"], "prompt": p["prompt"], "source_answer": p["answer"]["canonical"],
                                                "calculated": p["answer_check"]["calculated"], "where": p["source"]})
        les.pop("practice_rejected", None)
        if not les["worked_examples"]:
            seq["issues"].append(f"LP{n:02d}: no worked example yet")
    # retrieval answers (authored, unchecked)
    ra = authored.get("retrieval", {})
    items = []
    for r in seq.get("retrieval", []):
        a = ra.get(r["id"])
        if r.get("type") != "reveal":
            if is_template(r) and not a:
                continue  # blank template slide at the end of the deck
            if r.get("prompt") and home_q.get(qkey(seq, r), (0, sid))[1] != sid:
                continue  # repeated from another sequence's deck
        r = dict(r)
        r["image"] = f"assets/{sid}/retrieval/{r['id']}.webp"
        if r.get("type") == "reveal":
            r["answer_image"] = f"assets/{sid}/retrieval/{r['id']}-answer.webp"
            r["image_alt"] = " ".join(r.get("image_alt", []))
            items.append(r)
            continue
        dept = r.get("answer", {}).get("canonical") if r.get("answer_source") == "department" else None
        entry = {"seq": sid, "id": r["id"], "slide": r["slide"], "prompt": r["prompt"], "answer": dept or (a and a.get("answer")), "note": a and a.get("note"), "by": "department" if dept else "VicMath"}
        review["retrieval"].append(entry)
        if dept:
            if a and a.get("answer") and a.get("answer") != dept:
                review["dept_vs_mine"].append({"seq": sid, "id": r["id"], "department": dept, "mine": a.get("answer")})
            ans, src, checked = dept, "department", True
        elif not a or a.get("exclude"):
            seq["issues"].append(f"Retrieval {r['id']} (slide {r['slide']}) left out: {a.get('note') if a else 'no answer written'}")
            continue
        else:
            ans, src, checked = a["answer"], "authored", False
        if a and a.get("options"):  # options missing from the slide's alt text, read off the slide image by hand
            have = {o["id"] for o in r["options"]}
            r["options"] = sorted(r["options"] + [o for o in a["options"] if o["id"] not in have], key=lambda o: o["id"])
            seq["issues"].append(f"Retrieval {r['id']}: option(s) {', '.join(o['id'] for o in a['options'] if o['id'] not in have)} missing from the slide's alt text, added from the slide image")
        have = {o["id"] for o in r["options"]}
        need = set(ans if isinstance(ans, list) else [ans]) - have
        if need:  # option letters the slide shows as pictures, so the text couldn't be read
            r["options"] = sorted(r["options"] + [{"id": k, "text": ""} for k in "ABCD" if k not in have and (k <= max(need) or k in "ABCD")], key=lambda o: o["id"])
        r["answer"] = {"canonical": ans, "kind": "choice", "multi": isinstance(ans, list)}
        r["source"] = "slide-text"
        r["answer_source"] = src
        r["checked"] = checked
        r["image_alt"] = " ".join(filter(None, [r.get("prompt"), r.get("detail")] + r.get("image_alt", []) + [f"Option {o['id']}: {o['text']}" for o in r["options"] if o["text"]]))
        if a and a.get("note") and src == "authored":
            r["note"] = a["note"]
        r.pop("needs_answer", None)
        items.append(r)
    seq["retrieval"] = items
    seq["issues"] = [i for i in seq["issues"] if not i.startswith("Retrieval deck:")]
    review["issues"][sid] = seq["issues"]
    tab = seq.get("level_tab") or str(seq["pack_level"])
    label = None
    if tab in ("A", "B", "C", "D"):
        label = f"Foundation Level {tab}"
    elif tab == "F" or seq["pack_level"] == 0:
        label = "Foundation"
    elif re.match(r"L10A_", seq["source"].get("zip") or ""):
        label = "Level 10A"
        if not seq["title"].endswith("(10A)"):
            seq["title"] += " (10A)"
    if label:
        seq["level_label"] = label
    shown = list(range(seq["level_span"][0], seq["level_span"][1] + 1)) if seq.get("cross_level") else [tab if tab in ("A", "B", "C", "D", "F") else seq["pack_level"]]
    seq["shown_at_levels"] = shown
    (site / "data" / "sequences" / f"{sid}.json").write_text(json.dumps(seq, ensure_ascii=False, separators=(",", ":")))
    catalogue.append({
        "id": sid, "title": seq["title"], "strand": seq["strand"], "strands": seq["strands"],
        "level_span": seq["level_span"], "pack_level": seq["pack_level"], "level_label": seq.get("level_label"), "shown_at_levels": shown, "cross_level": seq.get("cross_level", False),
        "lessons": len(seq["lessons"]), "codes": sorted({c for l in seq["lessons"] for c in l["codes"]}),
        "lesson_titles": [l["title"] for l in seq["lessons"]],
        "vocabulary": sorted({v for l in seq["lessons"] for v in l["vocabulary"]}),
        "source_modified": seq["source"]["source_modified"], "extracted_at": seq["source"]["extracted_at"],
        "quiz": len(seq["retrieval"]),
    })

order = {"Number": 0, "Algebra": 1, "Measurement": 2, "Space": 3, "Statistics": 4, "Probability": 5}
catalogue.sort(key=lambda c: (c["cross_level"], order.get(c["strand"], 9), c["id"]))
(site / "data" / "catalogue.json").write_text(json.dumps({"built": datetime.date.today().isoformat(), "sequences": catalogue}, ensure_ascii=False, indent=1))
(root / "review.json").write_text(json.dumps(review, ensure_ascii=False, indent=1))
print(f"{len(catalogue)} sequences, {sum(c['lessons'] for c in catalogue)} lessons, "
      f"{sum(len(json.loads((site/'data'/'sequences'/(c['id']+'.json')).read_text())['retrieval']) for c in catalogue)} quiz items, "
      f"{len(review['worked_examples'])} worked examples")
