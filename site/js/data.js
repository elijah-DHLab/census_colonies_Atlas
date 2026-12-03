// Data loading (relative paths: works locally and on GitHub Pages), shard decoding and the computed layer
// (distributions, shares, region sums, map variables). Every computed number is derived from the printed cells.
import { upperBound } from './ui.js?v=4.5';

// v4.0: three wings share one engine. ?d=printed (default) | draft | compare selects the data folder; the comparison wing reads the
// printed data for the shared place list and its own files from data/diff/. Tests can set globalThis.CENSUS_WING before the import.
const WINGS = ['printed', 'draft', 'compare'];
const qd = typeof location !== 'undefined' && location.search ? new URLSearchParams(location.search).get('d') : null;
export let WING = WINGS.includes(globalThis.CENSUS_WING) ? globalThis.CENSUS_WING : WINGS.includes(qd) ? qd : 'printed';
export let DATA_DIR = WING === 'draft' ? 'draft' : 'printed';
let BASE = `./data/${DATA_DIR}/`;
const cache = new Map();
const resetters = [];
/** modules that keep derived data register here, so that switching wings never needs a page reload */
export const onWingReset = (fn) => { resetters.push(fn); };
/** switch the wing in place (v4.1): reload the first-load data when the data folder changes, clear every derived cache */
export async function switchWing(w) {
  if (!WINGS.includes(w) || w === WING) return false;
  const dir = w === 'draft' ? 'draft' : 'printed', change = dir !== DATA_DIR;
  WING = w;
  if (change) {
    DATA_DIR = dir; BASE = `./data/${DATA_DIR}/`;
    for (const k of [...cache.keys()]) if (!k.startsWith('diff/')) cache.delete(k);
    DB.byId = {}; resetters.forEach((f) => { try { f(); } catch (e) { console.error(e); } });
    await init();
  }
  return change;
}
export async function loadDiff(name) {
  const k = 'diff/' + name;
  if (!cache.has(k)) cache.set(k, fetch('./data/diff/' + name).then((r) => { if (!r.ok) throw new Error(`diff/${name}: HTTP ${r.status}`); return r.json(); }).catch((e) => { cache.delete(k); throw e; }));
  return cache.get(k);
}

export async function load(path) {
  if (!cache.has(path)) {
    cache.set(path, fetch(BASE + path).then((r) => {
      if (!r.ok) throw new Error(`${path}: HTTP ${r.status}`);
      return r.json();
    }).catch((e) => { cache.delete(path); throw e; }));
  }
  return cache.get(path);
}

export const DB = { meta: null, places: [], byId: {}, i18n: {} };

export async function init() {
  const [meta, places, i18n] = await Promise.all([load('meta.json'), load('places.json'), load('i18n.json')]);
  DB.meta = meta; DB.places = places; DB.i18n = i18n;
  places.forEach((p) => { DB.byId[p.id] = p; });
  return DB;
}

// ---------------------------------------------------------------- shards
export function decode(sh) {
  if (sh._decoded) return sh._decoded;
  const S = sh.S;
  const tables = sh.T.map((t, i) => ({
    ...t, ix: i,
    cells: t.c.map((c) => ({ sec: S[c[0]], r: S[c[1]], c: S[c[2]], k: S[c[3]], p: c[4], v: c[5], cid: S[c[6]] || '', fl: c[7] || '' })),
  }));
  sh._decoded = tables;
  return tables;
}
export async function placeShard(id) { const s = await load(`place/${id}.json`); return { ...s, tables: decode(s) }; }
export async function unitShard(u) { const s = await load(`unit/${u}.json`); return { ...s, tables: decode(s) }; }
export async function dimShard(d) {
  const s = await load(`dim/${d}.json`);
  const tables = decode(s);
  if (!s._index) {
    s._index = {};
    s.idx.forEach(([pid, pop, ti]) => { s._index[pid + '|' + pop] = tables[ti]; });
  }
  return { ...s, tables, get: (pid, pop) => s._index[pid + '|' + pop] };
}

