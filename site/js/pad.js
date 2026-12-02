// Working-out pad (build guide §7.10). Never read, marked or sent anywhere.
const INKS = [['Ink', '#1B1F2A'], ['Blue', '#2445C4'], ['Orange', '#C2410C']];
let el = null;

export function openPad({ question, background = 'grid', keep = null, onClose = () => {} }) {
  closePad();
  const narrow = window.innerWidth < 760;
  el = document.createElement('div');
  el.className = `pad ${narrow ? 'full' : 'side'}`;
  el.setAttribute('role', 'dialog');
  el.setAttribute('aria-label', 'Working-out pad');
  el.innerHTML = `
    <div class="bar2">
      <button class="btn small tool" data-tool="pen" aria-pressed="true">Pen</button>
      <button class="btn small tool" data-size="thick" aria-pressed="false">Thick</button>
      <button class="btn small tool" data-tool="eraser" aria-pressed="false">Eraser</button>
      ${INKS.map(([n, c], i) => `<button class="btn small tool" data-ink="${c}" aria-pressed="${i === 0}" aria-label="${n} ink"><span class="swatch" style="background:${c}"></span></button>`).join('')}
      <span class="grow"></span>
      <button class="btn small" data-act="undo">Undo</button>
      <button class="btn small" data-act="clear">Clear</button>
      <select class="btn small" data-act="bg" aria-label="Background">
        <option value="blank">Blank</option><option value="grid">Grid</option><option value="pv">Place value columns</option>
      </select>
      <button class="btn small primary" data-act="close">Done</button>
    </div>
    ${question ? `<div class="pinned">${question}</div>` : ''}
    <canvas></canvas>`;
  document.body.appendChild(el);
  el.querySelector('[data-act=bg]').value = background;
  const cv = el.querySelector('canvas');
  const ctx = cv.getContext('2d');
  const strokes = keep ? keep.strokes : [];
  let tool = 'pen', ink = INKS[0][1], thick = false, bg = background, cur = null, penSeen = false;

  function size() {
    const r = cv.getBoundingClientRect(), d = window.devicePixelRatio || 1;
    cv.width = r.width * d; cv.height = r.height * d; ctx.setTransform(d, 0, 0, d, 0, 0); draw();
  }
  function drawBg(w, h) {
    ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
    if (bg === 'grid') {
      ctx.strokeStyle = '#D6E0F5'; ctx.lineWidth = 1;
      for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
      for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    } else if (bg === 'pv') {
      const cols = ['Th', 'H', 'T', 'O', '.', 't', 'h'], cw = w / cols.length;
      cols.forEach((c, i) => {
        ctx.fillStyle = c === '.' ? '#F5F6F8' : i % 2 ? '#FBFBFC' : '#F3F6FD'; ctx.fillRect(i * cw, 0, cw, h);
        ctx.fillStyle = '#5A6170'; ctx.font = '600 15px Inter, sans-serif'; ctx.textAlign = 'center'; ctx.fillText(c, i * cw + cw / 2, 22);
        ctx.strokeStyle = '#C9CFDB'; ctx.beginPath(); ctx.moveTo(i * cw, 0); ctx.lineTo(i * cw, h); ctx.stroke();
      });
    }
  }
  function draw() {
    const r = cv.getBoundingClientRect();
    drawBg(r.width, r.height);
    for (const s of strokes) {
      ctx.globalCompositeOperation = 'source-over';
      ctx.strokeStyle = s.eraser ? '#fff' : s.ink; ctx.lineWidth = s.w; ctx.lineCap = 'round'; ctx.lineJoin = 'round';
      ctx.beginPath(); s.pts.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.stroke();
    }
  }
  const pos = (e) => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  cv.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'pen') penSeen = true;
    if (penSeen && e.pointerType === 'touch') return; // palm rejection once a stylus is seen
    cv.setPointerCapture(e.pointerId);
    cur = { ink, w: tool === 'eraser' ? 24 : thick ? 7 : 3, eraser: tool === 'eraser', pts: [pos(e)] };
    strokes.push(cur); draw();
  });
  cv.addEventListener('pointermove', (e) => { if (!cur) return; cur.pts.push(pos(e)); draw(); });
  const end = () => { cur = null; };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  el.addEventListener('click', (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.tool) { tool = b.dataset.tool; el.querySelectorAll('[data-tool]').forEach((x) => x.setAttribute('aria-pressed', x === b)); }
    if (b.dataset.size) { thick = !thick; b.setAttribute('aria-pressed', thick); }
    if (b.dataset.ink) { ink = b.dataset.ink; tool = 'pen'; el.querySelectorAll('[data-ink]').forEach((x) => x.setAttribute('aria-pressed', x === b)); el.querySelectorAll('[data-tool]').forEach((x) => x.setAttribute('aria-pressed', x.dataset.tool === 'pen')); }
    if (b.dataset.act === 'undo') { strokes.pop(); draw(); }
    if (b.dataset.act === 'clear') { strokes.length = 0; draw(); }
    if (b.dataset.act === 'close') { closePad(); onClose({ strokes, background: bg }); }
  });
  el.querySelector('[data-act=bg]').addEventListener('change', (e) => { bg = e.target.value; draw(); });
  el.addEventListener('keydown', (e) => { if (e.key === 'Escape') { closePad(); onClose({ strokes, background: bg }); } });
  window.addEventListener('resize', size, { once: true });
  requestAnimationFrame(size);
  el.querySelector('[data-act=close]').focus();
}
export function closePad() { if (el) { el.remove(); el = null; } }
