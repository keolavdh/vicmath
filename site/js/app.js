// VicMath – lesson app for the Victorian Department of Education mathematics sequences.
import { renderStep, renderVisual } from './render.js';
import { generate, canGenerate, isRight } from './gen.js';
import { openPad, closePad } from './pad.js';
import * as store from './store.js';
import * as log from './log.js';
import { board as boardOf } from './log.js';
import { speechSupported, voiceName, whenVoicesReady, speak } from './speak.js';
import { initKid, kidHome, kidWritten, kidLessons, kidLesson, kidQuiz, kidLevels, kidWelcome } from './kid.js';

const $ = (s, r = document) => r.querySelector(s);
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const LEVELS = ['A', 'B', 'C', 'D', 'F', '1', '2', '3', '4', '5', '6', '7', '8', '9', '10'];
const STRANDS = ['Number', 'Algebra', 'Measurement', 'Space', 'Statistics', 'Probability'];
const KIND_NAME = { warm_up: 'Warm up', introduce: 'Introduce', guided: 'Guided practice', independent: 'Independent practice', consolidate: 'Consolidate', exit_ticket: 'Exit ticket' };
const ST = { catalogue: null, seqs: {}, adult: false, level: '2', pads: {} };
const app = () => $('#app');

store.load();
const savedLevel = store.get('level', null);
if (savedLevel) ST.level = String(savedLevel);
let levelChosen = !!savedLevel; // the first child screen asks for a level until one is picked

// ---------- data ----------
async function json(url) { const r = await fetch(url); if (!r.ok) throw new Error(`Couldn't load ${url}`); return r.json(); }
async function catalogue() { return ST.catalogue || (ST.catalogue = await json('data/catalogue.json')); }
async function sequence(id) { return ST.seqs[id] || (ST.seqs[id] = await json(`data/sequences/${encodeURIComponent(id)}.json`)); }

// ---------- small helpers ----------
const lvl = (span, label) => label || (span[0] === span[1] ? (Number(span[0]) === 0 ? 'Foundation' : `Level ${span[0]}`) : `Levels ${span[0]}–${span[1]}`);
const levelName = (l) => (['A', 'B', 'C', 'D'].includes(String(l)) ? `Foundation Level ${l}` : String(l) === 'F' ? 'Foundation' : `Level ${l}`);
const badge = (strand) => `<span class="badge" data-strand="${esc(strand)}">${esc(strand)}</span>`;
function mdToHtml(md, { links = true } = {}) {
  if (!md) return '';
  let s = esc(md);
  s = s.replace(/\$([^$]{1,200})\$/g, (all, m) => (/[A-Za-z]{3,}/.test(m) ? all : `<span class="km" data-tex="${m}">${m}</span>`));
  s = s.replace(/\*\*([^*]+)\*\*/g, '<b>$1</b>');
  s = s.replace(/\[image: ([^\]]*)\]/g, '<i class="muted">[Picture: $1]</i>');
  s = s.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, (_, t, u) => (links ? `<a class="ext" href="${u}" target="_blank" rel="noopener" data-leave>${t}</a>` : t));
  const blocks = s.split(/\n{2,}/).map((b) => {
    const lines = b.split('\n');
    if (lines.every((l) => /^\s*[*-]\s+/.test(l))) return `<ul>${lines.map((l) => `<li>${l.replace(/^\s*[*-]\s+/, '')}</li>`).join('')}</ul>`;
    return `<p>${b.replace(/\n/g, '<br>')}</p>`;
  });
  return `<div class="md">${blocks.join('')}</div>`;
}
function typeset(root) {
  if (!window.katex) return;
  root.querySelectorAll('.km').forEach((el) => {
    try { window.katex.render(el.dataset.tex.replace(/×/g, '\\times ').replace(/÷/g, '\\div '), el, { throwOnError: false }); } catch { /* leave as text */ }
  });
}
function toast(msg) { const t = document.createElement('div'); t.className = 'toast'; t.setAttribute('role', 'status'); t.textContent = msg; document.body.appendChild(t); setTimeout(() => t.remove(), 3200); }
function setTitle(t) { document.title = t ? `${t} · VicMath` : 'VicMath'; }

