"""VicMath pack extractor (build guide §2–§4).

Usage: python3 -I extract.py <work/pack_dir> <out_dir> [--extracted-at YYYY-MM-DD]
Reads <pack>/raw (unzipped pack) and <pack>/md (markitdown output from to_md.py).
Writes <out_dir>/<id>.json and prints a short summary.
"""
import sys, re, json, zipfile, pathlib, datetime, unicodedata
from fractions import Fraction
from decimal import Decimal, InvalidOperation

import pdfplumber
from pptx import Presentation

CODE_RE = re.compile(r"VC2M[0-9]+A?[A-Z]{1,2}[0-9]{2}")
STRANDS = ["Number", "Algebra", "Measurement", "Space", "Statistics", "Probability"]


def tidy(s):
    s = unicodedata.normalize("NFKC", s or "")
    s = s.replace("**", "").replace("\\*", "*")
    return re.sub(r"\s+", " ", s).strip()


def plain(s):
    """Drop $…$ markers around simple maths in short display strings: '$×$2' -> '×2'."""
    # a span with ordinary words in it is money ("$1 coins and $10 notes"), not maths
    s = re.sub(r"\$\s*([^$\\]{0,40}?)\s*\$", lambda m: m.group(0) if re.search(r"[A-Za-z]{3,}", m.group(1)) else m.group(1), s or "")
    return re.sub(r"\s+", " ", s).replace("× ", "×").strip()


def slugify(s):
    s = unicodedata.normalize("NFKD", s).encode("ascii", "ignore").decode().lower()
    return re.sub(r"[^a-z0-9]+", "-", s).strip("-")[:60]


# ---------------------------------------------------------------- level parsing
def parse_levels(text):
    """'Levels 2–3' / 'Level 3-4' / 'Level 6' / 'Level 2' -> [lo, hi]"""
    m = re.search(r"Levels?\s*(\d+)\s*(?:[–\-]|to)\s*(\d+)", text)
    if m:
        return [int(m.group(1)), int(m.group(2))]
    m = re.search(r"Levels?\s*:?\s*(\d+)", text)
    if m:
        return [int(m.group(1)), int(m.group(1))]
    return None


def code_level(code):
    m = re.match(r"VC2M(\d+)(A?)", code)
    lvl = int(m.group(1))
    return f"{lvl}A" if m.group(2) and re.match(r"VC2M10A[A-Z]{1,2}\d\d", code) and code[7] in "A" else lvl


# ---------------------------------------------------------------- arithmetic
NUM = r"\d+(?:\.\d+)?"
OPS = {"+": "+", "-": "-", "−": "-", "–": "-", "x": "×", "X": "×", "×": "×", "*": "×", "÷": "÷"}
TERM = rf"{NUM}(?:\s*[+\-−–xX×*÷]\s*{NUM})*"
ANS = rf"(?:{NUM}\s*r\s*\d+|\d+\s+\d+/\d+|\d+/\d+|{NUM})"
EQ_RE = re.compile(
    rf"(?<![\d./])({NUM}(?:\s*[+\-−–xX×*÷]\s*{NUM})+)((?:\s*=\s*{TERM})*?)\s*=\s*({ANS})(?![\d/])(?!\s*[+\-−–xX×*÷=]\s*\d)"
)

def norm_expr(e):
    e = re.sub(r"\s+", " ", e.strip())
    for k, v in OPS.items():
        e = e.replace(k, v)
    e = re.sub(r"\s*([+\-×÷])\s*", r" \1 ", e)
    return e


def calc(expr):
    """Evaluate a + - × ÷ chain with Fractions (× ÷ before + -). Returns Fraction."""
    toks = expr.split()
    vals = [Fraction(Decimal(toks[0]))]
    ops = []
    for op, n in zip(toks[1::2], toks[2::2]):
        n = Fraction(Decimal(n))
        if op == "×":
            vals[-1] *= n
        elif op == "÷":
            vals[-1] /= n
        else:
            ops.append(op); vals.append(n)
    r = vals[0]
    for op, v in zip(ops, vals[1:]):
        r = r + v if op == "+" else r - v
    return r


def answer_kind(ans):
    if re.fullmatch(r"\d+\s*r\s*\d+", ans):
        return "remainder"
    if "/" in ans:
        return "fraction"
    if "." in ans:
        return "decimal"
    return "integer"


