// VicMath child mode: one screen at a time, nothing to scroll.
import { renderStep, renderVisual } from './render.js';
import { generate, canGenerate, isRight } from './gen.js';
import { openPad, closePad } from './pad.js';
import * as store from './store.js';

let H = {}; // helpers from app.js: esc, catalogue, sequence, setTitle, typeset, openGate
export function initKid(helpers) { H = helpers; }

const $ = (s, r = document) => r.querySelector(s);
const enc = encodeURIComponent;
let cleanup = null;
function reset() { if (cleanup) cleanup(); cleanup = null; closePad(); }

// Scale an element down (never up) until it fits its box.
function fit(box, inner) {
  inner.style.transform = '';
  const s = Math.min(1, box.clientWidth / inner.scrollWidth, box.clientHeight / inner.scrollHeight);
  inner.style.transform = s < 1 ? `scale(${s})` : '';
}
function watchFit(box, inner) {
  fit(box, inner);
  const ro = new ResizeObserver(() => fit(box, inner));
  ro.observe(box);
  const prev = cleanup; cleanup = () => { ro.disconnect(); if (prev) prev(); };
}

function shell({ back, backLabel = 'Back', title, progress, strand }) {
  return `<div class="kscreen" ${strand ? `data-strand="${H.esc(strand)}"` : ''}>
    <div class="kbar">${back ? `<a class="kback" href="${back}" aria-label="${H.esc(backLabel)}"><span aria-hidden="true">‹</span></a>` : ''}
      <h1 class="ktitle" tabindex="-1">${H.esc(title)}</h1>${progress || ''}</div>
    <div class="kbody" id="kbody"></div>
    <div class="knav" id="knav"></div></div>`;
}

// ---------- tile screens (home, written methods, lesson list) ----------
function tileScreen(body, nav, tiles) {
  let page = 0;
  function draw() {
    const w = body.clientWidth, h = body.clientHeight, gap = 14;
    const minW = w < 520 ? 150 : 210, minH = h < 500 ? 96 : 120;
    const cols = Math.max(1, Math.min(tiles.length, Math.floor((w + gap) / (minW + gap))));
    const rows = Math.max(1, Math.floor((h + gap) / (minH + gap)));
    const per = cols * rows, pages = Math.ceil(tiles.length / per);
    page = Math.min(page, pages - 1);
    const shown = tiles.slice(page * per, page * per + per);
    const useRows = Math.min(rows, Math.ceil(shown.length / cols));
    body.innerHTML = `<div class="ktiles" style="grid-template-columns:repeat(${cols},1fr);grid-template-rows:repeat(${useRows},minmax(0,${pages > 1 || useRows === rows ? '1fr' : Math.max(minH, Math.min(200, (h - gap * (useRows - 1)) / useRows)) + 'px'}))">${shown.join('')}</div>`;
    nav.innerHTML = pages > 1
      ? `<button class="kbtn" id="pg-prev" ${page === 0 ? 'disabled' : ''}>‹ Back</button><span class="kpage" aria-live="polite">Page ${page + 1} of ${pages}</span><button class="kbtn primary" id="pg-next" ${page === pages - 1 ? 'disabled' : ''}>More ›</button>`
      : '';
    nav.style.display = pages > 1 ? '' : 'none';
    if (pages > 1) {
      $('#pg-prev').onclick = () => { page--; draw(); };
      $('#pg-next').onclick = () => { page++; draw(); };
    }
  }
  draw();
  const ro = new ResizeObserver(() => draw());
  ro.observe(body);
  const prev = cleanup; cleanup = () => { ro.disconnect(); if (prev) prev(); };
}
const tile = (href, title, { strand, num, tag, done, muted } = {}) =>
  `<a class="ktile${muted ? ' muted' : ''}" href="${href}" ${strand ? `data-strand="${H.esc(strand)}"` : ''}>
    ${num != null ? `<span class="knum">${H.esc(num)}</span>` : ''}<span class="kt">${H.esc(title)}</span>
    ${tag ? `<span class="ktag">${H.esc(tag)}</span>` : ''}${done ? '<span class="kdone" aria-label="done">★</span>' : ''}</a>`;

export async function kidHome(level) {
  reset();
  const cat = await H.catalogue();
  H.setTitle('');
  const shown = cat.sequences.filter((s) => s.shown_at_levels.map(String).includes(String(level)));
  const own = shown.filter((s) => !s.cross_level), cross = shown.filter((s) => s.cross_level);
  $('#app').innerHTML = shell({ title: `Level ${level}: pick a topic` });
  const body = $('#kbody'), nav = $('#knav');
  if (!shown.length) {
    body.innerHTML = '<div class="kmsg"><p>This level is coming soon.</p><a class="kbtn primary" href="#/level/2">Go to Level 2</a></div>';
    nav.style.display = 'none';
    return;
  }
  const tiles = own.map((s) => tile(`#/s/${enc(s.id)}`, s.title, { strand: s.strand }));
  if (cross.length) tiles.push(tile('#/w', 'Written methods', { strand: 'Number', tag: '+ − × ÷' }));
  tileScreen(body, nav, tiles);
}

