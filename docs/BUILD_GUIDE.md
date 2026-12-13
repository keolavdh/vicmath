# Maths Sequence App: Build Guide

How to turn the Department of Education's mathematics sequence packs (151 packs, Foundation to Level 10, about 4.6 GB) into one lesson app with a consistent layout and look.

This guide is based on three sample packs that cover the full range:

| Pack | Zip | Size | Lessons | Strand |
|---|---|---|---|---|
| Foundation Level A, Sequence 1: Number names | `LFoundation-Level-A_Seq01_Number_names_1.zip` | 28 MB | 5 + summative assessment | Number |
| Level 2, Sequence 4: Division | `L02_Seq04_Division_sequence.zip` | 46 MB | 8 | Number |
| Level 10, Sequence 10: Applying algorithms | `L10A_Seq10_Applying_algorithms.zip` | 17 MB | 6 + summative assessment | Algebra, Space |

All three use the same lesson-plan skeleton, so one extractor will work. But each pack type has its own quirks (§1.6), and Foundation Level A changes what the app can do for those learners (§1.7).

### Decisions so far

| Topic | Decision |
|---|---|
| Licence | The department's terms make its content available under a **Creative Commons Attribution** licence unless stated otherwise. Re-use is allowed with attribution (§8.1) |
| Audience | **Children**, on the open web |
| Personal data | **None collected.** No accounts, no sign-in, no analytics that identify anyone |
| Saving progress | **Optional, on this device only**, switched on by a parent or adult. No syncing for now |
| Marking | Only the **final answer** is checked. Working out is never read or assessed |
| Purpose | A supplement to classroom teaching, not a replacement |
| Supervision | Children use it **with an adult nearby**, especially at the younger levels. Child mode uses simpler wording and tells the child when to ask a grown-up (§7.7) |
| Foundation Levels A–D | **Included**, in the "Do it together" layout (§7.9) |
| Hosting | **GitHub Pages**: a static site, no server (§6.5) |
| Slides | **Not included.** Worked examples replace them; the department's slides are linked from grown-up mode only |
| Source dates | Every sequence records the department's date and `extracted_at` (§3.1) |
| Links between sequences | **Yes**: each lesson lists the lessons it builds on and leads to (§3.5) |
| Extra practice | **Yes**: generated problems, labelled as not from the department (§3.6) |
| Code (Level 10) | **Runs in the browser** with Pyodide, hosted on the site (§3.3) |
| First release | **Level 2**, trialled at home with a Level 2 student (§5.1) |

---

## Contents