def check_answer(expr, ans, kind):
    """Calculate the answer from the prompt and compare (check 7). Returns (ok, computed_str)."""
    try:
        toks = expr.split()
        exact = calc(expr)
        if kind == "remainder":
            if len(toks) != 3 or toks[1] != "÷":
                return False, None
            a, b = int(Decimal(toks[0])), int(Decimal(toks[2]))
            q, r = divmod(a, b)
            m = re.fullmatch(r"(\d+)\s*r\s*(\d+)", ans)
            return (int(m.group(1)) == q and int(m.group(2)) == r), f"{q} r {r}"
        if kind == "fraction":
            m = re.fullmatch(r"(?:(\d+)\s+)?(\d+)/(\d+)", ans)
            given = Fraction(int(m.group(1) or 0)) + Fraction(int(m.group(2)), int(m.group(3)))
            w, f = divmod(exact, 1)
            return given == exact, (f"{w} {f.numerator}/{f.denominator}" if f else str(w))
        given = Fraction(Decimal(ans))
        return given == exact, (str(exact.numerator) if exact.denominator == 1 else str(float(exact)))
    except (InvalidOperation, ZeroDivisionError, ValueError, AttributeError, IndexError):
        return False, None


def accepted_forms(ans, kind):
    a = re.sub(r"\s+", " ", ans.strip())
    forms = set()
    if kind == "remainder":
        q, r = re.fullmatch(r"(\d+)\s*r\s*(\d+)", a).groups()
        canonical = f"{q} r {r}"
        forms |= {f"{q}r{r}", f"{q} r{r}", f"{q}r {r}", f"{q} remainder {r}", f"{q} rem {r}", f"{q} R {r}", f"{q}R{r}"}
        return canonical, sorted(forms - {canonical})
    if kind == "fraction":
        m = re.fullmatch(r"(?:(\d+)\s+)?(\d+)/(\d+)", a)
        w, n, d = m.group(1), m.group(2), m.group(3)
        canonical = f"{w} {n}/{d}" if w else f"{n}/{d}"
        if w:
            forms |= {f"{w} and {n}/{d}", f"{w}+{n}/{d}"}
        return canonical, sorted(forms)
    if kind == "decimal":
        canonical = a.lstrip("0") if not a.startswith("0.") else a
        canonical = canonical if not canonical.startswith(".") else "0" + canonical
        forms.add(canonical.rstrip("0").rstrip(".") if "." in canonical else canonical)
        if a != canonical:
            forms.add(a)  # the leading-zero algorithm form, e.g. 08.41
        return canonical, sorted(forms - {canonical})
    return str(int(a)), sorted({a} - {str(int(a))})


def find_equations(text):
    """[(expr, answer)] from alt text or LaTeX-ish text."""
    text = text.replace("$", " ").replace("\\times", "×").replace("\\div", "÷")
    text = re.sub(r"\((?:in )?[a-z ]+\)", " ", text)  # '(in purple)'
    text = re.sub(r"(?<=\d),(?=\d{3})", "", text)
    out = []
    for m in EQ_RE.finditer(text):
        expr = norm_expr(m.group(1))
        ans = re.sub(r"\s+", " ", m.group(3)).strip()
        out.append((expr, ans))
    return out


# ---------------------------------------------------------------- docx -> lesson
def sections(md):
    """Split markdown on headings -> {heading_lower: body}"""
    out, cur, buf = {}, "_top", []
    for line in md.splitlines():
        m = re.match(r"^(#{1,4})\s+(.*)", line)
        if m:
            out[cur] = "\n".join(buf).strip()
            cur, buf = tidy(m.group(2)).lower(), []
        else:
            buf.append(line)
    out[cur] = "\n".join(buf).strip()
    return out


def find_sec(secs, *keys):
    for k, v in secs.items():
        if any(key in k for key in keys):
            return v
    return ""


def bullets(text):
    items = []
    for line in text.splitlines():
        m = re.match(r"^\s*[\*\-•]\s+(.*)", line)
        if m:
            items.append(tidy(m.group(1)))
    if not items:
        items = [tidy(l) for l in text.splitlines() if tidy(l)]
    return [i for i in items if i]


def strip_images(s):
    return re.sub(r"!\[([^\]]*)\]\([^)]*\)", r"[image: \1]", s)


STAGE_KINDS = [
    ("exit_ticket", r"exit ticket"),
    ("warm_up", r"warm.?up|activate prior|prior knowledge|fluency|retriev|number talk|daily review|memory"),
    ("independent", r"independent"),
    ("guided", r"guided|problem pair|paired practice|partner|explore|investigat|small group|practice"),
    ("consolidate", r"consolidat|worded problem|reflect|summar|connection|plenary|review|share|apply"),
    ("introduce", r"introduc|explicit|model|learning objective|launch|teach|explain"),
]
DEFAULT_KIND = {1: "warm_up", 2: "introduce", 3: "guided", 4: "independent", 5: "consolidate"}


