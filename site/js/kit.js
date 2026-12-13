// On-screen maths materials: number line, dice, base-10 blocks, arrays, bar models, spinners and money.
// Each stands in for the physical material a lesson plan asks for, so a child can work without it.
// Every mount takes (box, cfg, esc) and draws into box; nothing is saved or sent anywhere.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const w = (n) => (Number.isInteger(n) && n >= 0 && n <= 20 ? WORDS[n] : String(n));
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const rnd = (n) => { const a = new Uint32Array(1); crypto.getRandomValues(a); return a[0] % n; };
const chips = (name, list, cur, label) => `<div class="kfold-shapes" role="group" aria-label="${label}">${list.map(([v, t]) => `<button data-${name}="${v}" aria-pressed="${String(v) === String(cur)}">${t}</button>`).join('')}</div>`;
const shell = (cls, top, stage, cap, tools) => `<div class="kfold ${cls}">${top}<div class="kfold-stage">${stage}</div><p class="kfold-cap" role="status">${cap}</p><div class="kfold-tools">${tools}</div></div>`;
const btn = (act, text, extra = '') => `<button class="kbtn" data-act="${act}" ${extra}>${text}</button>`;
function on(box, act, fn) { box.querySelectorAll(`[data-act="${act}"]`).forEach((b) => b.addEventListener('click', fn)); }
const frac = (k, n) => `<span class="kfr" data-plain="${k}/${n}"><sup>${k}</sup><span>/</span><sub>${n}</sub></span>`;
const fmt = (v, dp) => (dp ? v.toFixed(dp) : String(Math.round(v)));

