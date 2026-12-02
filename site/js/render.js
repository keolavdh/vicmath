// Worked-example renderers (build guide §3.4, §7.6). Each returns {html, text}:
// html for the panel and a plain-text version for screen readers (§7.8).
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

function column(we, st) {
  const W = we.width;
  const pad = (s) => (s || '').padStart(W, ' ').slice(-W);
  const crossed = new Set((st.crossed || []).map(([r, c]) => `${r}:${c}`));
  const cell = (ch, cls = '') => `<span class="c ${ch === '.' ? 'pt' : ''} ${cls}">${ch === ' ' ? '' : esc(ch)}</span>`;
  const rowHtml = (s, ri, extra = '', opcol = '') => `<div class="r ${extra}"><span class="c op">${opcol}</span>${pad(s).split('').map((ch, ci) => cell(ch, (crossed.has(`${ri}:${ci}`) ? 'x ' : '') + (st.focus === ci && ri >= 0 ? 'focus' : ''))).join('')}</div>`;
  const above = st.above || {};
  const aboveRow = `<div class="r above"><span class="c op"></span>${Array.from({ length: W }, (_, ci) => cell(above[String(ci)] ? above[String(ci)] : ' ')).join('')}</div>`;
  const rows = st.rows || [];
  let html = `<div class="colop" role="img" aria-hidden="true">${aboveRow}`;
  rows.forEach((r, i) => { html += rowHtml(r, i, '', i === rows.length - 1 ? esc(we.op) : ''); });
  html += '<div class="line"></div>';
  if (st.partials && st.partials.length) {
    st.partials.forEach((p) => { html += rowHtml(p, -1, 'partial'); });
    if ((st.result || '').trim()) html += '<div class="line"></div>';
  }
  if ((st.result || '').trim() || !(st.partials && st.partials.length)) html += rowHtml(st.result || '', -2, 'res');
  html += '</div>';
  const res = (st.result || '').trim();
  const text = `${we.equation}. ${rows.length ? 'Set out in columns.' : ''} ${Object.keys(above).length ? 'Small digits above: ' + Object.entries(above).map(([, v]) => v).join(', ') + '.' : ''} ${st.partials && st.partials.length ? 'Partial products: ' + st.partials.map((p) => p.trim()).join(', ') + '.' : ''} ${res ? 'Answer so far: ' + res + '.' : 'No answer digits yet.'}`;
  return { html, text };
}

function shortDivision(we, st) {
  const d = esc(st.d || '').replace(/([¹²³⁴⁵⁶⁷⁸⁹])/g, '<sup>$1</sup>');
  const html = `<div class="sdiv" aria-hidden="true"><div class="q">${esc(st.q || '')}<span class="rem">${esc(st.r || '')}</span></div><div class="dv">${esc(we.divisor)}</div><div class="dd">${d}</div></div>`;
  const q = (st.q || '').replace(/\s/g, '');
  return { html, text: `${we.equation} in a division bracket. Dividend ${String(st.d || '').replace(/[¹²³⁴⁵⁶⁷⁸⁹]/g, (c) => ' (renamed ' + '¹²³⁴⁵⁶⁷⁸⁹'.indexOf(c) + 1 + ')').replace(/\s+/g, ' ')}. ${q ? 'Quotient so far ' + q + (st.r || '') : 'Quotient not started'}.` };
}

function barModel(we, st) {
  const parts = Array.from({ length: we.parts }, () => `<div class="p${st.parts}">${st.parts === 0 ? '' : esc(st.parts === 2 || we.whole === '?' ? we.part_label : '?')}</div>`).join('');
  const whole = we.whole === '?' ? (st.parts === 2 ? we.whole_answer : '?') : we.whole;
  return { html: `<div class="bar" aria-hidden="true"><div class="whole">${esc(whole)}</div><div class="parts">${parts}</div></div>`, text: `Bar model. Whole: ${whole}. ${st.parts === 0 ? 'Parts not drawn yet.' : `${we.parts} equal parts${st.parts === 2 || we.whole === '?' ? ' of ' + we.part_label : ''}.`}` };
}

