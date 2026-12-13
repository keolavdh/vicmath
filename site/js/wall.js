// On-screen fraction wall with a ruler line. Stands in for the printed fraction wall and ruler the lesson plans use:
// slide the line to the end of a piece and every piece that ends on the same line is an equivalent fraction.
const NAMES = { 1: ['whole', 'wholes'], 2: ['half', 'halves'], 3: ['third', 'thirds'], 4: ['quarter', 'quarters'], 5: ['fifth', 'fifths'],
  6: ['sixth', 'sixths'], 7: ['seventh', 'sevenths'], 8: ['eighth', 'eighths'], 9: ['ninth', 'ninths'], 10: ['tenth', 'tenths'], 11: ['eleventh', 'elevenths'], 12: ['twelfth', 'twelfths'] };
const gcd = (a, b) => (b ? gcd(b, a % b) : a);
const frac = (k, n) => `${k}/${n}`;
const fracHtml = (k, n) => `<span class="kfr" data-plain="${k}/${n}"><sup>${k}</sup><span>/</span><sub>${n}</sub></span>`;

export function mountWall(box, cfg = {}, esc = (s) => s) {
  const rows = (cfg.rows || [1, 2, 3, 4, 5, 6, 8, 9, 10, 12]).filter((n) => NAMES[n]);
  const L = rows.reduce((a, n) => (a * n) / gcd(a, n), 1);             // common denominator for exact positions
  const edges = [...new Set(rows.flatMap((n) => Array.from({ length: n + 1 }, (_, k) => (k * L) / n)))].sort((a, b) => a - b);
  const start = Math.round((cfg.start ?? 1 / 2) * L);
  const st = { pos: start, on: new Set() };

  const aligned = (p) => rows.filter((n) => (p * n) % L === 0).map((n) => [(p * n) / L, n]);
  function caption() {
    if (st.pos == null) return { html: 'Drag the ruler line, or use the arrows, to the end of a piece. Tap pieces to colour them.', say: '' };
    if (st.pos === 0) return { html: 'The line is at zero. Move it to the end of a piece.' };
    if (st.pos === L) return { html: 'The line is at the end: every row makes one whole.' };
    const list = aligned(st.pos).filter(([k, n]) => n > 1);
    const [k0, n0] = list[0];
    if (list.length === 1) return { html: `The line is at ${fracHtml(k0, n0)}. No other row has a piece that ends here.` };
    return { html: `The line is at ${fracHtml(k0, n0)}. These are equivalent, the same amount: ${list.map(([k, n]) => fracHtml(k, n)).join(' = ')}.` };
  }

  function draw() {
    const c = caption();
    box.innerHTML = `<div class="kfold kwall">
      <div class="kfold-stage"><div class="kwall-in">
        ${rows.map((n) => `<div class="kwrow" style="grid-template-columns:repeat(${n},1fr)">${Array.from({ length: n }, (_, k) => {
          const id = `${k}/${n}`, hit = st.pos != null && ((k + 1) * L) / n <= st.pos;
          return `<button class="kwcell${st.on.has(id) ? ' on' : ''}${hit ? ' hit' : ''}" data-cell="${id}" aria-label="${n === 1 ? 'One whole' : `One ${NAMES[n][0]}`}${st.on.has(id) ? ', coloured' : ''}">${n <= 12 ? (n === 1 ? '1' : fracHtml(1, n)) : ''}</button>`;
        }).join('')}</div>`).join('')}
        ${st.pos != null ? `<div class="kwline" style="left:${(st.pos / L) * 100}%" aria-hidden="true"></div>` : ''}
      </div></div>
      <p class="kfold-cap" role="status">${c.html}</p>
      <div class="kfold-tools">
        <button class="kbtn" data-act="prev" aria-label="Move the line left">◀</button>
        <input class="kwrange" type="range" min="0" max="${L}" step="1" value="${st.pos ?? 0}" aria-label="Ruler line">
        <button class="kbtn" data-act="next" aria-label="Move the line right">▶</button>
        <button class="kbtn" data-act="reset">Start again</button>
      </div></div>`;
    box.querySelectorAll('[data-cell]').forEach((b) => b.addEventListener('click', () => {
      const id = b.dataset.cell; st.on.has(id) ? st.on.delete(id) : st.on.add(id); draw();
    }));
    const step = (dir) => {
      const p = st.pos ?? 0;
      st.pos = dir > 0 ? (edges.find((e) => e > p) ?? L) : ([...edges].reverse().find((e) => e < p) ?? 0); draw();
    };
    box.querySelector('[data-act=prev]').onclick = () => step(-1);
    box.querySelector('[data-act=next]').onclick = () => step(1);
    box.querySelector('[data-act=reset]').onclick = () => { st.pos = start; st.on.clear(); draw(); };
    box.querySelector('.kwrange').addEventListener('change', (e) => { st.pos = snap(Number(e.target.value)); draw(); });
    // drag the line straight on the wall
    const wall = box.querySelector('.kwall-in');
    let dragging = false;
    const at = (e) => { const r = wall.getBoundingClientRect(); return Math.max(0, Math.min(1, (e.clientX - r.left) / r.width)) * L; };
    const line = box.querySelector('.kwline');
    wall.addEventListener('pointerdown', (e) => {
      if (!line) return;
      const r = wall.getBoundingClientRect(), lx = r.left + (st.pos / L) * r.width;
      if (Math.abs(e.clientX - lx) > 22) return;                    // only grab near the line; taps elsewhere colour pieces
      dragging = true; wall.setPointerCapture(e.pointerId); e.preventDefault();
    });
    wall.addEventListener('pointermove', (e) => { if (dragging && line) line.style.left = `${(at(e) / L) * 100}%`; });
    wall.addEventListener('pointerup', (e) => { if (dragging) { dragging = false; st.pos = snap(at(e)); draw(); } });
  }
  // snap to the nearest piece edge
  const snap = (p) => edges.reduce((best, e) => (Math.abs(e - p) < Math.abs(best - p) ? e : best), 0);
  draw();
}

export const fractionWords = (k, n) => (NAMES[n] ? `${k} ${k === 1 ? NAMES[n][0] : NAMES[n][1]}` : `${k} over ${n}`);
