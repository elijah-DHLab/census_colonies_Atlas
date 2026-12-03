// Selected places (v3.4). Each selected place keeps its own colour in every view. With two or more places the reader
// chooses: COMPARE them (a pie per place, bars per measure, or a table) or ADD THEM UP (one combined pie and totals).
import { DB } from './data.js?v=4.5';
import { getLang, termText, placeKey } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import * as A from './analytics.js?v=4.5';
import * as C from './charts.js?v=4.5';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const pnm = (p) => termText(placeKey(p.id), p.n);
export const SEL_COLORS = ['#d95f02', '#1b9e77', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#1f78b4', '#a6761d'];

/** keeps a stable colour per selected key; sync(set) assigns colours to new keys and frees removed ones */
export function colorBook() {
  const m = new Map();
  return {
    of: (k) => m.get(k) || null,
    map: () => new Map(m),
    sync(set) {
      for (const k of [...m.keys()]) if (!set.has(k)) m.delete(k);
      for (const k of set) if (!m.has(k)) { const used = new Set(m.values()); m.set(k, SEL_COLORS.find((c) => !used.has(c)) || SEL_COLORS[m.size % SEL_COLORS.length]); }
      return m;
    },
  };
}

export const DIMS = [
  { id: 'A', he: 'עדות', en: 'Communities', want: 'persons' }, { id: 'J', he: 'פרנסות', en: 'Occupations', want: 'households' },
  { id: 'G', he: 'שפת דיבור', en: 'Language' }, { id: 'H', he: 'ארץ לידה', en: 'Birthplace' },
  { id: 'B', he: 'גודל בית אב', en: 'Household size', want: 'households' }, { id: 'C', he: 'מצב משפחתי', en: 'Marital status', want: 'households' },
];
export const COMPARE_METRICS = ['persons', 'households', 'hhsize', 'farmers', 'yem', 'hebrew', 'native', 'child', 'sexratio', 'femheads'];
const CAT = ['#356b64', '#a54d35', '#c58b2a', '#75658b', '#5a7fa8', '#4f8a5b', '#b0707a', '#8a6a3b'], OTHER = '#cfc9b8';
export const CMP = { mode: 'compare', view: 'pie', dim: 'A' };       // remembered while the reader selects and unselects

const bucketSize = (label) => { const n = parseInt(String(label).replace(/\D/g, ''), 10); return Number.isFinite(n) ? (n <= 2 ? '1–2' : n <= 5 ? '3–5' : '6+') : null; };
async function composition(places, dim) {
  const D = DIMS.find((d) => d.id === dim), per = new Map();
  for (const p of places) {
    const r = await A.aggDist(dim, 'general', [p], { want: D.want });
    const parts = new Map();
    for (const it of r.items) {
      const label = dim === 'B' ? bucketSize(it.label) : it.label;
      if (!label) continue;
      const key = dim === 'A' ? (A.canonComm(it.label) ? 'comm:' + A.canonComm(it.label) : String(it.label)) : String(label);
      const e = parts.get(key) || { key, label: dim === 'A' && A.canonComm(it.label) ? A.commName(A.canonComm(it.label)) : label, value: 0 };
      e.value += it.value; parts.set(key, e);
    }
    per.set(p.id, parts);
  }
  const total = new Map();
  for (const parts of per.values()) for (const e of parts.values()) { const t = total.get(e.key) || { ...e, value: 0 }; t.value += e.value; total.set(e.key, t); }
  let keys = [...total.values()].sort((a, b) => (dim === 'B' ? a.label.localeCompare(b.label) : b.value - a.value));
  const keep = dim === 'B' ? keys : keys.slice(0, 6), rest = dim === 'B' ? [] : keys.slice(6);
  const cats = keep.map((k, i) => ({ key: k.key, label: k.label, color: dim === 'A' && k.key.startsWith('comm:') ? A.commInfo(k.key.slice(5)).color : CAT[i % CAT.length] }));
  if (rest.length) cats.push({ key: '__other', label: tr('אחר', 'Other'), color: OTHER });
  const restKeys = new Set(rest.map((k) => k.key));
  const shape = (parts) => cats.map((c) => ({ ...c, value: c.key === '__other' ? [...parts.values()].filter((e) => restKeys.has(e.key)).reduce((a, e) => a + e.value, 0) : parts.get(c.key)?.value || 0 }));
  const sum = new Map();
  for (const parts of per.values()) for (const e of parts.values()) { const s = sum.get(e.key) || { ...e, value: 0 }; s.value += e.value; sum.set(e.key, s); }
  return { cats, per: new Map([...per].map(([id, parts]) => [id, shape(parts)])), sum: shape(sum) };
}

export function donut(parts, { size = 180, center = '', sub = '' } = {}) {
  const tot = parts.reduce((a, p) => a + (p.value || 0), 0);
  if (!tot) return `<p class="empty">${tr('אין נתונים', 'No data')}</p>`;
  const R = size / 2 - 4, r = R * 0.58, cx = size / 2, cy = size / 2;
  const live = parts.filter((p) => p.value > 0);
  let a0 = -Math.PI / 2, out = '';
  if (live.length === 1) out = `<circle data-k="c:${esc(live[0].key)}" cx="${cx}" cy="${cy}" r="${(R + r) / 2}" fill="none" stroke="${live[0].color}" stroke-width="${R - r}"><title>${esc(live[0].label)}: 100%</title></circle>`;
  else live.forEach((p) => {
    const a1 = a0 + (2 * Math.PI * p.value) / tot, large = a1 - a0 > Math.PI ? 1 : 0, pt = (rad, a) => `${(cx + rad * Math.cos(a)).toFixed(2)},${(cy + rad * Math.sin(a)).toFixed(2)}`;
    out += `<path data-k="c:${esc(p.key)}" fill="${p.color}" stroke="#fffdf8" stroke-width="1.5" d="M${pt(R, a0)} A${R},${R} 0 ${large} 1 ${pt(R, a1)} L${pt(r, a1)} A${r},${r} 0 ${large} 0 ${pt(r, a0)} Z"><title>${esc(p.label)}: ${fmt(p.value)} (${fmt((100 * p.value) / tot, 1)}%)</title></path>`;
    a0 = a1;
  });
  return `<div class="donut"><svg viewBox="0 0 ${size} ${size}" direction="ltr" role="img" aria-label="${esc(center)}">${out}<text class="dc-n" x="${cx}" y="${cy + 2}" text-anchor="middle">${esc(center)}</text><text class="dc-s" x="${cx}" y="${cy + 15}" text-anchor="middle">${esc(sub)}</text></svg></div>`;
}

const chips = (name, items, cur) => `<div class="chips" role="radiogroup" data-cmp="${name}">${items.map(([v, h, e]) => `<button type="button" role="radio" aria-checked="${v === cur}" data-v="${v}">${esc(tr(h, e))}</button>`).join('')}</div>`;
function warnings(places) {
  const w = [], years = [...new Set(places.map((p) => p.ce?.[2]).filter(Boolean))];
  if (years.length > 1) w.push(tr(`המקומות נספרו במועדים שונים (${years.map((y) => `${y - 3761}/${String(y - 3760).slice(-2)}`).join(', ')}).`, `The places were counted at different times (${years.map((y) => `${y - 3761}/${String(y - 3760).slice(-2)}`).join(', ')}).`));
  const ids = new Set(places.map((p) => p.id));
  if (places.some((p) => p.par && ids.has(p.par))) w.push(tr('נבחרו עיר ושכונותיה: בצבירה הן נספרות פעמיים.', 'A city and its neighborhoods are both selected: they would be counted twice when added up.'));
  return w;
}
const metricList = (places) => COMPARE_METRICS.filter((m) => !(places.every((p) => p.t === 'neighborhood') && A.METRICS[m].colonyOnly));

/** draws the comparison / aggregation of `places` into host; colorOf(k) gives each place its colour */
export async function renderCompare(host, places, colorOf) {
  if (!host) return;
  if (!host._cmpBound && host.addEventListener) {
    host._cmpBound = true;
    host.addEventListener('click', (e) => {
      const b = e.target.closest?.('[data-cmp] button'); if (!b) return;
      CMP[b.parentElement.dataset.cmp] = b.dataset.v; host._redraw?.();
    });
  }
  host._redraw = () => renderCompare(host, places, colorOf);
  if (places.length < 2) { host.innerHTML = ''; return; }
  const sum = CMP.mode === 'sum', ms = metricList(places);
  const bar = `<div class="cmp-bar"><span class="vl">${tr('מה לעשות עם המקומות שסומנו', 'What to do with the selected places')}</span>${chips('mode', [['compare', 'להשוות ביניהם', 'Compare them'], ['sum', 'לצבור אותם יחד', 'Add them up']], CMP.mode)}
    ${sum ? '' : `<span class="vl">${tr('תצוגה', 'View')}</span>${chips('view', [['pie', 'עוגות', 'Pies'], ['bars', 'עמודות', 'Bars'], ['table', 'טבלה', 'Table']], CMP.view)}`}
    ${sum || CMP.view === 'pie' ? `<span class="vl">${tr('נושא', 'Topic')}</span>${chips('dim', DIMS.map((d) => [d.id, d.he, d.en]), CMP.dim)}` : ''}</div>`;
  let out = '';
  if (sum) {
    const comp = await composition(places, CMP.dim), rows = [];
    for (const m of ms) { const got = await A.loadMetric(m, places); rows.push({ m, a: A.aggregate(A.METRICS[m], places.map((p) => got.get(p.id))) }); }
    const get = (id) => rows.find((r) => r.m === id)?.a.value;
    out = `<div class="sumcard"><div><h5>${esc(places.map(pnm).join(' + '))}</h5>${donut(comp.sum, { center: fmt(get('persons')), sub: tr('נפשות יחד', 'persons together') })}${C.legend(comp.cats.map((c) => ({ label: c.label, color: c.color })))}</div>
      <div>${C.kpis([{ v: fmt(places.length), l: tr('מקומות', 'places') }, { v: fmt(get('persons')), l: tr('נפשות', 'persons') }, { v: fmt(get('households')), l: tr('בתי אב', 'households') }, { v: C.fmtv(get('hhsize'), ''), l: tr('נפשות לבית אב', 'persons per household') }])}
      <div class="scroll"><table class="data"><thead><tr><th>${tr('מדד', 'Measure')}</th><th>${tr('מצטבר', 'Combined')}</th><th>${tr('מקומות עם ערך', 'places with a value')}</th></tr></thead><tbody>${rows.map((r) => `<tr><th>${esc(A.metricName(r.m))}</th><td class="num">${C.fmtv(r.a.value, A.METRICS[r.m].unit)}</td><td class="num">${r.a.n}/${places.length}</td></tr>`).join('')}</tbody></table></div></div></div>
      <p class="small vnote">${tr('צבירה מחברת את המונים והמכנים של המקומות (אחוז מצטבר = סך המונים חלקי סך המכנים), ולא ממוצעת אחוזים.', 'Adding up sums the numerators and denominators of the places (a combined percentage = total numerators over total denominators); it does not average percentages.')} ${warnings(places).map(esc).join(' ')}</p>`;
  } else if (CMP.view === 'pie') {
    const comp = await composition(places, CMP.dim);
    out = `<div class="cmp-grid">${places.map((p) => { const parts = comp.per.get(p.id), tot = parts.reduce((a, x) => a + x.value, 0); return `<div class="donut-card" data-k="p:${p.id}" style="--sc:${colorOf('p:' + p.id) || '#999'}"><h5>${esc(pnm(p))}</h5>${donut(parts, { center: fmt(tot), sub: tr('סך הכל', 'total') })}<p class="small">${tot ? '' : tr('אין טבלה מתאימה למקום', 'no matching table for this place')}</p></div>`; }).join('')}</div>${C.legend(comp.cats.map((c) => ({ label: c.label, color: c.color })))}<p class="small vnote">${tr('כל עוגה היא ההתפלגות של המקום עצמו; הצבע של הכותרת הוא צבע המקום, וצבעי הפלחים הם הקטגוריות.', 'Each pie is the distribution of that place; the top border is the place’s colour, the slices are the categories.')}</p>`;
  } else if (CMP.view === 'bars') {
    const figs = [];
    for (const m of ms) { const rowsm = await A.metricRows(m, places); figs.push(`<figure><figcaption>${esc(A.metricName(m))}</figcaption>${C.rankBars(rowsm.map((r) => ({ k: 'p:' + r.p.id, label: pnm(r.p), v: r.v, color: colorOf('p:' + r.p.id) || 'var(--accent)' })), { unit: A.METRICS[m].unit, sort: false })}</figure>`); }
    out = `<div class="cmp-metrics">${figs.join('')}</div>`;
  } else {
    const data = {};
    for (const m of ms) data[m] = new Map((await A.metricRows(m, places)).map((r) => [r.p.id, r.v]));
    out = `<div class="scroll"><table class="data cmp"><thead><tr><th></th>${ms.map((m) => `<th>${esc(A.metricName(m))}</th>`).join('')}</tr></thead><tbody>${places.map((p) => `<tr data-k="p:${p.id}" style="--sc:${colorOf('p:' + p.id) || '#999'}"><th><i class="pdotc" style="background:${colorOf('p:' + p.id) || '#999'}"></i>${esc(pnm(p))}</th>${ms.map((m) => `<td class="num">${C.fmtv(data[m].get(p.id), A.METRICS[m].unit)}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
  }
  host.innerHTML = bar + out;
}
