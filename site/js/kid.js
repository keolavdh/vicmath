// VicMath child mode: one screen at a time, nothing to scroll.
import { renderStep, renderVisual } from './render.js';
import { generate, canGenerate, isRight } from './gen.js';
import { openPad, closePad } from './pad.js';
import { mountWall } from './wall.js';
import { KIT } from './kit.js';
import * as log from './log.js';
let logId = null; // the work-record entry for the lesson or quiz on screen
import * as store from './store.js';
import { canSpeak, speak, stopSpeaking, isSpeaking } from './speak.js';
import { mountFold } from './fold.js';
import { mountCounters } from './counters.js';

let H = {}; // helpers from app.js: esc, catalogue, sequence, setTitle, typeset, openGate
export function initKid(helpers) { H = helpers; }

const $ = (s, r = document) => r.querySelector(s);
const enc = encodeURIComponent;
let cleanup = null;
function reset() { if (cleanup) cleanup(); cleanup = null; closePad(); stopSpeaking(); logId = null; }

// Read-aloud button (top right of every child screen). Reads body.dataset.say if a screen sets it,
// otherwise the title and the words on the screen.
const sayBtn = () => (canSpeak() ? '<button class="ksay" id="ksay" type="button" aria-label="Read this to me"><span aria-hidden="true">🔊</span></button>' : '');
// Department text writes maths as $2/3$. Show it as maths (KaTeX), never as raw dollar signs.
function mt(text) {
  const tex = (m) => m.replace(/(\d+)\s*\/\s*(\d+)/g, '\\frac{$1}{$2}').replace(/\b([A-Za-z]{2})\b/g, '\\,\\text{$1}');
  return H.esc(text).replace(/\$([^$]{1,80})\$/g, (all, m) => (/[A-Za-z]{3,}/.test(m) || /^\d/.test(m) && /\s(and|or)\s/.test(m) ? all : `<span class="km" data-tex="${tex(m)}" data-plain="${m}">${m}</span>`));
}
// End-of-lesson panel: the child hands over to a grown-up, who checks the work behind the grown-up question.
function showGrownUp(id) {
  const e = log.get(id); if (!e) return '';
  const wrong = e.items.filter((x) => /wrong/.test(x.res)).length, tricky = e.items.filter((x) => x.res === 'right' && x.tries > 1).length;
  return `<div class="kshow"><p class="kshow-h">🧑‍🏫 Show your grown-up</p>
    <p>${e.items.length ? `${wrong ? `${wrong} to look at together` : 'All answers checked'}${tricky ? `, ${tricky} needed another go` : ''}.` : 'Tell them what you did today.'}</p>
    <button class="kbtn" data-review>Grown-up: check my work</button></div>`;
}
function wireGrownUp(body, id) { body.querySelector('[data-review]')?.addEventListener('click', () => H.grownUp(`#/review/${id}`)); }
function readScreen() {
  const body = $('#kbody'); if (!body) return;
  const title = $('.ktitle')?.innerText || '';
  const plain = (n) => { // maths and fractions read from their plain text, not KaTeX's layout
    if (!n.querySelector('.km,.kfr')) return n.innerText;
    const c = n.cloneNode(true); c.querySelectorAll('.km,.kfr').forEach((m) => m.replaceWith(` ${m.dataset.plain || m.textContent} `)); return c.textContent;
  };
  const words = body.dataset.say || [...body.querySelectorAll('h2,h3,p,li,label,.kprompt,.kt,.kmc button')].map(plain).join('. ');
  speak(`${title}. ${words}`);
}
document.addEventListener('click', (e) => {
  if (!e.target.closest?.('#ksay')) return;
  if (isSpeaking()) stopSpeaking(); else readScreen(); // tap again to stop
});
// Foundation (Levels A to D and Foundation) lessons read each screen aloud by itself; other levels wait for 🔊.
const FOUNDATION = ['A', 'B', 'C', 'D', 'F'];
const autoRead = (seq) => FOUNDATION.includes(String(seq.level_tab)) && store.get('autoread', true) !== false;
document.addEventListener('vm-voices', () => {
  const bar = $('.kbar');
  if (bar && !$('#ksay', bar) && canSpeak()) bar.insertAdjacentHTML('beforeend', sayBtn());
});

