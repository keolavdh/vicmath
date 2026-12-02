import sys
from pptx import Presentation
from pptx.util import Emu
p = Presentation(sys.argv[1]); lim = int(sys.argv[2]) if len(sys.argv) > 2 else 999
for i, s in enumerate(p.slides, 1):
    if i > lim: break
    parts = []
    for sh in s.shapes:
        alt = sh._element.xpath('.//p:cNvPr/@descr')
        t = sh.text_frame.text.replace("\n", " / ") if sh.has_text_frame else ""
        if sh.has_table:
            t = " || ".join(" | ".join(c.text for c in r.cells) for r in sh.table.rows)
        if t.strip() or alt: parts.append(f"[{sh.shape_type}{' alt='+repr(alt[0][:120]) if alt and alt[0] else ''}] {t[:200]}")
    notes = s.notes_slide.notes_text_frame.text.replace("\n", " / ")[:300] if s.has_notes_slide else ""
    print(f"--- slide {i}"); [print("  ", x) for x in parts]
    if notes: print("   NOTES:", notes)
