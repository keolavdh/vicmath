// Generated extra practice (build guide §3.6) and answer checking (§3.3).
// Answers are always calculated here, never stored or guessed.

// ---------- seeded random ----------
function hash(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
export function rng(seed) {
  let a = hash(seed)();
  return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const int = (r, lo, hi) => lo + Math.floor(r() * (hi - lo + 1));
const pick = (r, arr) => arr[Math.floor(r() * arr.length)];
const digitsOf = (n) => String(n).split('').reverse().map(Number);
const nDigit = (r, d) => int(r, d === 1 ? 1 : 10 ** (d - 1), 10 ** d - 1);

// ---------- number formatting ----------
function fmtDec(x, dp) { return dp ? x.toFixed(dp) : String(Math.round(x)); }
function gcd(a, b) { return b ? gcd(b, a % b) : a; }

// ---------- generators ----------
// each returns {prompt, answer:{canonical, kind}, type, options?, visual?}
const G = {
  add(r, g) {
    for (let t = 0; t < 200; t++) {
      const dp = g.decimals || 0;
      const nums = g.digits.map((d) => nDigit(r, d + dp));
      const sum = nums.reduce((a, b) => a + b, 0);
      if (g.max && sum / 10 ** dp > g.max) continue;
      if (g.b_ends && !g.b_ends.includes(nums[1] % 10)) continue;
      const cols = Math.max(...nums.map((n) => String(n).length));
      let carries = 0, onesCarry = false, carry = 0;
      for (let c = 0; c < cols; c++) { const s = nums.reduce((a, n) => a + (digitsOf(n)[c] || 0), 0) + carry; carry = Math.floor(s / 10); if (carry) { carries++; if (c === 0) onesCarry = true; } }
      if (g.carry === 'none' && carries) continue;
      if (g.carry === 'ones' && !onesCarry) continue;
      if (g.carry === 'any' && !carries) continue;
      const f = (n) => fmtDec(n / 10 ** dp, dp);
      return { prompt: nums.map(f).join(' + '), answer: { canonical: f(sum), kind: dp ? 'decimal' : 'integer' } };
    }
  },
  sub(r, g) {
    for (let t = 0; t < 300; t++) {
      const dp = g.decimals || 0;
      let a = nDigit(r, g.digits[0] + dp), b = nDigit(r, g.digits[1] + dp);
      if (b >= a) continue;
      const da = digitsOf(a), db = digitsOf(b);
      let renames = 0, zero = false;
      for (let c = 0; c < db.length; c++) if ((db[c] || 0) > da[c]) { renames++; if (da[c + 1] === 0) zero = true; }
      if (g.rename === 'none' && renames) continue;
      if (g.rename === 'yes' && !renames) continue;
      if (g.rename === 'zero') { if (!zero) { a = Math.floor(a / 100) * 100 + int(r, 0, 9); if (a <= b) continue; const d2 = digitsOf(a); if (!((db[0] || 0) > d2[0])) continue; } }
      const f = (n) => fmtDec(n / 10 ** dp, dp);
      return { prompt: `${f(a)} − ${f(b)}`, answer: { canonical: f(a - b), kind: dp ? 'decimal' : 'integer' } };
    }
  },
  mul(r, g) {
    for (let t = 0; t < 300; t++) {
      const dpa = g.a_decimals || 0;
      const a = g.a ? int(r, ...g.a) : nDigit(r, (g.a_digits || 2) + dpa);
      const b = g.b ? int(r, ...g.b) : nDigit(r, g.b_digits || 1);
      if (g.rename === 'none' || g.rename === 'yes') {
        const has = digitsOf(a).some((d) => d * (b % 10) >= 10);
        if ((g.rename === 'none') === has) continue;
      }
      const p = a * b;
      return { prompt: `${fmtDec(a / 10 ** dpa, dpa)} × ${b}`, answer: { canonical: fmtDec(p / 10 ** dpa, dpa), kind: dpa ? 'decimal' : 'integer' } };
    }
  },
  div(r, g) {
    for (let t = 0; t < 500; t++) {
      const d = int(r, ...g.divisor);
      if (g.dividend_from_facts) { const q = int(r, 2, 10); return { prompt: `${q * d} ÷ ${d}`, answer: { canonical: String(q), kind: 'integer' } }; }
      if (g.dividend_decimals) { const q = int(r, Math.round(g.quotient[0] * 100), Math.round(g.quotient[1] * 100)); const n = q * d; return { prompt: `${(n / 100).toFixed(2)} ÷ ${d}`, answer: { canonical: (q / 100).toFixed(2), kind: 'decimal' } }; }
      const n = int(r, ...g.dividend);
      const q = Math.floor(n / d), rem = n % d;
      const req = g.require || [];
      const lead = Math.floor(n / 10 ** (String(n).length - 1));
      const renaming = String(n).split('').some((ch, i, s) => i < s.length - 1 && Number(s.slice(0, i + 1).join('')) % d !== 0);
      if (req.includes('no_remainder') && rem) continue;
      if (req.includes('remainder') && !rem) continue;
      if (req.includes('no_renaming') && renaming) continue;
      if (req.includes('renaming') && !renaming) continue;
      if (lead < d && req.includes('renaming')) continue;
      if (req.includes('terminates')) { const den = d / gcd(n, d); if (!/^(1|2|4|5|8|10|20|25|40|50|100)$/.test(String(den)) || !rem) continue; return { prompt: `${n} ÷ ${d}`, answer: { canonical: String(+(n / d).toFixed(3)), kind: 'decimal' } }; }
      if (g.answer_format === 'remainder') return { prompt: `${n} ÷ ${d}`, answer: { canonical: `${q} r ${rem}`, kind: 'remainder' } };
      if (g.answer_format === 'fraction') { const k = gcd(rem, d); return { prompt: `${n} ÷ ${d}`, answer: { canonical: rem ? `${q} ${rem}/${d}` : String(q), kind: 'fraction', simplified: rem ? `${q} ${rem / k}/${d / k}` : null } }; }
      return { prompt: `${n} ÷ ${d}`, answer: { canonical: String(q), kind: 'integer' } };
    }
  },
  make_n(r, g) { const a = int(r, 1, g.n - 1); return pick(r, [{ prompt: `${a} + ? = ${g.n}`, answer: { canonical: String(g.n - a), kind: 'integer' } }, { prompt: `${g.n} − ${a} = ?`, answer: { canonical: String(g.n - a), kind: 'integer' } }]); },
  add3(r, g) { const a = int(r, 1, 9), b = int(r, 1, Math.min(9, g.total - a - 1)); const c = g.total - a - b; if (c < 1 || c > 9) return G.add3(r, g); return pick(r, [{ prompt: `${a} + ${b} + ${c}`, answer: { canonical: String(g.total), kind: 'integer' } }, { prompt: `${a} + ${b} + ? = ${g.total}`, answer: { canonical: String(c), kind: 'integer' } }]); },
  money_total(r, g) {
    const items = [['a book', 4, 30], ['a ball', 3, 25], ['a hat', 5, 35], ['a toy car', 6, 40], ['a game', 10, 45], ['a puzzle', 7, 30], ['a kite', 8, 35]];
    const a = pick(r, items), b = pick(r, items.filter((x) => x !== a));
    const pa = int(r, a[1], a[2]), pb = int(r, b[1], b[2]);
    return { type: 'worded', prompt: `You buy ${a[0]} for $${pa} and ${b[0]} for $${pb}. How much do you spend?`, answer: { canonical: String(pa + pb), kind: 'integer', unit: '$' } };
  },
  pv_compose(r, g) {
    const n = int(r, 101, g.max || 999); const [o, t, h] = digitsOf(n);
    if (g.nonstandard && r() < 0.5 && h > 0) { const tens = h * 10 + t; return { type: 'worded', prompt: `What number is ${tens} tens and ${o} ones?`, answer: { canonical: String(n), kind: 'integer' } }; }
    return { type: 'worded', prompt: `What number is ${h} hundreds, ${t} tens and ${o} ones?`, answer: { canonical: String(n), kind: 'integer' } };
  },
  pv_digit_value(r, g) { const n = int(r, 101, g.max || 999); const s = String(n); const i = int(r, 0, 2); if (s[i] === '0') return G.pv_digit_value(r, g); return { type: 'worded', prompt: `In ${n}, what is the ${s[i]} worth?`, answer: { canonical: String(Number(s[i]) * 10 ** (2 - i)), kind: 'integer' } }; },
  pv_more_less(r, g) { const step = pick(r, g.steps); const n = int(r, step === 100 ? 120 : 20, g.max - step); const more = r() < 0.5; return { type: 'worded', prompt: `What is ${step} ${more ? 'more' : 'less'} than ${n}?`, answer: { canonical: String(more ? n + step : n - step), kind: 'integer' } }; },
  number_line_read(r) { const start = int(r, 1, 8) * 100; const k = int(r, 1, 9); return { type: 'worded', prompt: `A number line goes from ${start} to ${start + 100} with 10 equal jumps. What number is ${k} jumps from ${start}?`, answer: { canonical: String(start + k * 10), kind: 'integer' } }; },
  compare(r, g) { const a = int(r, 100, g.max), b = int(r, 100, g.max); if (a === b) return G.compare(r, g); return { type: 'multiple_choice', prompt: `Which number is bigger?`, options: [{ id: 'A', text: String(a) }, { id: 'B', text: String(b) }], answer: { canonical: a > b ? 'A' : 'B', kind: 'choice' } }; },
  groups(r, g) {
    const n = int(r, ...g.groups), k = int(r, ...g.size);
    if (g.worded) { const thing = pick(r, [['bags', 'apples'], ['boxes', 'pencils'], ['plates', 'biscuits'], ['vases', 'flowers']]); return { type: 'worded', prompt: `There are ${n} ${thing[0]} with ${k} ${thing[1]} in each. How many ${thing[1]} altogether?`, answer: { canonical: String(n * k), kind: 'integer' } }; }
    if (g.as_addition) return { prompt: Array(n).fill(k).join(' + '), answer: { canonical: String(n * k), kind: 'integer' } };
    return { type: 'worded', prompt: `${n} groups of ${k}. How many altogether?`, answer: { canonical: String(n * k), kind: 'integer' }, visual: { renderer: 'groups', groups: n, size: k } };
  },
  array(r, g) { const a = int(r, ...g.rows), b = int(r, ...g.cols); return { type: 'worded', prompt: `An array has ${a} rows of ${b}. How many dots?`, answer: { canonical: String(a * b), kind: 'integer' }, visual: { renderer: 'array', rows: a, cols: b } }; },
  times(r, g) { const k = int(r, 0, 10); return pick(r, [{ prompt: `${k} × ${g.table}`, answer: { canonical: String(k * g.table), kind: 'integer' } }, { prompt: `? × ${g.table} = ${k * g.table}`, answer: { canonical: String(k), kind: 'integer' } }]); },
  double(r, g) { const k = int(r, 1, g.max || 20); return { type: 'worded', prompt: `Double ${k}`, answer: { canonical: String(2 * k), kind: 'integer' } }; },
  half(r, g) { const k = int(r, 1, (g.max || 40) / 2); return { type: 'worded', prompt: `Half of ${2 * k}`, answer: { canonical: String(k), kind: 'integer' } }; },
  share(r, g) {
    const d = int(r, ...g.divisor), q = int(r, 1, Math.floor(g.total_max / d));
    if (g.worded) { const t = pick(r, [['stickers', 'friends'], ['grapes', 'plates'], ['cards', 'children']]); return { type: 'worded', prompt: `${q * d} ${t[0]} are shared equally between ${d} ${t[1]}. How many does each get?`, answer: { canonical: String(q), kind: 'integer' } }; }
    if (g.grouping) return { type: 'worded', prompt: `How many groups of ${d} can you make from ${q * d}?`, answer: { canonical: String(q), kind: 'integer' } };
    return { prompt: `${q * d} ÷ ${d}`, answer: { canonical: String(q), kind: 'integer' } };
  },
  fraction_of(r, g) { const d = pick(r, g.denoms); const k = int(r, 1, Math.floor(g.max / d)); const name = { 2: 'one-half', 3: 'one-third', 4: 'one-quarter', 5: 'one-fifth', 8: 'one-eighth', 10: 'one-tenth' }[d]; return { type: 'worded', prompt: `What is ${name} (1/${d}) of ${k * d}?`, answer: { canonical: String(k), kind: 'integer' }, visual: { renderer: 'fraction_counters', total: k * d, parts: d, grouped: false } }; },
  fraction_whole(r, g) { const d = pick(r, g.denoms); const k = int(r, 1, g.max); const name = { 2: 'one-half', 4: 'one-quarter' }[d]; return { type: 'worded', prompt: `${k} is ${name} of a number. What is the whole number?`, answer: { canonical: String(k * d), kind: 'integer' } }; },
  clock_read(r, g) {
    const h = int(r, 1, 12), m = pick(r, g.minutes);
    const name = (h, m) => m === 0 ? `${h} o'clock` : m === 30 ? `half past ${h}` : m === 15 ? `quarter past ${h}` : `quarter to ${h % 12 + 1}`;
    const right = name(h, m);
    const wrong = new Set();
    const cands = [name(m === 0 ? 12 - (h % 12) || 12 : h, m === 0 ? 0 : m), name((h % 12) + 1, m), name(h, m === 30 ? 0 : 30), name(h, m === 15 ? 45 : 15), name(h === 1 ? 12 : h - 1, m)];
    for (const c of cands) if (c !== right && wrong.size < 3) wrong.add(c);
    const opts = [right, ...wrong].sort(() => r() - 0.5);
    return { type: 'multiple_choice', prompt: 'What time does the clock show?', visual: { renderer: 'clock', h, m, show: 'both' }, options: opts.map((t, i) => ({ id: 'ABCD'[i], text: t })), answer: { canonical: 'ABCD'[opts.indexOf(right)], kind: 'choice' } };
  },
  pattern_next(r, g) { const s = int(r, ...g.step); const down = g.down && r() < 0.4; const start = down ? int(r, 5 * s, 100) : int(r, 1, 50); const seq = [0, 1, 2, 3].map((i) => start + (down ? -1 : 1) * i * s); return { type: 'worded', prompt: `What comes next? ${seq.join(', ')}, …`, answer: { canonical: String(start + (down ? -1 : 1) * 4 * s), kind: 'integer' } }; },
  pattern_rule(r, g) { const s = int(r, ...g.step); const down = g.down && r() < 0.4; const start = down ? int(r, 5 * s, 100) : int(r, 1, 50); const seq = [0, 1, 2, 3].map((i) => start + (down ? -1 : 1) * i * s); return { type: 'worded', prompt: `${seq.join(', ')}. What number is ${down ? 'subtracted' : 'added'} each time?`, answer: { canonical: String(s), kind: 'integer' } }; },
  pattern_missing(r, g) { const s = int(r, ...g.step); const start = int(r, 1, 40); const seq = [0, 1, 2, 3, 4].map((i) => start + i * s); const k = int(r, 1, 3); const shown = seq.map((v, i) => (i === k ? '?' : v)); return { type: 'worded', prompt: `What is the missing number? ${shown.join(', ')}`, answer: { canonical: String(seq[k]), kind: 'integer' } }; },
};

export function generate(gen, lessonId, round, count = 5) {
  const r = rng(`${lessonId}#${round}`);
  const out = [], seen = new Set();
  for (let i = 0; out.length < count && i < count * 20; i++) {
    const item = G[gen.kind] && G[gen.kind](r, gen);
    if (!item || seen.has(item.prompt)) continue;
    seen.add(item.prompt);
    out.push({ id: `${lessonId}-G${round}-${out.length + 1}`, type: item.type || 'equation', source: 'generated', ...item });
  }
  return out;
}
export const canGenerate = (gen) => !!(gen && G[gen.kind]);

// ---------- answer checking (only the final answer is checked) ----------
const norm = (s) => String(s ?? '').trim().toLowerCase().replace(/[\s,]+/g, ' ').replace(/^\$\s*/, '').replace(/\s*(remainder|rem)\s*/g, ' r ').replace(/\s+/g, ' ').trim();
function parseMixed(s) {
  const m = norm(s).match(/^(?:(\d+)\s*(?:and\s*|\+\s*)?)?(\d+)\s*\/\s*(\d+)$/);
  if (m) return Number(m[1] || 0) + Number(m[2]) / Number(m[3]);
  const fr = { '½': .5, '⅓': 1 / 3, '⅔': 2 / 3, '¼': .25, '¾': .75, '⅕': .2, '⅖': .4, '⅗': .6, '⅘': .8, '⅙': 1 / 6, '⅚': 5 / 6, '⅛': .125, '⅜': .375, '⅝': .625, '⅞': .875 };
  const u = norm(s).match(/^(\d+)\s*([½⅓⅔¼¾⅕⅖⅗⅘⅙⅚⅛⅜⅝⅞])$/);
  if (u) return Number(u[1]) + fr[u[2]];
  return null;
}
export function isRight(given, answer) {
  const g = norm(given);
  if (!g) return false;
  const c = String(answer.canonical);
  if (answer.accept && answer.accept.some((a) => norm(a) === g)) return true;
  if (norm(c) === g) return true;
  switch (answer.kind) {
    case 'integer': case 'decimal': {
      const n = Number(g.replace(/[^\d.\-]/g, ''));
      return g.replace(/[^\d.\-]/g, '') !== '' && Math.abs(n - Number(c)) < 1e-9;
    }
    case 'remainder': {
      const a = g.match(/^(\d+)\s*r\s*(\d+)$/), b = norm(c).match(/^(\d+)\s*r\s*(\d+)$/);
      return !!(a && b && a[1] === b[1] && a[2] === b[2]);
    }
    case 'fraction': {
      const a = parseMixed(g), b = parseMixed(c) ?? Number(c);
      return a != null && Math.abs(a - b) < 1e-9;
    }
    default: return false;
  }
}