export async function kidWritten(level) {
  reset();
  const cat = await H.catalogue();
  H.setTitle('Written methods');
  const cross = cat.sequences.filter((s) => s.cross_level && s.shown_at_levels.map(String).includes(String(level)));
  $('#app').innerHTML = shell({ back: `#/level/${level}`, backLabel: 'Back to topics', title: 'Written methods' });
  tileScreen($('#kbody'), $('#knav'), cross.map((s) => tile(`#/s/${enc(s.id)}`, s.title, { strand: s.strand })));
}

export async function kidLessons(id, level) {
  reset();
  const seq = await H.sequence(id);
  H.setTitle(seq.title);
  $('#app').innerHTML = shell({ back: seq.cross_level ? '#/w' : `#/level/${level}`, backLabel: 'Back to topics', title: seq.title, strand: seq.strand });
  const tiles = seq.lessons.map((l) => tile(`#/s/${enc(seq.id)}/${l.n}`, l.title, {
    strand: seq.strand, num: l.n, tag: l.later_level ? 'Later level' : '', done: store.get(`done:${l.id}`), muted: l.later_level,
  }));
  if (seq.retrieval.length) tiles.push(tile(`#/s/${enc(seq.id)}/quiz`, 'Quick quiz', { strand: seq.strand, num: '?', done: store.get(`done:${seq.id}/quiz`) }));
  tileScreen($('#kbody'), $('#knav'), tiles);
}

// ---------- step-by-step players ----------
function player({ seq, title, back, screens, render, onEnd }) {
  let i = 0;
  $('#app').innerHTML = shell({ back, backLabel: 'Stop and go back to the lessons', title, strand: seq.strand,
    progress: '<div class="kprog" role="progressbar" aria-label="Progress" aria-valuemin="1"><span></span></div>' });
  const body = $('#kbody'), nav = $('#knav'), prog = $('.kprog'), bar = $('.kprog span');
  function go(n) {
    closePad();
    i = Math.max(0, Math.min(screens.length - 1, n));
    bar.style.width = `${((i + 1) / screens.length) * 100}%`;
    prog.setAttribute('aria-valuemax', screens.length); prog.setAttribute('aria-valuenow', i + 1);
    const prev = cleanup; cleanup = null; if (prev) prev();
    render(screens[i], body, nav, { next: () => go(i + 1), prev: () => go(i - 1), first: i === 0, last: i === screens.length - 1 });
    if (i === screens.length - 1 && onEnd) onEnd();
    H.typeset(body);
    const f = body.querySelector('[data-autofocus]') || $('.ktitle'); f?.focus({ preventScroll: true });
  }
  go(0);
}
const navHtml = (ctl, { nextLabel = 'Next', nextPrimary = true, extra = '' } = {}) =>
  `${ctl.first ? '<span></span>' : '<button class="kbtn" data-nav="prev">‹ Back</button>'}${extra}<button class="kbtn ${nextPrimary ? 'primary' : ''}" data-nav="next">${nextLabel} ›</button>`;
function wireNav(nav, ctl) {
  nav.querySelector('[data-nav=prev]')?.addEventListener('click', ctl.prev);
  nav.querySelector('[data-nav=next]')?.addEventListener('click', ctl.next);
}