def stage_kind(name, n):
    low = name.lower()
    for kind, pat in STAGE_KINDS:
        if re.search(pat, low):
            return kind
    return DEFAULT_KIND.get(n, "consolidate")


def slide_refs(text):
    refs = set()
    for m in re.finditer(r"[Ss]lides?\s+(\d+)((?:\s*(?:[-–,]|to|and|&)\s*\d+)*)", text):
        nums = [int(m.group(1))] + [int(x) for x in re.findall(r"\d+", m.group(2))]
        seps = re.findall(r"[-–]|to", m.group(2))
        if len(nums) == 2 and seps and nums[1] > nums[0] and nums[1] - nums[0] < 40:
            refs |= set(range(nums[0], nums[1] + 1))
        else:
            refs |= set(nums)
    return sorted(refs)


def parse_stages(sec_text, issues, tag):
    stages = []
    rows = re.split(r"\n(?=\|\s*\*\*Stage\s*\d+)", "\n" + sec_text)
    for row in rows:
        m = re.match(r"\|\s*\*\*Stage\s*(\d+)\*\*\s*\|\s*([^|]*)\|(.*)", row.strip(), re.S)
        if not m:
            continue
        n = int(m.group(1))
        mins_m = re.search(r"(\d+)\s*min", m.group(2))
        body = m.group(3).strip().rstrip("|").strip()
        name_m = re.match(r"(.*?)(?=\*\*|$)", body, re.S)
        name = tidy(name_m.group(1)).rstrip(":").strip() if name_m else ""
        if not name or len(name) > 120:
            name = f"Stage {n}"
        rest = body[len(name_m.group(1)):] if name_m else body
        stages.append({
            "n": n,
            "mins": int(mins_m.group(1)) if mins_m else None,
            "kind": stage_kind(name, n),
            "name": name,
            "body_md": strip_images(re.sub(r"\s{2,}", "\n\n", rest).strip()),
            "slides": slide_refs(body),
            "_raw": body,
        })
    return stages


def parse_lesson(md, docx_name, pack, issues):
    secs = sections(md)
    h1 = re.search(r"^#\s+(.*)$", md, re.M)
    raw_title = tidy(h1.group(1)) if h1 else docx_name
    title = plain(re.split(r"\s+[–\-]\s+Levels?\s", raw_title)[0].strip())
    head = secs.get(list(secs.keys())[1], "") if len(secs) > 1 else ""
    top = md[:3000]
    lo = re.search(r"Lesson\s+(\d+)\s+of\s+(\d+)", top.replace("\xa0", " "))
    lvl_line = re.search(r"^Levels?:\s*(.*)$", top, re.M)
    levels = parse_levels(raw_title) or parse_levels("Level " + (lvl_line.group(1) if lvl_line else "")) or None
    codes = sorted(set(CODE_RE.findall(find_sec(secs, "content description"))))
    if not codes:
        codes = sorted(set(CODE_RE.findall(md)))
    strand_m = re.search(r"^Strand/?s?:\s*(.*)$", top, re.M)
    seq_m = re.search(r"^Sequence title:\s*(.*)$", top, re.M)
    obj = bullets(find_sec(secs, "learning objective"))
    lesson = {
        "n": int(lo.group(1)) if lo else None,
        "of": int(lo.group(2)) if lo else None,
        "slug": slugify(title),
        "title": title,
        "levels": levels,
        "codes": codes,
        "overview": tidy(find_sec(secs, "lesson overview").split("###")[0]),
        "objective": plain(obj[0]) if obj else "",
        "success_criteria": [plain(c) for c in bullets(find_sec(secs, "success criteria"))],
        "vocabulary": [v for v in bullets(find_sec(secs, "vocabulary")) if not v.lower().startswith("for definitions")],
        "materials": parse_materials(find_sec(secs, "materials")),
        "stages": parse_stages(find_sec(secs, "lesson structure"), issues, docx_name),
        "teaching": {
            "misconceptions_md": strip_images(extract_bold_block(find_sec(secs, "teaching considerations") + "\n" + "\n".join(v for k, v in secs.items() if k.startswith("stage ")), "Common misconceptions")),
            "guidance_md": strip_images(find_sec(secs, "teaching considerations")),
        },
        "_strand": tidy(strand_m.group(1)) if strand_m else "",
        "_sequence_title": tidy(seq_m.group(1)) if seq_m else "",
        "_md": md,
    }
    return lesson


def extract_bold_block(text, label):
    m = re.search(rf"\*\*{label}\*\*(.*?)(?=\n\*\*[A-Z][^*]+\*\*\s*\n|\Z)", text, re.S)
    return m.group(1).strip() if m else ""