// ---------- number line ----------
// Tap the line to put down a starting point, tap again to jump. Each jump is drawn as an arc and named.
const RANGES = {
  '0-10': { min: 0, max: 10, step: 1, label: 1, name: '0 to 10' },
  '0-20': { min: 0, max: 20, step: 1, label: 2, name: '0 to 20' },
  '0-100': { min: 0, max: 100, step: 1, label: 10, name: '0 to 100' },
  '0-1000': { min: 0, max: 1000, step: 10, label: 100, name: '0 to 1000' },
  '-10-10': { min: -10, max: 10, step: 1, label: 2, name: '−10 to 10' },
  'dec': { min: 0, max: 1, step: 0.1, label: 0.1, dp: 1, name: '0 to 1 (tenths)' },
  'dec2': { min: 0, max: 2, step: 0.1, label: 0.5, dp: 1, name: '0 to 2' },
};
export function mountNumberLine(box, cfg = {}, esc = (s) => s) {
  const ranges = cfg.ranges || ['0-20', '0-100'];
  const fr = cfg.den ? { den: cfg.den, max: cfg.max || 2 } : null; // fractions line: 0 to max in steps of 1/den
  const st = { r: ranges[0], pts: [] };
  const R = () => (fr ? { min: 0, max: fr.max, step: 1 / fr.den, label: 1 / fr.den } : RANGES[st.r]);
  const lab = (v) => {
    const r = R();
    if (fr) { const k = Math.round(v * fr.den); return k % fr.den === 0 ? String(k / fr.den) : frac(k, fr.den); }
    return fmt(v, r.dp).replace('-', '−');
  };
  const plain = (v) => (fr ? (() => { const k = Math.round(v * fr.den); return k % fr.den === 0 ? String(k / fr.den) : `${k}/${fr.den}`; })() : fmt(v, R().dp).replace('-', '−'));
  function caption() {
    if (!st.pts.length) return 'Tap the line to put down a starting point. Tap again to make a jump.';
    let t = `Start at ${lab(st.pts[0])}.`;
    for (let i = 1; i < st.pts.length; i++) {
      const d = st.pts[i] - st.pts[i - 1], sz = Math.abs(d);
      const dtxt = fr ? lab(sz) : fmt(sz, R().dp);
      t += ` ${d >= 0 ? 'Jump forward' : 'Jump back'} ${dtxt} to ${lab(st.pts[i])}.`;
    }
    if (st.pts.length > 2) { const tot = st.pts[st.pts.length - 1] - st.pts[0]; t += ` Altogether ${tot >= 0 ? 'forward' : 'back'} ${fr ? lab(Math.abs(tot)) : fmt(Math.abs(tot), R().dp)}.`; }
    return t;
  }
  function draw() {
    // narrower drawing on small screens so the numbers stay readable
    const r = R(), W = Math.round(Math.max(400, Math.min(1000, (box.clientWidth || 800) * 1.3))), H = 190, pad = 34, y = 140;
    const X = (v) => pad + ((v - r.min) / (r.max - r.min)) * (W - 2 * pad);
    const n = Math.round((r.max - r.min) / r.step);
    let svg = `<line x1="${pad - 20}" y1="${y}" x2="${W - pad + 20}" y2="${y}" class="nl-axis"/>`;
    for (let i = 0; i <= n; i++) {
      const v = r.min + i * r.step, x = X(v);
      const every = !fr && W < 800 && r.max - r.min >= 100 && (r.max - r.min) / r.label > 10 ? 2 : 1;
      const major = Math.abs(Math.round(v / (r.label * every)) * r.label * every - v) < 1e-9 || i === 0 || i === n;
      const mid = !major && n > 20 && Math.abs(Math.round(v / (r.label / 2)) * (r.label / 2) - v) < 1e-9;
      svg += `<line x1="${x}" y1="${y - (major ? 14 : mid ? 10 : 6)}" x2="${x}" y2="${y + (major ? 14 : mid ? 10 : 6)}" class="nl-tick${major ? ' major' : ''}"/>`;
      if (major) svg += fr ? `<foreignObject x="${x - 30}" y="${y + 16}" width="60" height="44"><div class="nl-flab">${lab(v)}</div></foreignObject>` : `<text x="${x}" y="${y + 40}" class="nl-lab">${lab(v)}</text>`;
    }
    st.pts.forEach((v, i) => {
      if (i) {
        const x1 = X(st.pts[i - 1]), x2 = X(v), hgt = Math.min(95, 24 + Math.abs(x2 - x1) * 0.35), mx = (x1 + x2) / 2;
        const d = v - st.pts[i - 1];
        svg += `<path d="M${x1} ${y - 4} Q ${mx} ${y - hgt * 2} ${x2} ${y - 4}" class="nl-jump"/>`;
        svg += `<polygon points="${x2},${y - 4} ${x2 - (d >= 0 ? 12 : -12)},${y - 14} ${x2 - (d >= 0 ? 3 : -3)},${y - 18}" class="nl-head"/>`;
        svg += `<text x="${mx}" y="${y - hgt - 8}" class="nl-jlab">${d >= 0 ? '+' : '−'}${fr ? plain(Math.abs(d)) : fmt(Math.abs(d), r.dp)}</text>`;
      }
      svg += `<circle cx="${X(v)}" cy="${y}" r="11" class="nl-pt${i === 0 ? ' start' : ''}"/>`;
    });
    box.innerHTML = shell('knl',
      fr ? '' : (ranges.length > 1 ? chips('range', ranges.map((k) => [k, RANGES[k].name]), st.r, 'Number line') : ''),
      `<svg viewBox="0 0 ${W} ${H}" class="nl-svg" role="img" aria-label="Number line from ${plain(r.min)} to ${plain(r.max)}">${svg}</svg>`,
      caption(),
      `${btn('left', '◀', 'aria-label="Move the last point left"')}${btn('right', '▶', 'aria-label="Move the last point right"')}${btn('undo', 'Undo')}${btn('clear', 'Clear')}`);
    const sv = box.querySelector('svg');
    sv.addEventListener('click', (e) => {
      const p = sv.createSVGPoint(); p.x = e.clientX; p.y = e.clientY;
      const q = p.matrixTransform(sv.getScreenCTM().inverse());
      let v = r.min + ((q.x - pad) / (W - 2 * pad)) * (r.max - r.min);
      v = Math.max(r.min, Math.min(r.max, Math.round(v / r.step) * r.step));
      v = Number(v.toFixed(6));
      if (st.pts.length < 8) st.pts.push(v); draw();
    });
    box.querySelectorAll('[data-range]').forEach((b) => b.addEventListener('click', () => { st.r = b.dataset.range; st.pts = []; draw(); }));
    const nudge = (d) => { if (!st.pts.length) return; const i = st.pts.length - 1; st.pts[i] = Number(Math.max(r.min, Math.min(r.max, st.pts[i] + d * r.step)).toFixed(6)); draw(); };
    on(box, 'left', () => nudge(-1)); on(box, 'right', () => nudge(1));
    on(box, 'undo', () => { st.pts.pop(); draw(); }); on(box, 'clear', () => { st.pts = []; draw(); });
  }
  draw();
}

