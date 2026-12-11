// On-screen paper shapes: pick a shape, fold or split it into equal parts, tap parts to colour them.
// Stands in for the paper squares, strips and circles the lesson plans use.
const NAMES = { 1: ['whole', 'whole'], 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'], 8: ['eighth', 'eighths'], 10: ['tenth', 'tenths'], 12: ['twelfth', 'twelfths'] };
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve'];
const SHAPES = {
  square: { label: 'Square', w: 100, h: 100 },
  rectangle: { label: 'Rectangle', w: 160, h: 100 },
  circle: { label: 'Circle', w: 100, h: 100 },
  strip: { label: 'Strip', w: 220, h: 44 },
};
const fracWord = (k, n) => (n === 1 ? 'the whole shape' : `${WORDS[k] || k} ${k === 1 ? NAMES[n][0] : NAMES[n][1]}`);

// variants for each number of parts
function variants(shape, n) {
  if (n === 1) return ['whole'];
  if (shape === 'circle') return ['sectors'];
  if (shape === 'strip') return ['v'];
  const v = ['v', 'h'];
  if ([4, 6, 8, 10, 12].includes(n)) v.unshift('grid');
  if (shape === 'square' && [2, 4, 8].includes(n)) v.push('diag');
  return v;
}

const poly = (pts) => `M${pts.map((p) => p.join(',')).join('L')}Z`;
function rects(W, H, cols, rows) {
  const out = [];
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x0 = (W * c) / cols, x1 = (W * (c + 1)) / cols, y0 = (H * r) / rows, y1 = (H * (r + 1)) / rows;
    out.push(poly([[x0, y0], [x1, y0], [x1, y1], [x0, y1]]));
  }
  return out;
}
const GRID = { 4: [2, 2], 6: [3, 2], 8: [4, 2], 10: [5, 2], 12: [4, 3] };

function parts(shape, n, variant, uneven) {
  const { w: W, h: H } = SHAPES[shape];
  if (shape === 'circle') {
    const c = 50, r = 50;
    if (uneven) return [sector(c, r, 0, 130), sector(c, r, 130, 360)];
    if (n === 1) return [`M50,0A50,50 0 1 1 49.99,0Z`];
    return Array.from({ length: n }, (_, k) => sector(c, r, (360 * k) / n, (360 * (k + 1)) / n));
  }
  if (uneven) {
    const x = W * 0.36;
    return [poly([[0, 0], [x, 0], [x, H], [0, H]]), poly([[x, 0], [W, 0], [W, H], [x, H]])];
  }
  if (n === 1) return rects(W, H, 1, 1);
  if (variant === 'grid') return rects(W, H, ...GRID[n]);
  if (variant === 'h') return rects(W, H, 1, n);
  if (variant === 'diag') {
    const C = [50, 50];
    if (n === 2) return [poly([[0, 0], [100, 0], [100, 100]]), poly([[0, 0], [100, 100], [0, 100]])];
    const ring = n === 4 ? [[0, 0], [100, 0], [100, 100], [0, 100]] : [[0, 0], [50, 0], [100, 0], [100, 50], [100, 100], [50, 100], [0, 100], [0, 50]];
    return ring.map((p, k) => poly([C, p, ring[(k + 1) % ring.length]]));
  }
  return rects(W, H, n, 1);
}
function sector(c, r, a0, a1) {
  const pt = (a) => [c + r * Math.sin((a * Math.PI) / 180), c - r * Math.cos((a * Math.PI) / 180)].map((v) => +v.toFixed(2));
  const [x0, y0] = pt(a0), [x1, y1] = pt(a1);
  return `M${c},${c}L${x0},${y0}A${r},${r} 0 ${a1 - a0 > 180 ? 1 : 0} 1 ${x1},${y1}Z`;
}

