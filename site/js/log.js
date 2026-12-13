// Work record for the grown-up to review: one entry per lesson or quiz the child opens.
// Kept with the rest of VicMath's progress (store.js): in memory only, unless a grown-up turns saving on.
// Whiteboard drawings are kept in memory only, never saved.
import * as store from './store.js';

const boards = new Map();           // entry id -> whiteboard strokes (this visit only)
const MAX = 80;
const list = () => store.get('log', []);
const save = (l) => store.set('log', l.slice(-MAX));

// Open (or carry on) the entry for this lesson. A lesson re-opened within 3 hours and not yet reviewed continues its entry.
export function begin({ kind, seq, n = null, title, total }) {
  const l = list();
  const now = Date.now();
  let e = [...l].reverse().find((x) => x.kind === kind && x.seq === seq.id && x.n === n && !x.reviewed && now - x.at < 3 * 3600e3);
  if (!e) {
    e = { id: `e${now.toString(36)}`, at: now, kind, seq: seq.id, seqTitle: seq.title, level: seq.level_tab ?? seq.shown_at_levels?.[0] ?? null, levelLabel: seq.level_label || null,
      n, title, total, reached: 1, finished: false, items: [], crit: [], reviewed: false };
    l.push(e);
  }
  e.last = now; e.total = total;
  save(l);
  return e.id;
}
function edit(id, fn) { const l = list(); const e = l.find((x) => x.id === id); if (e) { fn(e); e.last = Date.now(); save(l); } }
export const reached = (id, i, finished = false) => edit(id, (e) => { e.reached = Math.max(e.reached || 1, i); if (finished) e.finished = true; });
// One answer: q = question text, given = what the child put, answer = the right answer, res = right|wrong|self-right|self-wrong
export const answer = (id, item) => edit(id, (e) => {
  const k = e.items.findIndex((x) => x.qid === item.qid);
  if (k >= 0) e.items[k] = { ...e.items[k], ...item }; else e.items.push(item);
});
export const criteria = (id, crit) => edit(id, (e) => { e.crit = crit; });
export const usedBoard = (id, strokes) => { boards.set(id, strokes); edit(id, (e) => { e.board = true; }); };
export const board = (id) => boards.get(id) || null;
export const all = () => list().slice().reverse();
export const get = (id) => list().find((x) => x.id === id) || null;
export const markReviewed = (id, on = true) => edit(id, (e) => { e.reviewed = on; e.reviewedAt = on ? Date.now() : null; });
export function clear() { boards.clear(); store.set('log', []); }