// ---------------------------------------------------------------- distributions
export const TOT = new Set(['סך-הכל', 'ס"ה', 'סה"כ', 'סך הכל', 'סהכ', 'הסכום הכולל']);
const HH = ['בתי-אב', 'בתי_אב'];
const PS = ['נפשות'];
const TOTCOL = ['סהכ', 'ס"ה', 'סה"כ', 'סך-הכל', 'סך הכל'];
export const isTot = (s) => TOT.has(String(s).trim());
export const norm = (s) => String(s ?? '').replace(/[\s\-־_]+/g, ' ').replace(/[״"]/g, '"').trim();

export function sections(t) { return [...new Set(t.cells.map((c) => c.sec))]; }
export function columns(t, sec) {
  return [...new Set(t.cells.filter((c) => sec === undefined || c.sec === sec).map((c) => c.k))];
}
export function defaultColumn(ks, want) {
  if (want === 'households') { const k = ks.find((x) => HH.includes(x)); if (k) return k; }
  if (want === 'persons' || !want) { const k = ks.find((x) => PS.includes(x)); if (k) return k; }
  const t = ks.find((x) => TOTCOL.includes(x));
  return t || ks[0];
}
export function isHouseholdCol(k) { return HH.includes(k); }

// Which axis holds the categories: the one that varies (the other one is the place or a constant)
export function catAxis(cells) {
  const nr = new Set(cells.map((c) => c.r)).size;
  const nc = new Set(cells.map((c) => c.c)).size;
  return nr > nc ? 'r' : 'c';
}

/** Distribution of one column of a table (one section).
 * opts: {sec, col, exclude:boolean (drop cells awaiting verification), corrected:Map}
 * returns {axis, sec, col, items:[{label, cid, value, printed, fl}], printedTotal, computedTotal} */
export function distribution(t, opts = {}) {
  const secs = sections(t);
  const sec = opts.sec !== undefined && secs.includes(opts.sec) ? opts.sec : secs[0];
  let cells = t.cells.filter((c) => c.sec === sec);
  const ks = columns(t, sec);
  const col = opts.col && ks.includes(opts.col) ? opts.col : defaultColumn(ks, opts.want);
  cells = cells.filter((c) => c.k === col);
  const axis = catAxis(cells);
  const items = [];
  let printedTotal = null;
  const seen = new Set();
  for (const c of cells) {
    const label = axis === 'r' ? c.r : c.c;
    const other = axis === 'r' ? c.c : c.r;
    let v = c.v;
    if (opts.corrected && c.fl && opts.corrected.has(c.fl)) v = opts.corrected.get(c.fl);
    const pending = c.fl === 'p' || c.fl === 'q' || (c.fl && (c.fl[0] === 'c' || c.fl[0] === 'f'));
    if (opts.exclude && pending) v = null;
    if (isTot(label)) {
      if (printedTotal === null && v !== null) printedTotal = v;
      continue;
    }
    if (isTot(other) === false && axis === 'r' && new Set(cells.map((x) => x.c)).size > 1) {
      // 2-D table read as a distribution: keep only the total column of the other axis if there is one
      if (cells.some((x) => isTot(x.c)) && !isTot(c.c)) continue;
    }
    const cid = axis === 'c' ? c.cid : '';            // the entity id belongs to the category axis only
    const key = label + '|' + cid;
    if (seen.has(key)) continue;
    seen.add(key);
    items.push({ label, cid, value: v, printed: c.p, fl: c.fl });
  }
  const computedTotal = items.reduce((a, d) => a + (d.value || 0), 0);
  return { axis, sec, sections: secs, col, columns: ks, items, printedTotal, computedTotal };
}

export function share(dist, pred) {
  const den = dist.printedTotal ?? dist.computedTotal;
  if (!den) return null;
  const num = dist.items.filter(pred).reduce((a, d) => a + (d.value || 0), 0);
  return (100 * num) / den;
}

// ---------------------------------------------------------------- map / timeline variables (computed layer)
const byLabel = (...labels) => (d) => labels.some((l) => norm(d.label) === norm(l));
export const VARIABLES = {
  persons: { key: 'var_persons', unit: '', get: async (p) => p.ps ?? null },
  hhsize: { key: 'var_hhsize', unit: '', get: async (p) => (p.ps && p.hh ? p.ps / p.hh : null) },
  age: { key: 'var_age', unit: '', get: async (p) => (p.age && p.age.primary ? p.age.primary[0] : null) },
  farmers: { key: 'var_farmers', unit: '%', dim: 'J', want: 'households', pred: byLabel('אכרים', 'אכרים ואכרות', 'חקלאים') },
  yemenites: { key: 'var_yemenites', unit: '%', dim: 'A', want: 'persons', pred: (d) => d.cid === 'CM003' || byLabel('תימנים')(d) },
  native: { key: 'var_native', unit: '%', dim: 'H', want: 'total', pred: byLabel('ארץ-ישראל', 'ארץ ישראל', 'א"י') },
  hebrew: { key: 'var_hebrew', unit: '%', dim: 'G', want: 'total', pred: byLabel('עברית') },
  recent: { key: 'var_recent', unit: '%', dim: 'E', want: 'total', pred: (d) => { const u = upperBound(d.label); return u !== null && u <= 5; } },
};

export async function variableValues(name, places, pop = 'general') {
  const V = VARIABLES[name];
  const out = {};
  if (!V) return out;
  if (V.get) {
    for (const p of places) out[p.id] = await V.get(p);
    return out;
  }
  const D = await dimShard(V.dim);
  for (const p of places) {
    const t = D.get(p.id, pop);
    if (!t) { out[p.id] = null; continue; }
    const sec = sections(t).find((s) => /בני הבית|^$/.test(s)) ?? sections(t)[0];
    const dist = distribution(t, { want: V.want === 'total' ? null : V.want, sec });
    out[p.id] = share(dist, V.pred);
  }
  return out;
}

// Group -> chapter units with a printed total (booklet B: Samaria/Galilee; booklet A: Judea)
export const GROUP_UNITS = {
  'מושבות שומרון': { general: 'B-SAMARIA', yemenites: 'B-YEMENITES', workers: 'B-WORKERS' },
  'מושבות הגליל התחתון': { general: 'B-LOWER-GALILEE', yemenites: 'B-YEMENITES', workers: 'B-WORKERS' },
  'מושבות הגליל העליון': { general: 'B-UPPER-GALILEE', yemenites: 'B-YEMENITES', workers: 'B-WORKERS' },
  'יהודה': { general: 'A-JUDEA', yemenites: 'A-YEMENITES', workers: 'A-WORKERS' },
};

export function censusYear(p) { return p.ce ? p.ce[2] : null; }
export function foundingYear(p, kind = 'primary') {
  if (!p.f || !p.f.length) return null;
  if (kind !== 'primary') { const s = p.f.find((f) => f[0].startsWith('secondary')); if (s && s[2]) return s[2]; }
  const f = p.f.find((x) => x[0] === 'primary');
  return f ? f[2] : null;
}
export function hebYearLabel(y) { return y ? `${y - 3761}/${String(y - 3760).slice(-2)}` : ''; }