// Scale an element down (never up) until it fits its box.
function fit(box, inner) {
  if (!box.isConnected) return;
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

function shell({ back, backLabel = 'Back', title, progress, strand, extra = '' }) {
  return `<div class="kscreen" ${strand ? `data-strand="${H.esc(strand)}"` : ''}>
    <div class="kbar">${back ? `<a class="kback" href="${back}" aria-label="${H.esc(backLabel)}"><span aria-hidden="true">‹</span></a>` : ''}
      <h1 class="ktitle" tabindex="-1">${H.esc(title)}</h1>${progress || ''}${extra}${sayBtn()}</div>
    <div class="kbody" id="kbody"></div>
    <div class="knav" id="knav"></div></div>`;
}

// ---------- tile screens (home, written methods, lesson list) ----------
function tileScreen(body, nav, tiles, size = {}) {
  let page = 0;
  function draw() {
    if (!body.isConnected) return;
    const w = body.clientWidth, h = body.clientHeight, gap = 14;
    const minW = size.minW || (w < 520 ? 150 : 210), minH = size.minH || (h < 500 ? 96 : 120);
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
      $('#pg-prev', nav).onclick = () => { page--; draw(); };
      $('#pg-next', nav).onclick = () => { page++; draw(); };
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
  $('#app').innerHTML = shell({ title: `${levelWord(level)}: pick a topic`, extra: '<a class="kbtn klevel" href="#/levels">Change level</a>' });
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

const levelWord = (l) => (String(l) === 'F' ? 'Foundation' : `Level ${l}`);
const LEVEL_ORDER = ['A', 'B', 'C', 'D', 'F', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];

export async function kidLevels(current) {
  reset();
  const cat = await H.catalogue();
  H.setTitle('Pick a level');
  const have = new Set(cat.sequences.flatMap((s) => s.shown_at_levels.map(String)));
  $('#app').innerHTML = shell(current ? { back: `#/level/${current}`, backLabel: 'Back to topics', title: 'Pick a level' } : { title: 'Which level are you working on?' });
  const tiles = LEVEL_ORDER.filter((l) => have.has(l)).map((l) => tile(`#/level/${l}`, levelWord(l), {
    tag: ['A', 'B', 'C', 'D'].includes(l) ? 'Foundation' : String(l) === String(current) ? 'Your level' : '',
    strand: 'Number', muted: false,
  }));
  tileScreen($('#kbody'), $('#knav'), tiles);
}

// First screen: shown on first load and after "Forget everything", until a level is picked.
export async function kidWelcome() {
  reset();
  const cat = await H.catalogue();
  H.setTitle('Welcome');
  const have = new Set(cat.sequences.flatMap((s) => s.shown_at_levels.map(String)));
  $('#app').innerHTML = `<div class="kscreen kwelcome">
    <div class="kwhead"><img class="kwlogo" src="assets/logo.svg" alt="">
      <div class="kwtext"><h1 class="ktitle" tabindex="-1">Welcome to VicMath</h1>
      <p class="kwsub">Maths lessons you can do on your own. Which level are you working on?</p></div>${sayBtn()}</div>
    <div class="kbody" id="kbody"></div>
    <p class="kwnote">You can change the level any time.</p>
    <div class="knav" id="knav"></div></div>`;
  const tiles = LEVEL_ORDER.filter((l) => have.has(l)).map((l) => tile(`#/level/${l}`, levelWord(l), {
    tag: ['A', 'B', 'C', 'D'].includes(l) ? 'Foundation' : '', strand: 'Number', muted: false,
  }));
  // smaller tiles so every level fits on one page, even on a small phone
  tileScreen($('#kbody'), $('#knav'), tiles, { minW: innerWidth < 520 ? 100 : 170, minH: 64 });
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
function player({ seq, title, back, screens, render, onEnd, whiteboard = false }) {
  const myLog = logId;
  let i = 0;
  $('#app').innerHTML = shell({ back, backLabel: 'Stop and go back to the lessons', title, strand: seq.strand,
    progress: '<div class="kprog" role="progressbar" aria-label="Progress" aria-valuemin="1"><span></span></div>',
    extra: whiteboard ? '<button class="kwb" id="kwb" type="button" aria-label="Open the whiteboard"><span aria-hidden="true">✏️</span><span class="kwbt">Whiteboard</span></button>' : '' });
  if (whiteboard) { // stands in for the mini whiteboard the lesson plan asks for; the drawing stays while the lesson is open
    const keep = { strokes: [], background: 'blank' };
    $('#kwb').addEventListener('click', () => openPad({ background: keep.background, keep, onClose: (k) => { keep.background = k.background; if (myLog && keep.strokes.length) log.usedBoard(myLog, keep.strokes); } }));
  }
  const body = $('#kbody'), nav = $('#knav'), prog = $('.kprog'), bar = $('.kprog span');
  function go(n) {
    closePad();
    i = Math.max(0, Math.min(screens.length - 1, n));
    bar.style.width = `${((i + 1) / screens.length) * 100}%`;
    prog.setAttribute('aria-valuemax', screens.length); prog.setAttribute('aria-valuenow', i + 1);
    const prev = cleanup; cleanup = null; if (prev) prev();
    stopSpeaking(); delete body.dataset.say;
    render(screens[i], body, nav, { next: () => go(i + 1), prev: () => go(i - 1), first: i === 0, last: i === screens.length - 1, index: i });
    if (i === screens.length - 1 && onEnd) onEnd();
    if (myLog) log.reached(myLog, i + 1, i === screens.length - 1);
    H.typeset(body);
    const f = body.querySelector('[data-autofocus]') || $('.ktitle'); f?.focus({ preventScroll: true });
    if (canSpeak() && autoRead(seq)) { const at = i; setTimeout(() => { if (at === i && body.isConnected) readScreen(); }, 350); }
  }
  go(0);
}
const navHtml = (ctl, { nextLabel = 'Next', nextPrimary = true, extra = '' } = {}) =>
  `${ctl.first ? '<span></span>' : '<button class="kbtn" data-nav="prev">‹ Back</button>'}${extra}<button class="kbtn ${nextPrimary ? 'primary' : ''}" data-nav="next">${nextLabel} ›</button>`;
function wireNav(nav, ctl) {
  nav.querySelector('[data-nav=prev]')?.addEventListener('click', ctl.prev);
  nav.querySelector('[data-nav=next]')?.addEventListener('click', ctl.next);
}

// Helpers for lesson screens.
function cleanItem(t) {
  return String(t || '').replace(/\*/g, '').replace(/\((Supporting|Key) resource[^)]*\)/gi, '').replace(/\s+-\s+\d.*$/, '').replace(/[‘’]/g, '').replace(/\s+/g, ' ').trim().replace(/[.,;]$/, '');
}
export async function kidLesson(id, n) {
  reset();
  const seq = await H.sequence(id);
  const les = seq.lessons.find((l) => l.n === Number(n)) || seq.lessons[0];
  const idx = seq.lessons.indexOf(les), next = seq.lessons[idx + 1];
  H.setTitle(les.title);
  // questions: the department's first, topped up with VicMath practice
  let qs = les.practice.filter((p) => !p.extend).slice(0, 6).map((p) => ({ p, gen: false }));
  if (qs.length < 5 && les.generator && canGenerate(les.generator)) {
    qs = qs.concat(generate(les.generator, les.id, 0, 5 - qs.length).map((p) => ({ p, gen: true })));
  }
  const screens = [{ kind: 'intro' }];
  const words = (les.vocabulary || []).filter((v) => v && !/[\[\]()]|https?:|glossary/i.test(v) && v.length < 40);
  if (words.length) screens.push({ kind: 'words', words: words.slice(0, 8) });
  const kit = ((les.materials && les.materials.student) || []).map((m) => cleanItem(typeof m === 'string' ? m : m.label)).filter(Boolean);
  if (kit.length) screens.push({ kind: 'kit', kit: kit.slice(0, 6) });
  // Steps the child can do alone (the lesson plan's teacher steps, rewritten). Each on-screen tool comes straight after
  // the first step that uses it; tools no step mentions come before the steps.
  const steps = (les.stages || []).filter((st) => st.child && st.child.lines.length);
  const tools = les.tools || [], placed = new Set();
  steps.forEach((st) => (st.child.uses || []).forEach((u) => { const t = tools.find((x) => x.tool === u); if (t && !placed.has(t)) { placed.add(t); (st.after = st.after || []).push(t); } }));
  tools.filter((t) => !placed.has(t)).forEach((tool) => screens.push({ kind: 'tool', tool }));
  steps.forEach((st, k) => { screens.push({ kind: 'stage', st, k, of: steps.length }); (st.after || []).forEach((tool) => screens.push({ kind: 'tool', tool })); delete st.after; });
  if (!steps.length && !tools.length && !les.worked_examples.length && !qs.length) {
    screens.push({ kind: 'stage', st: { child: { label: 'On your own', name: '', lines: [les.child_fallback?.independent || 'Have a go on your own.', 'Use the whiteboard ✏️ at the top to show your thinking.'], board: true } }, k: 0, of: 1 });
  }
  les.worked_examples.forEach((we) => we.steps.forEach((st, k) => screens.push({ kind: 'step', we, st, k })));
  qs.forEach((q, k) => screens.push({ kind: 'q', ...q, k }));
  screens.push({ kind: 'end' });
  const res = {};
  const back = `#/s/${enc(seq.id)}`;
  logId = log.begin({ kind: 'lesson', seq, n: les.n, title: les.title, total: screens.length });
  const endLog = logId;
  player({
    seq, title: `Lesson ${les.n}`, back, screens, whiteboard: true,
    onEnd: () => store.set(`done:${les.id}`, true),
    render: (s, body, nav, ctl) => {
      if (s.kind === 'intro') {
        const obj = les.objective_child || les.objective;
        body.innerHTML = `<div class="kfitbox"><div class="kfit kcenter"><h2 class="kbig">${H.esc(les.title)}</h2>
          <p class="klead">${mt(obj)}</p>
          ${(les.success_criteria_child || les.success_criteria || []).length ? `<div class="kgoals"><p class="kguide-h">By the end:</p><ul>${(les.success_criteria_child || les.success_criteria).map((c) => `<li>${mt(c)}</li>`).join('')}</ul></div>` : ''}
          ${les.later_level ? `<p class="kpill warm">This one is for Level ${les.levels[0]} and up. Have a go if you like!</p>` : ''}</div></div>`;
        watchFit(body.querySelector('.kfitbox'), body.querySelector('.kfit'));
        nav.innerHTML = navHtml(ctl, { nextLabel: "Let's start" }); wireNav(nav, ctl);
      } else if (s.kind === 'words') {
        const drawWords = () => {
          const talk = canSpeak();
          body.innerHTML = `<div class="kfitbox"><div class="kfit kcenter kfull"><h2 class="kbig">Words to know</h2>
            <ul class="kwords">${s.words.map((w) => (talk
              ? `<li><button type="button" class="kword" data-word="${H.esc(w)}" aria-label="Hear ${H.esc(w)}"><span aria-hidden="true">🔊</span> ${H.esc(w)}</button></li>`
              : `<li>${H.esc(w)}</li>`)).join('')}</ul>
            <p class="kfb">${talk ? 'Tap a word to hear it. Then say it out loud.' : 'Say each word out loud.'}</p></div></div>`;
          body.dataset.say = s.words.join('. ');
          body.querySelectorAll('.kword').forEach((b) => b.addEventListener('click', () => {
            b.classList.add('on'); speak(b.dataset.word, 0.8); setTimeout(() => b.classList.remove('on'), 900);
          }));
          watchFit(body.querySelector('.kfitbox'), body.querySelector('.kfit'));
        };
        drawWords();
        if (!canSpeak()) { // voices can arrive a moment after the screen is drawn
          const late = () => { if (canSpeak() && body.isConnected && body.querySelector('.kwords li:not(:has(button))')) drawWords(); };
          document.addEventListener('vm-voices', late, { once: true });
        }
        nav.innerHTML = navHtml(ctl); wireNav(nav, ctl);
      } else if (s.kind === 'kit') {
        body.innerHTML = `<div class="kfitbox"><div class="kfit kcenter kfull"><h2 class="kbig">You'll need</h2>
          <ul class="kkit">${s.kit.map((w) => `<li>${mt(w)}</li>`).join('')}</ul>
          <p class="kfb">${(les.tools || []).length ? 'Use these if you have them. If not, use the ones on screen.' : 'Use these if you have them. If not, the whiteboard ✏️ at the top can help.'}${(les.tools || []).length && s.kit.some((k) => /whiteboard/i.test(k)) ? ' No whiteboard? Tap ✏️ at the top.' : ''}</p></div></div>`;
        watchFit(body.querySelector('.kfitbox'), body.querySelector('.kfit'));
        nav.innerHTML = navHtml(ctl); wireNav(nav, ctl);
      } else if (s.kind === 'tool') {
        ({ fold: mountFold, wall: mountWall, ...KIT }[s.tool.tool] || mountCounters)(body, s.tool, H.esc);
        nav.innerHTML = navHtml(ctl); wireNav(nav, ctl);
      } else if (s.kind === 'stage') {
        const c = s.st.child, nextTool = screens[ctl.index + 1]?.kind === 'tool';
        body.innerHTML = `<div class="kfitbox"><div class="kfit kstage">
          <p class="kstepno">${H.esc(c.label)} · part ${s.k + 1} of ${s.of}</p>
          ${c.name && c.name.length <= 42 ? `<h2 class="kbig">${mt(c.name[0].toUpperCase() + c.name.slice(1))}</h2>` : `<h2 class="kbig">${H.esc(c.label)}</h2>`}
          <ul class="kdo">${c.lines.map((l) => `<li>${mt(l)}</li>`).join('')}</ul>
          ${nextTool ? '<p class="khint">👉 The next screen has what you need.</p>' : c.board && !c.lines.some((l) => /whiteboard/i.test(l)) ? '<p class="khint">✏️ Use the whiteboard at the top to write or draw.</p>' : ''}
          <p class="kfb">When you've done this, tap Next.</p></div></div>`;
        watchFit(body.querySelector('.kfitbox'), body.querySelector('.kfit'));
        nav.innerHTML = navHtml(ctl); wireNav(nav, ctl);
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
        const saveCrit = () => log.criteria(endLog, crit.map((c, k) => ({ text: c, ticked: !!store.get(`crit:${les.id}:${k}`) })));
        saveCrit();
        body.querySelectorAll('[data-crit]').forEach((cb) => cb.addEventListener('change', () => { store.set(`crit:${les.id}:${cb.dataset.crit}`, cb.checked); saveCrit(); }));
        body.querySelector('.kcenter').insertAdjacentHTML('beforeend', showGrownUp(endLog));
        wireGrownUp(body, endLog);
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
  const mcDone = mc && !!st.res;
  const mcAns = mc ? p.options.filter((o) => isRight(o.id, p.answer)).map((o) => `${o.id}${o.text ? ' (' + o.text + ')' : ''}`).join(' and ') : '';
  const fb = st.res === 'right' ? '<p class="kfb ok" role="status">Correct! Well done. ⭐</p>'
    : mc && st.res === 'wrong' ? `<p class="kfb no" role="status">Not this time. The answer was ${H.esc(mcAns)}.</p>`
    : mc && st.val ? '<p class="kfb" role="status">Press Check when you are sure.</p>'
    : st.res === 'wrong' ? `<p class="kfb no" role="status">${st.tries >= 2 ? 'Tricky one! Try the working-out pad, then move on. Your grown-up will look at it with you later.' : 'Not quite. ' + H.esc(les.hint || 'Have another go.')}</p>` : '<p class="kfb" role="status"></p>';
  body.innerHTML = `<div class="kq">
    ${s.gen ? '<p class="kfrom">Practice made by VicMath</p>' : ''}
    ${vis ? `<div class="kfitbox"><div class="kfit">${vis.html}</div></div><span class="sr-only">${H.esc(vis.text)}</span>` : ''}
    <p class="kprompt ${p.type === 'equation' ? 'eq' : ''}">${H.esc(p.prompt)}</p>
    ${mc ? `<div class="kmc" role="group" aria-label="Answers">${p.options.map((o) => `<button data-opt="${o.id}" aria-pressed="${st.val === o.id}" class="${mcDone ? (isRight(o.id, p.answer) ? (st.val === o.id ? 'ok' : 'ok answer') : st.val === o.id ? 'no' : '') : ''}" ${mcDone ? 'aria-disabled="true"' : ''}><b>${o.id}</b> ${H.esc(o.text)}</button>`).join('')}</div>`
      : `<div class="kans"><label class="sr-only" for="kans">Your answer</label><input id="kans" data-autofocus inputmode="${p.answer.kind === 'remainder' || p.answer.kind === 'fraction' ? 'text' : 'decimal'}" autocomplete="off" value="${H.esc(st.val)}" ${st.res === 'right' ? 'readonly' : ''}>
        <button class="kbtn primary" id="kcheck" ${st.res === 'right' ? 'disabled' : ''}>Check</button></div>`}
    ${fb}</div>`;
  const vb = body.querySelector('.kfitbox'); if (vb) watchFit(vb, vb.firstElementChild);
  const check = () => {
    if (!st.val || mcDone) return;
    st.res = isRight(st.val, p.answer) ? 'right' : 'wrong';
    if (st.res === 'wrong') st.tries++;
    store.set(`ans:${seq.id}/${p.id}`, st.res);
    if (logId) {
      const optText = (id) => { const o = p.options.find((x) => x.id === id); return o ? `${o.id}${o.text ? ' (' + o.text + ')' : ''}` : id; };
      log.answer(logId, { qid: p.id, q: p.prompt, given: mc ? optText(st.val) : st.val, answer: mc ? mcAns : String(p.answer.canonical),
        res: st.res, tries: st.tries + (st.res === 'right' ? 1 : 0), gen: !!s.gen });
    }
    drawQuestion(s, body, nav, ctl, res, seq, les);
    if (st.res === 'right' || mc) nav.querySelector('[data-nav=next]')?.focus();
  };
  const inp = $('#kans', body);
  if (inp) { inp.oninput = () => { st.val = inp.value; }; inp.onkeydown = (e) => { if (e.key === 'Enter') check(); }; $('#kcheck', body).onclick = check; }
  if (!mcDone) body.querySelectorAll('[data-opt]').forEach((b) => (b.onclick = () => { st.val = b.dataset.opt; drawQuestion(s, body, nav, ctl, res, seq, les); }));
  const pad = mc ? (mcDone ? '' : `<button class="kbtn primary" id="kmccheck" ${st.val ? '' : 'disabled'}>Check</button>`) : '<button class="kbtn" data-pad>✏️ Working out</button>';
  const fin = st.res === 'right' || mcDone;
  nav.innerHTML = navHtml(ctl, { nextLabel: fin ? 'Next' : 'Skip', nextPrimary: fin, extra: pad });
  wireNav(nav, ctl);
  $('#kmccheck', nav)?.addEventListener('click', check);
  nav.querySelector('[data-pad]')?.addEventListener('click', () => openPad({ question: H.esc(p.prompt), background: p.prompt.length > 40 ? 'blank' : 'grid' }));
}

export async function kidQuiz(id) {
  reset();
  const seq = await H.sequence(id);
  H.setTitle(`${seq.title} quiz`);
  const screens = seq.retrieval.map((q, k) => ({ kind: 'q', q, k })).concat([{ kind: 'end' }]);
  const res = {};
  logId = log.begin({ kind: 'quiz', seq, title: 'Quick quiz', total: screens.length });
  const endLog = logId;
  const qtext = (q) => q.image_alt || `Question ${q.n || ''}`;
  player({
    seq, title: 'Quick quiz', back: `#/s/${enc(seq.id)}`, screens,
    onEnd: () => store.set(`done:${seq.id}/quiz`, true),
    render: (s, body, nav, ctl) => {
      if (s.kind === 'end') {
        const right = Object.values(res).filter((x) => x.res === 'right').length;
        body.innerHTML = `<div class="kcenter"><h2 class="kbig">Quiz done! 🎉</h2><p class="klead">You got <b>${right}</b> of ${seq.retrieval.length} right.</p>${showGrownUp(endLog)}</div>`;
        wireGrownUp(body, endLog);
        nav.innerHTML = `<button class="kbtn" data-nav="prev">‹ Back</button><a class="kbtn primary" href="#/s/${enc(seq.id)}">All lessons</a>`;
        nav.querySelector('[data-nav=prev]').onclick = ctl.prev;
        return;
      }
      const q = s.q, st = (res[q.id] = res[q.id] || { sel: [], tries: 0 });
      if (q.type === 'reveal') {
        const drawR = () => {
          stopSpeaking();
          body.dataset.say = st.shown ? `The answer. ${q.image_alt}` : q.image_alt;
          body.innerHTML = `<div class="kquiz">
            <img src="${H.esc(st.shown ? q.answer_image : q.image)}" alt="${H.esc(st.shown ? 'The answer to: ' + q.image_alt : q.image_alt)}">
            ${st.shown ? `<div class="kmc" role="group" aria-label="How did you go?"><button data-self="right" aria-pressed="${st.res === 'right'}" class="${st.res === 'right' ? 'ok' : ''}">I got it ✓</button><button data-self="wrong" aria-pressed="${st.res === 'wrong'}">Not yet</button></div>` : '<p class="kfb">Work it out, then check the answer.</p>'}</div>`;
          body.querySelectorAll('[data-self]').forEach((b) => (b.onclick = () => { st.res = b.dataset.self; store.set(`quiz:${seq.id}:${q.id}`, st.res);
            log.answer(endLog, { qid: q.id, q: qtext(q), given: st.res === 'right' ? 'Said: I got it' : 'Said: not yet', answer: 'Answer slide shown', res: st.res === 'right' ? 'self-right' : 'self-wrong', img: q.answer_image }); drawR(); }));
          nav.innerHTML = navHtml(ctl, { nextLabel: st.shown ? 'Next' : 'Skip', nextPrimary: !!st.shown,
            extra: st.shown ? '<button class="kbtn" id="qflip">See the question</button>' : '<button class="kbtn primary" id="qflip">Show the answer</button>' });
          wireNav(nav, ctl);
          $('#qflip', nav).onclick = () => { st.shown = !st.shown; drawR(); };
        };
        drawR();
        return;
      }
      const multi = q.answer.multi, correct = new Set([].concat(q.answer.canonical));
      const letters = [...correct].sort().join(' and ');
      const draw = () => {
        const done = !!st.res;
        body.dataset.say = q.image_alt;
        body.innerHTML = `<div class="kquiz">
          ${multi ? '<p class="kpill">Pick all the right answers</p>' : ''}
          <img src="${H.esc(q.image)}" alt="${H.esc(q.image_alt)}">
          <div class="kmc" role="group" aria-label="Answers">${q.options.map((o) => {
            const on = st.sel.includes(o.id);
            const mark = done ? (correct.has(o.id) ? (on ? 'ok' : 'ok answer') : on ? 'no' : '') : '';
            return `<button data-o="${o.id}" aria-pressed="${on}" class="${mark}" ${done ? 'aria-disabled="true"' : ''}><b>${o.id}</b>${o.text && o.text.length < 30 ? ` ${H.esc(o.text)}` : ''}</button>`;
          }).join('')}</div>
          <p class="kfb ${st.res === 'right' ? 'ok' : st.res === 'wrong' ? 'no' : ''}" role="status">${st.res === 'right' ? 'Correct! Well done. ⭐' : st.res === 'wrong' ? `Not this time. The answer was ${letters}.` : (st.sel.length ? 'Press Check when you are sure.' : '')}</p></div>`;
        const check = () => {
          if (done || !st.sel.length) return;
          st.res = st.sel.slice().sort().join() === [...correct].sort().join() ? 'right' : 'wrong';
          store.set(`quiz:${seq.id}:${q.id}`, st.res);
          log.answer(endLog, { qid: q.id, q: qtext(q), given: st.sel.slice().sort().join(' and '), answer: letters, res: st.res, img: q.image });
          draw();
          if (st.res) nav.querySelector('[data-nav=next]')?.focus();
        };
        if (!done) body.querySelectorAll('[data-o]').forEach((b) => (b.onclick = () => {
          const o = b.dataset.o;
          st.sel = multi ? (st.sel.includes(o) ? st.sel.filter((x) => x !== o) : [...st.sel, o]) : [o];
          draw();
        }));
        nav.innerHTML = navHtml(ctl, { nextLabel: done ? 'Next' : 'Skip', nextPrimary: done,
          extra: done ? '' : `<button class="kbtn primary" id="qcheck" ${st.sel.length ? '' : 'disabled'}>Check</button>` });
        wireNav(nav, ctl);
        $('#qcheck', nav)?.addEventListener('click', check);
      };
      draw();
    },
  });
}
