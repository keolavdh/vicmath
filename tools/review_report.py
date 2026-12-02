"""Write REVIEW.md: everything VicMath authored or flagged, for a grown-up to check."""
import json, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
rv = json.loads((root / 'review.json').read_text())
seqs = {f.stem: json.loads(f.read_text()) for f in sorted((root / 'site/data/sequences').glob('*.json'))}
title = {k: v['title'] for k, v in seqs.items()}
L = ['# VicMath Level 2: things to check', '',
     'Everything below was either written for VicMath (not by the department) or flagged by the checks. '
     'Each item is marked `checked: false` in the data until you confirm it. Nothing here has been changed in the department\'s own text.', '']
L += ['## 1. Quick quiz answers', '',
      "The Level 2 retrieval slides have no answer slides, so I worked out each answer from the slide. Tick each one, or note the right letter. "
      "Items marked *left out* are not in the app.", '']
for sid in seqs:
    rows = [r for r in rv['retrieval'] if r['seq'] == sid]
    if not rows: continue
    opts = {r['id']: r for r in seqs[sid].get('retrieval', [])}
    L += [f'### {title[sid]}', '', '| Item | Slide | Question | My answer | Note |', '|---|---|---|---|---|']
    for r in rows:
        it = opts.get(r['id'])
        a = r['answer']
        if it:
            txt = {o['id']: o['text'] for o in it['options']}
            show = ', '.join(f"{x} ({txt.get(x, '?')})" for x in (a if isinstance(a, list) else [a]))
        else:
            show = '*left out*'
        L.append(f"| {r['id']} | {r['slide']} | {(r['prompt'] or '(picture only)').replace('|', '/')} | {show} | {(r.get('note') or '').replace('|', '/')} |")
    L.append('')
L += ['## 2. Practice answers the department got wrong (or I misread)', '',
      'These came out of the lesson plans with an answer that does not calculate. They are **not** shown to your son. '
      'Some are genuine typos in the packs; a few may be the teacher\'s in-between steps or a number I misread.', '',
      '| Lesson | Question | Pack says | Calculates as |', '|---|---|---|---|']
for p in rv['rejected_practice']:
    c = p['calculated']
    try: c = f"{float(c):.4g}" if '.' in c and len(c) > 8 else c
    except ValueError: pass
    L.append(f"| {p['lesson'].replace('M-', '')} | {p['prompt']} | {p['source_answer']} | {c} |")
L += ['', '## 3. Worked examples', '',
      f"{len(rv['worked_examples'])} step-by-step examples, all marked unchecked. Open a lesson to step through them. "
      "*Generated* ones are worked out by the app's column-method code; *mockup* ones come from your Division mockup; *authored* are pictures (number lines, arrays, clocks and so on).", '',
      '| Lesson | Example | Steps | Made by |', '|---|---|---|---|']
for w in rv['worked_examples']:
    L.append(f"| {w['lesson'].replace('M-', '')} | {w['equation']} | {w['steps']} | {w['source']} |")
L += ['', '## 4. Child-friendly wording', '',
      f"All {rv['child_wording']} lessons have an \"I'm learning to…\" line and \"I can…\" list rewritten for a seven-year-old. "
      "Grown-up mode shows the department's original wording, so the two can be compared side by side.", '',
      '## 5. Notes on each pack', '']
for sid, iss in rv['issues'].items():
    import re
    c6 = [re.match(r'Check 6: (LP\d+)', i)[1] for i in iss if i.startswith('Check 6')]
    nowe = [i.split(':')[0] for i in iss if 'no worked example yet' in i]
    keep = [i for i in iss if '(check 7)' not in i and not i.startswith('Check 6') and 'no worked example yet' not in i]
    if c6: keep.append(f"Few or no practice questions with answers in the lesson plan for {', '.join(c6)}. These lessons use the app's own \"More like this\" practice and the quick quiz instead.")
    if nowe: keep.append(f"No worked example yet for {', '.join(nowe)} (the lesson still has its steps, practice and quiz).")
    if keep:
        L += [f'### {title.get(sid, sid)}', ''] + [f'- {i}' for i in keep] + ['']
(root / 'REVIEW.md').write_text('\n'.join(L) + '\n')
print('REVIEW.md', len(L), 'lines')