// ---------- dice ----------
const PIPS = { 1: [[50, 50]], 2: [[28, 28], [72, 72]], 3: [[25, 25], [50, 50], [75, 75]], 4: [[28, 28], [72, 28], [28, 72], [72, 72]],
  5: [[26, 26], [74, 26], [50, 50], [26, 74], [74, 74]], 6: [[28, 24], [72, 24], [28, 50], [72, 50], [28, 76], [72, 76]] };
export function mountDice(box, cfg = {}) {
  const st = { count: cfg.count || 1, sides: cfg.sides || 6, vals: [], rolls: [], busy: false };
  const face = (v) => (st.sides === 6 && v
    ? `<svg viewBox="0 0 100 100" class="kdie" aria-hidden="true"><rect x="4" y="4" width="92" height="92" rx="18"/>${PIPS[v].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="9"/>`).join('')}</svg>`
    : `<div class="kdie num${st.sides === 10 ? ' ten' : ''}" aria-hidden="true">${v ?? '?'}</div>`);
  function caption() {
    if (!st.vals.length) return `Tap Roll to roll ${st.count === 1 ? 'the dice' : `${w(st.count)} dice`}.`;
    const tot = st.vals.reduce((a, b) => a + b, 0);
    if (st.count === 1) return `You rolled ${st.vals[0]}.`;
    return `You rolled ${st.vals.join(' and ')}. Together that's ${tot}.${st.count === 2 ? ` ${Math.max(...st.vals)} take away ${Math.min(...st.vals)} is ${Math.max(...st.vals) - Math.min(...st.vals)}.` : ''}`;
  }
  function draw() {
    box.innerHTML = shell('kdice',
      `<div class="kfold-tools">${chips('count', [[1, 'One dice'], [2, 'Two dice'], [3, 'Three dice']], st.count, 'How many dice')}${chips('sides', [[6, '1–6'], [10, '0–9'], [12, '1–12']], st.sides, 'Dice numbers')}</div>`,
      `<div class="kdice-row" aria-live="polite">${Array.from({ length: st.count }, (_, i) => face(st.vals[i])).join('')}</div>
       ${st.rolls.length ? `<p class="kdice-log">Rolls so far: ${st.rolls.slice(-10).join(', ')}</p>` : ''}`,
      caption(), `<button class="kbtn primary" data-act="roll">🎲 Roll</button>${btn('clear', 'Start again')}`);
    box.querySelectorAll('[data-count]').forEach((b) => b.addEventListener('click', () => { st.count = Number(b.dataset.count); st.vals = []; draw(); }));
    box.querySelectorAll('[data-sides]').forEach((b) => b.addEventListener('click', () => { st.sides = Number(b.dataset.sides); st.vals = []; st.rolls = []; draw(); }));
    on(box, 'clear', () => { st.vals = []; st.rolls = []; draw(); });
    on(box, 'roll', () => {
      if (st.busy) return; st.busy = true;
      const pick = () => Array.from({ length: st.count }, () => (st.sides === 10 ? rnd(10) : 1 + rnd(st.sides)));
      let k = 0; const row = box.querySelector('.kdice-row');
      const spin = setInterval(() => {
        row.innerHTML = pick().map((v) => face(v)).join(''); row.classList.add('rolling');
        if (++k >= 6) { clearInterval(spin); st.vals = pick(); st.rolls.push(st.count === 1 ? st.vals[0] : st.vals.reduce((a, b) => a + b, 0)); st.busy = false; draw(); }
      }, 70);
    });
  }
  draw();
}

