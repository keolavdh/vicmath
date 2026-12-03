// On-screen counters: five, ten and twenty frames with two-colour counters, and a sharing mat.
// Stands in for the counters and frames the lesson plans use.
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen',
  'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen', 'twenty'];
const SIZE = { five: 5, ten: 10, twenty: 20 };
const COLOURS = [['red', 'Red'], ['yellow', 'Yellow']];
const cap1 = (s) => s[0].toUpperCase() + s.slice(1);
const n = (k, one, many) => `${WORDS[k] ?? k} ${k === 1 ? one : many}`;

export function mountCounters(box, cfg = {}, esc = (s) => s) {
  if (cfg.mode === 'share') return mountShare(box, cfg, esc);
  const frames = cfg.frames || [cfg.frame || 'ten'];
  const st = { frame: frames[0], cells: Array(20).fill(null), colour: 'red' };

  function caption() {
    const size = SIZE[st.frame], on = st.cells.slice(0, size).filter(Boolean);
    const red = on.filter((c) => c === 'red').length, yel = on.length - red;
    if (!on.length) return `Tap a box to put a counter in it. The ${st.frame === 'twenty' ? 'twenty' : st.frame}-frame holds ${WORDS[size]}.`;
    let t = `${cap1(n(on.length, 'counter', 'counters'))}`;
    if (red && yel) t += `: ${WORDS[red]} red and ${WORDS[yel]} yellow`;
    t += '.';
    const left = size - on.length;
    t += left ? ` ${cap1(WORDS[left])} more ${left === 1 ? 'makes' : 'make'} ${WORDS[size]}.` : ` The frame is full: that's ${WORDS[size]}!`;
    if (st.frame === 'twenty' && on.length > 10 && on.length < 20) t += ` That's ten and ${WORDS[on.length - 10]} more.`;
    return t;
  }

  function draw() {
    const size = SIZE[st.frame], cap = caption();
    const blocks = st.frame === 'twenty' ? [0, 10] : [0];
    box.innerHTML = `<div class="kfold kcount">
      ${frames.length > 1 ? `<div class="kfold-shapes" role="group" aria-label="Frame">${frames.map((f) => `<button data-frame="${f}" aria-pressed="${f === st.frame}">${f === 'twenty' ? 'Twenty' : cap1(f)}-frame</button>`).join('')}</div>` : ''}
      <div class="kfold-stage"><div class="kframes">
        ${blocks.map((b0) => `<div class="kframe" style="grid-template-columns:repeat(5,1fr)">${Array.from({ length: Math.min(10, size - b0) }, (_, k) => {
          const i = b0 + k, c = st.cells[i];
          return `<button class="kcell" data-cell="${i}" aria-label="Box ${i + 1}${c ? `, ${c} counter` : ', empty'}">${c ? `<span class="kdot ${c}"></span>` : ''}</button>`;
        }).join('')}</div>`).join('')}
      </div></div>
      <p class="kfold-cap" role="status">${esc(cap)}</p>
      <div class="kfold-tools">
        <div class="kfold-n" role="group" aria-label="Counter colour">${COLOURS.map(([c, l]) => `<button data-colour="${c}" aria-pressed="${st.colour === c}"><span class="kdot ${c} small"></span> ${l}</button>`).join('')}</div>
        <button class="kbtn" data-act="add">+ 1</button><button class="kbtn" data-act="take">− 1</button>
        <button class="kbtn" data-act="clear">Clear</button>
      </div></div>`;
    box.querySelectorAll('[data-frame]').forEach((b) => (b.onclick = () => { st.frame = b.dataset.frame; st.cells.fill(null, SIZE[st.frame]); draw(); }));
    box.querySelectorAll('[data-colour]').forEach((b) => (b.onclick = () => { st.colour = b.dataset.colour; draw(); }));
    box.querySelectorAll('[data-cell]').forEach((b) => (b.onclick = () => { const i = Number(b.dataset.cell); st.cells[i] = st.cells[i] ? null : st.colour; draw(); }));
    const act = (a, f) => { const b = box.querySelector(`[data-act=${a}]`); if (b) b.onclick = f; };
    act('add', () => { const i = st.cells.slice(0, size).indexOf(null); if (i >= 0) { st.cells[i] = st.colour; draw(); } });
    act('take', () => { for (let i = size - 1; i >= 0; i--) if (st.cells[i]) { st.cells[i] = null; break; } draw(); });
    act('clear', () => { st.cells.fill(null); draw(); });
    box.dataset.say = cap;
  }
  draw();
}