function numberLine(we, st) {
  const w = 640, h = 150, x0 = 30, x1 = w - 30, y = 110;
  const sx = (v) => x0 + ((v - we.min) / (we.max - we.min)) * (x1 - x0);
  const span = we.max - we.min; const tick = span <= 20 ? 1 : span <= 50 ? 5 : 10;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="100%" style="max-width:${w}px" aria-hidden="true"><line x1="${x0}" y1="${y}" x2="${x1}" y2="${y}" stroke="#1B1F2A" stroke-width="2"/>`;
  for (let v = we.min; v <= we.max; v += tick) s += `<line x1="${sx(v)}" y1="${y - 6}" x2="${sx(v)}" y2="${y + 6}" stroke="#1B1F2A"/>` + (v % (tick * (span > 20 ? 1 : 5)) === 0 || tick > 1 ? `<text x="${sx(v)}" y="${y + 26}" font-size="14" text-anchor="middle" fill="#3D4350">${v}</text>` : '');
  const at = st.at ?? (st.jumps && st.jumps.length ? st.jumps[0][0] : we.min);
  s += `<circle cx="${sx(at)}" cy="${y}" r="7" fill="#2445C4"/>`;
  (st.jumps || []).forEach(([a, b, lab], i) => {
    const xa = sx(a), xb = sx(b), mid = (xa + xb) / 2, top = y - 22 - Math.min(50, Math.abs(xb - xa) / 3);
    const col = lab.startsWith('−') || lab.startsWith('-') ? '#C2410C' : '#2445C4';
    s += `<path d="M${xa} ${y - 4} Q${mid} ${top} ${xb} ${y - 4}" fill="none" stroke="${col}" stroke-width="2.5"/><polygon points="${xb - 5},${y - 12} ${xb + 5},${y - 12} ${xb},${y - 3}" fill="${col}"/><text x="${mid}" y="${top + 4}" font-size="15" font-weight="700" text-anchor="middle" fill="${col}">${esc(lab)}</text>`;
    if (i === st.jumps.length - 1) s += `<circle cx="${xb}" cy="${y}" r="7" fill="#C2410C"/>`;
  });
  s += '</svg>';
  const text = `Number line from ${we.min} to ${we.max}. Start at ${at}. ${(st.jumps || []).map(([a, b, l]) => `Jump ${l} from ${a} to ${b}.`).join(' ')}`;
  return { html: s, text };
}

function array(we, st) {
  const r = st.rows || we.rows, c = st.cols || we.cols, R = 16, gap = 12, w = c * (2 * R + gap) + 20, h = r * (2 * R + gap) + 20;
  let s = `<svg viewBox="0 0 ${w} ${h}" width="${Math.min(w, 520)}" aria-hidden="true">`;
  for (let i = 0; i < r; i++) {
    if (st.highlight === 'rows') s += `<rect x="4" y="${10 + i * (2 * R + gap) - 4}" width="${w - 8}" height="${2 * R + 8}" rx="10" fill="none" stroke="${i % 2 ? '#C2410C' : '#2445C4'}" stroke-width="2"/>`;
    for (let j = 0; j < c; j++) s += `<circle cx="${10 + R + j * (2 * R + gap)}" cy="${10 + R + i * (2 * R + gap)}" r="${R}" fill="${st.highlight === 'all' ? '#2445C4' : '#0E7490'}"/>`;
  }
  s += '</svg>';
  return { html: s, text: `An array of ${r} rows and ${c} columns${st.highlight === 'rows' ? ', with each row circled' : ''}.` };
}

function clock(we, st) {
  const h = st.h ?? we.h, m = st.m ?? we.m, show = st.show || we.show || 'both';
  const cx = 110, cy = 110, R = 96;
  let s = `<svg viewBox="0 0 220 220" width="220" aria-hidden="true"><circle cx="${cx}" cy="${cy}" r="${R}" fill="#fff" stroke="#1B1F2A" stroke-width="4"/>`;
  for (let i = 1; i <= 12; i++) { const a = (i / 12) * 2 * Math.PI; s += `<text x="${cx + Math.sin(a) * (R - 20)}" y="${cy - Math.cos(a) * (R - 20) + 6}" font-size="18" font-weight="700" text-anchor="middle" fill="#1B1F2A" style="font-family:Inter,sans-serif">${i}</text>`; }
  for (let i = 0; i < 60; i++) { const a = (i / 60) * 2 * Math.PI, l = i % 5 ? 4 : 8; s += `<line x1="${cx + Math.sin(a) * (R - 2)}" y1="${cy - Math.cos(a) * (R - 2)}" x2="${cx + Math.sin(a) * (R - 2 - l)}" y2="${cy - Math.cos(a) * (R - 2 - l)}" stroke="#3D4350" stroke-width="${i % 5 ? 1 : 2}"/>`; }
  const ma = (m / 60) * 2 * Math.PI, ha = (((h % 12) + m / 60) / 12) * 2 * Math.PI;
  if (show === 'minute' || show === 'both') s += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.sin(ma) * (R - 18)}" y2="${cy - Math.cos(ma) * (R - 18)}" stroke="#2445C4" stroke-width="5" stroke-linecap="round"/>`;
  if (show === 'both') s += `<line x1="${cx}" y1="${cy}" x2="${cx + Math.sin(ha) * (R - 46)}" y2="${cy - Math.cos(ha) * (R - 46)}" stroke="#C2410C" stroke-width="8" stroke-linecap="round"/>`;
  s += `<circle cx="${cx}" cy="${cy}" r="6" fill="#1B1F2A"/></svg>`;
  const text = show === 'none' ? 'A clock face with no hands showing.' : show === 'minute' ? `A clock. The long minute hand points to ${m === 0 ? 12 : m / 5}.` : `A clock. The long minute hand points to ${m === 0 ? 12 : m / 5}. The short hour hand is ${m === 0 ? 'on' : 'just past'} ${h}.`;
  return { html: s, text };
}