export async function kidLesson(id, n) {
  reset();
  const seq = await H.sequence(id);
  const les = seq.lessons.find((l) => l.n === Number(n)) || seq.lessons[0];
  const idx = seq.lessons.indexOf(les), next = seq.lessons[idx + 1];
  H.setTitle(les.title);
  const young = les.levels[0] <= 2;
  // questions: the department's first, topped up with VicMath practice
  let qs = les.practice.filter((p) => !p.extend).slice(0, 6).map((p) => ({ p, gen: false }));
  if (qs.length < 5 && les.generator && canGenerate(les.generator)) {
    qs = qs.concat(generate(les.generator, les.id, 0, 5 - qs.length).map((p) => ({ p, gen: true })));
  }
  const screens = [{ kind: 'intro' }];
  les.worked_examples.forEach((we) => we.steps.forEach((st, k) => screens.push({ kind: 'step', we, st, k })));
  qs.forEach((q, k) => screens.push({ kind: 'q', ...q, k }));
  screens.push({ kind: 'end' });
  const res = {};
  const back = `#/s/${enc(seq.id)}`;
  player({
    seq, title: `Lesson ${les.n}`, back, screens,
    onEnd: () => store.set(`done:${les.id}`, true),
    render: (s, body, nav, ctl) => {
      if (s.kind === 'intro') {
        const obj = les.objective_child || les.objective;
        body.innerHTML = `<div class="kcenter"><h2 class="kbig">${H.esc(les.title)}</h2>
          <p class="klead">${H.esc(obj)}</p>
          ${young ? '<p class="kpill">Do this with a grown-up 👋</p>' : ''}
          ${les.later_level ? `<p class="kpill warm">This one is for Level ${les.levels[0]} and up. Have a go if you like!</p>` : ''}</div>`;
        nav.innerHTML = navHtml(ctl, { nextLabel: "Let's start" }); wireNav(nav, ctl);
      } else if (s.kind === 'step') {
        const r = renderStep(s.we, s.st);
        body.innerHTML = `<div class="kstep"><div class="keq">${H.esc(s.we.equation)}</div>
          <div class="kfitbox"><div class="kfit">${r.html}</div></div>
          <p class="knote"><span class="kstepno">Step ${s.k + 1} of ${s.we.steps.length}</span> ${H.esc(s.st.note)}</p>
          <p class="sr-only" aria-live="polite">${H.esc(r.text)}</p></div>`;
        watchFit(body.querySelector('.kfitbox'), body.querySelector('.kfit'));
        nav.innerHTML = navHtml(ctl); wireNav(nav, ctl);
      } else if (s.kind === 'q') {
        drawQuestion(s, body, nav, ctl, res, seq, les);
      } else {
        const asked = qs.length, right = Object.values(res).filter((x) => x.res === 'right').length;
        const crit = les.success_criteria_child || les.success_criteria;
        body.innerHTML = `<div class="kcenter"><h2 class="kbig">Well done! 🎉</h2>
          ${asked ? `<p class="klead">You got <b>${right}</b> of ${asked} right.</p>` : ''}
          <div class="kcrit"><p class="kcrit-h">Tick what you can do now:</p>${crit.map((c, k) => `<label><input type="checkbox" data-crit="${k}" ${store.get(`crit:${les.id}:${k}`) ? 'checked' : ''}> <span>${H.esc(c)}</span></label>`).join('')}</div></div>`;
        body.querySelectorAll('[data-crit]').forEach((cb) => cb.addEventListener('change', () => store.set(`crit:${les.id}:${cb.dataset.crit}`, cb.checked)));
        watchFit(body, body.querySelector('.kcenter'));
        nav.innerHTML = `<button class="kbtn" data-nav="prev">‹ Back</button>
          <a class="kbtn" href="${back}">All lessons</a>
          ${next ? `<a class="kbtn primary" href="#/s/${enc(seq.id)}/${next.n}">Next lesson ›</a>` : seq.retrieval.length ? `<a class="kbtn primary" href="#/s/${enc(seq.id)}/quiz">Quick quiz ›</a>` : ''}`;
        nav.querySelector('[data-nav=prev]').onclick = ctl.prev;
      }
    },
  });
}

function drawQuestion(s, body, nav, ctl, res, seq, les) {
  const p = s.p;
  const st = (res[p.id] = res[p.id] || { tries: 0, val: '' });
  const vis = p.visual ? renderVisual(p.visual) : null;
  const mc = p.type === 'multiple_choice';
  const fb = st.res === 'right' ? '<p class="kfb ok" role="status">Correct! Well done. ⭐</p>'
    : st.res === 'wrong' ? `<p class="kfb no" role="status">${st.tries >= 2 ? 'Tricky one! Try the working-out pad, or ask a grown-up.' : 'Not quite. ' + H.esc(les.hint || 'Have another go.')}</p>` : '<p class="kfb" role="status"></p>';
  body.innerHTML = `<div class="kq">
    ${s.gen ? '<p class="kfrom">Practice made by VicMath</p>' : ''}
    ${vis ? `<div class="kfitbox"><div class="kfit">${vis.html}</div></div><span class="sr-only">${H.esc(vis.text)}</span>` : ''}
    <p class="kprompt ${p.type === 'equation' ? 'eq' : ''}">${H.esc(p.prompt)}</p>
    ${mc ? `<div class="kmc" role="group" aria-label="Answers">${p.options.map((o) => `<button data-opt="${o.id}" aria-pressed="${st.val === o.id}" class="${st.res && st.val === o.id ? (st.res === 'right' ? 'ok' : 'no') : ''}"><b>${o.id}</b> ${H.esc(o.text)}</button>`).join('')}</div>`
      : `<div class="kans"><label class="sr-only" for="kans">Your answer</label><input id="kans" data-autofocus inputmode="${p.answer.kind === 'remainder' || p.answer.kind === 'fraction' ? 'text' : 'decimal'}" autocomplete="off" value="${H.esc(st.val)}" ${st.res === 'right' ? 'readonly' : ''}>
        <button class="kbtn primary" id="kcheck" ${st.res === 'right' ? 'disabled' : ''}>Check</button></div>`}
    ${fb}</div>`;
  const vb = body.querySelector('.kfitbox'); if (vb) watchFit(vb, vb.firstElementChild);
  const check = () => {
    if (!st.val) return;
    st.res = isRight(st.val, p.answer) ? 'right' : 'wrong';
    if (st.res === 'wrong') st.tries++;
    store.set(`ans:${seq.id}/${p.id}`, st.res);
    drawQuestion(s, body, nav, ctl, res, seq, les);
    if (st.res === 'right') nav.querySelector('[data-nav=next]')?.focus();
  };
  const inp = $('#kans', body);
  if (inp) { inp.oninput = () => { st.val = inp.value; }; inp.onkeydown = (e) => { if (e.key === 'Enter') check(); }; $('#kcheck', body).onclick = check; }
  body.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => { st.val = b.dataset.opt; check(); }));
  const pad = mc ? '' : '<button class="kbtn" data-pad>✏️ Working out</button>';
  nav.innerHTML = navHtml(ctl, { nextLabel: st.res === 'right' ? 'Next' : 'Skip', nextPrimary: st.res === 'right', extra: pad });
  wireNav(nav, ctl);
  nav.querySelector('[data-pad]')?.addEventListener('click', () => openPad({ question: H.esc(p.prompt), background: p.prompt.length > 40 ? 'blank' : 'grid' }));
}