function mountShare(box, cfg, esc) {
  // make the plates as big as the space allows, wrapping into rows when there are many groups
  function sizePlates() {
    const stage = box.querySelector('.kshare'), plates = [...box.querySelectorAll('.kplate')];
    if (!stage || !plates.length) return;
    const gap = 10, pile = box.querySelector('.kpile').offsetHeight + 12;
    const W = stage.clientWidth - 20, H = stage.clientHeight - 20 - pile, g = plates.length;
    let best = 40;
    for (let c = 1; c <= g; c++) { const r = Math.ceil(g / c); best = Math.max(best, Math.min((W - (c - 1) * gap) / c, (H - (r - 1) * gap) / r, 160)); }
    plates.forEach((p) => { p.style.width = `${Math.floor(best)}px`; });
  }
  addEventListener('resize', () => sizePlates());
  const maxG = cfg.maxGroups || 4;
  const st = { total: cfg.total || 12, groups: cfg.groups || 2, dealt: [] }; // dealt[i] = group index of counter i

  function counts() { const c = Array(st.groups).fill(0); st.dealt.forEach((g) => c[g]++); return c; }
  function caption() {
    const left = st.total - st.dealt.length, c = counts();
    if (!st.dealt.length) return `${cap1(n(st.total, 'counter', 'counters'))} to share between ${WORDS[st.groups]}. Tap "One each" to share them out.`;
    if (left >= st.groups) return `${cap1(WORDS[left])} left to share. Keep going: one each.`;
    const each = c[0];
    const part = { 2: 'half', 3: 'third', 4: 'quarter', 5: 'fifth', 6: 'sixth', 8: 'eighth' }[st.groups];
    if (!left) return `${cap1(WORDS[st.total])} shared between ${WORDS[st.groups]}: ${WORDS[each]} each. That's fair!${part ? ` Each group is one ${part} of the counters.` : ''}`;
    return `${cap1(WORDS[each])} each, and ${n(left, 'counter is', 'counters are')} left over. ${left === 1 ? "It can't" : "They can't"} be shared fairly.`;
  }
  function draw() {
    const left = st.total - st.dealt.length, c = counts(), cap = caption();
    box.innerHTML = `<div class="kfold kcount">
      <div class="kshare-set">
        <div class="kstepper"><span>Counters</span><button data-act="t-" aria-label="Fewer counters">−</button><b>${st.total}</b><button data-act="t+" aria-label="More counters">+</button></div>
        <div class="kstepper"><span>Groups</span><button data-act="g-" aria-label="Fewer groups">−</button><b>${st.groups}</b><button data-act="g+" aria-label="More groups">+</button></div>
      </div>
      <div class="kfold-stage kshare">
        <div class="kpile" aria-label="${left} counters still to share">${Array.from({ length: left }, () => '<span class="kdot red"></span>').join('')}</div>
        <div class="kplates" style="--g:${st.groups}">${c.map((k, g) => `<div class="kplate"><div class="kplate-dots">${Array.from({ length: k }, () => '<span class="kdot yellow"></span>').join('')}</div><b>${k}</b></div>`).join('')}</div>
      </div>
      <p class="kfold-cap ${left && left < st.groups ? 'warn' : ''}" role="status">${esc(cap)}</p>
      <div class="kfold-tools">
        <button class="kbtn primary" data-act="one" ${left >= st.groups ? '' : 'disabled'}>One each</button>
        <button class="kbtn" data-act="all" ${left >= st.groups ? '' : 'disabled'}>Share them all</button>
        <button class="kbtn" data-act="reset">Start again</button>
      </div></div>`;
    sizePlates();
    const act = (a, f) => { const b = box.querySelector(`[data-act="${a}"]`); if (b) b.onclick = f; };
    const restart = () => { st.dealt = []; draw(); };
    act('t-', () => { st.total = Math.max(1, st.total - 1); restart(); });
    act('t+', () => { st.total = Math.min(20, st.total + 1); restart(); });
    act('g-', () => { st.groups = Math.max(2, st.groups - 1); restart(); });
    act('g+', () => { st.groups = Math.min(maxG, st.groups + 1); restart(); });
    act('one', () => { // one round of 'one for you, one for me'; leftovers that can't go round stay in the pile
      if (st.total - st.dealt.length >= st.groups) for (let g = 0; g < st.groups; g++) st.dealt.push(g);
      draw();
    });
    act('all', () => { while (st.total - st.dealt.length >= st.groups) for (let g = 0; g < st.groups; g++) st.dealt.push(g); draw(); });
    act('reset', restart);
    box.dataset.say = cap;
  }
  draw();
}
