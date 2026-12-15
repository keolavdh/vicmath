"""Child-facing versions of the lesson-plan steps ("stages").

VicMath is used by a child working alone; a grown-up checks the work afterwards. The department's stage text is
written for a teacher, so in child mode each stage is shown as short "you" instructions instead:

* things the plan asks students to do ("Ask students to draw a flowchart...") become "Draw a flowchart...";
* questions the plan tells the teacher to ask become questions to the child;
* anything that only makes sense for a teacher or a class (pair-share, displaying slides, circulating) is left out;
* if nothing is left, a plain instruction for that kind of step is used.

What the teacher is told to look for ("Observe if students: ...") goes to the grown-up's Progress review.
The department's own text is untouched and still shown in grown-up mode.
"""
import re

KIND_LABEL = {"warm_up": "Warm up", "introduce": "Learn", "guided": "Try it", "independent": "On your own",
              "exit_ticket": "Show what you know", "consolidate": "Think back"}

FALLBACK = {
    "warm_up": "Get your brain ready. Think about what you already know about {topic}.",
    "introduce": "Look carefully at the examples coming up. They show you how to do it.",
    "guided": "Have a go, one step at a time. Use the things on screen if they help.",
    "independent": "Your turn. Answer the questions coming up on your own.",
    "exit_ticket": "Show what you have learned in the questions at the end.",
    "consolidate": "Think back. What did you learn today? You'll tick the 'I can' list at the end.",
}

# words that mean the step needs a class, a partner, a teacher or a printed resource
NOT_ALONE = re.compile(r"\b(partners?|pairs?|pair-share|groups?|class|classmates?|peers?|non-volunteers?|volunteers?|chorally|choral|each other|"
                       r"one another|teacher|turn and talk|think-pair|table|whole-class|neighbour|someone|everyone|students?|they've|"
                       r"resource|slides?|worksheets?|handout|projector|mat\b|cards?|envelope|sticky|exit ticket|hands up|signal|"
                       r"thumbs?|hold up|show me|circulate|record sheet|answer sheet|workbook page|tangram|lolly|popsicle|counters on|"
                       r"go back to|return to|swap|sit|stand|line up|walk|around the room|outside|playground|bring)\b", re.I)
# points at something on a slide, sheet or board that the child can't see
NEEDS_PRINT = re.compile(r"\bth(?:at|is|ese|ose) (?:box|boxes|shape|shapes|one|ones|picture|model)\b|\bPart [A-Z]\b|\bthe (?:task|activity|questions?|problems?|following|examples?|answers?)\b|\bthis (?:task|question|problem)\b|"
                         r"alongside|hold (?:them|it|up)|displayed|provided|on the board|on screen|the (?:table|graph|chart|data|picture|image|diagram|text|story|book|video)\b|"
                         r"\bcomplete (?:it|the ticket|them)\b|\bticket\b|self-assess|prompted|discussed|\bdisplay\b|show (?:your|the) whiteboards?|copies|copy of|\bafter (?:you|each)\b|"
                         r"as you are|apply your|you support|\bmodel(?:led|ling)?\b|demonstrat|\bexplore\b|\bconsider\b|\bcontrast\b|in the lesson|\bwhen asked\b|"
                         r"\bthe solutions?\b|\bmark your own\b|\bcorrect your\b|\bresponse\b|\breflect\b|\bthis (?:lesson|sequence)\b|\bsuccess criteria\b|\blearning intention\b", re.I)
TAIL = re.compile(r",?\s+(?:and|then)\s+(?:signal|share|pair|discuss|tell|show|explain to|compare (?:with|their)|check with|hold up|swap).*$", re.I)
ACTION = re.compile(r"\b(?:ask|have|invite|instruct|encourage|tell|challenge|direct|prompt|get|allow|support)s?\s+(?:the\s+)?students\s+to\s+([^.;:?!]+)", re.I)
STUDENTS_DO = re.compile(r"(?:^|\.\s+)Students\s+(?:will\s+|should\s+|can\s+)?([a-z]+)\s+([^.;:?!]+)")
QUOTE = re.compile(r"[‘“\"']([^’”\"']{10,170}?[?.!])[’”\"']")
CHECK_HEAD = re.compile(r"(?:Observe|Look for|Note|Notice|Listen for|Check)\s+(?:if|whether|that|how|for)?\s*(?:students?|they)\b[^:]*:\s*((?:\s*\*\s*[^*]+)+)", re.I)
CHECK_LINE = re.compile(r"(?:Observe|Look for|Note|Notice|Listen for)\s+(?:if|whether|that)\s+(?:students?|they)\s+([^.:]{8,160})\.", re.I)


def clean(md):
    t = re.sub(r"!\[[^\]]*\]\([^)]*\)", "", md or "")
    t = re.sub(r"\[image:[^\]]*\]", "", t)
    t = re.sub(r"\[([^\]]*)\]\([^)]*\)", r"\1", t)
    t = t.replace("**", "").replace("\\_", "_")
    t = re.sub(r"\((?:Key|Supporting) resource[^)]*\)", "", t, flags=re.I)
    t = re.sub(r"\s*\*\s+", " * ", t)
    return re.sub(r"[ \t]+", " ", t)