export async function kidQuiz(id) {
  reset();
  const seq = await H.sequence(id);
  H.setTitle(`${seq.title} quiz`);
  const screens = seq.retrieval.map((q, k) => ({ kind: 'q', q, k })).concat([{ kind: 'end' }]);
  const res = {};
  player({
    seq, title: 'Quick quiz', back: `#/s/${enc(seq.id)}`, screens,
    onEnd: () => store.set(`done:${seq.id}/quiz`, true),
    render: (s, body, nav, ctl) => {
      if (s.kind === 'end') {
        const right = Object.values(res).filter((x) => x.res === 'right').length;
        body.innerHTML = `<div class="kcenter"><h2 class="kbig">Quiz done! 🎉</h2><p class="klead">You got <b>${right}</b> of ${seq.retrieval.length} right.</p></div>`;
        nav.innerHTML = `<button class="kbtn" data-nav="prev">‹ Back</button><a class="kbtn primary" href="#/s/${enc(seq.id)}">All lessons</a>`;
        nav.querySelector('[data-nav=prev]').onclick = ctl.prev;
        return;
      }
      const q = s.q, st = (res[q.id] = res[q.id] || { sel: [], tries: 0 });
      const multi = q.answer.multi, correct = new Set([].concat(q.answer.canonical));
      const draw = () => {
        body.innerHTML = `<div class="kquiz">
          ${multi ? '<p class="kpill">Pick all the right answers</p>' : ''}
          <img src="${H.esc(q.image)}" alt="${H.esc(q.image_alt)}">
          <div class="kmc" role="group" aria-label="Answers">${q.options.map((o) => {
            const on = st.sel.includes(o.id);
            const mark = st.res ? (correct.has(o.id) && on ? 'ok' : on ? 'no' : '') : '';
            return `<button data-o="${o.id}" aria-pressed="${on}" class="${mark}"><b>${o.id}</b>${o.text && o.text.length < 30 ? ` ${H.esc(o.text)}` : ''}</button>`;
          }).join('')}</div>
          <p class="kfb ${st.res === 'right' ? 'ok' : st.res === 'wrong' ? 'no' : ''}" role="status">${st.res === 'right' ? 'Correct! Well done. ⭐' : st.res === 'wrong' ? (st.tries >= 2 ? 'Tricky one! Ask a grown-up to look with you.' : 'Not quite. Have another look.') : ''}</p></div>`;
        const check = () => { st.res = st.sel.slice().sort().join() === [...correct].sort().join() ? 'right' : 'wrong'; if (st.res === 'wrong') st.tries++; store.set(`quiz:${seq.id}:${q.id}`, st.res); draw(); };
        body.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
          const o = b.dataset.o;
          if (multi) { st.sel = st.sel.includes(o) ? st.sel.filter((x) => x !== o) : [...st.sel, o]; st.res = null; draw(); }
          else { st.sel = [o]; check(); }
        }));
        nav.innerHTML = navHtml(ctl, { nextLabel: st.res === 'right' ? 'Next' : 'Skip', nextPrimary: st.res === 'right',
          extra: multi ? `<button class="kbtn primary" id="qcheck" ${st.sel.length ? '' : 'disabled'}>Check</button>` : '' });
        wireNav(nav, ctl);
        $('#qcheck', nav)?.addEventListener('click', check);
      };
      draw();
    },
  });
}