def parse_materials(text):
    out = {"student": [], "teacher": []}
    cur = None
    for line in text.splitlines():
        t = tidy(line)
        if t.lower() in ("student", "students"):
            cur = "student"; continue
        if t.lower() in ("teacher",):
            cur = "teacher"; continue
        m = re.match(r"^\s*[\*\-]\s+(.*)", line)
        if m and cur:
            item = m.group(1)
            link = re.search(r"\[([^\]]+)\]\((https://arc\.educationapps\.vic\.gov\.au/learning/resource/alias/([^)\s]+))\)", item)
            label = tidy(re.sub(r"\[([^\]]+)\]\([^)]*\)", r"\1", item)).replace("\\", "").strip()
            if link:
                out[cur].append({"label": label, "resource_id": link.group(3)})
            else:
                out[cur].append(label)
    return out


# ---------------------------------------------------------------- practice
def lesson_practice(lesson, issues):
    """Practice items from image alt text (source alt-text) in stages 3-5 + teaching notes,
    plus 'Answer' equations written as text. Department items only; answers are checked by calculation."""
    items, seen = [], set()
    pid = 0
    blocks = []
    for st in lesson["stages"]:
        blocks.append((st, st["_raw"]))
    tc = lesson["_md"].split("### Teaching considerations")[-1] if "### Teaching considerations" in lesson["_md"] else ""
    blocks.append((None, tc))
    for st, text in blocks:
        alts = re.findall(r"!\[([^\]]+)\]", text)
        sources = [("alt-text", a) for a in alts]
        # equations written in LaTeX after an 'Answer' cue, or in answer tables
        for seg in re.findall(r"(?:Answers?|answer)\s*:?(.{0,600})", text, re.S):
            sources.append(("slide-text", re.sub(r"!\[[^\]]*\]\([^)]*\)", " ", seg)))
        for src, s in sources:
            for expr, ans in find_equations(s):
                if expr in seen:
                    continue
                kind = answer_kind(ans)
                ok, computed = check_answer(expr, ans, kind)
                seen.add(expr)
                pid += 1
                canonical, accept = accepted_forms(ans, kind)
                item = {
                    "id": f"LP{lesson['n']:02d}-P{pid}",
                    "type": "equation",
                    "prompt": expr,
                    "answer": {"canonical": canonical, "accept": accept, "kind": kind},
                    "source": src,
                    "stage": st["n"] if st else None,
                    "extend": st is None,
                    "checked": False,
                }
                if not ok:
                    item["answer_check"] = {"ok": False, "calculated": computed}
                    issues.append(f"LP{lesson['n']:02d}: answer for '{expr}' is '{ans}' but calculates as '{computed}' (check 7)")
                items.append(item)
    # warm-up stage examples are teacher-led; keep them out of Your turn unless nothing else exists
    good = [i for i in items if not i.get("answer_check")]
    lesson["practice_rejected"] = [i for i in items if i.get("answer_check")]
    main = [i for i in good if i["stage"] not in (1, 2)]
    return main if len(main) >= 3 else good


# ---------------------------------------------------------------- pptx
def pptx_info(path):
    try:
        p = Presentation(str(path))
    except Exception as e:  # noqa
        return {"slides": 0, "error": str(e)}
    return {"slides": len(p.slides)}


def retrieval_items(path, issues):
    """Multiple-choice questions from a Level 2 retrieval deck. These decks have no answer slides,
    so answers are left empty (answer.kind 'none') unless authored later."""
    p = Presentation(str(path))
    items = []
    for i, s in enumerate(p.slides, 1):
        title, texts, table_opts, alts = "", [], None, []
        for sh in s.shapes:
            if sh.is_placeholder and sh.has_text_frame and not title:
                title = tidy(sh.text_frame.text)
                continue
            alt = (sh._element.xpath(".//p:cNvPr/@descr") or [""])[0]
            if sh.has_table:
                rows = [[tidy(c.text) for c in r.cells] for r in sh.table.rows]
                letters = [r for r in rows if all(re.fullmatch(r"[A-D]", c) for c in r if c)]
                if any("multiple choice" in alt.lower() for _ in [0]) or letters:
                    opts = re.findall(r"^\s*([A-D])\s*:\s*(.+)$", alt, re.M)
                    if not opts:
                        vals = rows[0] if rows and rows[0] != letters[0] else []
                        opts = list(zip("ABCD", vals))
                    table_opts = [{"id": k, "text": tidy(v)} for k, v in opts]
                continue
            if sh.has_text_frame and tidy(sh.text_frame.text):
                texts.append(tidy(sh.text_frame.text))
            elif alt:
                alts.append(tidy(alt))
        note_ans = None
        if s.has_notes_slide and s.notes_slide.notes_text_frame is not None:
            nm = re.match(r"^\s*(?:Answers?\s*:?\s*)?([A-D](?:\s*(?:,|and|&|/)\s*[A-D])*)(?![A-Za-z])", s.notes_slide.notes_text_frame.text)
            if nm:
                note_ans = sorted(set(re.findall(r"[A-D]", nm.group(1))))
        if note_ans and not table_opts:
            table_opts = [{"id": k, "text": ""} for k in "ABCD"]
        if table_opts:
            prompt = title or (texts.pop(0) if texts else "")
            items.append({
                "id": f"R{i:02d}",
                "type": "multiple_choice",
                "prompt": prompt or None,
                "needs_slide_image": (not prompt) or any(not o["text"] or len(o["text"]) > 40 for o in table_opts) or bool(alts),
                "detail": " ".join(texts),
                "image_alt": alts,
                "options": table_opts,
                "answer": {"canonical": None, "kind": "choice"},
                "source": "slide-text",
                "slide": i,
                "needs_answer": True,
                "checked": False,
            })
            if note_ans:
                items[-1].update(answer={"canonical": note_ans[0] if len(note_ans) == 1 else note_ans, "kind": "choice"},
                                 answer_source="department", needs_answer=False, checked=True)
    return items


