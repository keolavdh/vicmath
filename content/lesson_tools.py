# On-screen materials for child mode. Each entry adds a 'Try it on screen' screen to that lesson.
# fold: paper shapes to fold/split into equal parts and colour (stands in for paper squares, strips and circles).
HALVES = dict(tool="fold", parts=[2], uneven=True)
HQE = dict(tool="fold", parts=[2, 4, 8])
MANY = dict(tool="fold", parts=[2, 3, 4, 5, 6, 8, 10])
MANY12 = dict(tool="fold", parts=[2, 3, 4, 5, 6, 8, 10, 12])
TOOLS = {
    "M-L02-S04-introducing-fractions": {1: HALVES, 2: HQE, 4: dict(HQE, shapes=["strip", "rectangle"]), 5: HQE, 8: HQE},
    "M-L03-S04-exploring-fractions": {1: MANY, 2: MANY, 3: MANY, 4: dict(MANY, shapes=["strip"])},
    "M-L04-S03-understanding-fractions": {1: MANY12, 2: MANY12, 3: MANY12},
}


import re as _re
_EARLY = {"A", "B", "C", "D", "F", "1", "2", "3"}


def tools_for(seq, les):
    """All on-screen tools for a lesson: the hand-picked fold tool, plus counters/frames wherever the
    lesson's materials use them (Foundation to Level 3)."""
    out = []
    if TOOLS.get(seq["id"], {}).get(les["n"]):
        out.append(TOOLS[seq["id"]][les["n"]])
    tab = str(seq.get("level_tab") or seq["pack_level"])
    import json as _json
    alltext = _json.dumps([les.get("materials"), les.get("stages"), les.get("overview")], ensure_ascii=False)
    if _re.search(r"fraction wall", alltext, _re.I):
        dens = {int(d) for d in _re.findall(r"\$\d+\s*/\s*(\d+)\$", alltext)}
        rows = [1, 2, 4, 8] if dens and dens <= {1, 2, 4, 8} else [1, 2, 3, 4, 5, 6] + ([7] if 7 in dens else []) + [8, 9, 10, 12]
        out.append(dict(tool="wall", rows=rows, start=2 / 3 if 3 in rows else 1 / 2))
    out += kit_for(seq, les, tab, alltext)
    if tab not in _EARLY or seq.get("cross_level"):
        return out
    import json
    mats = json.dumps(les.get("materials", {}), ensure_ascii=False).lower()
    head = f"{les.get('title', '')} {les.get('objective', '')}".lower()
    has_counters = bool(_re.search(r"counter|unifix|connecting cube|cubes", mats))
    frames = []
    if _re.search(r"twenty[- ]frame|20[- ]frame|double ten", mats): frames.append("twenty")
    if _re.search(r"\bten[- ]frame|\b10[- ]frame", mats): frames.append("ten")
    if _re.search(r"\bfive[- ]frame|\b5[- ]frame", mats): frames.append("five")
    number = seq.get("strand") == "Number"
    if _re.search(r"length|height|position|mass|measur|time|sequencing|pattern", head):
        return out  # measuring, position and pattern lessons use cubes as units or pieces
    if not frames and not number:
        return out  # cubes and counters used as measuring units or pattern pieces: frames would not help
    if _re.search(r"halves|quarters|eighths|fractions? of a collection|repeating fractions", head) and not out:
        out.append(dict(tool="counters", mode="share", total=16, groups=2, maxGroups=8))
    elif _re.search(r"shar|equal group|fair|divid", head) and has_counters and not out:
        out.append(dict(tool="counters", mode="share", total=12 if tab not in {"A", "B", "C"} else 6, groups=2, maxGroups=2 if tab in {"A", "B", "C"} else 5))
    elif frames or has_counters:
        order = [f for f in ("five", "ten", "twenty") if f in frames] or (["five", "ten"] if tab in {"A", "B", "C"} else ["ten", "twenty"])
        out.append(dict(tool="counters", mode="frame", frames=order))
    return out


# ---- maths kit: number line, dice, base-10 blocks, arrays, bar models, spinners, money (all levels) ----
_KIT = [
    ("numberline", r"number line"),
    ("dice", r"\bdice\b|\bdie\b"),
    ("base10", r"\bMAB\b|base[- ]10 block|base[- ]ten block|base[- ]10 material|base[- ]ten material"),
    ("array", r"\barrays?\b"),
    ("bar", r"bar model"),
    ("spinner", r"spinner"),
    ("money", r"\bcoins\b|notes and coins|play money|toy money|plastic money|pretend money"),
]


def _lv(tab):
    return 0 if tab in {"A", "B", "C", "D", "F"} else int(tab) if str(tab).isdigit() else 4


def kit_for(seq, les, tab, text):
    lv = 3 if seq.get("cross_level") else _lv(tab)
    head = f"{les.get('title', '')} {les.get('objective', '')}".lower()
    out = []
    for tool, pat in _KIT:
        if not _re.search(pat, text, _re.I):
            continue
        if tool == "numberline":
            if _re.search(r"fraction", head):
                dens = [int(d) for d in _re.findall(r"\$\d+\s*/\s*(\d+)\$", text) if 1 < int(d) <= 12]
                den = max(set(dens), key=dens.count) if dens else 4
                out.append(dict(tool=tool, den=den, max=1 if lv <= 3 else 2))
            elif _re.search(r"decimal|tenths|hundredths", head):
                out.append(dict(tool=tool, ranges=["dec", "dec2"]))
            elif _re.search(r"integer|negative", head):
                out.append(dict(tool=tool, ranges=["-10-10"]))
            else:
                out.append(dict(tool=tool, ranges=[["0-10", "0-20"], ["0-20", "0-100"], ["0-100", "0-20"], ["0-100", "0-20"]][lv] if lv <= 3 else ["0-100", "0-1000"]))
        elif tool == "dice":
            sides = 10 if _re.search(r"10[- ]sided|ten[- ]sided|0[–-]9 dice", text, _re.I) else 12 if _re.search(r"12[- ]sided", text, _re.I) else 6
            count = 3 if _re.search(r"three dice|3 dice", text, _re.I) else 2 if _re.search(r"two (?:\d+[- ]sided )?dice|2 dice|pair of dice|x2 .*dice|dice \(2\)", text, _re.I) else 1
            out.append(dict(tool=tool, sides=sides, count=count))
        elif tool == "base10":
            cols = ["tens", "ones"] if lv <= 1 else ["hundreds", "tens", "ones"] if lv <= 3 else ["thousands", "hundreds", "tens", "ones"]
            out.append(dict(tool=tool, cols=cols))
        elif tool == "array":
            out.append(dict(tool=tool, max=10 if lv <= 3 else 12, rows=2 if lv <= 1 else 3, cols=5 if lv <= 1 else 4))
        elif tool == "bar":
            out.append(dict(tool=tool, mode="compare" if _re.search(r"compar|difference|more than|less than", head) else "part", max=100 if lv <= 3 else 1000))
        elif tool == "spinner":
            out.append(dict(tool=tool, sections=4))
        elif tool == "money":
            if lv > 6:
                continue
            out.append(dict(tool=tool, notes=lv >= 2))
        if len(out) >= 3:
            break
    return out
