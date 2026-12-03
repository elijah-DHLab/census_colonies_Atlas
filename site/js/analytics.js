// Analytics layer (v3.3). Everything here is computed from the printed cells already in the shards (computed layer):
//  - place-level metrics (shares, ratios) and how they aggregate over groups of places,
//  - community cross-tabs of the chapters and of the city tables (printed cross-tabs only),
//  - the entry-order (year of arrival x origin) matrices.
// Nothing is estimated: a place without the needed table simply has no value.
import { DB, dimShard, placeShard, unitShard, distribution, sections, columns, defaultColumn, norm, isTot, foundingYear, onWingReset } from './data.js?v=4.5';
import { upperBound } from './ui.js?v=4.5';
import { getLang } from './i18n.js?v=4.5';
import { REGION_BOXES, inBox } from './scope.js?v=4.5';
const tr = (h, e) => (getLang() === 'he' ? h : e);

// ------------------------------------------------------------------ helpers
const dimCache = new Map();
const D = (d) => { if (!dimCache.has(d)) dimCache.set(d, dimShard(d)); return dimCache.get(d); };
const mainSec = (t) => { const s = sections(t); return s.find((x) => /בני הבית/.test(x)) ?? s[0]; };
// City tables are printed as category x community with a total column; the dimension shard keeps only the
// totals row for them, so for cities the category distribution is read from the city's own shard (total column).
const cityCache = new Map();
async function cityTables(pid) { if (!cityCache.has(pid)) cityCache.set(pid, placeShard(pid)); return (await cityCache.get(pid)).tables; }
export async function cityTable(pid, dim, pop = 'general') {
  const c = (await cityTables(pid)).filter((t) => t.d === dim && t.pop === pop && !t.hist && t.sp !== 'סך-הכל');
  return c.sort((a, b) => b.cells.length - a.cells.length)[0] ?? null;
}
function totalColumnDist(t, o) {
  if (!t.cells.some((c) => isTot(c.c)) || !t.cells.some((c) => !isTot(c.r))) return null;
  const sec = o.sec !== undefined && sections(t).includes(o.sec) ? o.sec : mainSec(t);
  const cells = t.cells.filter((c) => c.sec === sec);
  const ks = columns(t, sec), k = o.col && ks.includes(o.col) ? o.col : defaultColumn(ks, o.want);
  const items = [], seen = new Set();
  let printedTotal = null;
  for (const c of cells) {
    if (c.k !== k || !isTot(c.c)) continue;
    if (isTot(c.r)) { if (printedTotal === null && c.v !== null) printedTotal = c.v; continue; }
    if (seen.has(c.r)) continue;
    seen.add(c.r);
    items.push({ label: c.r, cid: '', value: c.v, printed: c.p, fl: c.fl });
  }
  return { axis: 'r', sec, col: k, items, printedTotal, computedTotal: items.reduce((a, i) => a + (i.value || 0), 0) };
}
async function dist(dim, pid, pop, o = {}) {
  const pl = DB.byId[pid];
  if (pl && pl.t === 'city' && pop === 'general' && !(pl.ch && pl.ch.length)) {     // ordinary cities (Jerusalem and Jaffa are printed by neighbourhood)
    const t = await cityTable(pid, dim, pop);
    if (t) {
      const d = totalColumnDist(t, o);
      if (d && d.items.length) return d;
      const cols = new Set(t.cells.filter((c) => !isTot(c.c)).map((c) => c.c));
      if (cols.size === 1) return distribution(t, { sec: o.sec ?? mainSec(t), col: o.col, want: o.want });   // single column: the rows are the categories
    }
  }
  const t = (await D(dim)).get(pid, pop);
  if (!t) return null;
  return distribution(t, { sec: o.sec ?? mainSec(t), col: o.col, want: o.want });
}
const sumItems = (d, pred) => d.items.filter(pred).reduce((a, i) => a + (i.value || 0), 0);
const den = (d) => d.printedTotal ?? d.computedTotal;
const re = (rx) => (d) => rx.test(norm(d.label));
export const isFemaleHead = (label) => /(נשויות|אלמנות|גרושות|רוקות|יתומות|עגונות)/.test(norm(label));
const childBin = (d) => { const u = upperBound(d.label); return u !== null && u <= 10; };
const under5 = (d) => { const u = upperBound(d.label); return u !== null && u <= 5; };