# ---------------------------------------------------------------- overview
def parse_overview(pdf):
    with pdfplumber.open(pdf) as p:
        text = "\n".join((pg.extract_text() or "") for pg in p.pages)
        tables = [t for pg in p.pages for t in pg.extract_tables()]
    codes = {}
    for m in re.finditer(r"(VC2M[0-9]+A?[A-Z]{1,2}[0-9]{2})\s+(.+?)(?=\s+VC2M|\n[A-Z][a-z]+\n|\Z)", text, re.S):
        codes[m.group(1)] = tidy(m.group(2))
    # strand header lines inside the content-description table
    strand_for = {}
    cur = None
    for line in text.splitlines():
        t = tidy(line)
        for s in STRANDS:
            if t.startswith(s):
                cur = s
        for c in CODE_RE.findall(t):
            strand_for[c] = cur
    title_m = re.search(r"Levels?\s*[\d–\-\s]+:\s*(.+)", text)
    head = text.split("Strand")[0]
    nums = [int(n) for n in re.findall(r"(?m)^(\d{1,2})\s", head) if int(n) <= 30]
    assessed = [int(n) for n in re.findall(r"(?m)^(\d{1,2})\s.*✓", head)]
    has_assess_col = "Assessment" in head
    return {
        "text": text,
        "title": tidy(title_m.group(1)) if title_m else None,
        "levels": parse_levels(text[:200]),
        "lesson_count": max(nums) if nums else None,
        "codes": codes,
        "strand_for": strand_for,
        "assessed": assessed,
        "has_assessment_column": has_assess_col,
        "summative_row": "Summative assessment" in head,
    }


# ---------------------------------------------------------------- summative
def parse_summative(md):
    secs = sections(md)
    return {
        "title": tidy((re.search(r"^#\s+(.*)$", md, re.M) or [None, ""])[1]),
        "achievement_standard": tidy(find_sec(secs, "achievement standard")),
        "task_summary_md": strip_images(find_sec(secs, "task summary", "assessment task", "task description")),
        "look_fors": bullets(find_sec(secs, "look for", "success criteria", "assessment criteria"))[:20],
    }


# ---------------------------------------------------------------- main
def classify(rel):
    name = rel.split("/")[-1]
    low = name.lower()
    if low.endswith(".xlsx"):
        return "observation_record (skipped)"
    if "overview" in low and low.endswith(".pdf"):
        return "overview"
    if "retrieval" in low and low.endswith(".pptx"):
        return "retrieval"
    if name.startswith("KeyResource"):
        return "pack_extra"
    if re.match(r"(?i)Lesson\s?_?\d+.*\.docx$", name):
        return "lesson_plan"
    if low.startswith("summative") and low.endswith(".docx"):
        return "summative"
    if low.startswith("summative") and low.endswith(".pptx"):
        return "summative_resource"
    if re.match(r"Resource\d", name) and low.endswith(".pptx"):
        return "resource"
    if re.match(r"Maths_L\d+_SM\d+_LP\d+_SR\d+\.pptx", name):
        return "resource"
    return "unknown"


