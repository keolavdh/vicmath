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