// ------------------------------------------------------------------ place-level metrics
// kind: 'sum' | 'ratio' (n/d) | 'pct' (100 n/d) | 'per100' (100 n/d) | 'mean' (v)
// load(places) -> Map(id -> {n,d} | {v});  shares aggregate as sum(n)/sum(d), never as a mean of shares
const mk = (id, grp, he, en, kind, unit, load, extra = {}) => ({ id, grp, he, en, kind, unit, load, ...extra });
const shareLoader = (dim, pop, pred, o = {}) => async (places) => {
  const out = new Map();
  for (const p of places) {
    const d = await dist(dim, p.id, pop, o);
    if (!d) continue;
    const dn = den(d);
    if (dn) out.set(p.id, { n: sumItems(d, pred), d: dn });
  }
  return out;
};
const fromPlace = (fn) => async (places) => { const m = new Map(); for (const p of places) { const x = fn(p); if (x) m.set(p.id, x); } return m; };
const sexLoader = (kind, pop = 'general') => async (places) => {
  const out = new Map();
  for (const p of places) {
    const m = await dist('D', p.id, pop, { col: 'זכרים' }), f = await dist('D', p.id, pop, { col: 'נקבות' });
    if (!m || !f) continue;
    const males = m.computedTotal, females = f.computedTotal;
    if (kind === 'sexratio') { if (females) out.set(p.id, { n: males, d: females }); } else if (kind === 'femshare') { if (males + females) out.set(p.id, { n: females, d: males + females }); } else {
      const t = await dist('D', p.id, pop, { col: 'סהכ' });
      if (t && t.computedTotal) out.set(p.id, { n: sumItems(t, childBin), d: t.computedTotal });
    }
  }
  return out;
};
const yemHH = async (places) => {
  const out = new Map();
  for (const p of places) {
    const hh = await dist('B', p.id, 'yemenites', { want: 'households' }), ps = await dist('B', p.id, 'yemenites', { want: 'persons' });
    if (hh && ps && hh.computedTotal) out.set(p.id, { n: ps.computedTotal, d: hh.computedTotal });
  }
  return out;
};
const workersTotal = async (places) => {
  const out = new Map();
  for (const p of places) { const d = await dist('D', p.id, 'workers', { col: 'סהכ' }); if (d && den(d)) out.set(p.id, { n: den(d) }); }
  return out;
};
const workersShare = async (places) => {
  const base = await workersTotal(places), out = new Map();
  for (const p of places) { const w = base.get(p.id); if (w && p.ps) out.set(p.id, { n: w.n, d: p.ps }); }
  return out;
};
const farm = re(/^(אכרים|אכרים ואכרות|חקלאים)$/), yemP = (d) => d.cid === 'CM003' || /^תימני/.test(norm(d.label));
export const METRIC_GROUPS = [
  { id: 'size', he: 'מקום וגודל', en: 'Place & size' }, { id: 'family', he: 'משפחה', en: 'Family' }, { id: 'comm', he: 'עדות', en: 'Communities' },
  { id: 'gender', he: 'מגדר', en: 'Gender' }, { id: 'lang', he: 'לשון', en: 'Language' }, { id: 'birth', he: 'לידה ומוצא', en: 'Birth & origin' },
  { id: 'time', he: 'זמן והשתקעות', en: 'Time & settlement' }, { id: 'work', he: 'עבודה', en: 'Work' }, { id: 'yem', he: 'תימנים', en: 'Yemenites' },
  { id: 'hood', he: 'שכונות: כוללים ונתינות', en: 'Neighborhoods: kollelim & citizenship' },
];
export const METRICS = Object.fromEntries([
  mk('persons', 'size', 'נפשות', 'Persons', 'sum', '', fromPlace((p) => (p.ps != null ? { n: p.ps } : null))),
  mk('households', 'size', 'בתי אב', 'Households', 'sum', '', fromPlace((p) => (p.hh != null ? { n: p.hh } : null))),
  mk('hhsize', 'family', 'נפשות לבית אב', 'Persons per household', 'ratio', '', fromPlace((p) => (p.ps && p.hh ? { n: p.ps, d: p.hh } : null))),
  mk('age', 'time', 'גיל המושבה בעת הספירה (שנים)', 'Colony age at census (years)', 'mean', '', fromPlace((p) => (p.age && p.age.primary ? { v: p.age.primary[0] } : null)), { colonyOnly: true }),
  mk('ashk', 'comm', 'אשכנזים', 'Ashkenazim', 'pct', '%', shareLoader('A', 'general', re(/^אשכנזי/), { want: 'persons' })),
  mk('seph', 'comm', 'ספרדים', 'Sephardim', 'pct', '%', shareLoader('A', 'general', re(/^ספרדי/), { want: 'persons' })),
  mk('yem', 'comm', 'תימנים', 'Yemenites', 'pct', '%', shareLoader('A', 'general', yemP, { want: 'persons' })),
  mk('sexratio', 'gender', 'זכרים לכל 100 נקבות', 'Males per 100 females', 'per100', '', sexLoader('sexratio')),
  mk('femshare', 'gender', 'נשים מכלל הנפשות', 'Women, share of persons', 'pct', '%', sexLoader('femshare')),
  mk('child', 'gender', 'ילדים עד גיל 10', 'Children up to age 10', 'pct', '%', sexLoader('child')),
  mk('femheads', 'gender', 'ראשי בתי אב נשים', 'Female household heads', 'pct', '%', shareLoader('C', 'general', (d) => isFemaleHead(d.label), { want: 'households' })),
  mk('widowed', 'family', 'אלמנים ואלמנות', 'Widowed heads', 'pct', '%', shareLoader('C', 'general', re(/אלמנ/), { want: 'households' })),
  mk('farmers', 'work', 'אכרים', 'Farmers', 'pct', '%', shareLoader('J', 'general', farm, { want: 'households' })),
  mk('laborers', 'work', 'פועלים', 'Laborers', 'pct', '%', shareLoader('J', 'general', re(/^פועלים/), { want: 'households' })),
  mk('merchants', 'work', 'חנונים וסוחרים', 'Shopkeepers & traders', 'pct', '%', shareLoader('J', 'general', re(/(חנונ|סוחר|מקח)/), { want: 'households' })),
  mk('artisans', 'work', 'אמנים ובעלי מלאכה', 'Artisans', 'pct', '%', shareLoader('J', 'general', re(/^(אמנים|אומנים)/), { want: 'households' })),
  mk('teachers', 'work', 'מורים ומלמדים', 'Teachers', 'pct', '%', shareLoader('J', 'general', re(/(^מורים|הוראה|מלמד)/), { want: 'households' })),
  mk('unemployed', 'work', 'בלי עבודה', 'Without work', 'pct', '%', shareLoader('J', 'general', re(/בלי ?עבודה/), { want: 'households' })),
  mk('workers', 'work', 'נפשות בפרק הפועלים', 'Persons in the workers chapter', 'sum', '', workersTotal, { colonyOnly: true }),
  mk('workersshare', 'work', 'הפועלים מכלל הנפשות', 'Workers, share of persons', 'pct', '%', workersShare, { colonyOnly: true }),
  mk('yemworkers', 'yem', 'תימנים בין הפועלים', 'Yemenites among the workers', 'pct', '%', shareLoader('A', 'workers', yemP, { want: 'persons' }), { colonyOnly: true }),
  mk('hebrew', 'lang', 'עברית כשפת דיבור', 'Hebrew as spoken language', 'pct', '%', shareLoader('G', 'general', re(/^עברית/), {})),
  mk('yiddish', 'lang', "ז'רגון (יידיש)", 'Yiddish (jargon)', 'pct', '%', shareLoader('G', 'general', re(/^(ז'?רגונ|זרגונ|ז׳רגונ|אידיש)/), {})),
  mk('arabic', 'lang', 'ערבית', 'Arabic', 'pct', '%', shareLoader('G', 'general', re(/^ערבית/), {})),
  mk('ladino', 'lang', 'ספרדית', 'Spanish (Ladino)', 'pct', '%', shareLoader('G', 'general', re(/^ספרדית/), {})),
  mk('native', 'birth', 'ילידי הארץ', 'Born in the country', 'pct', '%', shareLoader('H', 'general', re(/^(ארץ ישראל|א"י|ילידי ארץ ישראל)/), {})),
  mk('born_ru', 'birth', 'נולדו ברוסיה', 'Born in Russia', 'pct', '%', shareLoader('H', 'general', re(/^רוסיה/), {})),
  mk('born_ro', 'birth', 'נולדו ברומניה', 'Born in Romania', 'pct', '%', shareLoader('H', 'general', re(/^רומניה/), {})),
  mk('born_ye', 'birth', 'נולדו בתימן', 'Born in Yemen', 'pct', '%', shareLoader('H', 'general', re(/^תימן/), {})),
  mk('born_tr', 'birth', 'נולדו בטורקיה', 'Born in Turkey', 'pct', '%', shareLoader('H', 'general', re(/(^|\s)(טורקיה|תורקיה|ערי טורקיה)/), {})),
  mk('recent', 'time', 'ישבו במקום עד 5 שנים', 'In the place up to 5 years', 'pct', '%', shareLoader('E', 'general', under5, {})),
  mk('recentcountry', 'time', 'בארץ עד 5 שנים', 'In the country up to 5 years', 'pct', '%', shareLoader('F', 'general', under5, {})),
  mk('yemhh', 'yem', 'נפשות לבית אב אצל התימנים', 'Persons per Yemenite household', 'ratio', '', yemHH, { colonyOnly: true }),
  mk('yemfarmers', 'yem', 'אכרים בין ראשי בתי האב התימנים', 'Farmers among Yemenite heads', 'pct', '%', shareLoader('J', 'yemenites', farm, { want: 'households' }), { colonyOnly: true }),
  mk('yemlabor', 'yem', 'פועלים בין ראשי בתי האב התימנים', 'Laborers among Yemenite heads', 'pct', '%', shareLoader('J', 'yemenites', re(/^פועלים/), { want: 'households' }), { colonyOnly: true }),
  mk('yemchild', 'yem', 'ילדים עד גיל 10 בקרב התימנים', 'Yemenite children up to age 10', 'pct', '%', sexLoader('child', 'yemenites'), { colonyOnly: true }),
  mk('founded', 'time', 'שנת ההקמה (לפי טבלת הייסוד)', 'Founding year (founding table)', 'mean', '', fromPlace((p) => { const y = foundingYear(p, 'primary'); return y ? { v: y - 3761 } : null; })),
  mk('hhs12', 'family', 'בתי אב של 1–2 נפשות', 'Households of 1–2 persons', 'pct', '%', shareLoader('B', 'general', (d) => { const n = parseInt(norm(d.label), 10); return n >= 1 && n <= 2; }, { want: 'households' })),
  mk('hhs35', 'family', 'בתי אב של 3–5 נפשות', 'Households of 3–5 persons', 'pct', '%', shareLoader('B', 'general', (d) => { const n = parseInt(norm(d.label), 10); return n >= 3 && n <= 5; }, { want: 'households' })),
  mk('hhs6p', 'family', 'בתי אב של 6 נפשות ויותר', 'Households of 6+ persons', 'pct', '%', shareLoader('B', 'general', (d) => parseInt(norm(d.label), 10) >= 6, { want: 'households' })),
  mk('hebrew_par', 'lang', 'עברית: ההורים', 'Hebrew: parents', 'pct', '%', shareLoader('G', 'general', re(/^עברית/), { col: 'הורים' })),
  mk('hebrew_son', 'lang', 'עברית: הבנים', 'Hebrew: sons', 'pct', '%', shareLoader('G', 'general', re(/^עברית/), { col: 'בנים' })),
  mk('native_par', 'birth', 'ילידי הארץ: ההורים', 'Born in the country: parents', 'pct', '%', shareLoader('H', 'general', re(/^(ארץ ישראל|א"י|ילידי ארץ ישראל)/), { col: 'הורים' })),
  mk('native_son', 'birth', 'ילידי הארץ: הבנים', 'Born in the country: sons', 'pct', '%', shareLoader('H', 'general', re(/^(ארץ ישראל|א"י|ילידי ארץ ישראל)/), { col: 'בנים' })),
  mk('kol_sep', 'hood', 'כולל ספרדי', 'Sephardi kollel', 'pct', '%', shareLoader('P', 'general', re(/^ספרדי/), {}), { hoodOnly: true }),
  mk('kol_mag', 'hood', 'כולל מערבי', 'Maghrebi kollel', 'pct', '%', shareLoader('P', 'general', re(/^מערבי/), {}), { hoodOnly: true }),
  mk('kol_rus', 'hood', 'כוללי רוסיה', 'Russian kollelim', 'pct', '%', shareLoader('P', 'general', re(/^רוסיה/), {}), { hoodOnly: true }),
  mk('kol_chabad', 'hood', 'חב"ד', 'Chabad', 'pct', '%', shareLoader('P', 'general', re(/^חב"ד/), {}), { hoodOnly: true }),
  mk('cit_ott', 'hood', 'נתינות עותומנית', 'Ottoman citizens', 'pct', '%', shareLoader('Q', 'general', re(/^עותומנ/), {}), { hoodOnly: true }),
  mk('cit_aus', 'hood', 'נתינות אוסטרית', 'Austrian citizens', 'pct', '%', shareLoader('Q', 'general', re(/^אוסטר/), {}), { hoodOnly: true }),
].map((m) => [m.id, m]));
export const metricName = (id) => { const m = METRICS[id]; return m ? tr(m.he, m.en) : id; };

const mcache = new Map();
/** Load a metric for places. Returns Map(id -> raw {n,d}|{v}); cached per place. */
export async function loadMetric(id, places) {
  const m = METRICS[id];
  if (!m) return new Map();
  if (!mcache.has(id)) mcache.set(id, new Map());
  const c = mcache.get(id);
  const missing = places.filter((p) => !c.has(p.id));
  if (missing.length) {
    const got = await m.load(missing);
    for (const p of missing) c.set(p.id, got.get(p.id) ?? null);
  }
  return new Map(places.map((p) => [p.id, c.get(p.id)]));
}
export function rawValue(m, e) {
  if (!e) return null;
  switch (m.kind) {
    case 'sum': return e.n;
    case 'mean': return e.v;
    case 'ratio': return e.d ? e.n / e.d : null;
    case 'pct': return e.d ? (100 * e.n) / e.d : null;
    case 'per100': return e.d ? (100 * e.n) / e.d : null;
    default: return null;
  }
}
/** Aggregate raw entries of several places: shares = sum(n)/sum(d); counts = sum; ages = mean */
export function aggregate(m, entries) {
  const es = entries.filter(Boolean);
  if (!es.length) return { value: null, n: 0 };
  if (m.kind === 'mean') return { value: es.reduce((a, e) => a + e.v, 0) / es.length, n: es.length };
  if (m.kind === 'sum') return { value: es.reduce((a, e) => a + e.n, 0), n: es.length };
  const n = es.reduce((a, e) => a + e.n, 0), d = es.reduce((a, e) => a + e.d, 0);
  return { value: d ? (m.kind === 'ratio' ? n / d : (100 * n) / d) : null, n: es.length, num: n, den: d };
}
/** [{p, v, e}] for places (v may be null) */
export async function metricRows(id, places) {
  const m = METRICS[id], got = await loadMetric(id, places);
  return places.map((p) => ({ p, e: got.get(p.id), v: rawValue(m, got.get(p.id)) }));
}

// ------------------------------------------------------------------ groupings of places
const ltr = (s) => `\u2066${s}\u2069`;      // keep ranges such as 4–10 in reading order inside right-to-left text
const BOOK_ORDER = ['עיר', 'מושבות שומרון', 'מושבות הגליל התחתון', 'מושבות הגליל העליון', 'יהודה'];
export const GROUPERS = {
  type: { he: 'עיר או מושבה', en: 'City or colony', key: (p) => p.t, order: ['city', 'colony'], label: (k) => (k === 'city' ? tr('ערים', 'Cities') : tr('מושבות', 'Colonies')), color: (k) => (k === 'city' ? '#a54d35' : '#2d6871') },
  book: { he: 'קבוצות הספר', en: 'Book groups', key: (p) => p.g, order: BOOK_ORDER, label: (k) => (DB.meta?.regions?.[k] ? tr(k, DB.meta.regions[k].en) : k), color: (k) => DB.meta?.regions?.[k]?.color || '#888' },
  area: { he: 'מרחב גאוגרפי', en: 'Geographic area', key: (p) => REGION_BOXES.find((r) => inBox(p, r.b))?.id ?? null, order: REGION_BOXES.map((r) => r.id), label: (k) => { const r = REGION_BOXES.find((x) => x.id === k); return r ? tr(r.h, r.e) : k; }, color: (k) => ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#a6761d'][REGION_BOXES.findIndex((x) => x.id === k)] || '#888' },
  age: { he: 'גיל המושבה (קפיצות של 5 שנים)', en: 'Colony age (5-year steps)', key: (p) => (p.age && p.age.primary ? Math.floor(p.age.primary[0] / 5) * 5 : null), label: (k) => ltr(`${k}–${k + 4}`), color: (k) => `hsl(${200 - Math.min(k, 40) * 3},45%,${55 - Math.min(k, 40) / 2}%)`, colonyOnly: true, numeric: true },
  census: { he: 'שנת הספירה', en: 'Census year', key: (p) => (p.ce && p.ce[2] ? p.ce[2] : null), label: (k) => ltr(`${k - 3761}/${String(k - 3760).slice(-2)}`), color: () => '#5b6b8c', numeric: true },
  era: { he: 'תקופת ההקמה', en: 'Founding period', key: (p) => { const y = foundingYear(p, 'primary'); if (!y) return null; const g = y - 3761; return g < 1870 ? 'a' : g < 1890 ? 'b' : g < 1910 ? 'c' : 'd'; }, order: ['a', 'b', 'c', 'd'], label: (k) => ({ a: tr('לפני 1870', 'before 1870'), b: ltr('1870–1889'), c: ltr('1890–1909'), d: tr('1910 ואילך', '1910 and later') }[k]), color: (k) => ({ a: '#6b5b8c', b: '#8f6aa1', c: '#b78aa8', d: '#d9b3b5' }[k]) },
  size: { he: 'גודל היישוב (נפשות)', en: 'Settlement size (persons)', key: (p) => (p.ps == null ? null : p.ps < 100 ? 'S' : p.ps < 300 ? 'M' : p.ps < 1000 ? 'L' : 'XL'), order: ['S', 'M', 'L', 'XL'], label: (k) => ({ S: tr('עד 99', 'under 100'), M: ltr('100–299'), L: ltr('300–999'), XL: tr('1,000 ומעלה', '1,000+') }[k]), color: (k) => ({ S: '#9bb7a8', M: '#6a9c89', L: '#356b64', XL: '#1c3f3a' }[k]) },
};
export function groupPlaces(places, gid) {
  const G = GROUPERS[gid], buckets = new Map();
  for (const p of places) { const k = G.key(p); if (k === null || k === undefined) continue; if (!buckets.has(k)) buckets.set(k, []); buckets.get(k).push(p); }
  let keys = [...buckets.keys()];
  keys = G.order ? G.order.filter((k) => buckets.has(k)).concat(keys.filter((k) => !G.order.includes(k))) : keys.sort((a, b) => a - b);
  return keys.map((k) => ({ key: String(k), raw: k, label: G.label(k), color: G.color(k), places: buckets.get(k) }));
}
/** metric value per group: [{key,label,color,value,n,places}] */
export async function groupValues(metricId, places, gid) {
  const m = METRICS[metricId], got = await loadMetric(metricId, places);
  return groupPlaces(places, gid).map((g) => { const a = aggregate(m, g.places.map((p) => got.get(p.id))); return { ...g, value: a.value, n: a.n, total: g.places.length }; });
}
export function pearson(xs, ys) {
  const n = xs.length; if (n < 3) return null;
  const mx = xs.reduce((a, b) => a + b, 0) / n, my = ys.reduce((a, b) => a + b, 0) / n;
  let sxy = 0, sxx = 0, syy = 0;
  for (let i = 0; i < n; i++) { sxy += (xs[i] - mx) * (ys[i] - my); sxx += (xs[i] - mx) ** 2; syy += (ys[i] - my) ** 2; }
  return sxx && syy ? sxy / Math.sqrt(sxx * syy) : null;
}
export const placesOf = (types = ['city', 'colony']) => DB.places.filter((p) => types.includes(p.t));

// ------------------------------------------------------------------ communities
export const COMMUNITIES = [
  { id: 'ashk', rx: /^אשכנזי/, he: 'אשכנזים', en: 'Ashkenazim', color: '#356b64' }, { id: 'seph', rx: /^ספרדי/, he: 'ספרדים', en: 'Sephardim', color: '#a54d35' },
  { id: 'yem', rx: /^תימני/, he: 'תימנים', en: 'Yemenites', color: '#c58b2a' }, { id: 'pers', rx: /^פרסי/, he: 'פרסים', en: 'Persians', color: '#75658b' },
  { id: 'mag', rx: /^מערבי/, he: 'מערבים', en: 'Maghrebis', color: '#8a6a3b' }, { id: 'kurd', rx: /^(כורדי|קורדי)/, he: 'כורדים', en: 'Kurds', color: '#4f8a5b' },
  { id: 'ger', rx: /^גרים/, he: 'גרים', en: 'Converts', color: '#8c8c8c' }, { id: 'urf', rx: /^אורפלי/, he: 'אורפלים', en: 'Urfalis', color: '#b0707a' },
  { id: 'geo', rx: /^(גורז|בוכרי|גורזים ובוכרים)/, he: 'גורזים ובוכרים', en: 'Georgians & Bukharans', color: '#5a7fa8' },
];
export const canonComm = (label) => COMMUNITIES.find((c) => c.rx.test(norm(label)))?.id ?? null;
export const commInfo = (id) => COMMUNITIES.find((c) => c.id === id);
export const commName = (id) => { const c = commInfo(id); return c ? tr(c.he, c.en) : id; };

const KTOT = ['סהכ', 'ס"ה', 'סה"כ', 'סך-הכל', 'סך הכל'];
export function crossFromTable(t) {
  const rl = [...new Set(t.cells.map((c) => c.r))].filter((x) => !isTot(x)), cl = [...new Set(t.cells.map((c) => c.c))].filter((x) => !isTot(x));
  const nr = rl.filter(canonComm).length, nc = cl.filter(canonComm).length;
  const axis = nr >= 2 && nr >= nc ? 'r' : nc >= 2 ? 'c' : null;
  if (!axis) return null;
  const idx = new Map();
  for (const c of t.cells) idx.set(`${c.sec}|${c.r}|${c.c}|${c.k}`, c.v);
  const comms = [...new Set((axis === 'r' ? rl : cl).map(canonComm).filter(Boolean))];
  const cats = (axis === 'r' ? cl : rl);
  const secs = sections(t), ks = columns(t);
  const kTot = ks.find((k) => KTOT.includes(k)) ?? null;
  return {
    t, axis, comms, cats, secs, ks, kTot,
    mainSec: secs.find((s) => /בני הבית/.test(s)) ?? secs[0],
    /** value for a community (canonical id) and category label; merges labels of the same community */
    cell(comm, cat, k, sec = null) {
      sec ??= this.mainSec;
      let tot = 0, any = false;
      for (const lab of (axis === 'r' ? rl : cl)) {
        if (canonComm(lab) !== comm) continue;
        const v = axis === 'r' ? idx.get(`${sec}|${lab}|${cat}|${k}`) : idx.get(`${sec}|${cat}|${lab}|${k}`);
        if (v !== undefined && v !== null) { tot += v; any = true; }
      }
      return any ? tot : null;
    },
  };
}
/** Items of one community: [{label,value}] over the categories for column k (default: the total column) */
export function commItems(x, comm, k = null, sec = null) {
  k ??= x.kTot ?? x.ks[0];
  return x.cats.map((label) => ({ label, value: x.cell(comm, label, k, sec) })).filter((i) => i.value !== null && !isTot(i.label));
}
const sumV = (items, pred = () => true) => items.filter(pred).reduce((a, i) => a + (i.value || 0), 0);
export const hhKey = (x, w) => x.ks.find((k) => (w === 'hh' ? /^בתי[-_]אב$/ : /^נפשות$/).test(k));
/** community-level metrics computed from the printed cross-tabs. dim = which cross-tab; fn(x, comm) -> {n,d} */
export const COMM_METRICS = {
  hhsize: { dim: 'B', he: 'נפשות לבית אב', en: 'Persons per household', kind: 'ratio', fn: (x, c) => { const hh = sumV(commItems(x, c, hhKey(x, 'hh'))), ps = sumV(commItems(x, c, hhKey(x, 'ps'))); return hh ? { n: ps, d: hh } : null; } },
  child: { dim: 'D', he: 'ילדים עד גיל 10', en: 'Children up to age 10', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c), d = sumV(it); return d ? { n: sumV(it, childBin), d } : null; } },
  sexratio: { dim: 'D', he: 'זכרים לכל 100 נקבות', en: 'Males per 100 females', kind: 'per100', fn: (x, c) => { const m = sumV(commItems(x, c, 'זכרים')), f = sumV(commItems(x, c, 'נקבות')); return f ? { n: m, d: f } : null; } },
  femheads: { dim: 'C', he: 'ראשי בתי אב נשים', en: 'Female household heads', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c, hhKey(x, 'hh')), d = sumV(it); return d ? { n: sumV(it, (i) => isFemaleHead(i.label)), d } : null; } },
  farmers: { dim: 'J', he: 'אכרים', en: 'Farmers', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c, hhKey(x, 'hh')), d = sumV(it); return d ? { n: sumV(it, farm), d } : null; } },
  laborers: { dim: 'J', he: 'פועלים', en: 'Laborers', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c, hhKey(x, 'hh')), d = sumV(it); return d ? { n: sumV(it, re(/^פועלים/)), d } : null; } },
  merchants: { dim: 'J', he: 'חנונים וסוחרים', en: 'Shopkeepers & traders', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c, hhKey(x, 'hh')), d = sumV(it); return d ? { n: sumV(it, re(/(חנונ|סוחר|מקח)/)), d } : null; } },
  hebrew: { dim: 'G', he: 'עברית כשפת דיבור', en: 'Hebrew as spoken language', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c), d = sumV(it); return d ? { n: sumV(it, re(/^עברית/)), d } : null; } },
  yiddish: { dim: 'G', he: "ז'רגון (יידיש)", en: 'Yiddish (jargon)', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c), d = sumV(it); return d ? { n: sumV(it, re(/^(ז'?רגונ|זרגונ|ז׳רגונ|אידיש)/)), d } : null; } },
  native: { dim: 'H', he: 'ילידי הארץ', en: 'Born in the country', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c), d = sumV(it); return d ? { n: sumV(it, re(/^(ארץ ישראל|א"י|ילידי ארץ ישראל)/)), d } : null; } },
  recent: { dim: 'E', he: 'ישבו במקום עד 5 שנים', en: 'In the place up to 5 years', kind: 'pct', unit: '%', fn: (x, c) => { const it = commItems(x, c), d = sumV(it); return d ? { n: sumV(it, under5), d } : null; } },
};
export const commValue = (m, e) => (!e ? null : m.kind === 'ratio' ? (e.d ? e.n / e.d : null) : (e.d ? (100 * e.n) / e.d : null));

const UNIT_SCOPES = [['B-SAMARIA', 'מושבות שומרון', 'Samaria colonies'], ['B-LOWER-GALILEE', 'מושבות הגליל התחתון', 'Lower Galilee colonies'], ['B-UPPER-GALILEE', 'מושבות הגליל העליון', 'Upper Galilee colonies'], ['A-JUDEA', 'מושבות יהודה', 'Judea colonies']];
export const scopeList = () => [
  ...UNIT_SCOPES.map(([id, h, e]) => ({ id, kind: 'unit', he: h, en: e, name: () => tr(h, e), type: 'colony' })),
  ...DB.places.filter((p) => p.t === 'city').map((p) => ({ id: p.id, kind: 'city', place: p, name: () => tr(p.n, DB.i18n['place:' + p.id]?.[1] || p.n), type: 'city' })),
];
const crossCache = new Map();
/** The printed community x category cross-tab of a scope (unit of colonies, or a city) for a dimension; null if not printed */
export async function scopeCross(scope, dim, pop = 'general') {
  const key = `${scope.id}|${dim}|${pop}`;
  if (crossCache.has(key)) return crossCache.get(key);
  let x = null;
  try {
    if (scope.kind === 'unit') {
      const U = await unitShard(scope.id);
      const t = U.tables.find((q) => q.d === dim && q.pop === pop && /העדות/.test(q.sp || ''));
      if (t) x = crossFromTable(t);
    } else {
      const t = await cityTable(scope.id, dim, pop);
      if (t) x = crossFromTable(t);
    }
  } catch (e) { x = null; }
  crossCache.set(key, x);
  return x;
}
/** community metric for every (scope, community): [{scope, comm, e, v}] */
export async function commMetricRows(metricId, scopes = scopeList()) {
  const m = COMM_METRICS[metricId], out = [];
  for (const scope of scopes) {
    const x = await scopeCross(scope, m.dim);
    if (!x) continue;
    for (const c of x.comms) { const e = m.fn(x, c); if (e) out.push({ scope, comm: c, e, v: commValue(m, e) }); }
  }
  return out;
}

// ------------------------------------------------------------------ entry order (arrival year x origin)
export function hebYearNum(label) {
  const first = String(label).split(/[–—-]/)[0];
  const VAL = { א: 1, ב: 2, ג: 3, ד: 4, ה: 5, ו: 6, ז: 7, ח: 8, ט: 9, י: 10, כ: 20, ך: 20, ל: 30, מ: 40, ם: 40, נ: 50, ן: 50, ס: 60, ע: 70, פ: 80, ף: 80, צ: 90, ץ: 90, ק: 100, ר: 200, ש: 300, ת: 400 };
  const letters = [...first].filter((ch) => VAL[ch]);
  if (!letters.length) return null;
  const n = letters.reduce((a, ch) => a + VAL[ch], 0);
  return n >= 400 && n <= 800 ? 5000 + n : null;
}
export const gregYear = (heb) => heb - 3761;    // the Hebrew year starts in autumn: this is the year it starts in
export const ORIGINS = [
  { id: 'ru', rx: /^רוסיה/, he: 'רוסיה', en: 'Russia', ll: [54.5, 37.5] }, { id: 'ro', rx: /^רומניה/, he: 'רומניה', en: 'Romania', ll: [45.9, 25.0] },
  { id: 'ga', rx: /^(גליציה|אוסטריה גליציה|אונגרי' גליציה)/, he: 'גליציה', en: 'Galicia', ll: [49.6, 23.5] }, { id: 'at', rx: /^(אוסטריה|שאר אוסטריה)/, he: 'אוסטריה', en: 'Austria', ll: [47.5, 14.5] },
  { id: 'hu', rx: /^אונגריה/, he: 'הונגריה', en: 'Hungary', ll: [47.2, 19.5] }, { id: 'de', rx: /^גרמניה/, he: 'גרמניה', en: 'Germany', ll: [51.0, 10.0] },
  { id: 'bg', rx: /^בולגריה/, he: 'בולגריה', en: 'Bulgaria', ll: [42.7, 25.5] }, { id: 'tr', rx: /^(טורקיה|תורקיה|ערי טורקיה|שאר ערי טורקיה)/, he: 'טורקיה', en: 'Turkey', ll: [39.0, 35.0] },
  { id: 'ye', rx: /^תימן/, he: 'תימן', en: 'Yemen', ll: [15.5, 47.8] }, { id: 'ir', rx: /^(פרס|קורדיסטן)/, he: 'פרס', en: 'Persia', ll: [32.5, 53.0] },
  { id: 'ma', rx: /^מרוקו/, he: 'מרוקו', en: 'Morocco', ll: [31.8, -6.5] }, { id: 'eg', rx: /^מצרים/, he: 'מצרים', en: 'Egypt', ll: [27.0, 30.0] },
  { id: 'sy', rx: /^סוריה/, he: 'סוריה', en: 'Syria', ll: [35.0, 38.5] }, { id: 'am', rx: /^(אמריקה|שאר אמריקה)/, he: 'אמריקה', en: 'America', ll: [39.0, -98.0] },
  { id: 'ar', rx: /^ארגנטינה/, he: 'ארגנטינה', en: 'Argentina', ll: [-34.0, -64.0] }, { id: 'af', rx: /^(אפריקה|שאר אפריקה)/, he: 'אפריקה', en: 'Africa', ll: [5.0, 20.0] },
  { id: 'eu', rx: /^(שאר אירופה|אירופה)/, he: 'שאר אירופה', en: 'Other Europe', ll: [49.0, 6.0] }, { id: 'it', rx: /^אטליה/, he: 'איטליה', en: 'Italy', ll: [42.5, 12.5] },
  { id: 'gb', rx: /^אנגליה/, he: 'אנגליה', en: 'England', ll: [52.5, -1.5] }, { id: 'nl', rx: /^הולנד/, he: 'הולנד', en: 'Netherlands', ll: [52.2, 5.3] },
  { id: 'gr', rx: /^יון/, he: 'יוון', en: 'Greece', ll: [39.0, 22.0] }, { id: 'au', rx: /^אוסטרליה/, he: 'אוסטרליה', en: 'Australia', ll: [-25.0, 134.0] },
  { id: 'ch', rx: /^שויץ/, he: 'שווייץ', en: 'Switzerland', ll: [46.8, 8.2] },
];
export const NATIVE_RX = /^(ארץ ישראל|ארץ-ישראל|א"י|ילידי)/;
export const originOf = (label) => { const n = norm(label); if (NATIVE_RX.test(n)) return { id: 'native', he: 'ילידי הארץ', en: 'Born in the country' }; return ORIGINS.find((o) => o.rx.test(n)) ?? null; };
export const originName = (o) => (o ? tr(o.he, o.en) : '');
export const ENTRY_SETS = [
  { id: 'b-all', unit: 'B-ENTRY', title: /^בני שומרון והגליל \(הערים והמושבות\)/, he: 'שומרון והגליל: ערים ומושבות', en: 'Samaria & Galilee: cities and colonies' },
  { id: 'b-cities', unit: 'B-ENTRY', title: /^בני ערי שומרון והגליל/, he: 'ערי שומרון והגליל', en: 'Cities of Samaria & Galilee' },
  { id: 'b-colonies', unit: 'B-ENTRY', title: /^בני מושבות שומרון והגליל/, he: 'מושבות שומרון והגליל', en: 'Colonies of Samaria & Galilee' },
  { id: 'a-colonies', unit: 'A-ENTRY', title: /^בני מושבות יהודה \(בלי הגולים\)/, he: 'מושבות יהודה', en: 'Colonies of Judea' },
  { id: 'a-hebron', unit: 'A-ENTRY', title: /^תושבי חברון/, he: 'חברון', en: 'Hebron' },
];
const entryCache = new Map();
/** {rows:[{label, heb, greg}], origins:[{label, o}], get(rowLabel, originLabel, sec)} for an entry set */
export async function entryMatrix(setId) {
  if (entryCache.has(setId)) return entryCache.get(setId);
  const S = ENTRY_SETS.find((s) => s.id === setId);
  let U; try { U = await unitShard(S.unit); } catch (e) { entryCache.set(setId, null); return null; }   // a missing unit shows 'no data'
  const t = U.tables.find((q) => S.title.test(q.t || '') && /השנים/.test(q.sp || ''));
  let out = null;
  if (t) {
    const idx = new Map(), secs = sections(t);
    for (const c of t.cells) idx.set(`${c.sec}|${c.r}|${c.c}`, c.v);
    const labels = [...new Set(t.cells.map((c) => c.r))].filter((l) => !isTot(l));
    const cols = [...new Set(t.cells.map((c) => c.c))].filter((l) => !isTot(l));
    out = {
      set: S, secs, cells: t.cells, pdf: t.pdf,
      rows: labels.map((label) => { const heb = hebYearNum(label); return { label, heb, greg: heb ? gregYear(heb) : null }; }),
      origins: cols.map((label) => ({ label, o: originOf(label) })),
      get: (rowLabel, colLabel, sec = secs[0]) => idx.get(`${sec}|${rowLabel}|${colLabel}`) ?? null,
    };
  }
  entryCache.set(setId, out);
  return out;
}

// ------------------------------------------------------------------ aggregated distributions
/** Sum of the category values over places (labels merged after normalisation): {items:[{label,value}], n} */
export async function aggDist(dim, pop, places, o = {}) {
  const acc = new Map(); let n = 0;
  for (const p of places) {
    const d = await dist(dim, p.id, pop, o);
    if (!d) continue;
    n++;
    for (const it of d.items) {
      if (!Number.isFinite(it.value)) continue;
      const k = norm(it.label), a = acc.get(k) || { label: it.label, value: 0 };
      a.value += it.value; acc.set(k, a);
    }
  }
  return { items: [...acc.values()], n };
}
// The printed age groups differ between tables (colonies and most cities: 14 groups; Jerusalem and Jaffa neighbourhoods: 7).
// They nest into these seven groups, so every place can be added together without guessing.
const L_ = (s) => `\u2066${s}\u2069`;
export const AGE_BINS = [{ ub: 1, he: 'עד 1', en: 'under 1' }, { ub: 3, he: L_('1–3'), en: '1–3' }, { ub: 10, he: L_('4–10'), en: '4–10' }, { ub: 20, he: L_('11–20'), en: '11–20' }, { ub: 50, he: L_('21–50'), en: '21–50' }, { ub: 70, he: L_('51–70'), en: '51–70' }, { ub: Infinity, he: 'מעל 70', en: 'over 70' }];
const binOf = (label) => { const u = upperBound(label); return u === null ? null : AGE_BINS.findIndex((b) => u <= b.ub); };
/** Age pyramid of a set of places in the seven nested age groups: {rows:[{age,m,f}], total, n} */
export async function pyramidFor(places, pop = 'general') {
  const rows = AGE_BINS.map((b) => ({ age: tr(b.he, b.en), m: 0, f: 0 }));
  let n = 0;
  for (const p of places) {
    const m = await dist('D', p.id, pop, { col: 'זכרים' }), f = await dist('D', p.id, pop, { col: 'נקבות' });
    if (!m || !f) continue;
    n++;
    for (const [d, key] of [[m, 'm'], [f, 'f']]) for (const it of d.items) { const b = binOf(it.label); if (b !== null && b >= 0 && Number.isFinite(it.value)) rows[b][key] += it.value; }
  }
  const total = rows.reduce((a, r) => a + r.m + r.f, 0);
  return { rows, total, n, excluded: [] };
}

// share of each of the smaller communities among the persons of a place (table A)
for (const c of COMMUNITIES.filter((x) => !['ashk', 'seph', 'yem'].includes(x.id))) {
  METRICS['c_' + c.id] = mk('c_' + c.id, 'comm', c.he, c.en, 'pct', '%', shareLoader('A', 'general', (d) => c.rx.test(norm(d.label)), { want: 'persons' }));
}

// Meaningful colours: the same colour always means the same thing (community, occupation, language, birthplace, household size)
const MC = { ashk: '#356b64', seph: '#a54d35', yem: '#c58b2a', c_pers: '#75658b', c_mag: '#8a6a3b', c_kurd: '#4f8a5b', c_ger: '#8c8c8c', c_urf: '#b0707a', c_geo: '#5a7fa8',
  farmers: '#4f8a5b', laborers: '#a54d35', merchants: '#c58b2a', artisans: '#75658b', teachers: '#5a7fa8', unemployed: '#9a9a92',
  hebrew: '#356b64', yiddish: '#c58b2a', arabic: '#a54d35', ladino: '#75658b',
  native: '#356b64', born_ru: '#5a7fa8', born_ro: '#c58b2a', born_ye: '#a54d35', born_tr: '#75658b',
  hhs12: '#a9c4b6', hhs35: '#5a8f83', hhs6p: '#244d47', kol_sep: '#a54d35', kol_mag: '#8a6a3b', kol_rus: '#5a7fa8', kol_chabad: '#75658b', cit_ott: '#356b64', cit_aus: '#c58b2a' };
for (const [id, c] of Object.entries(MC)) if (METRICS[id]) METRICS[id].color = c;

// ------------------------------------------------------------------ statistics for the research views (v3.5)
// Rank correlations, partial correlations and a principal-components analysis on ranks. Everything is computed live
// from the colony table; nothing here depends on a precomputed file.
export function rankAvg(v) {
  const idx = v.map((_, i) => i).sort((a, b) => v[a] - v[b]), r = new Array(v.length);
  let i = 0;
  while (i < idx.length) { let j = i; while (j + 1 < idx.length && v[idx[j + 1]] === v[idx[i]]) j++; const avg = (i + j) / 2 + 1; for (let k = i; k <= j; k++) r[idx[k]] = avg; i = j + 1; }
  return r;
}
export function spearman(x, y) { if (x.length < 6) return null; const p = pearson(rankAvg(x), rankAvg(y)); return p; }
export function partialSp(x, y, z) {
  const rxy = spearman(x, y), rxz = spearman(x, z), ryz = spearman(y, z);
  if (rxy === null || rxz === null || ryz === null) return null;
  const den = Math.sqrt(Math.max(1e-9, (1 - rxz * rxz) * (1 - ryz * ryz)));
  return (rxy - rxz * ryz) / den;
}
function solve(A, b) {                       // small Gaussian elimination
  const n = b.length, M = A.map((r, i) => [...r, b[i]]);
  for (let c = 0; c < n; c++) {
    let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(M[r][c]) > Math.abs(M[p][c])) p = r;
    [M[c], M[p]] = [M[p], M[c]];
    for (let r = c + 1; r < n; r++) { const f = M[r][c] / M[c][c]; for (let k = c; k <= n; k++) M[r][k] -= f * M[c][k]; }
  }
  const x = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) { let s = M[r][n]; for (let k = r + 1; k < n; k++) s -= M[r][k] * x[k]; x[r] = s / M[r][r]; }
  return x;
}
/** residuals of y after an OLS fit on the columns of X (an intercept is added) */
export function olsResid(y, cols) {
  const n = y.length, X = Array.from({ length: n }, (_, i) => [1, ...cols.map((c) => c[i])]), p = X[0].length;
  const XtX = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => X.reduce((s, r) => s + r[a] * r[b], 0)));
  const Xty = Array.from({ length: p }, (_, a) => X.reduce((s, r, i) => s + r[a] * y[i], 0));
  const beta = solve(XtX, Xty);
  return y.map((v, i) => v - X[i].reduce((s, x, k) => s + x * beta[k], 0));
}
export function zResid(y, x) { const r = olsResid(y, [x]); const m = r.reduce((a, b) => a + b, 0) / r.length, sd = Math.sqrt(r.reduce((a, b) => a + (b - m) ** 2, 0) / r.length); return r.map((v) => v / sd); }
/** eigen-decomposition of a symmetric matrix (cyclic Jacobi): {values, vectors} sorted by value, vectors as columns of V[i][k] */
export function eigenSym(S) {
  const n = S.length, A = S.map((r) => r.slice()), V = Array.from({ length: n }, (_, i) => Array.from({ length: n }, (_, j) => (i === j ? 1 : 0)));
  for (let sweep = 0; sweep < 60; sweep++) {
    let off = 0; for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += A[i][j] * A[i][j];
    if (off < 1e-18) break;
    for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
      if (Math.abs(A[p][q]) < 1e-14) continue;
      const th = (A[q][q] - A[p][p]) / (2 * A[p][q]), t = Math.sign(th || 1) / (Math.abs(th) + Math.sqrt(th * th + 1)), c = 1 / Math.sqrt(t * t + 1), s = t * c;
      for (let k = 0; k < n; k++) { const kp = A[k][p], kq = A[k][q]; A[k][p] = c * kp - s * kq; A[k][q] = s * kp + c * kq; }
      for (let k = 0; k < n; k++) { const pk = A[p][k], qk = A[q][k]; A[p][k] = c * pk - s * qk; A[q][k] = s * pk + c * qk; }
      for (let k = 0; k < n; k++) { const kp = V[k][p], kq = V[k][q]; V[k][p] = c * kp - s * kq; V[k][q] = s * kp + c * kq; }
    }
  }
  const order = A.map((_, i) => i).sort((a, b) => A[b][b] - A[a][a]);
  return { values: order.map((i) => A[i][i]), vectors: V.map((row) => order.map((i) => row[i])) };
}
/** PCA on rank-standardised columns. X: n x p raw values. Returns {ev, loadings[k][j], scores[i][k]} */
export function pcaRanks(X) {
  const n = X.length, p = X[0].length;
  const cols = Array.from({ length: p }, (_, j) => rankAvg(X.map((r) => r[j])));
  const Z = X.map((_, i) => cols.map((c) => c[i]));
  for (let j = 0; j < p; j++) { const m = Z.reduce((s, r) => s + r[j], 0) / n, sd = Math.sqrt(Z.reduce((s, r) => s + (r[j] - m) ** 2, 0) / n); Z.forEach((r) => { r[j] = (r[j] - m) / sd; }); }
  const C = Array.from({ length: p }, (_, a) => Array.from({ length: p }, (_, b) => Z.reduce((s, r) => s + r[a] * r[b], 0)));
  const { values, vectors } = eigenSym(C), tot = values.reduce((a, b) => a + b, 0);
  return { ev: values.map((v) => v / tot), loadings: values.map((_, k) => vectors.map((row) => row[k])), scores: Z.map((r) => values.map((_, k) => r.reduce((s, z, j) => s + z * vectors[j][k], 0))) };
}
export function mulberry32(a) { return () => { a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

onWingReset(() => { [dimCache, cityCache, mcache, crossCache, entryCache].forEach((m) => m.clear()); });