def main():
    pack = pathlib.Path(sys.argv[1]).resolve()
    out_dir = pathlib.Path(sys.argv[2]); out_dir.mkdir(parents=True, exist_ok=True)
    extracted_at = sys.argv[sys.argv.index("--extracted-at") + 1] if "--extracted-at" in sys.argv else datetime.date.today().isoformat()
    raw, mdd = pack / "raw", pack / "md"
    zip_name = pack.name + ".zip"
    issues = []

    # 2. inventory
    files = sorted(str(f.relative_to(raw)) for f in raw.rglob("*") if f.is_file())
    roles = {f: classify(f) for f in files}
    for f, r in roles.items():
        if r == "unknown":
            issues.append(f"Unrecognised file: {f}")
    # duplicates of pack-level files inside a lesson folder
    base = {}
    for f in files:
        base.setdefault(pathlib.Path(f).name, []).append(f)
    for n, fs in base.items():
        if len(fs) > 1 and not n.startswith("Resource"):
            issues.append(f"Same file appears {len(fs)} times: {', '.join(fs)}")

    # 3. overview
    ov_files = [f for f, r in roles.items() if r == "overview" and "/" not in f] or [f for f, r in roles.items() if r == "overview"]
    ov = parse_overview(raw / ov_files[0]) if ov_files else None
    if not ov:
        issues.append("No sequence overview PDF")

    # 4. lessons
    lessons, summative = [], None
    for f in files:
        if roles[f] == "lesson_plan":
            md = (mdd / (f.replace("/", "__") + ".md")).read_text()
            les = parse_lesson(md, f, pack.name, issues)
            les["_folder"] = f.split("/")[0]
            if les["n"] is None:
                fm = re.match(r"LP(\d+)", les["_folder"]) or re.search(r"(?i)lesson\s?_?(\d+)", pathlib.Path(f).name)
                if fm:
                    les["n"] = int(fm.group(1))
                    issues.append(f"LP{les['n']:02d}: lesson number missing from the plan; taken from the folder name")
            les["_docx"] = f
            lessons.append(les)
        elif roles[f] == "summative":
            md = (mdd / (f.replace("/", "__") + ".md")).read_text()
            summative = parse_summative(md)
            summative["_docx"] = f
    lessons.sort(key=lambda l: (l["n"] or 99))

    # identity, built from the contents (guide §1.2)
    first = lessons[0]
    seq_title = (ov or {}).get("title") or first["_sequence_title"]
    seq_title = re.sub(r"\s*\(.*$", "", seq_title).strip()
    asmd = any("_M_ASMD" in l["_docx"] for l in lessons)
    # Foundation packs: 'LF_Seq05…' (Foundation) and 'LFoundation-Level-B_Seq01…' (Foundation Levels A–D)
    fm = re.match(r"LFoundation-Level-([A-D])", pack.name)
    sublevel = fm.group(1) if fm else ("F" if re.match(r"LF_", pack.name) else None)
    pack_level = 0 if sublevel else int(re.match(r"L(\d+)", pack.name).group(1))
    if sublevel:
        for les in lessons:
            les["levels"] = [0, 0]
    seq_no = int(re.search(r"Seq(\d+)", pack.name).group(1))
    name_code = re.search(r"_M_L(\d+)_S(\d+)", " ".join(files))
    ov_name = ov_files[0] if ov_files else ""
    ov_code = (re.search(r"_(L\d+S\d+)_", ov_name) or re.search(r"L(\d+)_S(\d+)", ov_name))
    overview_code = ov_code.group(0).strip("_") if ov_code else None
    if asmd:
        seq_id = f"M-ASMD-{slugify(seq_title)}"
        topic_code = "ASMD"
    else:
        s_num = int(name_code.group(2)) if name_code else seq_no
        if name_code and s_num != seq_no:
            issues.append(f"Zip says Seq{seq_no:02d} but file codes say S{s_num}")
        if sublevel:
            s_num = seq_no
        seq_id = f"M-L{('F' + sublevel) if sublevel and sublevel != 'F' else ('F' if sublevel else f'{pack_level:02d}')}-S{s_num:02d}-{slugify(seq_title)}"
        topic_code = None

    # practice, worked-example placeholders, resources
    resources = {}
    for f in files:
        if roles[f] in ("resource",):
            resources.setdefault(f.split("/")[0], []).append(f)
    for les in lessons:
        folder = les["_folder"]
        # slide checks (check 5)
        main_res = sorted(r for r in resources.get(folder, []) if pathlib.Path(r).name.startswith("Resource1"))
        n_slides = pptx_info(raw / main_res[0])["slides"] if main_res else 0
        les["_slide_count"] = n_slides
        les["practice"] = lesson_practice(les, issues)
        les["needs_answers"] = len(les["practice"]) < 3
        les["worked_examples"] = []
        les["needs_adult"] = True  # Level 2 and below: 'Do this with a grown-up'
        les["objective_child"] = None
        les["success_criteria_child"] = None
        sid = seq_id
        les["builds_on"] = [f"{sid}/LP{les['n'] - 1:02d}"] if les["n"] and les["n"] > 1 else []
        les["leads_to"] = [f"{sid}/LP{les['n'] + 1:02d}"] if les["n"] and les["of"] and les["n"] < les["of"] else []
        ids = [m["resource_id"] for m in les["materials"]["teacher"] + les["materials"]["student"] if isinstance(m, dict)]
        sr1 = [i for i in ids if i.endswith("SR1")]
        les["slides_url"] = f"https://arc.educationapps.vic.gov.au/learning/resource/alias/{sr1[0]}" if sr1 else None
        les["assessed"] = bool(ov and les["n"] in ov["assessed"]) if ov and ov["has_assessment_column"] else None

    # retrieval
    retrieval = []
    for f, r in roles.items():
        if r == "retrieval" and "/" not in f:
            retrieval = retrieval_items(raw / f, issues)
    # references (pdf extras only; pptx extras recorded)
    references, activities = [], []
    for f, r in roles.items():
        if r == "pack_extra":
            references.append({"label": tidy(re.sub(r"KeyResource\d+_|_M_L\d+_S\d+|_L\d+_S\d+|\.\w+$", "", pathlib.Path(f).name).replace("_", " ")), "file": f, "type": pathlib.Path(f).suffix[1:]})

    # dates and copyright
    mods, years = [], set()
    for f in files:
        if f.endswith((".docx", ".pptx")):
            z = zipfile.ZipFile(raw / f)
            x = z.read("docProps/core.xml").decode() if "docProps/core.xml" in z.namelist() else ""
            m = re.search(r"<dcterms:modified[^>]*>([^<]+)", x)
            if m:
                mods.append(m.group(1)[:10])
            if f.endswith(".docx"):
                for n in z.namelist():
                    if re.match(r"word/(footer|header)\d*\.xml", n) or n == "word/document.xml":
                        for y in re.findall(r"©[^<]{0,6}(?:<[^>]+>)*[^©]{0,80}?(20\d\d)", z.read(n).decode()):
                            years.add(int(y))
                        t = re.sub(r"<[^>]+>", "", z.read(n).decode())
                        if re.search(r"not (be )?(for )?re-?used|all rights reserved", t, re.I):
                            issues.append(f"{f}: contains a re-use restriction phrase (check 13)")
    year = max(years) if years else None
    if len(years) > 1:
        issues.append(f"Copyright years differ across files: {sorted(years)}")

    # curriculum
    curriculum = []
    all_codes = sorted({c for l in lessons for c in l["codes"]} | set((ov or {}).get("codes", {}).keys()))
    for c in all_codes:
        curriculum.append({"code": c, "level": code_level(c), "strand": (ov or {}).get("strand_for", {}).get(c) or strand_of(c),
                           "text": (ov or {}).get("codes", {}).get(c) or code_text_from_lessons(c, lessons)})

    from collections import Counter
    code_strands = Counter(strand_of(c) for l in lessons for c in l["codes"])
    doc_strands = [s for s in STRANDS if any(s in (l["_strand"] or "") for l in lessons)]
    strand_names = [s for s, _ in code_strands.most_common()] or doc_strands or ["Number"]
    for s_ in doc_strands:
        if s_ not in strand_names:
            strand_names.append(s_)
    # Primary strand where the codes split evenly: chosen by hand (drives colour only)
    PRIMARY = {"introducing-fractions": "Number", "directions-turns-and-pathways": "Space",
               "time-and-statistics": "Measurement", "measurement": "Measurement"}
    p_ = PRIMARY.get(slugify(seq_title))
    if p_:
        strand_names = [p_] + [x for x in strand_names if x != p_]
    span = [min(l["levels"][0] for l in lessons if l["levels"]), max(l["levels"][1] for l in lessons if l["levels"])]

    from collections import Counter
    dup = {n for n, k in Counter(l["n"] for l in lessons).items() if k > 1}
    for l in lessons:
        fm = re.match(r"LP(\d+)", l["_folder"])
        if l["n"] in dup and fm and int(fm.group(1)) != l["n"]:
            issues.append(f"LP{int(fm.group(1)):02d}: the plan says 'Lesson {l['n']}', which another plan also uses; took {int(fm.group(1))} from the folder name")
            l["n"] = int(fm.group(1))
    lessons.sort(key=lambda l: l["n"] or 0)
    # ---------------- checks (§4)
    n_lessons = len(lessons)
    ofs = {l["of"] for l in lessons}
    if ov and ov["lesson_count"] and ov["lesson_count"] != n_lessons:
        issues.append(f"Check 1: {n_lessons} lesson plans but overview lists {ov['lesson_count']}")
    if len(ofs) != 1 or (ofs and list(ofs)[0] != n_lessons):
        issues.append(f"Check 1: 'Lesson X of Y' totals {sorted(o for o in ofs if o)} vs {n_lessons} lesson plans")
    nums = [l["n"] for l in lessons]
    if nums != list(range(1, n_lessons + 1)):
        issues.append(f"Check 1: lesson numbers are {nums}")
    if ov:
        ov_words = set(re.findall(r"[a-z0-9]+", ov["text"].lower().replace("’", "'")))
        for l in lessons:
            words = re.findall(r"[a-z0-9]+", l["objective"].lower().replace("$", "").replace("’", "'"))
            cover = sum(w in ov_words for w in words) / max(1, len(words))
            if words and cover < 0.85:
                issues.append(f"Check 2: LP{l['n']:02d} objective differs from overview: '{l['objective'][:90]}'")
            folder_n = int(re.match(r"LP(\d+)", l["_folder"]).group(1))
            if folder_n != l["n"]:
                issues.append(f"LP folder {l['_folder']} holds 'Lesson {l['n']}'")
        for l in lessons:
            for c in l["codes"]:
                if c not in ov["codes"]:
                    issues.append(f"Check 3: LP{l['n']:02d} code {c} is not in the overview table")
    for l in lessons:
        tag = f"LP{l['n']:02d}"
        if len(l["stages"]) != 5:
            issues.append(f"Check 4: {tag} has {len(l['stages'])} stages")
        mins = [s["mins"] for s in l["stages"]]
        if None in mins:
            issues.append(f"Check 4: {tag} has stages without minutes")
        elif not 45 <= sum(mins) <= 75:
            issues.append(f"Check 4: {tag} stage minutes add up to {sum(mins)}")
        for s in l["stages"]:
            bad = [n for n in s["slides"] if l["_slide_count"] and n > l["_slide_count"]]
            if bad:
                issues.append(f"Check 5: {tag} stage {s['n']} refers to slide(s) {bad}; its main deck has {l['_slide_count']} slides")
        if l["needs_answers"]:
            issues.append(f"Check 6: {tag} has {len(l['practice'])} department practice items with answers (needs_answers)")
        if not l["objective"]:
            issues.append(f"{tag}: no learning objective found")
        if not l["success_criteria"]:
            issues.append(f"{tag}: no success criteria found")
        if not l["levels"]:
            issues.append(f"{tag}: no level found")
    if year is None:
        issues.append("Check 13: no copyright line found")
    if retrieval:
        issues.append(f"Retrieval deck: {len(retrieval)} multiple-choice questions, none with answer slides (answers to be written and checked)")

    seq = {
        "id": seq_id,
        "source": {
            "zip": zip_name,
            "overview_file": ov_files[0] if ov_files else None,
            "overview_code": overview_code,
            "topic_code": topic_code,
            "extracted_at": extracted_at,
            "source_modified": max(mods) if mods else None,
            "source_year": year,
            "copyright": f"© State of Victoria (Department of Education) {year}" if year else None,
            "licence": "CC BY",
        },
        "mode": "independent",
        "subject": "Mathematics",
        "strand": strand_names[0],
        "strands": strand_names,
        "title": seq_title,
        "pack_level": pack_level,
        "level_tab": sublevel or str(pack_level),
        "level_span": span,
        "cross_level": asmd,
        "curriculum": curriculum,
        "lessons": [{k: v for k, v in l.items() if not k.startswith("_")} | {"stages": [{k: v for k, v in s.items() if not k.startswith("_")} for s in l["stages"]]} for l in lessons],
        "retrieval": retrieval,
        "summative": {k: v for k, v in summative.items() if not k.startswith("_")} if summative else None,
        "activities": activities,
        "references": references,
        "inventory": {f: roles[f] for f in files},
        "issues": issues,
    }
    (out_dir / f"{seq_id}.json").write_text(json.dumps(seq, ensure_ascii=False, indent=1))
    n_items = sum(len(l["practice"]) for l in lessons)
    bad = sum(1 for l in lessons for p in l["practice"] if p.get("answer_check"))
    print(f"{seq_id}: {n_lessons} lessons, {n_items} practice ({bad} fail calc), {len(retrieval)} retrieval, {len(issues)} issues")


def strand_of(code):
    m = re.match(r"VC2M\d+A?([A-Z]{1,2})\d\d", code)
    return {"N": "Number", "A": "Algebra", "M": "Measurement", "SP": "Space", "ST": "Statistics", "P": "Probability"}.get(m.group(1) if m else "", "Number")


def code_text_from_lessons(code, lessons):
    for l in lessons:
        m = re.search(r"^\s*\*\s+(.*?)\s*\(" + code + r"\)", l["_md"], re.M)
        if m:
            return tidy(m.group(1))
    return None


if __name__ == "__main__":
    main()