// ---------- header ----------
// Parental gate: a question most grown-ups can answer quickly but a young child can't,
// with the numbers written in words (as Apple recommends for apps made for children).
const WORDS = ['zero', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine', 'ten', 'eleven', 'twelve', 'thirteen', 'fourteen', 'fifteen', 'sixteen', 'seventeen', 'eighteen', 'nineteen'];
function gateQuestion() {
  const r = (lo, hi) => lo + Math.floor(Math.random() * (hi - lo + 1));
  const a = r(12, 19), b = r(6, 9);
  return { text: `What is ${WORDS[a]} multiplied by ${WORDS[b]}?`, answer: a * b };
}
function openGate(target = null) {
  if (ST.adult) { if (target) go(target); return; }
  let dlg = $('#gate');
  if (!dlg) { dlg = document.createElement('dialog'); dlg.id = 'gate'; dlg.className = 'gate'; dlg.setAttribute('aria-labelledby', 'gate-title'); document.body.appendChild(dlg); }
  let q = gateQuestion();
  const draw = (msg = '') => {
    dlg.innerHTML = `<form method="dialog" class="stack" novalidate>
      <h2 id="gate-title">For grown-ups</h2>
      <p class="muted">To open grown-up mode, please answer this question.</p>
      <p class="gate-q" id="gate-q">${esc(q.text)}</p>
      <label class="sr-only" for="gate-a">Answer</label>
      <input id="gate-a" inputmode="numeric" pattern="[0-9]*" autocomplete="off" enterkeyhint="done" aria-describedby="gate-q gate-msg">
      <p id="gate-msg" class="gate-msg" role="status">${esc(msg)}</p>
      <div class="gate-btns"><button class="btn" value="cancel" type="button" id="gate-cancel">Cancel</button><button class="btn primary" type="submit" id="gate-ok">Continue</button></div>
    </form>`;
    const inp = $('#gate-a', dlg);
    $('#gate-cancel', dlg).onclick = () => dlg.close();
    $('form', dlg).onsubmit = (e) => {
      e.preventDefault();
      if (inp.value.replace(/\D/g, '') === String(q.answer)) {
        dlg.close(); ST.adult = true; header(); if (target) go(target); else route(); toast('Grown-up mode is on.');
      } else { q = gateQuestion(); draw('That wasn’t right. Here is a new question.'); }
    };
    setTimeout(() => inp.focus(), 30);
  };
  draw();
  if (!dlg.open) dlg.showModal();
}
function header() {
  $('#mode').innerHTML = ST.adult
    ? `<span class="mode-pill">Grown-up mode</span> <button class="btn small" id="child-btn">Back to child mode</button>`
    : `<button class="btn small" id="adult-btn">Grown-up mode</button>`;
  const ab = $('#adult-btn'); if (ab) ab.onclick = openGate;
  const cb = $('#child-btn'); if (cb) cb.onclick = () => { ST.adult = false; header(); route(); };
}

const go = (hash) => { if (location.hash === hash) route(); else location.hash = hash; };

// ---------- progress review (grown-ups) ----------
const when = (t) => new Date(t).toLocaleString('en-AU', { weekday: 'short', day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' });
function drawBoard(cv, strokes) { // shrink the child's whiteboard drawing to fit a thumbnail
  const W = cv.width, H = cv.height, ctx = cv.getContext('2d');
  let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
  strokes.filter((s) => !s.eraser).forEach((s) => s.pts.forEach(([x, y]) => { x0 = Math.min(x0, x); y0 = Math.min(y0, y); x1 = Math.max(x1, x); y1 = Math.max(y1, y); }));
  if (!isFinite(x0)) return false;
  const k = Math.min((W - 20) / Math.max(1, x1 - x0), (H - 20) / Math.max(1, y1 - y0), 1);
  ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
  strokes.forEach((s) => {
    ctx.strokeStyle = s.eraser ? '#fff' : s.ink; ctx.lineWidth = Math.max(1.5, s.w * k);
    ctx.beginPath(); s.pts.forEach(([x, y], i) => { const X = 10 + (x - x0) * k, Y = 10 + (y - y0) * k; i ? ctx.lineTo(X, Y) : ctx.moveTo(X, Y); }); ctx.stroke();
  });
  return true;
}
function entryCard(e, open, les) {
  const lv = e.levelLabel || (e.level ? levelName(e.level) : '');
  const marked = e.items.filter((x) => !/^self/.test(x.res));
  const right = e.items.filter((x) => x.res === 'right' || x.res === 'self-right').length;
  const wrong = e.items.filter((x) => /wrong/.test(x.res));
  const tries = e.items.filter((x) => x.res === 'right' && x.tries > 1);
  const status = e.finished ? 'Finished' : `Stopped at screen ${e.reached} of ${e.total}`;
  const row = (x) => `<li class="rv-${/wrong/.test(x.res) ? 'no' : 'ok'}"><span class="rv-mark" aria-hidden="true">${/wrong/.test(x.res) ? '✗' : '✓'}</span>
    <div><p class="rv-q">${esc(x.q)}${x.gen ? ' <span class="note">(VicMath practice)</span>' : ''}</p>
    <p class="note">Answer given: <b>${esc(x.given || '—')}</b>${/wrong/.test(x.res) || x.tries > 1 ? ` · Right answer: <b>${esc(x.answer)}</b>` : ''}${x.tries > 1 ? ` · ${x.tries} tries` : ''}${/^self/.test(x.res) ? ' · marked by the child' : ''}</p></div></li>`;
  return `<article class="card rv ${e.reviewed ? 'done' : ''}" id="rv-${e.id}">
    <header class="rv-h"><div><p class="note">${esc(lv)} · ${esc(e.seqTitle)} · ${when(e.last || e.at)}</p>
      <h2>${e.kind === 'quiz' ? 'Quick quiz' : `Lesson ${e.n}: ${esc(e.title)}`}</h2>
      <p>${status}${e.items.length ? ` · <b>${right} of ${e.items.length}</b> right${tries.length ? `, ${tries.length} after another try` : ''}` : ' · no questions answered'}${e.board ? ' · used the whiteboard' : ''}</p></div>
      <button class="btn ${e.reviewed ? '' : 'primary'}" data-rev="${e.id}">${e.reviewed ? 'Reviewed ✓' : 'Mark as reviewed'}</button></header>
    ${wrong.length ? `<h3>Look at these together</h3><ul class="rv-list">${wrong.map(row).join('')}</ul>` : e.items.length ? '<p class="banner ok">Every answer was right.</p>' : ''}
    ${e.items.length > wrong.length ? `<details ${open ? 'open' : ''}><summary>All answers (${e.items.length})</summary><ul class="rv-list">${e.items.map(row).join('')}</ul></details>` : ''}
    ${e.crit.length ? `<h3>"I can" ticks</h3><ul class="rv-crit">${e.crit.map((c) => `<li>${c.ticked ? '✓' : '○'} ${esc(c.text)}</li>`).join('')}</ul><p class="note">Ticks are the child's own view. A quick chat about the ones left blank helps.</p>` : ''}
    ${les ? lessonChecks(les) : ''}
    ${e.board ? `<h3>Whiteboard</h3><canvas class="rv-board" width="640" height="260" data-board="${e.id}" aria-label="The child's whiteboard drawing"></canvas>` : ''}
    <p class="row"><a class="btn small" href="#/s/${encodeURIComponent(e.seq)}${e.kind === 'quiz' ? '' : '/' + e.n}">Open the full lesson plan</a></p>
  </article>`;
}
// What the grown-up can check afterwards, from the lesson plan: the teacher's "observe if students…" points,
// and the steps the child was asked to do on their own.
function lessonChecks(les) {
  const steps = (les.stages || []).filter((st) => st.child && st.child.lines.length);
  const left = (les.stages || []).length - steps.length;
  const checks = les.grownup_checks || [];
  return `${checks.length ? `<h3>Things to check</h3><p class="note">From the lesson plan. Ask your child to show you, or look at their answers above.</p><ul>${checks.map((c) => `<li>${mdToHtml(c, { links: false }).replace(/^<p>|<\/p>$/g, '')}</li>`).join('')}</ul>` : ''}
    ${steps.length ? `<details><summary>What your child was asked to do (${steps.length} ${steps.length === 1 ? 'step' : 'steps'})</summary><ol>${steps.map((st) => `<li><b>${esc(st.child.label)}:</b> ${st.child.lines.map((l) => mdToHtml(l, { links: false }).replace(/^<p>|<\/p>$/g, '')).join(' ')}</li>`).join('')}</ol>
      ${left ? `<p class="note">${left} ${left === 1 ? 'part' : 'parts'} of the lesson plan need a class, a partner or printed sheets, so they were left out. You can see them in the full lesson plan.</p>` : ''}</details>` : ''}`;
}
async function reviewView(focus) {
  setTitle('Progress');
  if (!ST.adult) {
    app().innerHTML = `<section class="card stack"><h1 style="font-size:26px">Progress</h1><p>This page is for grown-ups.</p><div class="row"><button class="btn primary" id="rv-gate">I'm a grown-up</button><a class="btn" href="#/">Back</a></div></section>`;
    $('#rv-gate').onclick = () => openGate(location.hash);
    return;
  }
  const all = log.all(), hide = store.get('rv-hide', false);
  const lessons = {};
  await Promise.all([...new Set(all.filter((e) => e.kind === 'lesson').map((e) => e.seq))].map(async (id) => { try { lessons[id] = await sequence(id); } catch { /* offline: show without */ } }));
  const lesOf = (e) => (e.kind === 'lesson' && lessons[e.seq] ? lessons[e.seq].lessons.find((l) => l.n === e.n) : null);
  const shown = all.filter((e) => !hide || !e.reviewed || e.id === focus);
  const todo = all.filter((e) => !e.reviewed).length;
  app().innerHTML = `<section class="stack rv-page"><div class="card stack"><h1 style="font-size:26px">Progress to review</h1>
    <p>${all.length ? `${plural(all.length, 'lesson or quiz', 'lessons and quizzes')} worked on, <b>${todo}</b> not reviewed yet.` : 'Nothing yet. When your child works through a lesson or quiz, it shows up here for you to check.'}</p>
    ${!store.saving() ? `<p class="banner warm">Saving is turned off, so this list is only kept until VicMath is closed. To keep it between visits, turn saving back on in <a href="#/settings">Settings</a>.</p>` : ''}
    ${all.length ? `<div class="row"><button class="btn small" id="rv-hide" aria-pressed="${hide}">${hide ? 'Show reviewed ones' : 'Hide reviewed ones'}</button><button class="btn small" id="rv-clear">Clear the list</button></div>` : ''}</div>
    ${shown.map((e) => entryCard(e, e.id === focus, lesOf(e))).join('')}</section>`;
  document.querySelectorAll('[data-board]').forEach((cv) => { const s = boardOf(cv.dataset.board); if (!s || !drawBoard(cv, s)) cv.replaceWith(Object.assign(document.createElement('p'), { className: 'note', textContent: 'The drawing is only kept until VicMath is closed.' })); });
  document.querySelectorAll('[data-rev]').forEach((b) => b.addEventListener('click', () => { const e = log.get(b.dataset.rev); log.markReviewed(b.dataset.rev, !e.reviewed); reviewView(focus); }));
  $('#rv-hide')?.addEventListener('click', () => { store.set('rv-hide', !hide); reviewView(focus); });
  $('#rv-clear')?.addEventListener('click', () => { log.clear(); toast('The progress list was cleared.'); reviewView(); });
  if (focus) document.getElementById(`rv-${focus}`)?.scrollIntoView({ block: 'start' });
}
const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`;

// ---------- views ----------
async function home(level) {
  ST.level = level; store.set('level', level); levelChosen = true;
  const cat = await catalogue();
  setTitle(level ? levelName(level) : '');
  const shown = cat.sequences.filter((s) => s.shown_at_levels.map(String).includes(String(level)));
  const own = shown.filter((s) => !s.cross_level), cross = shown.filter((s) => s.cross_level);
  const have = new Set(cat.sequences.flatMap((s) => s.shown_at_levels.map(String)));
  const card = (s) => `<a class="card seq-card" data-strand="${esc(s.strand)}" href="#/s/${encodeURIComponent(s.id)}">
      ${badge(s.strand)}${s.strands.length > 1 ? ` <span class="note">+ ${s.strands.slice(1).map(esc).join(', ')}</span>` : ''}
      <h3>${esc(s.title)}</h3>
      <div class="meta"><span class="pill">${lvl(s.level_span, s.level_label)}</span><span class="pill">${s.lessons} lessons</span>${s.quiz ? `<span class="pill">${s.quiz} quiz questions</span>` : ''}</div>
      ${ST.adult ? `<div class="meta">${s.codes.slice(0, 4).map((c) => `<span class="code">${c}</span>`).join('')}${s.codes.length > 4 ? '<span class="note">…</span>' : ''}</div>` : ''}
    </a>`;
  let html = `<nav class="levels" aria-label="Levels">${LEVELS.map((l) => `<a href="#/level/${l}" ${String(l) === String(level) ? 'aria-current="page"' : ''} class="${have.has(l) ? '' : 'empty'}">${['A', 'B', 'C', 'D'].includes(l) ? 'Level ' + l : l === 'F' ? 'Foundation' : 'Level ' + l}</a>`).join('')}</nav>`;
  if (!shown.length) {
    html += `<div class="card"><h2>${esc(levelName(level))} is coming soon</h2><p class="muted">No sequences have been added for this level yet.</p><a class="btn primary" href="#/level/2">Go to Level 2</a></div>`;
  } else {
    for (const strand of STRANDS) {
      const list = own.filter((s) => s.strand === strand);
      if (!list.length) continue;
      html += `<div class="strand-head" data-strand="${strand}">${badge(strand)}</div><div class="grid">${list.map(card).join('')}</div>`;
    }
    if (cross.length) html += `<div class="strand-head"><h2>Written methods</h2><span class="note">These sequences run from Level 2 to Level 6. Lessons above Level ${esc(level)} are marked "Later level".</span></div><div class="grid">${cross.map(card).join('')}</div>`;
  }
  app().innerHTML = html;
}

function lessonList(seq, cur) {
  const done = (l) => (l.success_criteria.length && l.success_criteria.every((_, i) => store.get(`crit:${l.id}:${i}`)));
  return `<nav class="card side" aria-label="Lessons in this sequence" data-strand="${esc(seq.strand)}">
    <div class="title">${badge(seq.strand)}<h2 style="margin-top:8px">${esc(seq.title)}</h2><div class="note">${lvl(seq.level_span, seq.level_label)} · ${seq.lessons.length} lessons</div></div>
    ${seq.lessons.map((l) => `<a class="les" href="#/s/${encodeURIComponent(seq.id)}/${l.n}" ${cur === l.n ? 'aria-current="page"' : ''}>
      <span class="num">${l.n}</span><span><span class="t">${esc(l.title)}</span><br><span class="l">${lvl(l.levels, seq.cross_level ? null : seq.level_label)}${l.later_level && ST.level === '2' ? ' · Later level' : ''}</span></span>${done(l) ? '<span class="done" aria-label="all ticked">✓</span>' : ''}</a>`).join('')}
    ${seq.retrieval.length ? `<a class="les" href="#/s/${encodeURIComponent(seq.id)}/quiz" ${cur === 'quiz' ? 'aria-current="page"' : ''}><span class="num">?</span><span><span class="t">Quick quiz</span><br><span class="l">${seq.retrieval.length} questions from the whole sequence</span></span></a>` : ''}
  </nav>`;
}

async function sequenceView(id, n) {
  const seq = await sequence(id);
  if (n === 'quiz') return quizView(seq);
  const les = seq.lessons.find((l) => l.n === Number(n)) || seq.lessons.find((l) => !l.later_level) || seq.lessons[0];
  if (!n) store.set('last', `${id}/${les.n}`);
  setTitle(les.title);
  document.body.classList.toggle('young', Number(les.levels[0]) <= 2);
  app().innerHTML = `<div class="seq" data-strand="${esc(seq.strand)}">${lessonList(seq, les.n)}<div class="main" id="lesson"></div></div>`;
  lessonView(seq, les);
}

function lessonView(seq, les) {
  const root = $('#lesson');
  const young = les.levels[0] <= 2;
  const obj = ST.adult ? les.objective : les.objective_child || les.objective;
  const crit = ST.adult ? les.success_criteria : les.success_criteria_child || les.success_criteria;
  const mins = les.stages.reduce((a, s) => a + (s.mins || 0), 0);
  const all = seq.lessons; const idx = all.indexOf(les);
  let h = '';
  if (!ST.adult && young) h += `<div class="banner" role="note">Do this with a grown-up.</div>`;
  if (les.later_level && !ST.adult) h += `<div class="banner warm" role="note">This lesson is for ${lvl(les.levels)}. It's here so you can see what comes later.</div>`;
  h += `<section class="card lhead"><div class="row">
      <span class="pill">Lesson ${les.n} of ${les.of || all.length}</span><span class="pill">${lvl(les.levels, seq.cross_level ? null : seq.level_label)}</span>
      ${les.later_level ? '<span class="pill later">Later level</span>' : ''}
      ${ST.adult && mins ? `<span class="pill">${mins} min at school</span>` : ''}
      ${ST.adult ? les.codes.map((c) => `<span class="code">${c}</span>`).join('') : ''}
    </div><h1>${esc(les.title)}</h1><p class="objective">${esc(obj)}</p>
    ${!ST.adult && !young ? '<div class="row" style="margin-top:14px"><button class="btn" id="ask-adult">Ask a grown-up</button></div>' : ''}</section>`;
  if (les.worked_examples.length) h += `<section class="card"><h2>Worked example</h2><div id="we"></div></section>`;
  h += `<section class="card criteria"><h2>${ST.adult ? 'Success criteria' : 'I can…'}</h2>${crit.map((c, i) => `<label><input type="checkbox" data-crit="${i}" ${store.get(`crit:${les.id}:${i}`) ? 'checked' : ''}> <span>${esc(c)}</span></label>`).join('')}
    ${!store.saving() ? '<p class="note">Saving is off, so ticks are not kept after you close the app. A grown-up can turn saving on in Settings.</p>' : ''}</section>`;
  if (les.vocabulary.length) h += `<section class="card"><h2>Maths words</h2><div class="chips">${les.vocabulary.map((v) => `<span class="chip">${esc(v)}</span>`).join('')}</div></section>`;
  h += `<section class="card" id="yourturn"></section>`;
  const prev = all[idx - 1], next = all[idx + 1];
  h += `<section class="card"><div class="row" style="justify-content:space-between">
      ${prev ? `<a class="btn" href="#/s/${encodeURIComponent(seq.id)}/${prev.n}">Need a reminder? Try this first: ${esc(prev.title)}</a>` : '<span></span>'}
      ${next ? `<a class="btn primary" href="#/s/${encodeURIComponent(seq.id)}/${next.n}">Ready for more? Next up: ${esc(next.title)}</a>` : (seq.retrieval.length ? `<a class="btn primary" href="#/s/${encodeURIComponent(seq.id)}/quiz">Ready for more? Try the quick quiz</a>` : '')}
    </div></section>`;
  if (ST.adult) h += grownUp(seq, les);
  h += footer(seq, les);
  root.innerHTML = h;
  typeset(root);
  root.querySelectorAll('[data-crit]').forEach((cb) => cb.addEventListener('change', () => store.set(`crit:${les.id}:${cb.dataset.crit}`, cb.checked)));
  const ask = $('#ask-adult'); if (ask) ask.onclick = openGate;
  if (les.worked_examples.length) workedPlayer($('#we'), les);
  yourTurn($('#yourturn'), seq, les);
  root.querySelectorAll('[data-leave]').forEach((a) => a.addEventListener('click', (e) => { if (!confirmLeave(e)) e.preventDefault(); }));
}

function confirmLeave() { return true; } // links out only appear in grown-up mode, each labelled as leaving the app

function grownUp(seq, les) {
  const kinds = les.stages.map((s) => `<div class="k-${s.kind}" style="flex:${s.mins || 10} 1 0" title="${esc(KIND_NAME[s.kind])}${s.mins ? ', ' + s.mins + ' min' : ''}"></div>`).join('');
  let h = `<section class="card"><h2>How this lesson runs at school</h2><p class="note">From the department's lesson plan. Teacher actions are in bold.</p>
    <div class="timeline" aria-hidden="true">${kinds}</div>
    ${les.stages.map((s) => `<div class="stage-card"><div class="sh"><span class="tag k-${s.kind}">${esc(KIND_NAME[s.kind])}</span><b>Stage ${s.n}: ${esc(s.name)}</b>${s.mins ? `<span class="note">${s.mins} min</span>` : ''}${s.slides.length ? `<span class="note">Slides ${s.slides.join(', ')}</span>` : ''}</div>
      <details><summary>Read the teaching steps</summary>${mdToHtml(s.body_md)}</details></div>`).join('')}</section>`;
  if (les.teaching && (les.teaching.misconceptions_md || les.teaching.guidance_md)) {
    h += `<section class="card"><h2>Teaching notes</h2>
      ${les.teaching.misconceptions_md ? `<details><summary>Common misconceptions</summary>${mdToHtml(les.teaching.misconceptions_md)}</details>` : ''}
      <details style="margin-top:10px"><summary>Teaching considerations</summary>${mdToHtml(les.teaching.guidance_md)}</details></section>`;
  }
  const mats = [...(les.materials.student || []), ...(les.materials.teacher || [])].map((m) => (typeof m === 'string' ? m : m.label));
  if (mats.length) h += `<section class="card"><h2>Materials used at school</h2><ul>${mats.map((m) => `<li>${esc(m)}</li>`).join('')}</ul></section>`;
  if (les.slides_url) h += `<section class="card"><h2>The department's slides</h2><p>Opens the slides on the department's ARC site. <b>This leaves VicMath.</b></p><a class="btn ext" href="${esc(les.slides_url)}" target="_blank" rel="noopener">Open the slides</a></section>`;
  return h;
}

function footer(seq, les) {
  const src = seq.source;
  const d = (s) => (s ? new Date(s + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' }) : '');
  return `<p class="footer">Adapted from the Victorian Department of Education mathematics sequence "${esc(seq.title)}". ${esc(src.copyright || '© State of Victoria (Department of Education)')}, used under a <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Creative Commons Attribution 4.0 licence</a>. Content has been reformatted, and interactive practice and simpler wording added. Not endorsed by the department.
    Department content dated ${d(src.source_modified)} · added to VicMath ${d(src.extracted_at)}. <a href="#/about">About VicMath</a></p>`;
}

// ---------- worked example player ----------
function workedPlayer(box, les) {
  let wi = 0, step = 0;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function draw() {
    const we = les.worked_examples[wi], st = we.steps[step], last = we.steps.length - 1;
    const r = renderStep(we, st);
    box.innerHTML = `${les.worked_examples.length > 1 ? `<div class="we-tabs">${les.worked_examples.map((w, i) => `<button class="btn small" aria-pressed="${i === wi}" data-wi="${i}">${esc(w.equation)}</button>`).join('')}</div>` : ''}
      <div class="we"><div class="eq">${esc(we.equation)}</div>${we.context ? `<p class="ctx">${esc(we.context)}</p>` : '<p class="ctx"></p>'}
      <div class="stage">${r.html}<p class="sr-only" aria-live="polite">${esc(r.text)}</p></div>
      <div class="stepline"><span class="stepno">Step ${step + 1}/${we.steps.length}</span><p class="stepnote" style="margin:0">${esc(st.note)}</p></div>
      <div class="ctrl"><button class="btn" data-a="back" ${step === 0 ? 'disabled' : ''}>Back</button>
        <button class="btn primary" data-a="next">${step === last ? 'Start again' : 'Next step'}</button>
        <div class="dots" aria-hidden="true">${we.steps.map((_, i) => `<span class="${i <= step ? 'on' : ''} ${i === step ? 'cur' : ''}"></span>`).join('')}</div>
        <span class="grow"></span><button class="btn" data-a="pad">Working out</button></div></div>`;
    box.querySelectorAll('[data-wi]').forEach((b) => (b.onclick = () => { wi = Number(b.dataset.wi); step = 0; draw(); }));
    box.querySelector('[data-a=back]').onclick = () => { step = Math.max(0, step - 1); draw(); box.querySelector('[data-a=back]')?.focus(); };
    box.querySelector('[data-a=next]').onclick = () => { step = step === last ? 0 : step + 1; draw(); box.querySelector('[data-a=next]').focus(); };
    box.querySelector('[data-a=pad]').onclick = () => openPad({ question: esc(we.equation), background: 'pv' });
  }
  draw();
}

// ---------- Your turn ----------
function yourTurn(box, seq, les) {
  const dept = les.practice.filter((p) => !p.extend);
  const ext = les.practice.filter((p) => p.extend);
  let round = 0, gen = [];
  const state = {};
  function card(p, i, extra) {
    const s = state[p.id] || {};
    const isEq = p.type === 'equation';
    const cls = s.res === 'right' ? 'right' : s.res === 'wrong' ? 'wrong' : '';
    const vis = p.visual ? renderVisual(p.visual) : null;
    let inner;
    if (p.type === 'multiple_choice') {
      inner = `<div class="mc" role="group" aria-label="Options">${p.options.map((o) => `<button data-opt="${o.id}" aria-pressed="${s.val === o.id}" class="${s.res && s.val === o.id ? (s.res === 'right' ? 'ok' : 'no') : ''}">${o.id}<small>${esc(o.text)}</small></button>`).join('')}</div>`;
    } else {
      inner = `<div class="ans"><label class="sr-only" for="a-${p.id}">Your answer</label><input id="a-${p.id}" inputmode="${p.answer.kind === 'remainder' || p.answer.kind === 'fraction' ? 'text' : 'decimal'}" autocomplete="off" value="${esc(s.val || '')}" placeholder="${p.answer.kind === 'remainder' ? 'e.g. 12 r 3' : p.answer.kind === 'fraction' ? 'e.g. 15 1/3' : ''}">
        <button class="btn primary" data-check>Check</button></div>`;
    }
    const fb = s.res === 'right' ? '<div class="fb" role="status">Correct! Well done.</div>'
      : s.res === 'wrong' ? `<div class="fb" role="status">${s.tries >= 2 ? 'Tricky one! Try the working-out pad, or ask a grown-up to look at it with you.' : 'Not quite. ' + esc(les.hint || 'Check your working and try again.')}</div>` : '';
    return `<div class="pcard ${cls}" data-id="${p.id}"><div class="lab"><span class="letter">${extra ? 'Extra practice' : String.fromCharCode(97 + i) + '.'}</span>${extra ? '<span class="pill extra">Not from the department</span>' : ''}</div>
      ${vis ? `<div style="margin:6px 0">${vis.html}<span class="sr-only">${esc(vis.text)}</span></div>` : ''}
      <div class="q ${isEq ? '' : 'word'}">${esc(p.prompt)}</div>${inner}${fb}
      ${s.shown ? `<div class="shown">Answer: ${esc(p.type === 'multiple_choice' ? p.answer.canonical : p.answer.canonical)}</div>` : ''}
      <div class="row" style="margin-top:8px">${p.type !== 'multiple_choice' ? '<button class="btn small" data-pad>Working out</button>' : ''}${ST.adult && !s.shown ? '<button class="btn small ghost" data-show>Show answer</button>' : ''}</div></div>`;
  }
  function draw() {
    const items = [...dept, ...gen];
    const right = items.filter((p) => (state[p.id] || {}).res === 'right').length;
    let h = `<div class="scorebar"><h2>Your turn</h2>${items.length ? `<span class="pill">${right} / ${items.length} correct</span>` : ''}</div>`;
    if (les.hint && dept.length) h += `<p class="note" style="margin-top:-6px">${esc(les.hint)}</p>`;
    if (dept.length) h += `<div class="practice">${dept.map((p, i) => card(p, i)).join('')}</div>`;
    else h += `<p class="muted">This lesson is mostly hands-on at school${seq.retrieval.length ? ', so there are no typed questions from the department here. Try the quick quiz for this sequence' : ''}${les.generator && canGenerate(les.generator) ? ', or some extra practice below' : ''}.</p>`;
    if (les.generator && canGenerate(les.generator)) {
      h += `<div class="row" style="margin:16px 0 10px"><button class="btn" id="more">${gen.length ? 'More like this (new set)' : 'More like this'}</button><span class="note">Extra practice made by VicMath, not from the department. The answers are worked out by the app.</span></div>`;
      if (gen.length) h += `<div class="practice">${gen.map((p, i) => card(p, i, true)).join('')}</div>`;
    }
    if (seq.retrieval.length) h += `<div class="row" style="margin-top:14px"><a class="btn" href="#/s/${encodeURIComponent(seq.id)}/quiz">Quick quiz for this sequence</a></div>`;
    if (ST.adult && ext.length) h += `<details style="margin-top:14px"><summary>Extension questions from the lesson plan (${ext.length})</summary><div class="practice" style="margin-top:10px">${ext.map((p, i) => card(p, i)).join('')}</div></details>`;
    box.innerHTML = h;
    box.querySelectorAll('.pcard').forEach((el) => {
      const p = [...items, ...ext].find((x) => x.id === el.dataset.id);
      const s = (state[p.id] = state[p.id] || { tries: 0 });
      const check = () => {
        const inp = el.querySelector('input');
        if (inp) s.val = inp.value;
        if (!s.val) return;
        s.res = isRight(s.val, p.answer) ? 'right' : 'wrong';
        if (s.res === 'wrong') s.tries++;
        store.set(`ans:${seq.id}/${p.id}`, s.res);
        draw();
        const again = box.querySelector(`[data-id="${p.id}"] input`); if (again && s.res === 'wrong') again.focus();
      };
      el.querySelector('[data-check]')?.addEventListener('click', check);
      el.querySelector('input')?.addEventListener('keydown', (e) => { if (e.key === 'Enter') check(); });
      el.querySelector('input')?.addEventListener('input', (e) => { s.val = e.target.value; });
      el.querySelectorAll('[data-opt]').forEach((b) => b.addEventListener('click', () => { s.val = b.dataset.opt; check(); }));
      el.querySelector('[data-show]')?.addEventListener('click', () => { s.shown = true; draw(); });
      el.querySelector('[data-pad]')?.addEventListener('click', () => openPad({ question: esc(p.prompt), background: p.prompt.length > 40 ? 'blank' : 'grid', keep: ST.pads[p.id], onClose: (d) => { if (store.saving()) ST.pads[p.id] = d; } }));
    });
    const more = $('#more', box); if (more) more.onclick = () => { round++; gen = generate(les.generator, les.id, round, 5); closePad(); draw(); };
  }
  draw();
}

// ---------- quick quiz (retrieval) ----------
async function quizView(seq) {
  setTitle(`${seq.title} quiz`);
  app().innerHTML = `<div class="seq" data-strand="${esc(seq.strand)}">${lessonList(seq, 'quiz')}<div class="main" id="quiz"></div></div>`;
  const box = $('#quiz');
  const state = {};
  function draw() {
    const right = seq.retrieval.filter((q) => (state[q.id] || {}).res === 'right').length;
    const mcCount = seq.retrieval.filter((q) => q.type !== 'reveal').length;
    box.innerHTML = `<section class="card"><div class="scorebar"><h1 style="font-size:26px">Quick quiz: ${esc(seq.title)}</h1>${mcCount ? `<span class="pill">${right} / ${mcCount} correct</span>` : ''}</div>
      <p class="muted">${mcCount ? `Questions from the department's retrieval slides. Pick the answer you think is right${seq.retrieval.some((q) => q.answer.multi) ? '. Some questions have more than one right answer' : ''}.` : 'Questions from the department\'s Lesson Loop slides. Work each one out, then show the department\'s answer.'}</p>
      ${ST.adult && seq.retrieval.some((q) => q.answer_source === 'authored') ? '<p class="note">Answers marked "worked out for VicMath" aren\'t from the department and are waiting to be checked. The rest come from the department\'s slide notes.</p>' : ''}</section>
      ${seq.retrieval.map((q, i) => {
        if (q.type === 'reveal') {
          const s = state[q.id] || {};
          return `<section class="card" data-r="${q.id}"><h2 style="margin-bottom:10px">Question ${i + 1}</h2>
            <img class="quizimg" src="${esc(s.shown ? q.answer_image : q.image)}" alt="${esc(q.image_alt)}" loading="lazy" width="1280" height="670">
            <div class="row" style="margin-top:10px"><button class="btn ${s.shown ? '' : 'primary'}" data-flip>${s.shown ? 'See the question' : 'Show the answer'}</button></div>
            ${ST.adult ? `<p class="note">The answer slide is the department's own · slides ${q.slide} and ${q.answer_slide}</p>` : ''}</section>`;
        }
        const s = state[q.id] || { sel: [] };
        const multi = q.answer.multi;
        const correct = new Set([].concat(q.answer.canonical));
        return `<section class="card" data-q="${q.id}"><h2 style="margin-bottom:10px">Question ${i + 1}${multi ? ' <span class="pill">Pick all that are right</span>' : ''}</h2>
          <img class="quizimg" src="${esc(q.image)}" alt="${esc(q.image_alt)}" loading="lazy" width="1280" height="670">
          <div class="mc" role="group" aria-label="Answer options">${q.options.map((o) => {
            const on = s.sel.includes(o.id);
            const mark = s.res ? (correct.has(o.id) && (on || s.res === 'shown') ? 'ok' : on ? 'no' : '') : '';
            return `<button data-o="${o.id}" aria-pressed="${on}" class="${mark}">${o.id}${o.text && o.text.length < 30 ? `<small>${esc(o.text)}</small>` : ''}</button>`;
          }).join('')}</div>
          ${multi ? `<div class="row" style="margin-top:10px"><button class="btn primary" data-check ${s.sel.length ? '' : 'disabled'}>Check</button></div>` : ''}
          ${s.res === 'right' ? '<p class="fb" role="status" style="color:var(--ok)">Correct! Well done.</p>' : s.res === 'wrong' ? `<p class="fb" role="status" style="color:var(--retry)">${s.tries >= 2 ? 'Tricky one! Ask a grown-up to look at it with you.' : 'Not quite. Have another look and try again.'}</p>` : ''}
          ${ST.adult ? `<p class="note">Answer: ${[].concat(q.answer.canonical).join(', ')} (${q.answer_source === 'department' ? 'from the department' : 'worked out for VicMath, not yet checked'})${q.note ? ' · ' + esc(q.note) : ''} · slide ${q.slide}</p>` : ''}</section>`;
      }).join('')}${footer(seq)}`;
    box.querySelectorAll('[data-r]').forEach((sec) => {
      const st = (state[sec.dataset.r] = state[sec.dataset.r] || {});
      sec.querySelector('[data-flip]').onclick = () => { st.shown = !st.shown; draw(); };
    });
    box.querySelectorAll('[data-q]').forEach((sec) => {
      const q = seq.retrieval.find((x) => x.id === sec.dataset.q);
      const s = (state[q.id] = state[q.id] || { sel: [], tries: 0 });
      const correct = [].concat(q.answer.canonical).sort().join();
      const check = () => { s.res = s.sel.slice().sort().join() === correct ? 'right' : 'wrong'; if (s.res === 'wrong') s.tries++; store.set(`quiz:${seq.id}:${q.id}`, s.res); draw(); };
      sec.querySelectorAll('[data-o]').forEach((b) => b.addEventListener('click', () => {
        const id = b.dataset.o;
        if (q.answer.multi) { s.sel = s.sel.includes(id) ? s.sel.filter((x) => x !== id) : [...s.sel, id]; s.res = null; draw(); }
        else { s.sel = [id]; check(); }
      }));
      sec.querySelector('[data-check]')?.addEventListener('click', check);
    });
  }
  draw();
}

// ---------- search ----------
async function searchView(q) {
  const cat = await catalogue();
  setTitle('Search');
  const t = q.trim().toLowerCase();
  const hits = [];
  if (t) for (const s of cat.sequences) {
    if (s.title.toLowerCase().includes(t)) hits.push({ s, what: 'Sequence', label: s.title, n: '' });
    s.lesson_titles.forEach((lt, i) => { if (lt.toLowerCase().includes(t)) hits.push({ s, what: 'Lesson', label: lt, n: i + 1 }); });
    if (s.vocabulary.some((v) => v.toLowerCase() === t)) hits.push({ s, what: 'Maths word', label: `"${q}" is used in ${s.title}`, n: '' });
    if (s.codes.some((c) => c.toLowerCase() === t)) hits.push({ s, what: 'Curriculum code', label: `${q.toUpperCase()} is taught in ${s.title}`, n: '' });
  }
  app().innerHTML = `<section class="card"><h1 style="font-size:26px">Search</h1><p class="muted">${t ? `${hits.length} result${hits.length === 1 ? '' : 's'} for "${esc(q)}"` : 'Type a sequence, lesson, maths word or curriculum code.'}</p>
    <div class="stack">${hits.map((h) => `<a class="les" href="#/s/${encodeURIComponent(h.s.id)}${h.n ? '/' + h.n : ''}" data-strand="${esc(h.s.strand)}"><span class="pill">${h.what}</span><span><span class="t">${esc(h.label)}</span><br><span class="l">${esc(h.s.title)} · ${lvl(h.s.level_span, h.s.level_label)}</span></span></a>`).join('')}</div></section>`;
}

// ---------- curriculum ----------
async function curriculumView() {
  const cat = await catalogue();
  setTitle('Curriculum');
  const seqs = await Promise.all(cat.sequences.map((s) => sequence(s.id)));
  const codes = {};
  for (const s of seqs) {
    for (const c of s.curriculum) codes[c.code] = codes[c.code] || { ...c, lessons: [] };
    for (const l of s.lessons) for (const c of l.codes) (codes[c] = codes[c] || { code: c, lessons: [] }).lessons.push({ s, l });
  }
  const rows = Object.values(codes).sort((a, b) => String(a.level).localeCompare(String(b.level), 'en', { numeric: true }) || a.code.localeCompare(b.code));
  app().innerHTML = `<section class="card"><h1 style="font-size:26px">Curriculum</h1><p class="muted">Victorian Curriculum 2.0 content descriptions, and the lessons that teach them.</p>
    <table class="cur"><thead><tr><th>Code</th><th>Content description</th><th>Lessons</th></tr></thead><tbody>
    ${rows.map((c) => `<tr><td><span class="code">${c.code}</span><br><span class="note">Level ${esc(c.level ?? '')}</span></td><td>${esc(c.text || '')}</td><td>${c.lessons.map(({ s, l }) => `<a href="#/s/${encodeURIComponent(s.id)}/${l.n}">${esc(s.title)} ${l.n}</a>`).join(', ')}</td></tr>`).join('')}
    </tbody></table></section>`;
}

// ---------- settings ----------
async function voiceStatus() {
  const ok = await whenVoicesReady();
  const box = $('#voice-status'); if (!box) return;
  if (ok) {
    const auto = store.get('autoread', true) !== false;
    box.innerHTML = `<p>In child mode, the 🔊 button reads each lesson screen aloud (tap it again to stop), and words on the "Words to know" screens can be tapped to hear them. Foundation lessons, including Foundation Levels A to D, read each screen aloud by themselves. Other levels wait for 🔊. This device's voice: <b>${esc(voiceName())}</b>.</p>
      <div class="row"><button class="btn" id="voice-test">Test the voice</button><button class="btn" id="autoread" aria-pressed="${auto}" ${ST.adult ? '' : 'disabled'}>Foundation reads aloud by itself: ${auto ? 'On' : 'Off'}</button></div>`;
    $('#voice-test').addEventListener('click', () => speak('Hello! Let’s do some maths together.'));
    $('#autoread').addEventListener('click', () => { store.set('autoread', !auto); voiceStatus(); });
  } else {
    box.innerHTML = `<p class="banner warm">${speechSupported() ? 'This browser has no English voice that runs on the device, so read aloud is turned off.' : 'This browser can’t read aloud.'} VicMath only uses on-device voices, so nothing you read is sent to an online speech service.</p>
      <p>To add a voice, install English (Australia) speech on the device, then reload VicMath:</p>
      <ul><li><b>Windows:</b> Settings → Time &amp; language → Speech → Add voices → English (Australia).</li>
      <li><b>iPad or iPhone:</b> Settings → Accessibility → Spoken Content → Voices → English → Australian (download one).</li>
      <li><b>Android:</b> Settings → Accessibility → Text-to-speech → Preferred engine settings → Install voice data → English (Australia).</li>
      <li><b>Mac:</b> System Settings → Accessibility → Spoken Content → System voice → Manage Voices → English (Australia).</li></ul>`;
  }
}
function settingsView() {
  setTitle('Settings');
  const on = store.saving();
  app().innerHTML = `<section class="card stack"><h1 style="font-size:26px">Settings</h1>
    ${!ST.adult ? '<div class="banner warm">Ask a grown-up to change these settings.</div>' : ''}
    <h2>Save progress on this device</h2>
    <p>Saving is on unless a grown-up turns it off. VicMath keeps the level you picked, the boxes you've ticked, your answers, the Progress list for grown-ups, and the last lesson you opened. Whiteboard drawings are not kept. It saves them in this browser on this device only. They are never sent anywhere. VicMath never asks for a name, age, school or class.</p>
    ${!store.storageAvailable ? '<p class="banner warm">This browser is not letting VicMath save anything, so progress cannot be kept.</p>' : `<div class="row"><button class="btn ${on ? '' : 'primary'}" id="save-toggle" ${ST.adult ? '' : 'disabled'}>${on ? 'Turn saving off' : 'Turn saving on'}</button><span class="note">Saving is ${on ? 'on' : 'off'}.</span></div>`}
    ${on ? `<h2>Who is using VicMath?</h2><p class="note">For more than one child on this device. Each one is a colour and an animal, never a name.</p>
      <div class="profiles">${store.profiles().map((p) => `<button data-prof="${p.id}" aria-pressed="${p.current}">${esc(p.name)}</button>`).join('')}</div>
      ${ST.adult ? `<div class="row"><select class="btn" id="new-prof" aria-label="New profile">${store.profileNames().slice(0, 30).map((n) => `<option>${n}</option>`).join('')}</select><button class="btn" id="add-prof">Add</button></div>` : ''}
      <h2>Moving to another device</h2><div class="row"><button class="btn" id="dl" ${ST.adult ? '' : 'disabled'}>Download my progress</button>
      <label class="btn" ${ST.adult ? '' : 'aria-disabled="true"'}>Load progress<input type="file" accept="application/json" id="ul" class="sr-only" ${ST.adult ? '' : 'disabled'}></label></div>` : ''}
    <h2>Read aloud</h2><div id="voice-status"><p class="note">Checking this device's voices…</p></div>
    <h2>Forget everything</h2><p>Clears everything VicMath has saved on this device.</p><div class="row"><button class="btn" id="forget" ${ST.adult ? '' : 'disabled'}>Forget everything</button></div>
  </section>`;
  $('#save-toggle')?.addEventListener('click', () => { store.setSaving(!store.saving()); settingsView(); toast(store.saving() ? 'Saving is on.' : 'Saving is off, and saved progress was cleared.'); });
  document.querySelectorAll('[data-prof]').forEach((b) => b.addEventListener('click', () => { store.useProfile(b.dataset.prof); settingsView(); }));
  $('#add-prof')?.addEventListener('click', () => { store.addProfile($('#new-prof').value); settingsView(); });
  $('#dl')?.addEventListener('click', () => { const a = document.createElement('a'); a.href = URL.createObjectURL(store.exportFile()); a.download = 'vicmath-progress.json'; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000); });
  $('#ul')?.addEventListener('change', async (e) => { try { store.importText(await e.target.files[0].text()); toast('Progress loaded.'); settingsView(); } catch (err) { toast(err.message); } });
  voiceStatus();
  $('#forget')?.addEventListener('click', () => { store.forgetAll(); log.clear(); ST.pads = {}; ST.level = '2'; levelChosen = false; toast('Everything VicMath saved has been cleared.'); if (location.hash === '#/' || !location.hash) route(); else location.hash = '#/'; });
}

// ---------- about & privacy ----------
async function aboutView() {
  const cat = await catalogue();
  setTitle('About');
  const d = (s) => new Date(s + 'T00:00:00').toLocaleDateString('en-AU', { day: 'numeric', month: 'long', year: 'numeric' });
  app().innerHTML = `<section class="card stack"><img src="assets/logo-full.svg" alt="VicMath" style="width:min(420px,100%);height:auto"><h1 style="font-size:26px">About VicMath</h1>
    <p>VicMath is a home supplement to classroom maths, built on the Victorian Department of Education's mathematics sequences. It is not a replacement for school, and children should use it with a grown-up nearby.</p>
    <h2>Where the content comes from</h2>
    <p>The lessons are adapted from the Victorian Department of Education mathematics sequences (Victorian Teaching and Learning Model lesson plans). © State of Victoria (Department of Education). They are used under a <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener">Creative Commons Attribution 4.0 International licence</a>, as the department's terms allow. VicMath has changed them: the content is reformatted, simpler child-friendly wording is added, worked examples are redrawn step by step, and interactive practice is added. Questions labelled "Extra practice" are made by VicMath, not by the department. VicMath is not made or endorsed by the department.</p>
    <table class="cur"><thead><tr><th>Sequence</th><th>Department content dated</th><th>Added to VicMath</th></tr></thead><tbody>
    ${cat.sequences.map((s) => `<tr><td>${esc(s.title)} (${lvl(s.level_span, s.level_label)})</td><td>${s.source_modified ? d(s.source_modified) : ''}</td><td>${d(s.extracted_at)}</td></tr>`).join('')}</tbody></table>
    <h2 id="privacy">Privacy</h2>
    <ul>
      <li>VicMath collects no personal information. There are no accounts, sign-ins, ads, analytics, tracking or cookies.</li>
      <li>Progress saving is on unless a grown-up turns it off in Settings. While it's on, ticks and answers are kept in this browser on this device only, and are never sent anywhere. "Forget everything" in Settings clears them.</li>
      <li>The Progress page lists the lessons and quizzes worked on, with the answers given, so a grown-up can go through them. It is kept with the rest of the progress, on this device only (or only until the app is closed if saving is turned off). Whiteboard drawings are never saved.</li>
      <li>The working-out pad is never read, marked, saved to a server or sent anywhere.</li>
      <li>Fonts and maths display files are hosted with VicMath, so no other company sees a visit while the app runs. Links to the department's website only appear in grown-up mode, and are marked as leaving VicMath.</li>
      <li>VicMath is hosted on GitHub Pages. GitHub may record visitors' IP addresses for security and to run its service. See <a href="https://docs.github.com/en/site-policy/privacy-policies/github-general-privacy-statement" target="_blank" rel="noopener">GitHub's privacy statement</a>.</li>
    </ul>
    <h2>Fonts and software</h2><p class="note">Lexend, Inter and JetBrains Mono under the SIL Open Font License 1.1. KaTeX under the MIT licence. Licence files are in <code>/vendor</code>.</p></section>`;
}

// ---------- router ----------
async function route() {
  closePad();
  const h = decodeURIComponent(location.hash.slice(1) || '/');
  const [path, query] = h.split('?');
  const parts = path.split('/').filter(Boolean);
  document.body.classList.remove('young');
  const welcome = !parts.length && !levelChosen; // first load, or after "Forget everything"
  const kidPage = welcome || (!ST.adult && (!parts.length || ['level', 'levels', 's', 'w'].includes(parts[0])));
  document.body.classList.toggle('kid', kidPage);
  try {
    if (kidPage) {
      if (parts[0] === 'level' && parts[1]) { ST.level = parts[1]; store.set('level', ST.level); levelChosen = true; }
      if (welcome) await kidWelcome();
      else if (parts[0] === 'levels') await kidLevels(levelChosen ? ST.level : null);
      else if (parts[0] === 's' && parts[2] === 'quiz') await kidQuiz(parts[1]);
      else if (parts[0] === 's' && parts[2]) await kidLesson(parts[1], parts[2]);
      else if (parts[0] === 's') await kidLessons(parts[1], ST.level);
      else if (parts[0] === 'w') await kidWritten(ST.level);
      else await kidHome(ST.level);
    } else if (parts[0] === 'level') await home(parts[1]);
    else if (parts[0] === 's') await sequenceView(parts[1], parts[2]);
    else if (parts[0] === 'search') await searchView(new URLSearchParams(query).get('q') || '');
    else if (parts[0] === 'curriculum') await curriculumView();
    else if (parts[0] === 'settings') settingsView();
    else if (parts[0] === 'review') await reviewView(parts[1]);
    else if (parts[0] === 'about') await aboutView();
    else await home(ST.level);
  } catch (e) {
    document.body.classList.remove('kid');
    app().innerHTML = `<section class="card"><h1 style="font-size:24px">Something went wrong</h1><p>${esc(e.message)}</p><p class="note">If you're offline, lessons you've opened before still work.</p><a class="btn" href="#/">Home</a></section>`;
  }
  $('#app').focus({ preventScroll: true });
  window.scrollTo(0, 0);
}

initKid({ esc, catalogue, sequence, setTitle, typeset, grownUp: (hash) => openGate(hash) });
header();
$('#search').addEventListener('keydown', (e) => { if (e.key === 'Enter') location.hash = `#/search?q=${encodeURIComponent(e.target.value)}`; });
window.addEventListener('hashchange', route);
route();
window.vicmathStarted = true;
if ('serviceWorker' in navigator && location.protocol === 'https:') navigator.serviceWorker.register('sw.js');