1. [What a sequence pack contains](#1-what-a-sequence-pack-contains)
2. [Extraction pipeline](#2-extraction-pipeline)
3. [The data model](#3-the-data-model)
4. [Quality checks for each pack](#4-quality-checks-for-each-pack)
5. [Working one level at a time](#5-working-one-level-at-a-time)
6. [App structure](#6-app-structure)
7. [Design language](#7-design-language)
8. [Decisions and next steps](#8-decisions-and-next-steps)

---

## 1. What a sequence pack contains

### 1.1 File layout (Division pack)

```
L02_Seq04_Division_sequence.zip
├── Sequence_overview_Division_M_L2S9_ASMD.pdf          ← 1 page: lesson list + curriculum codes
├── LP01_Solving_division_problems/
│   ├── Lesson01_Dividing_using_bar_models_M_ASMD.docx   ← the lesson plan (main source)
│   └── Resource1_Solving_division_problems_display_M_ASMD.pptx  ← slides shown in class
├── LP02_Dividing_2_digit_numbers/
│   ├── Lesson02_…docx
│   └── Resource1_…pptx
└── … through LP08
```

| File | What it holds | How much it matters |
|---|---|---|
| `Sequence_overview_*.pdf` | Every lesson's number, title, level range and objective, plus the curriculum codes and their full wording | High: the sequence's table of contents |
| `LessonNN_*.docx` | Everything in the lesson: overview, curriculum codes, vocabulary, materials, objective, success criteria, a 5-stage teaching table, answers, teaching considerations | **Highest: use this as the main source** |
| `ResourceN_*.pptx` | Slides for the board: worked examples built up step by step across slides, practice problems, story problems | Medium: good for examples, but messy to read |

### 1.2 Naming: useful, but not always consistent

The file names carry structured codes, but don't rely on them alone:

- **Zip name:** `L02_Seq04` means Level 2, Sequence 4.
- **Overview PDF name:** `M_L2S9_ASMD`. Here `M` = Mathematics and `L2S9` reads as Level 2, Sequence **9**, which **doesn't match** the zip's `Seq04`. `ASMD` looks like a topic code (probably Addition, Subtraction, Multiplication, Division).
- **Online resource IDs** inside the docx: `MA-ASMD-DS-LP1-SR1` (Maths · topic · Division Sequence · Lesson Plan 1 · Supporting Resource 1).
- **Folder names don't always match the files.** `LP05_Division_algorithm_with_remainders/` contains a pptx named `…with_renaming…`.
- **Levels cross over.** The pack is filed as "Level 2", but its lessons run from Levels 2–3 up to Level 6.

**Rule:** build every ID from what's *inside* the files: the docx title, its "Lesson X of Y" line and the curriculum codes. Use file names only as a fallback, and record any mismatch in an `issues` list.

### 1.3 Inside a lesson plan (.docx)

Every lesson plan in all three samples uses the same headings, which makes it easy to read automatically (Foundation leaves the timing column empty; summative assessments use their own headings, §1.6):

```
# <Lesson title> – Level X–Y
Level / Curriculum area / Strand/s / Sequence title / Lesson number ("Lesson 5 of 8")
## Lesson overview
### Victorian Curriculum 2.0 content descriptions   ← bullets ending in (VC2M5N07)
### Mathematical vocabulary                         ← bullets
### Materials required for the lesson               ← **Student** / **Teacher** sub-lists
### Learning objective                              ← "We will …"
### Success criteria                                ← "I can …" bullets
## Lesson structure                                 ← table: Stage | Timing | Description
### Teaching considerations                         ← Common misconceptions / Additional guidance / Supporting resources
```

Details worth knowing:

- **Lesson structure table:** each row is `**Stage N** | **N mins** | <stage name> <body>`. The stage name is the plain text before the first bold verb. Teacher actions are bold verbs (**Display**, **Explain**, **Ask**, **Check for understanding**, **Pair-Share**). Keep that bold text: it's useful for a "teacher script" view.
- **Slide references** like "Display slide 14" tie each stage to slide numbers in the pptx. Pull these out so the app can show the right slide beside each stage.
- **Maths** is written as Word equations. markitdown turns them into `$…$` LaTeX (`$76 ÷ 3$`). Keep them as LaTeX and display them with KaTeX.
- **Answers are inside the lesson plan.** Look for `Answer:` blocks in later stages.
- **The alt text on images is the best source of practice problems.** The independent-practice sheets are images, but each has full alt text with the question and its answer, for example:
  `![Blue grid showing question b. a division equation presented in a division bracket. 9.42 ÷ 6 = 1.57.]`
  The sample has 9–20 described images per lesson. This gives you the **real** practice problems and answers, not made-up ones.
- **Links:** supporting resources link to `arc.educationapps.vic.gov.au/learning/resource/alias/<ID>`, and the glossary links to the VCAA site. Keep both as references.

### 1.4 Inside a slide deck (.pptx)

- 16:9, around 17–23 slides, **no speaker notes**.
- Worked examples are built up across **consecutive slides**: the same equation, one more digit filled in each time. That maps straight onto the app's step-through ("Step 1/4 … Next step").
- Algorithm digits are often **separate text boxes** (`3`, `7`, `16`), so reading the text gives you disconnected numbers. Use the slides for *equations and prompts*, not for rebuilding the layout of the working.
- Practice sheets and diagrams are **pictures** (Level 2). Some are very large: one was 148 megapixels and triggered Pillow's decompression-bomb warning. Raise or turn off that limit for your own trusted files, and shrink images when you export them.
- Shapes include place-value tiles, base 10 blocks and bar-model rectangles. Their alt text ("Tens place value tile") can be counted to describe the model.

### 1.5 Inside the overview PDF

One page with two tables: **Lesson | Title + level | Learning objective**, and **Strand | Content description** (code plus full text). Text extraction (pdfplumber) works but runs columns together. Use it to *check* the lesson plans, and as the only source of each curriculum code's full wording.

The Foundation and Level 10 overviews add an **Assessment** column (✓ marks lessons with a quiz or a task that informs progression, plus a "Summative assessment" row). Record it as `assessed: true` on each lesson.

### 1.6 How the three packs differ

| | Foundation Level A | Level 2 (Division) | Level 10 (Algorithms) |
|---|---|---|---|
| **Stage timings** | **None** (the timing cells are empty) | Every stage | Every stage |
| **Files per lesson** | docx + 1 pptx | docx + 1 pptx | docx + **2–5 resources**: slides, example pptx, problem-pair pptx, **Python `.py` files** (starter code + solution) |
| **Pack-level files** | `KeyResource2_More_teaching_ideas` (pptx, 22 slides of extra activities), `KeyResource3_Maths_Observation_Record` (**xlsx** teacher record) | none | `KeyResource1_Algorithms_in_Python` (2-page PDF cheat sheet), `Retrieval_Resources_…pptx` |
| **Summative assessment** | `LP06_Summative_Assessment/…docx`, which has **different headings** (Achievement standard extract, Task summary) | none | listed in the overview |
| **Where answers are** | None. Students respond by attending, gesturing or vocalising | Image **alt text** (9–20 per lesson) | **Plain text** `Answer` blocks (4–14 per lesson), almost no alt text |
| **Maths notation** | Number words | Some `$…$` | **Heavy LaTeX** (up to 52 equations per lesson), pseudocode, Python |
| **Speaker notes** | — | None | **Retrieval deck has them**: "Enable" (support) and "Extend" (challenge) prompts, plus sample answers |
| **Links out** | ARC only | ARC + VCAA glossary | ARC + **trinket.io** (an online Python editor) |
| **Copyright year** | 2026 | 2026 | **2025** |
| **Resource ID pattern** | `M-FLA-S1-LP1-SR1` | `MA-ASMD-DS-LP1-SR1` | `M-L10-S10-LP3-SR1` |
| **Docx name suffix** | `_M_FLA_S1` | `_M_ASMD` | `_M_L10_S10`, except `Lesson01_…` with **no suffix** |

**Level 10's retrieval deck is the best practice source in any pack so far.** Each question slide (multiple choice, "fill the missing line", "find the error") is followed by the **same slide with the answer revealed**. Compare each pair of slides to find the correct option, and use the speaker notes as hints ("Enable") and extension tasks ("Extend"). The deck's opening slides call these activities **Lesson Loop** (one per lesson) and **Mastery Mix** (mixed across sequences).

**Level 10's Python files need checking.** `Resource5_Binary_search_algorithm_answers.py` uses `print "…", estimate` (Python 2), which **fails in Python 3**. Run every solution file before trusting it (§4, check 11).

**The zip name and the content can disagree about the level.** `L10A_Seq10` suggests Level 10A (the optional extension level), but the overview says "Level 10" and the codes mix Level 10 (`VC2M10A06`) with 10A (`VC2M10AA02`, `VC2M10ASP06`). Store the level from the document, and tag each code `10` or `10A` from its pattern (`VC2M10A…` followed by a strand letter = 10A).

### 1.7 Foundation Levels A–D are a different kind of content

Foundation Level A's objectives are about **attending to spoken number names**: the teacher sings, uses a puppet or a voice-output button, and the student shows awareness by orienting, stilling, changing expression or vocalising. The summative task says responses "do not need to be consistent or accurate". As I understand the Victorian Curriculum, Levels A–D describe learning **before Foundation**, typically for students with disability or significant learning needs. Check that against VCAA's description before you decide how to present them.

What that means for the app:

- There is **nothing to type and nothing to mark**. "Your turn" checking doesn't fit these levels.
- The natural user is an **adult doing an activity with the child**, not a child working alone.
- Useful content is there: songs and chants, the 22 "more teaching ideas" activities, stem sentences ("This number is ___"), and success criteria the adult can tick.

**Suggested approach:** show Levels A–D in a separate **"Do it together"** layout (§7.9), with large audio buttons, a step-by-step activity for the adult and "what to look for" notes, and no answer checking. **Decided: included** (§8.2).

---

## 2. Extraction pipeline

Run it once per pack. The output is one `sequence.json` plus a folder of shrunk images. The app reads only those, never the raw zip.

### 2.1 Tools

| Need | Tool |
|---|---|
| Unzip | `unzip` / Python `zipfile` (each pack into its own new folder) |
| Read docx as structured Markdown (keeps tables, equations, alt text) | `markitdown` (also `python-docx` for anything markitdown loses) |
| Read pptx slide by slide (text, shapes, alt text, pictures) | `python-pptx` |
| Read the overview PDF | `pdfplumber` |
| Look at a slide while writing a worked example (not published) | `libreoffice --headless --convert-to pdf`, then `pdftoppm -r 80` |
| Shrink and convert images | Pillow → WebP, longest side ≤ 1600 px |
| Check the output against the schema | `jsonschema` |

### 2.2 Steps

```
1. UNPACK      zip → work/<pack_id>/raw/
2. INVENTORY   list every file and sort it by role (table below); match each LPnn folder to its
               lesson docx + resources; flag missing, extra or unrecognised files
3. OVERVIEW    PDF → lesson list (n, title, levels, objective) + curriculum codes with full wording
4. LESSONS     each docx → markdown → split on headings (§1.3) → lesson fields
                 · title + level range from the H1
                 · "Lesson X of Y"
                 · codes: regex  \(?(VC2M[0-9A-Z]+[A-Z][0-9]{2})\)?
                 · vocabulary, materials (student/teacher), objective, success criteria
                 · stages: parse the table → {n, mins, name, body_md, slide_refs[]}
                 · answers: text after "Answer:" + alt text of the images after it
                 · teaching considerations: misconceptions, guidance
5. PRACTICE    image alt text → regex for "<question label>. … <expr> = <answer>."
                 → {label, prompt, answer, source: "alt-text", stage}
               story problems from slide text (lines > 60 chars ending in "?")
6. EXAMPLES    each pptx → group consecutive slides that repeat the same equation
                 → worked example {equation, steps[] (one per slide), slide_range}
               write the step-by-step notes BY HAND or with Claude, checked against
               the lesson's Stage 2/3 wording (slides have no notes)
7. ASSETS      only pictures a worked example or practice item actually needs → shrink → assets/<pack_id>/…
               (no slide exports; most lessons need no images at all, because renderers draw the maths)
8. ASSEMBLE    write sequence.json (schema in §3)
9. VALIDATE    schema check + the checks in §4 → issues[] in the JSON
```

Extra steps for the file types found in Foundation and Level 10:

```
5b. RETRIEVAL  Retrieval_Resources_*.pptx → pair each question slide with its answer slide
                 → multiple-choice items {prompt, options[], correct, hint (Enable), extend (Extend)}
5c. CODE       *.py → pair starter + solution by name; run the solution in a sandbox (Python 3)
                 with sample inputs → store expected outputs; record failures in issues[]
5d. ASSESSMENT Summative_assessment_*.docx → {achievement_standard, task_summary, look_fors[]}
5e. EXTRAS     KeyResource *.pptx (teaching ideas) → activities[] {title, lesson, steps, stem_sentences}
               KeyResource *.pdf (cheat sheets)   → keep as a downloadable reference
               KeyResource *.xlsx (observation records) → SKIP for the app (teacher records
               of named students: not needed, and the app must not collect that kind of data)
```

**How to sort files by role** (step 2). Match on name patterns first, and check the docx's own "Lesson number" line before trusting the folder:

| Pattern | Role |
|---|---|
| `Sequence_overview_*.pdf` | overview |
| `LP*/Lesson*.docx` | lesson plan |
| `LP*/Summative_assessment_*.docx` | summative assessment |
| `LP*/Resource1_*.pptx` | main slides |
| `LP*/Resource*_example*` / `*problem_pair*` `.pptx` | worked example / problem pairs |
| `LP*/Resource*_*.py` (name contains `solution` or `answers`) | code solution |
| `LP*/Resource*_*.py` (other) | code starter |
| `LP*/Resource*_worksheet*.pptx` | worksheet |
| `KeyResource*` (any type) | pack-level extra (see 5e) |
| `Retrieval_Resources_*.pptx` | retrieval questions |
| anything else | **unknown: report it, don't guess** |

### 2.3 Things that will bite

- **Answer formats vary:** `25 r 1`, `25⅓`, `25 1/3`, `08.41` (the leading zero is how it's written in the algorithm), `$15 = 2 × 7 + 1$`. Store a **canonical** answer plus a list of accepted forms (see §3.3).
- Lesson 1 of the Division pack has **no** `Answer:` blocks, so it uses story problems instead. Expect some lessons to have no answers you can extract. Mark them `needs_answers` rather than guessing.
- markitdown writes `data:image/png;base64...` in place of pictures. Match pictures by their **order in the document**, from `word/media/` via `python-docx`.
- Don't run scripts from inside the unzipped folder. Keep your scripts separate and pass paths in.
- **Missing timings** (Foundation): store `mins: null` and hide the minutes, rather than showing "0 min".
- **Level 10 answers are plain text, not alt text.** Look for both in every pack.
- **Code files** are only ever run by your extraction script in a sandbox, never in the build environment directly.

---

## 3. The data model

One JSON file per sequence. The app also builds a small **catalogue index** across all sequences (§6).

### 3.1 `sequence.json`

```jsonc
{
  "id": "M-L02-S04-division",          // your stable ID; don't use the file names raw
  "source": {
    "zip": "L02_Seq04_Division_sequence.zip",
    "overview_code": "L2S9",           // keep both, they disagree (see §1.2)
    "topic_code": "ASMD",
    "extracted_at": "2026-12-03",      // the day you ran the extraction
    "source_modified": "2025-07-09",   // latest "modified" date in the pack's docx/pptx properties
    "source_year": 2026,               // year in the pack's copyright line
    "copyright": "© State of Victoria (Department of Education) 2026",  // year varies by pack
    "licence": "CC BY"                 // from the department's terms; change if a pack says otherwise
  },
  "mode": "independent",               // "independent" (child works alone) | "together" (Levels A–D, §1.7)
  "subject": "Mathematics",
  "strand": "Number",                  // drives the colour (§7.3)
  "title": "Division",
  "pack_level": 2,                     // the level folder it's filed under
  "level_span": [2, 6],                // lowest to highest level across its lessons
  "curriculum": [
    { "code": "VC2M5N07", "level": 5, "strand": "Number",
      "text": "Solve problems involving division, choosing efficient …" }
  ],
  "lessons": [ /* §3.2 */ ],
  "retrieval": [ /* multiple-choice items from Retrieval_Resources, §3.3 type "multiple_choice" */ ],
  "summative": { "achievement_standard": "…", "task_summary_md": "…", "look_fors": ["Notices when a number name is spoken", "…"] },
  "activities": [ /* from "More teaching ideas": {title, lesson, steps_md, stem_sentences[]} */ ],
  "references": [ { "label": "Algorithms in Python (cheat sheet)", "file": "assets/…/key1.pdf" } ],
  "issues": [ "LP05 pptx file name says 'renaming', folder says 'remainders'" ]
}
```

### 3.2 Lesson

```jsonc
{
  "n": 5, "of": 8,
  "slug": "dividing-with-remainders",
  "title": "Dividing with remainders",
  "levels": [4, 5],                    // "introduced at 4, mastered by end of 5"
  "codes": ["VC2M5N07"],
  "overview": "This lesson introduces …",
  "objective": "We will divide 1- and 2-digit numbers using a division algorithm, with renaming and remainders.",
  "success_criteria": ["I can set out …", "I can divide each place value …", "I can write the remainder …"],
  "vocabulary": ["Dividend", "Divisor", "Quotient", "Rename", "Remainder"],
  "materials": { "student": ["Mini whiteboard, marker, eraser – 1 per student"],
                 "teacher": [{ "label": "Division algorithm with remainders", "resource_id": "MA-ASMD-DS-LP5-SR1" }] },
  "stages": [
    { "n": 1, "mins": 5,  "kind": "warm_up",     "name": "Activate prior knowledge: multiplication and division facts", "body_md": "…", "slides": [] },
    { "n": 2, "mins": 20, "kind": "introduce",   "name": "…", "slides": [2, 3] },
    { "n": 3, "mins": 20, "kind": "guided",      "name": "Guided practice: problem pairs", "slides": [8, 9, 10] },
    { "n": 4, "mins": 15, "kind": "independent", "name": "Independent practice", "slides": [14] },
    { "n": 5, "mins": 5,  "kind": "consolidate", "name": "Consolidating task", "slides": [16] }
  ],
  "worked_examples": [ /* §3.4 */ ],
  "practice": [ /* §3.3 */ ],
  "teaching": { "misconceptions_md": "…", "guidance_md": "…" },
  "objective_child": "I'm learning to share numbers into equal groups and find what's left over.",  // §7.7
  "needs_adult": false,                // true for Foundation–Level 2 and any "together" lesson
  "builds_on": ["M-L02-S04/LP04"],     // §3.5
  "leads_to": ["M-L02-S04/LP06"],
  "slides_url": "https://arc.educationapps.vic.gov.au/learning/resource/alias/MA-ASMD-DS-LP5-SR1"  // grown-up mode link only
}
```

**Where the dates come from.** The zip files' own dates aren't useful (re-zipping or downloading resets them). The Word and PowerPoint files keep a "modified" date in their document properties; in the samples these range from July 2025 (Division) to May 2026 (Foundation). Use the latest one in each pack as `source_modified`, and show it on the About page with `extracted_at`: "Department content dated 9 July 2025 · added to this app 3 December 2026".

`stage.kind` uses a fixed list so every lesson's timeline is coloured the same way: `warm_up | introduce | guided | independent | consolidate | exit_ticket`. Work it out from the stage name ("Warm up", "Activate prior knowledge" → `warm_up`; "Exit ticket" → `exit_ticket`; "Consolidating task" / "Worded problems" → `consolidate`).

### 3.3 Practice item

```jsonc
{
  "id": "LP05-P3",
  "type": "equation",                   // equation | worded | multiple_choice | find_the_error | draw
  "prompt": "63 ÷ 4",
  "answer": { "canonical": "15 r 3",
              "accept": ["15r3", "15 remainder 3"],
              "kind": "remainder" },     // integer | remainder | fraction | decimal | text | none
  "hint": "Check your renaming, and write anything left over as “r”.",
  "source": "alt-text",                  // alt-text | slide-text | authored
  "checked": true                        // a person has confirmed it
}
```

`type: "draw"` and `"find_the_error"` (both in the sample) can't be marked automatically. Show them as "work it out on the pad, then reveal" (§7.10). **Never invent an answer.** Leave `answer.kind: "none"` and flag the lesson.

Two more types from Level 10:

```jsonc
{ "type": "multiple_choice", "prompt": "Identify which line of pseudocode …",
  "code": "SET password = …",           // shown in a code block
  "options": [ { "id": "A", "text": "…" }, { "id": "B", "text": "…" } ],
  "answer": { "canonical": "C", "kind": "choice" },
  "hint": "Consider how the program moves closer to ending the loop …",   // speaker note "Enable"
  "extend": "Represent the algorithm in a flowchart." }                   // speaker note "Extend"

{ "type": "code", "language": "python",
  "starter": "x = float(input('Enter positive number'))\n#enter your code here\n…",
  "tests": [ { "input": "20", "expect_output_contains": "4.4" } ],   // from running the solution
  "answer": { "kind": "program" },
  "solution_file": "LP03/Resource5_…py" }
```

`code` items can be checked **in the browser** by running the child's program with Pyodide (Python compiled for the web, about 10 MB, downloaded only when a code lesson opens) against the stored tests. This is a stretch goal. For the first release, show the starter, a "Show solution" button and a link to the trinket.

### 3.4 Worked example

```jsonc
{
  "equation": "76 ÷ 3",
  "renderer": "short_division",          // which component draws it (§7.6)
  "divisor": "3",
  "steps": [
    { "quotient": "   ", "dividend": "7 6",  "note": "Set out 76 ÷ 3 in the division algorithm." },
    { "quotient": "2  ", "dividend": "7¹6",  "note": "7 tens ÷ 3 = 2 tens with 1 ten left. Rename it: 16 ones." }
  ],
  "slides": [4, 7]
}
```

Renderers are **reusable components chosen per sequence**. Each new strand will probably need one or two more (number lines, arrays, fraction bars, clocks, nets, graphs). Make a list of them as you add levels.

### 3.5 Links between lessons

`builds_on` and `leads_to` are filled in two passes:

1. **Inside a sequence** (automatic): each lesson builds on the one before it.
2. **Across sequences and levels** (after each level is added): link lessons that share a curriculum code, or whose codes are the same idea one level apart (for example `VC2M4N06` → `VC2M5N07` for division). Have Claude propose the links from the objectives, then check them by eye. They're shown to children as "Need a reminder? Try this first" and "Ready for more? Next up", so a wrong link is confusing but not harmful.

Store links by ID, so a link to a level you haven't added yet simply stays hidden until it exists.

### 3.6 Generated extra practice

For lessons where answers can be calculated (whole numbers, remainders, fractions, decimals, many algebra items), generate extra problems in the **browser** from a small recipe in the lesson file:

```jsonc
"generator": {
  "kind": "divide_with_remainder",     // one function per kind, written once, reused
  "dividend": [21, 99], "divisor": [2, 9],
  "require": ["renaming", "remainder"],   // e.g. tens must not divide evenly
  "answer_format": "remainder"
}
```

- Every generated item shows a small **"Extra practice"** label, so it's never mistaken for the department's content.
- The answer is **calculated**, never stored or guessed, so it's always right.
- Department items come first; "More like this" offers generated ones.
- A **seeded** random generator (seed = lesson ID + round number) means the same round always gives the same problems, which helps when a parent and child look at it together.

---

## 4. Quality checks for each pack

Run them automatically and write the results to `issues[]`. A pack is "done" only when every check passes or is signed off.

| # | Check | Pass when |
|---|---|---|
| 1 | Lesson count | Lessons in docx = rows in the overview PDF = "of Y" |
| 2 | Titles and objectives | Each docx matches the overview (after tidying the text) |
| 3 | Curriculum codes | Every code in a docx appears in the overview's table |
| 4 | Stage minutes | 5 stages per lesson, minutes add up to 45–75 |
| 5 | Slide references | Every "slide N" exists in that lesson's pptx |
| 6 | Practice | ≥ 3 items per lesson, or flagged `needs_answers` |
| 7 | Answers check out | For `integer/remainder/fraction/decimal`, **calculate** the answer from the prompt and compare. This catches extraction mistakes and the odd source typo |
| 8 | Worked examples | Each has ≥ 2 steps and every step has a note |
| 9 | Assets | Every image referenced exists, ≤ 400 KB, and has alt text |
| 10 | Spot check by a person | A teacher reads one full lesson per pack in the app |
| 11 | Code solutions run | Every `*solution*`/`*answers*` `.py` runs under Python 3 and produces output (the Level 10 sample has one that doesn't) |
| 12 | Retrieval pairs | Every question slide has an answer slide, and exactly one option differs between them |
| 13 | Attribution | Pack has its copyright year and licence recorded, and nothing in it says "not for re-use" |
| 14 | No personal data | Nothing extracted contains student names or records (skip observation-record spreadsheets) |

Check 7 matters most. Running the arithmetic in code is what lets you trust 151 × ~8 × ~5 ≈ **6,000 practice items** without checking each one by hand.

---

## 5. Working one level at a time

Your plan of about 12 packs per level, uploaded as one batch per level, works well. Keep the routine the same each time:

1. **Upload** one level's zips. If a batch is too big to upload, split it into two or three uploads.
2. **Extract** each pack with the pipeline in §2 (one pack's output never depends on another's).
3. **Review** the `issues[]` report for the level, and fix or sign off each item.
4. **Merge** into the catalogue, adding the level's sequences to `catalogue.json` (§6.2).
5. **Publish** the updated app.
6. **Record** any new answer formats, renderers or layout surprises in this guide, so the next level goes faster.

**Suggested order:** finish **Level 2** first (you already have one of its packs), then Level 6 (the hardest content, so it tests the renderers most), then the rest. Doing two levels far apart early shows you most of the layout differences before you've built too much.

**Keep the raw zips out of the app and out of the repository.** Only the extracted JSON and a few shrunk images get published. With no slides, expect roughly 2–5 MB of JSON and under 150 MB of images for all 151 packs, plus about 15–30 MB for Pyodide. That fits comfortably inside GitHub Pages' limits (§6.5).

### 5.1 First release: Level 2 trial

1. Extract the Level 2 packs (Division is already done as a test).
2. Build the catalogue, sequence view, worked examples, Your turn, working-out pad, generated practice and device-only saving.
3. Publish to GitHub Pages.
4. **Trial at home.** Watch rather than help at first, and note:
   - Where your son gets stuck on **the app** (buttons, wording, typing answers) rather than **the maths**.
   - Whether answer formats like "28 r 1" are natural for him to type, or need buttons.
   - Whether he uses the working-out pad, and on what device.
   - How long he stays with it, and which parts he goes back to.
5. Fix what you find **before** extracting more levels. Changes to the data model are cheap with one level and expensive with eleven.
6. Then Foundation A–D and Level 10 next, since they're the most different, then the rest.

This routine is a good fit for a **saved Claude skill**, so every level gets extracted the same way however many sessions it takes.

---

## 6. App structure

### 6.1 Navigation

```
Home (catalogue)
 └─ Level  F · 1 · 2 · … · 10          ← tabs or a level picker
     └─ Strand  Number · Algebra · Measurement · Space · Statistics · Probability
         └─ Sequence card  (title, lesson count, level span, strand colour)
             └─ Sequence view  ← the current mockup: lesson list + lesson detail
                 └─ Lesson: header · worked example · success criteria · vocabulary
                            · Your turn (+ More like this) · builds on / leads to
                            · grown-up mode: lesson flow · teaching notes · link to slides
```

Also include:

- **Search** across sequence titles, lesson titles, vocabulary and curriculum codes ("VC2M5N07" → every lesson that teaches it).
- **Curriculum view:** a grid of codes by level, each linking to the lessons that cover it.
- **Child / Grown-up switch.** Child mode (the default) shows the objective, success criteria, worked example, Your turn and the working-out pad. Grown-up mode adds how the lesson runs at school, common misconceptions and the answers. Put it behind a simple adult check (for example "hold for 3 seconds"), not a password.

### 6.2 Files the app loads

```
/data/catalogue.json                 ← small: one entry per sequence (id, title, strand, levels, lesson count, codes)
/data/sequences/<id>.json            ← loaded when a sequence is opened
/assets/<id>/LPnn/…webp              ← loaded only when needed
```

Load `catalogue.json` when the app starts, and each sequence file only when it's opened. That keeps the app fast however many sequences it holds.


### 6.3 Saving progress on this device only

- **On by default, device only** (changed at the owner's request, 2026-12-11). A grown-up can turn it off from a settings page that explains, in plain words, what's stored and that it never leaves the device; turning it off deletes what was saved, and the choice is remembered.
- **What's stored:** ticked success criteria, practice answers and results, the last lesson opened. **Nothing that identifies a child.** No name, age, school or class.
- **Where:** the browser's own storage (IndexedDB, or localStorage for small amounts), keyed by item ID. The app copes if storage is unavailable or cleared.
- **Several children on one device:** optional local profiles named by a **colour or animal picked from a list**, never a typed name.
- **Moving devices without sync:** "Download my progress" saves a small file, and "Load progress" reads it back. No account needed. This also covers you until Google sync is considered.
- **"Forget everything"** clears all saved data in one tap.

### 6.4 Privacy rules for a children's app

- **No third-party requests while the app runs:** host the fonts (Lexend, Inter, JetBrains Mono), KaTeX and Pyodide yourself rather than loading them from Google Fonts or a CDN, so no outside service sees the child's IP address.
- **No analytics, ads, cookies or tracking.** If you ever need usage numbers, use a cookie-free, aggregate-only counter and say so on the About page.
- **Links out** (ARC, trinket.io, VCAA) open only from grown-up mode, with a note that they leave the app.
- Write a short, plain **privacy statement** saying all of the above. Parents, and the Australian Privacy Principles, expect it even when nothing is collected.

### 6.5 Hosting on GitHub Pages

GitHub Pages serves static files only, which suits this app: no server, nothing to store, nothing to log in to.

Limits that matter (from GitHub's documentation): published sites can't exceed 1 GB, the source repository has a recommended limit of 1 GB, deployments time out after 10 minutes, and there's a soft bandwidth limit of 100 GB per month. GitHub also blocks any single file over 100 MB. The plan in §5 stays well inside all of these.

Things to know:

- **On a free account the repository must be public** for Pages to work. That's fine for CC BY content, but it means the extracted JSON is public too, and the raw zips must never be committed. Keep them on your own computer, and add `*.zip` and `raw/` to `.gitignore`.
- **Publish with a GitHub Actions workflow** (build → upload → deploy) rather than from a branch. It avoids the build-per-hour limit and lets the workflow check every `sequence.json` against the schema before anything goes live.
- **Client-side routing:** Pages has no server to send every URL to `index.html`. Use hash URLs (`/#/level/2/division/5`), which also make links easy to share.
- **Works offline:** add a small service worker so lessons already opened keep working without a connection. Pyodide is cached the first time a code lesson opens.
- **Pyodide:** copy only the core runtime files into `/vendor/pyodide/`, not the full package collection, which is far bigger. Level 10's samples use only built-in Python (`input`, `print`, loops, maths), so no extra packages are needed. Load it only when a code lesson opens, and run it in a **Web Worker** with a time limit, so an endless loop in a child's code can't freeze the page. Replace `input()` with values from an input box.
- **Address:** `<your-username>.github.io/<repo>` works straight away; a custom domain is optional.
- **GitHub's own logging:** GitHub may record visitors' IP addresses for security and its own operations. Your app still collects nothing, but your privacy statement should mention that the site is hosted by GitHub and link to GitHub's privacy statement.

---

## 7. Design language

The aim: **every sequence looks like it belongs in the same app**. Only the strand colour and the worked-example renderer change from sequence to sequence. Everything else is fixed.

### 7.1 Principles

1. **The maths is the hero.** Worked examples and practice use the largest type on the screen. The interface around them stays quiet.
2. **Same sections, same order, every lesson.** A teacher should know where things are without looking.
3. **Colour has a meaning.** The strand colour says which strand you're in. The teaching colours (§7.4) say what's happening in the maths. Never use them for decoration.
4. **Readable from the back of the room.** Everything must work on a projector, a classroom display and a phone.
5. **Calm and grown-up enough for Levels 7–10, friendly enough for Foundation.** No emoji, cartoon mascots or gradient washes.

### 7.2 Typography

| Role | Font | Size / weight | Use |
|---|---|---|---|
| Display | **Lexend** | 30 / 700 (lesson title), 18 / 600 (section titles) | Headings. Lexend was designed to be easy to read, which suits young readers |
| Body | **Inter** | 15–17 / 400–600 | Objectives, notes, criteria, interface text |
| Maths | **JetBrains Mono** | 40 / 700 (worked example), 22 / 700 (practice prompt), 12 (curriculum codes) | Anything students calculate with. Fixed-width digits keep place value lined up |
| Equations in text | KaTeX | inherits body size | `$…$` from the lesson plans |

Line height 1.45–1.5 for body text. Never go below 12 px (16 px for body text in child mode, 18 px for Levels F–2).

### 7.3 Colour: app and strands

**App colours (always the same):**

| Token | Hex | Use |
|---|---|---|
| `bg` | `#F5F6F8` | Page background |
| `surface` | `#FFFFFF` | Cards |
| `surface-2` | `#F8F9FB` | Worked-example panel |
| `border` | `#E1E4EA` | Card borders |
| `ink` | `#1B1F2A` | Main text |
| `ink-2` | `#3D4350` | Secondary text |
| `muted` | `#5A6170` | Labels (passes 4.5:1 contrast on white) |
| `primary` | `#2445C4` | Buttons, focus ring, current step |

**Strand colours** (badges, sequence-card edge, lesson numbers, progress bars):

| Strand | Main | Tint (backgrounds) | Ink (text on the tint) |
|---|---|---|---|
| Number | `#2445C4` | `#E8EDFC` | `#1A3396` |
| Algebra | `#6D28D9` | `#F1EAFE` | `#4C1D95` |
| Measurement | `#0E7490` | `#E0F4F8` | `#155E75` |
| Space | `#BE185D` | `#FCE7F1` | `#9D174D` |
| Statistics | `#4D7C0F` | `#EEF6E0` | `#3F6212` |
| Probability | `#92400E` | `#FBEFE3` | `#78350F` |

Rules: a strand colour always appears **next to the strand's name**, never on its own (for colour-blind users). White text only on the *main* shade. On a tint, use the strand's ink shade.

**Levels** don't get colours (11 levels is too many to tell apart). Show them as a neutral pill: `Level 4–5`.

### 7.4 Teaching colours (inside worked examples and practice)

These mean the same thing in every sequence:

| Meaning | Colour | Example |
|---|---|---|
| Answer being built (quotient, result) | `#2445C4` | Digits appear in blue, step by step |
| Change or carry (renaming, regrouping, remainder, carried digit) | `#C2410C` on `#FFF4EC` | `7¹6`, `r 1`, `⅓` |
| Correct | `#166534` on `#ECFDF3`, border `#86EFAC` | Practice card after Check |
| Try again | `#9A3412` on `#FFFAF5`, border `#FDBA8C` | Practice card with a hint |
| Vocabulary term | `#9A3412` on `#FFF4EC` | Vocabulary chips |

### 7.5 Spacing and shapes

- 4 px grid. Card padding 22–24 px, gaps between sections 20–24 px.
- Corner radius: 16 cards · 12 inner panels · 10 buttons and inputs · 999 pills.
- Every button and input is at least 44 px tall.
- Borders, not shadows: 1 px `border`. Use a shadow only on popovers.
- Content max width 1360 px. Sidebar 280–320 px and stacks above the content on narrow screens.

### 7.6 Components (one set for the whole app)

| Component | Shown in | Notes |
|---|---|---|
| **Sequence card** | Catalogue | Strand colour edge, title, `Level x–y`, lesson count, a few curriculum codes |
| **Lesson list item** | Sequence sidebar | Number square (strand colour when selected), title, level |
| **Lesson header** | Lesson | "Lesson N of M" · level pill · minutes pill · code chips · title · objective |
| **Worked-example player** | Lesson | Equation, context line, renderer panel, "Step n/m" + note, Back / Next, step dots |
| **Renderers** | Inside the player | `short_division` (done), `bar_model` (done), then `number_line`, `array`, `place_value_chart`, `fraction_bar`, `column_operation`, `area_model`, `clock`, `shape_2d`, `coordinate_grid`, `data_display`, `probability_scale`, added as levels need them |
| **Success criteria checklist** | Lesson | Real checkboxes, saved per student or per device |
| **Vocabulary chips** | Lesson | Tap one to see its definition (from the VCAA glossary, if its licence allows) |
| **Your turn card** | Lesson | Number/letter, prompt (maths font for equations), input, Check, feedback, Show answer |
| **Lesson flow timeline** | Lesson (grown-up mode) | Bar sized by minutes, one colour per `stage.kind`, then stage cards |
| **Teaching notes** | Lesson (grown-up mode) | Misconceptions and guidance, collapsed by default |
| **Slides link** | Lesson (grown-up mode) | Opens the department's slides on ARC, with a note that it leaves the app |
| **Working-out pad** | Your turn, worked example | §7.10 |
| **Multiple-choice card** | Your turn (retrieval items) | Options as large buttons, A–D labels, code shown in the maths font |
| **Code card** | Your turn (Level 10) | Starter code in an editor, Run, output panel, Show solution |
| **Activity card** | "Do it together" mode | §7.9 |
| **Attribution footer** | Every lesson | §8.1 wording, plus a link to the original pack |

**Stage-kind colours** (same in every lesson): warm up `#4E5FA8` · introduce `#2445C4` · guided `#1A3396` · independent `#C2410C` · consolidate / exit ticket `#5A6170`.

### 7.7 Writing style

- Keep the department's wording for objectives and success criteria ("We will…", "I can…"). Don't rewrite them.
- Write step notes in second person, present tense, one idea per step: "7 tens ÷ 3 = 2 tens with 1 ten left. Rename it as 10 ones."
- Hints point to the *process*, never the answer: "Did you rename the leftover tens as ones?"
- Use Australian spelling throughout (colour, organise, centimetre).

**Child mode wording.** Each lesson stores two versions of the objective and success criteria: the department's (grown-up mode) and a simpler one (child mode).

| Department wording | Child mode (Level 2) |
|---|---|
| We will divide 1- and 2-digit numbers using a division algorithm, with renaming and remainders. | I'm learning to share numbers into equal groups and see what's left over. |
| I can write the remainder on the division algorithm. | I can write the left-over amount with an "r". |

Rules for the simpler version: short sentences, words a child at that level can read, keep the maths words the lesson teaches (remainder, divisor), and never change the meaning. Have Claude draft them during extraction and check them yourself, marking each `checked: true`.

**When to involve an adult.** Shown in the friendly voice of the app, never as a warning:

- **Foundation–Level 2:** a banner on every lesson: "Do this with a grown-up."
- **Levels 3–10:** a "Ask a grown-up" button on each lesson, which switches to grown-up mode after the adult check and shows the department's notes for that lesson.
- **After two wrong tries** on the same item: "Tricky one! Try the working-out pad, or ask a grown-up to look at it with you."
- **Foundation A–D:** always written for the adult (§7.9).

### 7.8 Accessibility

- Text contrast at least 4.5:1, including small grey labels.
- Real `<button>`, `<input>` and `<label>` elements, a visible focus ring (`3px #2445C4`), and full keyboard use (Enter checks an answer).
- Renderers expose a text version for screen readers ("76 divided by 3; quotient so far 2; 1 ten renamed as ones").
- Respect reduced-motion settings when stepping through examples.
- Reuse the department's alt text for slide images. It's already well written.

### 7.9 "Do it together" layout (Foundation Levels A–D)

Same colours, fonts and shapes, with a different page structure:

- **Header** for the adult: "Do this together", the objective in plain words, about how long it takes.
- **Big sound buttons** (at least 96 px, high contrast, one word each: "one", "two") that say the number name aloud. Record a real voice; don't rely on the device's text-to-speech, which varies.
- **Activity steps** for the adult, numbered, taken from the lesson stages and the "more teaching ideas" deck.
- **What to look for**, from the success criteria and the summative task's observation list ("notices when a number name is spoken", "reacts differently to each number name").
- **Stem sentences** in large type: "This number is ___."
- **No inputs, no marking, no scores.** The adult can tick what they noticed, saved on the device only if saving is on.
- Calm motion only. No flashing, sudden sounds or autoplay. Many of these learners are sensitive to sensory input.

### 7.10 Working-out pad

**Worth it, as long as it stays simple.** Working on paper or a mini whiteboard is how every lesson in the samples runs, and the pad gives a child that space without having to find paper. It doesn't conflict with "only the final answer is checked": the pad is never read, marked or sent anywhere.

How it should work:

- **Opens from a "Working out" button** on each practice item and worked example. On tablets it opens as a panel beside the question; on phones, full screen with the question pinned at the top.
- **Tools:** pen (2 sizes), eraser, undo, clear, and 3 ink colours (ink, blue, orange). These match the teaching colours, so a child can mark renaming the way the lessons do.
- **Backgrounds:** blank, square grid, or **place-value columns** (Th · H · T · O · . · t · h), set to suit the lesson. The department's own answers are drawn on a "blue grid" for this reason: it keeps digits lined up.
- **Input:** finger, stylus or mouse, using pointer events. If a stylus is detected, ignore touches from the palm.
- **Saving:** cleared when the child moves to the next question by default. Kept on the device only when progress saving is on. Never exported.
- **Not needed** for multiple-choice items, Foundation A–D, or code items (the code editor is their working-out space).
- Must not cover the answer box or the Check button, and must work without a pen (big touch targets, no tiny handles).

Cost is low: a plain `<canvas>` with pointer events, about 200 lines, no library needed.

---

## 8. Decisions and next steps

### 8.1 Attribution (decided: CC BY)

The department's terms make its website content available under a Creative Commons Attribution licence "unless otherwise stated". CC BY lets you copy and adapt the material, including in an app, as long as you:

1. **Credit the source:** "© State of Victoria (Department of Education) [year from the pack]".
2. **Name the licence and link to it** (the CC BY licence page the department's terms point to, which also tells you the licence version).
3. **Link to the original** resource where you can (the ARC links in each lesson plan).
4. **Say you changed it**, for example "Adapted from the Victorian Department of Education mathematics sequences. Content has been reformatted and interactive practice added."
5. **Don't suggest the department endorses the app.** Avoid its logo and branding.

Put that on an About page and a short version in every lesson's footer. Watch for anything **"otherwise stated"**: third-party material inside a pack (songs, photographs, linked sites like trinket.io and VCAA) may have its own terms. Check 13 in §4 is there to catch it. This isn't legal advice; if the app will be widely distributed, a quick check with the department is worth it.

### 8.2 Decisions made on 3 December 2026

| # | Question | Decision | Where it's covered |
|---|---|---|---|
| 1 | Foundation Levels A–D | Included, "Do it together" layout | §1.7, §7.9 |
| 2 | List of all 151 packs | You're finding out what you can get | §8.3 |
| 3 | Hosting | GitHub Pages | §6.5 |
| 4 | Slides | Not included; worked examples are enough | §2.2 step 7 |
| 5 | Source dates | `source_modified` and `extracted_at` on every sequence | §3.1 |
| 6 | Links between sequences | Yes | §3.5 |
| 7 | Extra practice | Yes, generated and labelled | §3.6 |
| 8 | Code in the browser | Yes, Pyodide in a Web Worker | §3.3, §6.5 |
| 9 | Reading level | Child-mode wording + "ask a grown-up" prompts; adult supervision expected | §7.7 |
| 10 | Testing | Level 2 first, trialled at home | §5.1 |

### 8.3 Still to do

1. **The pack list.** Even just the zip names (`L02_Seq04_Division_sequence`, …) would show how many sequences each level has and how many are Levels A–D or 10A. Useful places to look: the department's lesson plan site, which lists sequences by level, or the download page each zip came from.
2. **Recorded number names** for Foundation A–D sound buttons (§7.9): record them yourself or find a CC-licensed set.
3. **Privacy statement and About page** text (§6.4, §8.1), written once before the first public link is shared.
4. **The trial notes** from §5.1, used to adjust this guide before Level 3 onwards.
