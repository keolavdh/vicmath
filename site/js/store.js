// Progress saving: ON by default (Keola, 2026-12-11), on this device only, nothing that identifies a child (§6.3).
// A grown-up can turn it off; that choice is remembered with a one-word flag and nothing else.
const KEY = 'vicmath:v1';
const OFF = 'vicmath:saving-off';
const ANIMALS = ['Koala', 'Wombat', 'Echidna', 'Platypus', 'Kookaburra', 'Possum', 'Wallaby', 'Emu'];
const COLOURS = ['Blue', 'Orange', 'Green', 'Purple', 'Red', 'Teal'];
const fresh = (saving) => ({ saving, profiles: { p1: { name: 'Koala', data: {} } }, current: 'p1' });
let mem = fresh(false);

function canStore() { try { localStorage.setItem('vicmath:test', '1'); localStorage.removeItem('vicmath:test'); return true; } catch { return false; } }
export const storageAvailable = canStore();

export function load() {
  if (!storageAvailable) return;
  if (localStorage.getItem(OFF)) { mem = fresh(false); return; }   // a grown-up turned saving off
  mem = fresh(true);
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && s.saving) mem = s; } catch { /* cleared or corrupt: start fresh */ }
}
function persist() { if (mem.saving && storageAvailable) { try { localStorage.setItem(KEY, JSON.stringify(mem)); } catch { /* full or blocked */ } } }

export const saving = () => mem.saving;
export function setSaving(on) {
  mem.saving = !!on;
  if (!storageAvailable) return;
  if (on) { localStorage.removeItem(OFF); persist(); } else { localStorage.removeItem(KEY); localStorage.setItem(OFF, '1'); }
}
const P = () => mem.profiles[mem.current];
export const get = (k, d) => (P().data[k] ?? d);
export function set(k, v) { P().data[k] = v; persist(); }
export const profiles = () => Object.entries(mem.profiles).map(([id, p]) => ({ id, name: p.name, current: id === mem.current }));
export function addProfile(name) { const id = 'p' + Date.now(); mem.profiles[id] = { name, data: {} }; mem.current = id; persist(); }
export function useProfile(id) { if (mem.profiles[id]) { mem.current = id; persist(); } }
export function removeProfile(id) { if (Object.keys(mem.profiles).length > 1) { delete mem.profiles[id]; if (mem.current === id) mem.current = Object.keys(mem.profiles)[0]; persist(); } }
export const profileNames = () => { const used = new Set(Object.values(mem.profiles).map((p) => p.name)); return COLOURS.flatMap((c) => ANIMALS.map((a) => `${c} ${a}`)).filter((n) => !used.has(n)); };
export function exportFile() { return new Blob([JSON.stringify({ app: 'VicMath', version: 1, exported: new Date().toISOString().slice(0, 10), profiles: mem.profiles }, null, 1)], { type: 'application/json' }); }
export function importText(text) {
  const d = JSON.parse(text);
  if (d.app !== 'VicMath' || !d.profiles) throw new Error('That file is not a VicMath progress file.');
  for (const [id, p] of Object.entries(d.profiles)) if (p && typeof p.name === 'string' && typeof p.data === 'object') mem.profiles[id] = { name: p.name.slice(0, 40), data: p.data };
  mem.current = Object.keys(mem.profiles)[0]; persist();
}
export function forgetAll() { mem = fresh(storageAvailable); if (storageAvailable) { localStorage.removeItem(KEY); localStorage.removeItem(OFF); } } // back to the default: saving on, nothing saved