/** Draw the tool into `box`. cfg: { parts: [2,4,8], shapes?: [...], uneven?: bool }. Returns a function giving the spoken summary. */
export function mountFold(box, cfg = {}, esc = (s) => s) {
  const shapes = (cfg.shapes || Object.keys(SHAPES)).filter((s) => SHAPES[s]);
  const halving = (cfg.parts || [2, 4, 8]).every((n) => [2, 4, 8].includes(n));
  const counts = [1, ...(cfg.parts || [2, 4, 8])];
  const st = { shape: shapes[0], n: 1, vi: 0, uneven: false, on: new Set() };

  function caption() {
    if (st.uneven) return { text: 'These 2 parts are not the same size, so they are not halves.', warn: true };
    if (st.n === 1) return { text: halving ? 'This is one whole shape. Tap "Fold in half".' : 'This is one whole shape. Pick how many equal parts to make.' };
    const k = st.on.size;
    const base = `${WORDS[st.n]} equal parts. Each part is one ${NAMES[st.n][0]}.`;
    return { text: `${base[0].toUpperCase()}${base.slice(1)} ${k ? `You coloured ${fracWord(k, st.n)}${k === st.n ? ', that is the whole shape' : ''}.` : 'Tap the parts to colour them.'}` };
  }

  function draw() {
    const S = SHAPES[st.shape], vs = variants(st.shape, st.n), variant = vs[st.vi % vs.length];
    const ps = parts(st.shape, st.n, variant, st.uneven);
    const pad = 6, cap = caption();
    const nextFold = counts[counts.indexOf(st.n) + 1];
    box.innerHTML = `<div class="kfold">
      ${shapes.length > 1 ? `<div class="kfold-shapes" role="group" aria-label="Shape">${shapes.map((s) => `<button data-shape="${s}" aria-pressed="${s === st.shape}">${SHAPES[s].label}</button>`).join('')}</div>` : ''}
      <div class="kfold-stage"><svg viewBox="${-pad} ${-pad} ${S.w + pad * 2} ${S.h + pad * 2}" role="img" aria-label="${esc(cap.text)}">
        ${ps.map((d, k) => `<path d="${d}" data-part="${k}" class="${st.on.has(k) ? 'on' : ''}" tabindex="0" role="button" aria-pressed="${st.on.has(k)}" aria-label="Part ${k + 1}"></path>`).join('')}
      </svg></div>
      <p class="kfold-cap ${cap.warn ? 'warn' : ''}" role="status">${esc(cap.text)}</p>
      <div class="kfold-tools">
        ${halving
          ? `<button class="kbtn primary" data-act="fold" ${nextFold && !st.uneven ? '' : 'disabled'}>Fold in half</button>`
          : `<div class="kfold-n" role="group" aria-label="Equal parts">${counts.slice(1).map((n) => `<button data-n="${n}" aria-pressed="${n === st.n && !st.uneven}">${n}</button>`).join('')}</div>`}
        ${vs.length > 1 && !st.uneven ? `<button class="kbtn" data-act="turn">${halving ? 'Fold another way' : 'Cut another way'}</button>` : ''}
        ${cfg.uneven ? `<button class="kbtn" data-act="uneven" aria-pressed="${st.uneven}">Cut unevenly</button>` : ''}
        <button class="kbtn" data-act="reset">Start again</button>
      </div></div>`;
    box.querySelectorAll('[data-shape]').forEach((b) => (b.onclick = () => { st.shape = b.dataset.shape; st.vi = 0; st.on.clear(); draw(); }));
    box.querySelectorAll('[data-n]').forEach((b) => (b.onclick = () => { st.n = Number(b.dataset.n); st.uneven = false; st.vi = 0; st.on.clear(); draw(); }));
    box.querySelectorAll('[data-part]').forEach((p) => {
      const t = () => { const k = Number(p.dataset.part); st.on.has(k) ? st.on.delete(k) : st.on.add(k); draw(); };
      p.addEventListener('click', t);
      p.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); t(); } });
    });
    const act = (a, f) => { const b = box.querySelector(`[data-act=${a}]`); if (b) b.onclick = f; };
    act('fold', () => { st.n = nextFold; st.vi = 0; st.on.clear(); draw(); });
    act('turn', () => { st.vi++; st.on.clear(); draw(); });
    act('uneven', () => { st.uneven = !st.uneven; st.on.clear(); draw(); });
    act('reset', () => { st.n = 1; st.vi = 0; st.uneven = false; st.on.clear(); draw(); });
    box.dataset.say = cap.text;
  }
  draw();
  return () => caption().text;
}
