"""Write REVIEW.md: everything VicMath authored or flagged, for a grown-up to check."""
import json, sys
from pathlib import Path
root = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
rv = json.loads((root / 'review.json').read_text())
seqs = {f.stem: json.loads(f.read_text()) for f in sorted((root / 'site/data/sequences').glob('*.json'))}
title = {k: (f"Levels {v['level_span'][0]}–{v['level_span'][1]}" if v.get('cross_level') else (v.get('level_label') or f"Level {v['pack_level']}")) + ': ' + v['title'] for k, v in seqs.items()}
L = ['# VicMath: things to check', '',
     'Everything below was either written for VicMath (not by the department) or flagged by the checks. '
     'Each item is marked `checked: false` in the data until you confirm it. Nothing here has been changed in the department\'s own text.', '']
ndept = sum(1 for r in rv['retrieval'] if r.get('by') == 'department')
nmine = sum(1 for r in rv['retrieval'] if r.get('by') != 'department')
L += ['## 1. Quick quiz answers', '',
      f"{ndept} quiz answers come from the department's own slide notes (most of Levels 3–6, and Level 1 sequence 1). They are not listed here. "
      f"The {nmine} below are ones I worked out from the slide because the department gave no answer. Tick each one, or note the right letter. "
      "Items marked *left out* are not in the app. Levels 7–10 use the department's question-and-answer slides, so they have nothing to check. Foundation Levels B, C and D have no quiz decks.", '']
if rv.get('dept_vs_mine'):
    L += ['Where I had already worked out an answer and the department\'s notes disagree, the app uses the department\'s:', '']
    L += [f"- {title.get(d['seq'], d['seq'])} {d['id']}: department {d['department']}, mine {d['mine']}" for d in rv['dept_vs_mine']] + ['']
for sid in seqs:
    rows = [r for r in rv['retrieval'] if r['seq'] == sid and r.get('by') != 'department']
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
      f"{rv['child_wording']} lessons (Foundation and Levels 1, 2 and 3) have an \"I'm learning to…\" line and \"I can…\" list rewritten for a young child. "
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