// ---------- base-10 blocks ----------
const PV = { thousands: [1000, 'thousand', 'Thousands'], hundreds: [100, 'hundred', 'Hundreds'], tens: [10, 'ten', 'Tens'], ones: [1, 'one', 'Ones'] };
export function mountBase10(box, cfg = {}) {
  const cols = cfg.cols || ['hundreds', 'tens', 'ones'];
  const st = Object.fromEntries(cols.map((c) => [c, 0]));
  if (cfg.start) { let v = cfg.start; cols.forEach((c) => { st[c] = Math.floor(v / PV[c][0]); v %= PV[c][0]; }); }
  const total = () => cols.reduce((a, c) => a + st[c] * PV[c][0], 0);
  const block = (c) => (c === 'ones' ? '<i class="b10 one"></i>' : c === 'tens' ? '<i class="b10 rod"></i>' : c === 'hundreds' ? '<i class="b10 flat"></i>' : '<i class="b10 cube"></i>');
  function caption() {
    const t = total();
    if (!t) return 'Tap + to add blocks. Ten of one kind can be swapped for one of the next.';
    const parts = cols.filter((c) => st[c]).map((c) => plural(st[c], PV[c][1], c === 'ones' ? 'ones' : PV[c][1] + 's'));
    const say = parts.length > 1 ? `${parts.slice(0, -1).join(', ')} and ${parts[parts.length - 1]}` : parts[0];
    const over = cols.find((c, i) => i > 0 && st[c] >= 10);
    return `${cap1(say)}. That's ${t}.${over ? ` You have ${st[over]} ${over}: swap ten of them for one of the ${cols[cols.indexOf(over) - 1]}.` : ''}`;
  }
  function draw() {
    box.innerHTML = shell('kb10', '',
      `<div class="kb10-mat" style="grid-template-columns:repeat(${cols.length},1fr)">${cols.map((c, i) => `<div class="kb10-col" data-col="${c}">
        <p class="kb10-h">${PV[c][2]}</p>
        <div class="kb10-blocks ${c}">${Array.from({ length: Math.min(st[c], 20) }, () => block(c)).join('')}${st[c] > 20 ? `<span class="kb10-more">+${st[c] - 20}</span>` : ''}</div>
        <p class="kb10-n">${st[c]}</p>
        <div class="kb10-btns"><button class="kbtn" data-add="${c}" aria-label="Add one ${PV[c][1]}">+</button><button class="kbtn" data-sub="${c}" aria-label="Take away one ${PV[c][1]}" ${st[c] ? '' : 'disabled'}>−</button></div>
        <div class="kb10-btns">${i > 0 ? `<button class="kbtn small" data-up="${c}" ${st[c] >= 10 ? '' : 'disabled'} aria-label="Swap ten ${c} for one ${PV[cols[i - 1]][1]}">10 ⇒ 1</button>` : ''}${i < cols.length - 1 ? `<button class="kbtn small" data-down="${c}" ${st[c] ? '' : 'disabled'} aria-label="Swap one ${PV[c][1]} for ten ${cols[i + 1]}">1 ⇒ 10</button>` : ''}</div>
      </div>`).join('')}</div>`,
      caption(), btn('clear', 'Clear'));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { st[b.dataset.add] = Math.min(99, st[b.dataset.add] + 1); draw(); }));
    box.querySelectorAll('[data-sub]').forEach((b) => b.addEventListener('click', () => { st[b.dataset.sub] = Math.max(0, st[b.dataset.sub] - 1); draw(); }));
    box.querySelectorAll('[data-up]').forEach((b) => b.addEventListener('click', () => { const c = b.dataset.up, i = cols.indexOf(c); st[c] -= 10; st[cols[i - 1]]++; draw(); }));
    box.querySelectorAll('[data-down]').forEach((b) => b.addEventListener('click', () => { const c = b.dataset.down, i = cols.indexOf(c); st[c]--; st[cols[i + 1]] += 10; draw(); }));
    on(box, 'clear', () => { cols.forEach((c) => { st[c] = 0; }); draw(); });
  }
  draw();
}

