"""Check the built site data before it is published. Exit code 1 if anything is wrong.
Usage: python3 tools/validate.py [repo_root]"""
import json, re, sys
from pathlib import Path
import jsonschema

root = Path(sys.argv[1] if len(sys.argv) > 1 else '.')
site = root / 'site'
schema = json.loads((root / 'schema' / 'sequence.schema.json').read_text())
V = jsonschema.Draft202012Validator(schema)
problems = []
def bad(where, msg): problems.append(f'{where}: {msg}')

cat = json.loads((site / 'data' / 'catalogue.json').read_text())
entries = cat['sequences'] if isinstance(cat, dict) else cat
ids = set()
for e in entries:
    f = site / 'data' / 'sequences' / f"{e['id']}.json"
    if not f.exists(): bad(e['id'], 'in the catalogue but has no sequence file'); continue
    seq = json.loads(f.read_text()); ids.add(seq['id'])
    for err in V.iter_errors(seq): bad(seq['id'], f"schema: {'/'.join(map(str, err.path))} {err.message[:120]}")
    seen = set()
    for les in seq['lessons']:
        w = les.get('id', seq['id'])
        if w in seen: bad(w, 'duplicate lesson id')
        seen.add(w)
        lv = les['levels']
        if not (seq['level_span'][0] <= lv[0] <= lv[1] <= seq['level_span'][1]): bad(w, f'levels {lv} outside the sequence span')
        for p in les.get('practice', []):
            if 'answer' not in p or p['answer'].get('canonical') in (None, ''): bad(w, f"practice {p.get('id')} has no answer")
            if p.get('source') == 'authored' and p.get('checked') is not False and p.get('checked') is not True: bad(w, f"practice {p.get('id')} authored without a checked flag")
        for we in les.get('worked_examples', []):
            if 'checked' not in we: bad(w, 'worked example without a checked flag')
    for r in seq.get('retrieval', []):
        w = f"{seq['id']} {r.get('id')}"
        img = r.get('image')
        if img and not (site / img).exists(): bad(w, f'missing image {img}')
        if r.get('type') == 'reveal':
            ai = r.get('answer_image')
            if not ai or not (site / ai).exists(): bad(w, f'missing answer image {ai}')
            continue
        a = (r.get('answer') or {}).get('canonical')
        letters = [o.get('id') for o in r.get('options', [])]
        for x in (a if isinstance(a, list) else [a]):
            if x not in letters: bad(w, f'answer {x!r} is not one of the options {letters}')
for f in (site / 'data' / 'sequences').glob('*.json'):
    if f.stem not in ids: bad(f.name, 'sequence file is not in the catalogue')

# no third-party requests while the app runs
for f in list(site.glob('*.html')) + list(site.glob('js/*.js')) + [site / 'style.css', site / 'sw.js']:
    t = f.read_text()
    for m in re.finditer(r'(?:\bsrc=|<link[^>]*\bhref=)["\'](https?:)?//([^"\']+)', t):
        bad(f.name, f'loads something from another site: {m.group(0)[:80]}')
    for m in re.finditer(r'(?:fetch|import)\(\s*["\']https?://', t): bad(f.name, 'fetches from another site')
    if re.search(r'@import\s+url\(\s*["\']?https?:', t): bad(f.name, 'imports CSS from another site')

if problems:
    print(f'{len(problems)} problem(s):'); print('\n'.join(problems)); sys.exit(1)
print(f'OK: {len(ids)} sequences checked.')