def you(s):
    s = re.sub(r"\bthemselves\b", "yourself", s)
    s = re.sub(r"\btheir own\b", "your own", s)
    s = re.sub(r"\btheir\b", "your", s)
    s = re.sub(r"\bthey are\b", "you are", s)
    s = re.sub(r"\bthey have\b", "you have", s)
    s = re.sub(r"\bthey\b", "you", s)
    s = re.sub(r"\b(?:in|on|into) your (?:maths )?(?:work)?books?\b", "on paper or on the whiteboard", s, flags=re.I)
    s = re.sub(r"\b(?:on|using) (?:your |a )?mini[- ]whiteboards?\b", "on the whiteboard", s, flags=re.I)
    s = re.sub(r"\bmini[- ]whiteboards?\b", "whiteboard", s, flags=re.I)
    s = re.sub(r"\bindependently\b", "on your own", s, flags=re.I)
    s = re.sub(r"\byour (?:mini )?(?:white)?boards\b", "the whiteboard", s, flags=re.I)
    s = re.sub(r"\byour (?:white)?board\b", "the whiteboard", s, flags=re.I)
    s = re.sub(r"\bthe whiteboards\b", "the whiteboard", s, flags=re.I)
    s = re.sub(r"\byour fraction walls\b", "the fraction wall", s, flags=re.I)
    s = re.sub(r"\s*\((?!\$)[^()$]{1,28}\)", "", s)
    s = re.sub(r"\s*\(\s*\$[^$]{1,15}\$\s*\)", "", s)   # the plan's expected answers, e.g. "(6)" or "(halves)", would give it away
    return s


def sentence(s):
    s = re.sub(r"\s+", " ", s.replace("*", "")).replace(" and to ", " and ").strip(" ,;-–")
    if not s:
        return ""
    s = s[0].upper() + s[1:]
    return s if s[-1] in ".?!" else s + "."


def child_lines(body, kind, topic):
    t = clean(body)
    lines = []

    def add(s):
        s = sentence(s)
        if 12 <= len(s) <= 180 and s.count("$") % 2 == 0 and s.lower() not in {x.lower() for x in lines}:
            lines.append(s)

    for m in ACTION.finditer(t):
        c = TAIL.sub("", m.group(1)).strip()
        if NOT_ALONE.search(c) or NEEDS_PRINT.search(c) or len(c.split()) < 3:
            continue
        add(you(c))
    for m in STUDENTS_DO.finditer(t):
        verb, rest = m.group(1), m.group(2)
        if not verb.endswith("s") or verb in {"is", "was", "has", "does"} or NOT_ALONE.search(rest) or NEEDS_PRINT.search(rest):
            continue
        add(you(f"{verb[:-1] if not verb.endswith('ss') else verb} {rest}"))
    for q in QUOTE.findall(t):
        q = q.strip().replace("*", "")
        if not q[:1].isupper() or re.search(r"\bAsk,|\bSay,", q):
            continue
        words = q.split()
        if len(words) < 3 or re.search(r"\b(my|our|we|us|I|I'm|I've|this|these|that one|here)\b", q) or NOT_ALONE.search(q) or NEEDS_PRINT.search(q):
            continue
        if "_" in q:
            add("Finish this: " + q)
        elif q.endswith("?"):
            add("Think: " + q)
    return lines[:4]


def grownup_checks(stages):
    out = []
    for st in stages:
        t = clean(st.get("body_md", ""))
        for m in CHECK_HEAD.finditer(t):
            for b in re.split(r"\s*\*\s*", m.group(1)):
                b = b.strip(" .;")
                if 6 <= len(b) <= 160:
                    out.append(b[0].upper() + b[1:])
        for m in CHECK_LINE.finditer(t):
            out.append(sentence(m.group(1)))
    seen, res = set(), []
    for x in out:
        x = re.sub(r"\bstudents?\b", "your child", x)
        if x.lower() not in seen and x.count("$") % 2 == 0:
            seen.add(x.lower())
            res.append(x)
    return res[:8]


MATERIAL_WORDS = {"wall": r"fraction wall", "numberline": r"number line", "dice": r"\bdice\b|\bdie\b", "base10": r"MAB|base[- ]10|base[- ]ten",
                  "array": r"\barrays?\b", "bar": r"bar model", "spinner": r"spinner", "money": r"coins|money",
                  "counters": r"counters?|ten[- ]frame|five[- ]frame|twenty[- ]frame|cubes", "fold": r"paper|fold|shape"}


def add_child_stages(les):
    topic = les.get("title", "this")
    tools = [t["tool"] for t in les.get("tools", [])]
    for st in les.get("stages", []):
        body = st.get("body_md", "")
        uses = [k for k in tools if re.search(MATERIAL_WORDS.get(k, r"$^"), body, re.I)]
        st["child"] = {
            "label": KIND_LABEL.get(st.get("kind"), "Try it"),
            "name": (st.get("name") or "").split(":", 1)[1].strip() if ":" in (st.get("name") or "") else "",
            "lines": child_lines(body, st.get("kind"), topic),   # empty: nothing a child could do alone
            "uses": uses,
            "board": bool(re.search(r"whiteboard|workbook|write|record|draw", body, re.I)),
        }
    les["child_fallback"] = {k: v.format(topic=topic.lower()) for k, v in FALLBACK.items() if k in {"guided", "independent"}}
    checks = grownup_checks(les.get("stages", []))
    if checks:
        les["grownup_checks"] = checks