// ---------- arrays ----------
export function mountArray(box, cfg = {}) {
  const max = cfg.max || 10;
  const st = { r: cfg.rows || 3, c: cfg.cols || 4, split: 0 };
  function caption() {
    const t = st.r * st.c;
    let s = `${cap1(w(st.r))} ${st.r === 1 ? 'row' : 'rows'} of ${w(st.c)} is ${t}. ${st.r} × ${st.c} = ${t}.`;
    if (st.split) s += ` Split it: ${st.r} × ${st.split} = ${st.r * st.split} and ${st.r} × ${st.c - st.split} = ${st.r * (st.c - st.split)}. ${st.r * st.split} + ${st.r * (st.c - st.split)} = ${t}.`;
    return s;
  }
  function draw() {
    const W = 100 * st.c, H = 100 * st.r;
    let dots = '';
    for (let i = 0; i < st.r; i++) for (let j = 0; j < st.c; j++) dots += `<circle cx="${50 + j * 100}" cy="${50 + i * 100}" r="34" class="${st.split && j >= st.split ? 'b' : 'a'}"/>`;
    const line = st.split ? `<line x1="${st.split * 100}" y1="-10" x2="${st.split * 100}" y2="${H + 10}" class="arr-split"/>` : '';
    const stepper = (k, label) => `<div class="kstepper"><span>${label}</span><button class="kbtn" data-dec="${k}" aria-label="Fewer ${label.toLowerCase()}">−</button><b>${st[k]}</b><button class="kbtn" data-inc="${k}" aria-label="More ${label.toLowerCase()}">+</button></div>`;
    box.innerHTML = shell('karr', `<div class="kfold-tools">${stepper('r', 'Rows')}${stepper('c', 'Columns')}</div>`,
      `<svg viewBox="-10 -10 ${W + 20} ${H + 20}" class="arr-svg" role="img" aria-label="${st.r} rows of ${st.c}">${dots}${line}</svg>`,
      caption(), `${btn('turn', '↻ Turn it')}${btn('split', st.split ? 'Move the split' : '✂ Split it')}${st.split ? btn('join', 'Join') : ''}`);
    box.querySelectorAll('[data-inc]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.inc; st[k] = Math.min(max, st[k] + 1); st.split = 0; draw(); }));
    box.querySelectorAll('[data-dec]').forEach((b) => b.addEventListener('click', () => { const k = b.dataset.dec; st[k] = Math.max(1, st[k] - 1); st.split = 0; draw(); }));
    on(box, 'turn', () => { [st.r, st.c] = [st.c, st.r]; st.split = 0; draw(); });
    on(box, 'split', () => { if (st.c > 1) { st.split = st.split >= st.c - 1 ? 1 : st.split + 1; draw(); } });
    on(box, 'join', () => { st.split = 0; draw(); });
  }
  draw();
}

// ---------- bar model ----------
export function mountBar(box, cfg = {}) {
  const st = { mode: cfg.mode || 'part', a: cfg.a ?? 12, b: cfg.b ?? 7, hide: null };
  const lim = cfg.max || 100;
  function caption() {
    const { a, b } = st;
    if (st.mode === 'part') {
      if (st.hide === 'w') return `${a} and ${b} make the whole. What is the whole? (${a} + ${b} = ?)`;
      if (st.hide === 'b') return `The whole is ${a + b}. One part is ${a}. What is the other part? (${a + b} − ${a} = ?)`;
      return `${a} and ${b} make ${a + b}. ${a} + ${b} = ${a + b}, and ${a + b} − ${b} = ${a}.`;
    }
    const big = Math.max(a, b), small = Math.min(a, b);
    if (st.hide === 'd') return `How much more is ${big} than ${small}?`;
    return big === small ? `Both bars are ${a}. They are the same.` : `${big} is ${big - small} more than ${small}. ${big} − ${small} = ${big - small}.`;
  }
  function draw() {
    const { a, b } = st, q = (k, v) => (st.hide === k ? '?' : v);
    let stage;
    if (st.mode === 'part') {
      const tot = Math.max(1, a + b);
      stage = `<div class="kbar-m"><div class="kbar-row"><div class="kbar-seg whole" style="flex:1">${q('w', a + b)}</div></div>
        <div class="kbar-row"><div class="kbar-seg pa" style="flex:${Math.max(a, 0.001) / tot}">${a}</div><div class="kbar-seg pb" style="flex:${Math.max(b, 0.001) / tot}">${q('b', b)}</div></div></div>`;
    } else {
      const big = Math.max(a, b, 1);
      stage = `<div class="kbar-m"><div class="kbar-row"><div class="kbar-seg pa" style="width:${(a / big) * 100}%">${a}</div></div>
        <div class="kbar-row"><div class="kbar-seg pb" style="width:${(b / big) * 100}%">${b}</div>${a !== b ? `<div class="kbar-diff" style="width:${(Math.abs(a - b) / big) * 100}%;${b > a ? 'display:none' : ''}">${q('d', a - b)}</div>` : ''}</div>
        ${b > a ? `<div class="kbar-row"><div style="width:${(a / big) * 100}%"></div><div class="kbar-diff" style="width:${((b - a) / big) * 100}%">${q('d', b - a)}</div></div>` : ''}</div>`;
    }
    const num = (k, label) => `<label class="kbar-in"><span>${label}</span><input type="number" inputmode="numeric" min="0" max="${lim}" value="${st[k]}" data-num="${k}"></label>`;
    box.innerHTML = shell('kbarmodel',
      `${chips('mode', [['part', 'Parts and whole'], ['compare', 'Compare']], st.mode, 'Bar model')}<div class="kfold-tools">${num('a', st.mode === 'part' ? 'Part' : 'Top bar')}${num('b', st.mode === 'part' ? 'Part' : 'Bottom bar')}</div>`,
      stage, caption(),
      st.mode === 'part' ? `${btn('hw', st.hide === 'w' ? 'Show the whole' : 'Hide the whole')}${btn('hb', st.hide === 'b' ? 'Show the part' : 'Hide a part')}` : btn('hd', st.hide === 'd' ? 'Show the difference' : 'Hide the difference'));
    box.querySelectorAll('[data-mode]').forEach((b2) => b2.addEventListener('click', () => { st.mode = b2.dataset.mode; st.hide = null; draw(); }));
    box.querySelectorAll('[data-num]').forEach((inp) => inp.addEventListener('change', () => { st[inp.dataset.num] = Math.max(0, Math.min(lim, Math.round(Number(inp.value) || 0))); draw(); }));
    on(box, 'hw', () => { st.hide = st.hide === 'w' ? null : 'w'; draw(); });
    on(box, 'hb', () => { st.hide = st.hide === 'b' ? null : 'b'; draw(); });
    on(box, 'hd', () => { st.hide = st.hide === 'd' ? null : 'd'; draw(); });
  }
  draw();
}

// ---------- spinner ----------
const SCOL = [['red', '#E5484D', 'Red'], ['blue', '#2445C4', 'Blue'], ['yellow', '#F5C518', 'Yellow'], ['green', '#1F9D55', 'Green']];
export function mountSpinner(box, cfg = {}) {
  const st = { n: cfg.sections || 4, cols: [], angle: 0, last: null, tally: {}, spins: 0, busy: false };
  const reset = () => { st.cols = Array.from({ length: st.n }, (_, i) => i % SCOL.length); st.tally = {}; st.spins = 0; st.last = null; };
  reset();
  const name = (i) => SCOL[i][2];
  function caption() {
    if (!st.spins) return 'Tap a section to change its colour. Then spin!';
    const counts = SCOL.map((c, i) => [i, st.tally[i] || 0]).filter(([i, k]) => k || st.cols.includes(i));
    return `${st.last != null ? `Landed on ${name(st.cols[st.last]).toLowerCase()}. ` : ''}After ${plural(st.spins, 'spin')}: ${counts.map(([i, k]) => `${name(i)} ${k}`).join(', ')}.`;
  }
  function draw() {
    const R = 100, seg = 360 / st.n;
    const arc = (i) => {
      const a0 = (i * seg - 90) * Math.PI / 180, a1 = ((i + 1) * seg - 90) * Math.PI / 180;
      return `<path d="M0 0 L${R * Math.cos(a0)} ${R * Math.sin(a0)} A${R} ${R} 0 ${seg > 180 ? 1 : 0} 1 ${R * Math.cos(a1)} ${R * Math.sin(a1)} Z" style="fill:${SCOL[st.cols[i]][1]}" data-seg="${i}" class="sp-seg${st.last === i ? ' hit' : ''}" role="button" aria-label="Section ${i + 1}, ${name(st.cols[i])}. Tap to change colour"/>`;
    };
    box.innerHTML = shell('kspin', chips('n', [[2, '2'], [3, '3'], [4, '4'], [6, '6'], [8, '8']], st.n, 'Sections'),
      `<svg viewBox="-110 -118 220 228" class="sp-svg">${Array.from({ length: st.n }, (_, i) => arc(i)).join('')}<circle r="${R}" class="sp-rim"/>
        <g class="sp-needle" style="transform:rotate(${st.angle}deg)"><polygon points="0,-88 7,0 -7,0"/><circle r="10"/></g></svg>`,
      caption(), `<button class="kbtn primary" data-act="spin">Spin</button>${btn('ten', 'Spin 10 times')}${btn('clear', 'Start again')}`);
    box.querySelectorAll('[data-seg]').forEach((p) => p.addEventListener('click', () => { if (st.spins) return; const i = Number(p.dataset.seg); st.cols[i] = (st.cols[i] + 1) % SCOL.length; draw(); }));
    box.querySelectorAll('[data-n]').forEach((b) => b.addEventListener('click', () => { st.n = Number(b.dataset.n); reset(); draw(); }));
    const land = () => { const i = rnd(st.n); const a = i * seg + 6 + rnd(Math.max(1, Math.floor(seg - 12))); return [i, a]; };
    on(box, 'spin', () => {
      if (st.busy) return; st.busy = true;
      const [i, a] = land(); const target = Math.ceil(st.angle / 360) * 360 + 720 + a;
      const g = box.querySelector('.sp-needle'); g.style.transition = 'transform 1.1s cubic-bezier(.2,.7,.2,1)'; g.style.transform = `rotate(${target}deg)`;
      setTimeout(() => { st.angle = target; st.last = i; st.tally[st.cols[i]] = (st.tally[st.cols[i]] || 0) + 1; st.spins++; st.busy = false; draw(); }, 1150);
    });
    on(box, 'ten', () => { for (let k = 0; k < 10; k++) { const [i, a] = land(); st.angle = a; st.last = i; st.tally[st.cols[i]] = (st.tally[st.cols[i]] || 0) + 1; st.spins++; } draw(); });
    on(box, 'clear', () => { reset(); st.angle = 0; draw(); });
  }
  draw();
}

// ---------- money ----------
// Plain drawn coins and notes with their values (not pictures of real money).
const COINS = [[5, '5c'], [10, '10c'], [20, '20c'], [50, '50c'], [100, '$1'], [200, '$2']];
const NOTES = [[500, '$5'], [1000, '$10'], [2000, '$20'], [5000, '$50'], [10000, '$100']];
const money = (c) => (c % 100 === 0 ? `$${c / 100}` : c < 100 ? `${c}c` : `$${(c / 100).toFixed(2)}`);
const moneyWords = (c) => {
  const d = Math.floor(c / 100), k = c % 100;
  return [d ? `${d} ${d === 1 ? 'dollar' : 'dollars'}` : '', k ? `${k} ${k === 1 ? 'cent' : 'cents'}` : ''].filter(Boolean).join(' and ') || 'nothing';
};
export function mountMoney(box, cfg = {}) {
  const kinds = cfg.notes ? [...COINS, ...NOTES] : COINS;
  const st = { on: [] };
  const item = (v, label, i) => `<button class="kmoney ${v >= 500 ? 'note n' + v : v >= 100 ? 'coin gold' : 'coin silver'}${v === 50 ? ' fifty' : ''}" ${i == null ? `data-add="${v}"` : `data-del="${i}"`} aria-label="${i == null ? 'Add' : 'Take away'} ${money(v)}">${label}</button>`;
  function caption() {
    if (!st.on.length) return 'Tap a coin or note to put it on the mat. Tap it on the mat to take it off.';
    const t = st.on.reduce((a, b) => a + b, 0);
    return `${plural(st.on.length, cfg.notes ? 'piece' : 'coin')} on the mat. That's ${money(t)}: ${moneyWords(t)}.`;
  }
  function draw() {
    const sorted = st.on.map((v, i) => [v, i]).sort((x, y) => y[0] - x[0]);
    box.innerHTML = shell('kmon', `<div class="kmoney-tray" role="group" aria-label="Coins${cfg.notes ? ' and notes' : ''}">${kinds.map(([v, l]) => item(v, l)).join('')}</div>`,
      `<div class="kmoney-mat">${sorted.map(([v, i]) => item(v, money(v), i)).join('') || '<span class="kmoney-empty">Mat</span>'}</div>`,
      caption(), btn('clear', 'Clear the mat'));
    box.querySelectorAll('[data-add]').forEach((b) => b.addEventListener('click', () => { if (st.on.length < 30) st.on.push(Number(b.dataset.add)); draw(); }));
    box.querySelectorAll('[data-del]').forEach((b) => b.addEventListener('click', () => { st.on.splice(Number(b.dataset.del), 1); draw(); }));
    on(box, 'clear', () => { st.on = []; draw(); });
  }
  draw();
}

export const KIT = { numberline: mountNumberLine, dice: mountDice, base10: mountBase10, array: mountArray, bar: mountBar, spinner: mountSpinner, money: mountMoney };