function pvChart(we, st) {
  const n = String(we.number).padStart(3, ' '), show = st.show || [];
  const cols = [['H', 'Hundreds', 100], ['T', 'Tens', 10], ['O', 'Ones', 1]];
  const html = `<div class="pvc" aria-hidden="true">${cols.map(([k, name, v], i) => `<div class="${k}"><b>${name}</b><span>${n[i].trim()}</span><span class="v">${show.includes(k) && n[i].trim() ? Number(n[i]) * v : ''}</span></div>`).join('')}</div>`;
  return { html, text: `Place value chart for ${we.number}. ${cols.filter(([k]) => show.includes(k)).map(([k, name, v], i) => `${name}: ${Number(n[cols.findIndex((c) => c[0] === k)]) * v}`).join('. ')}` };
}

function fractionCounters(we, st) {
  const total = we.total, parts = st.parts || we.parts, per = total / parts, R = 12;
  let s = `<div style="display:flex;flex-wrap:wrap;gap:12px;justify-content:center" aria-hidden="true">`;
  if (!st.grouped) {
    s += `<svg width="${Math.min(total, 8) * 30 + 10}" height="${Math.ceil(total / 8) * 30 + 10}">` + Array.from({ length: total }, (_, i) => `<circle cx="${20 + (i % 8) * 30}" cy="${20 + Math.floor(i / 8) * 30}" r="${R}" fill="#C2410C"/>`).join('') + '</svg>';
  } else {
    for (let g = 0; g < parts; g++) {
      const hi = st.highlight && g < st.highlight;
      s += `<svg width="${Math.min(per, 4) * 30 + 16}" height="${Math.ceil(per / 4) * 30 + 16}" style="border:2px ${hi ? 'solid #2445C4' : 'dashed #C9CFDB'};border-radius:12px;background:${hi ? '#E8EDFC' : '#fff'}">` + Array.from({ length: per }, (_, i) => `<circle cx="${23 + (i % 4) * 30}" cy="${23 + Math.floor(i / 4) * 30}" r="${R}" fill="#C2410C"/>`).join('') + '</svg>';
    }
  }
  s += '</div>';
  return { html: s, text: st.grouped ? `${total} counters in ${parts} equal groups of ${per}${st.highlight ? '. One group is highlighted' : ''}.` : `${total} counters.` };
}

function groups(v) {
  let s = '<div style="display:flex;flex-wrap:wrap;gap:10px" aria-hidden="true">';
  for (let g = 0; g < v.groups; g++) s += `<svg width="${Math.min(v.size, 5) * 22 + 14}" height="${Math.ceil(v.size / 5) * 22 + 14}" style="border:2px solid #9AA9E8;border-radius:50%/40%">` + Array.from({ length: v.size }, (_, i) => `<circle cx="${18 + (i % 5) * 22}" cy="${18 + Math.floor(i / 5) * 22}" r="8" fill="#2445C4"/>`).join('') + '</svg>';
  return { html: s + '</div>', text: `${v.groups} groups of ${v.size}.` };
}

const R = { column, short_division: shortDivision, bar_model: barModel, number_line: numberLine, array, clock, place_value_chart: pvChart, fraction_counters: fractionCounters, groups };
export function renderStep(we, st) { const f = R[we.renderer]; return f ? f(we, st) : { html: '', text: '' }; }
export function renderVisual(v) { const f = R[v.renderer]; return f ? f(v, v) : { html: '', text: '' }; }
