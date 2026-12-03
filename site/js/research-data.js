// Research computations (v3.5). Everything is computed live from the printed cells through the analytics layer:
// the colony table, partial correlations with colony age and size, the two summarising axes, the stability checks,
// the Hebrew jump between generations, community cross-tabs by region and the "fits the story / exception" classification.
// The numbers reproduce the research document (tests/test_research.mjs compares them).
import { DB, onWingReset } from './data.js?v=4.5';
import * as A from './analytics.js?v=4.5';

export const REGION_SLUG = { 'מושבות שומרון': 's', 'מושבות הגליל התחתון': 'l', 'מושבות הגליל העליון': 'u', 'יהודה': 'j' };
export const REGION_ORDER = ['s', 'l', 'u', 'j'];
export const REGION_NAME = { s: ['שומרון', 'Samaria'], l: ['גליל תחתון', 'Lower Galilee'], u: ['גליל עליון', 'Upper Galilee'], j: ['יהודה', 'Judea'] };
export const SKIP = new Set(['persons', 'households', 'age', 'founded', 'workers']);
export const BIG5 = ['PT', 'RL', 'RH', 'ZY', 'HD'];            // resolved to ids by name below
export const BIG5_NAMES = ['פתח תקווה', 'ראשון לציון', 'רחובות', 'זכרון יעקב', 'חדרה'];

let cache = null;
/** {rows:[{id,name,slug,age,ps,size}], byId, metric(m,id), cands} for the colonies that have an age and a size */
export async function colonyTable() {
  if (cache) return cache;
  const places = DB.places.filter((p) => p.t === 'colony' && REGION_SLUG[p.g] && p.ps && p.age && p.age.primary && Number.isFinite(p.age.primary[0]));
  const rows = places.map((p) => ({ id: p.id, name: p.n, slug: REGION_SLUG[p.g], age: p.age.primary[0], ps: p.ps, size: Math.log10(p.ps), place: p }));
  const byId = new Map(rows.map((r) => [r.id, r]));
  const cands = Object.keys(A.METRICS).filter((m) => !A.METRICS[m].hoodOnly && !SKIP.has(m));
  const raw = {};
  for (const m of [...cands, 'hebrew_par', 'hebrew_son', 'native', 'hebrew']) { if (!raw[m]) raw[m] = await A.loadMetric(m, places); }
  const metric = (m, id) => {
    const e = raw[m]?.get(id), M = A.METRICS[m];
    if (!e) return null;
    const v = A.rawValue(M, e);
    if (v === null || v === undefined || Number.isNaN(v)) return null;
    if (m === 'hhsize') return v;
    if (m === 'sexratio') return e.d >= 10 ? v : null;
    return e.d !== undefined && e.d !== null && e.d >= 20 ? v : null;
  };
  cache = { rows, byId, metric, cands, big5: rows.filter((r) => BIG5_NAMES.includes(r.name)).map((r) => r.id) };
  return cache;
}
export const reset = () => { cache = null; };
onWingReset(reset);

/** partial correlations of every usable metric with age and size, on the colonies in `ids` */
export function analyse(T, ids, only = null) {
  const out = new Map();
  for (const m of only ? T.cands.filter((c) => only.includes(c)) : T.cands) {
    const ps = ids.filter((id) => T.metric(m, id) !== null);
    const x = ps.map((id) => T.metric(m, id));
    if (ps.length < 20 || new Set(x).size < 5 || (x.filter((v) => v > 0).length < 8 && m !== 'hhsize')) continue;
    const a = ps.map((id) => T.byId.get(id).age), s = ps.map((id) => T.byId.get(id).size);
    const pa = A.partialSp(x, a, s), pz = A.partialSp(x, s, a);
    out.set(m, { m, n: ps.length, ra: A.spearman(x, a), rs: A.spearman(x, s), pa, pz, key: Math.abs(pa || 0) >= Math.abs(pz || 0) ? 'a' : 'z', grp: groupOf(pa, pz) });
  }
  return out;
}
export const groupOf = (pa, pz) => { const a = Math.abs(pa || 0), z = Math.abs(pz || 0); return a >= 0.3 && z >= 0.3 ? 'b' : a >= 0.3 ? 'a' : z >= 0.3 ? 'z' : 'n'; };

/** principal axes on the rank-standardised metrics that exist for (almost) every colony; oriented: axis 1 grows with age, axis 2 with size */
export function axes(T, ids, base) {
  const cov = [...base.keys()].filter((m) => ids.filter((id) => T.metric(m, id) !== null).length >= ids.length - 4);
  const cc = ids.filter((id) => cov.every((m) => T.metric(m, id) !== null));
  const X = cc.map((id) => cov.map((m) => T.metric(m, id)));
  const P = A.pcaRanks(X);
  const age = cc.map((id) => T.byId.get(id).age), size = cc.map((id) => T.byId.get(id).size);
  const flip = [A.spearman(P.scores.map((r) => r[0]), age) < 0 ? -1 : 1, A.spearman(P.scores.map((r) => r[1]), size) < 0 ? -1 : 1, 1];
  const scores = P.scores.map((r) => r.map((v, k) => (k < 3 ? v * flip[k] : v)));
  const loadings = P.loadings.map((l, k) => l.map((v) => v * (flip[k] ?? 1)));
  return { cov, cc, ev: P.ev, loadings, scores, rAge: [0, 1, 2].map((k) => A.spearman(scores.map((r) => r[k]), age)), rSize: [0, 1, 2].map((k) => A.spearman(scores.map((r) => r[k]), size)) };
}
export const cosine = (a, b) => { const d = a.reduce((s, v, i) => s + v * b[i], 0); return Math.abs(d / (Math.hypot(...a) * Math.hypot(...b))); };

/** stability: the same analyses without the five largest colonies */
export function stability(T) {
  const all = T.rows.map((r) => r.id), sub = all.filter((id) => !T.big5.includes(id));
  const base = analyse(T, all), ex = analyse(T, sub);
  const strong = [...base.values()].filter((r) => Math.max(Math.abs(r.pa || 0), Math.abs(r.pz || 0)) >= 0.4 && ex.has(r.m)).map((r) => {
    const k = r.key === 'a' ? 'pa' : 'pz';
    return { m: r.m, kind: r.key, all: r[k], ex: ex.get(r.m)[k], keep: ex.get(r.m)[k] * r[k] > 0 && Math.abs(ex.get(r.m)[k]) >= 0.3 };
  }).sort((p, q) => Math.abs(q.all) - Math.abs(p.all));
  const common = [...base.keys()].filter((m) => ex.has(m));
  const vecSim = (k) => { const xs = [], ys = []; common.forEach((m) => { const a = base.get(m)[k], b = ex.get(m)[k]; if (a !== null && b !== null) { xs.push(a); ys.push(b); } }); return A.spearman(xs, ys); };
  const A0 = axes(T, all, base), A1 = axes(T, sub, base);
  const comm = A0.cov.filter((m) => A1.cov.includes(m));
  const axSim = [0, 1, 2].map((k) => { const a = comm.map((m) => A0.loadings[k][A0.cov.indexOf(m)]); return Math.max(...[0, 1, 2].map((j) => cosine(a, comm.map((m) => A1.loadings[j][A1.cov.indexOf(m)])))); });
  return { base, ex, strong, vecAge: vecSim('pa'), vecSize: vecSim('pz'), axSim, ev0: A0.ev, ev1: A1.ev };
}
/** leave-one-colony-out range of the main partial correlation of one metric */
export function leaveOneOut(T, m) {
  const all = T.rows.map((r) => r.id), base = analyse(T, all, [m]).get(m);
  if (!base) return null;
  const k = base.key === 'a' ? 'pa' : 'pz', vals = [];
  for (const out of all) { const r = analyse(T, all.filter((id) => id !== out), [m]).get(m); if (r && r[k] !== null) vals.push(r[k]); }
  return { key: k, base: base[k], lo: Math.min(...vals), hi: Math.max(...vals), same: vals.filter((v) => v * base[k] > 0).length / vals.length };
}
/** bootstrap interval of the main partial correlation of one metric (deterministic resampling) */
export function bootstrap(T, m, B = 300, seed = 1) {
  const all = T.rows.map((r) => r.id), ps = all.filter((id) => T.metric(m, id) !== null), rnd = A.mulberry32(seed), base = analyse(T, all, [m]).get(m);
  if (!base) return null;
  const vals = [];
  for (let b = 0; b < B; b++) {
    const s = ps.map(() => ps[Math.floor(rnd() * ps.length)]), x = s.map((id) => T.metric(m, id)), a = s.map((id) => T.byId.get(id).age), z = s.map((id) => T.byId.get(id).size);
    const v = base.key === 'a' ? A.partialSp(x, a, z) : A.partialSp(x, z, a);
    if (v !== null && Number.isFinite(v)) vals.push(v);
  }
  vals.sort((p, q) => p - q);
  return { key: base.key, base: base.key === 'a' ? base.pa : base.pz, lo: vals[Math.floor(0.025 * vals.length)], hi: vals[Math.floor(0.975 * vals.length)] };
}

/** Hebrew among parents and among sons, colonies where both have a base of 20 */
export function hebrewJump(T) {
  const out = [];
  for (const r of T.rows) { const p = T.metric('hebrew_par', r.id), s = T.metric('hebrew_son', r.id); if (p !== null && s !== null) out.push({ ...r, par: p, son: s }); }
  return out;
}
export const median = (a) => { const s = a.slice().sort((p, q) => p - q), m = Math.floor(s.length / 2); return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2; };

/** community x region from the printed cross-tabs of the chapters */
export async function communityRegion() {
  const units = A.scopeList().filter((s) => s.kind === 'unit'), ck = { ashk: 'a', seph: 's', yem: 'y' };
  const defs = [['farmers', 'אכרים (מראשי בתי האב)', 'Farmers (heads)'], ['laborers', 'פועלים (מראשי בתי האב)', 'Laborers (heads)'], ['native', 'ילידי הארץ (מהנפשות)', 'Born in the country (persons)'], ['hebrew', 'עברית כלשון הדיבור (מהנפשות)', 'Hebrew as spoken language (persons)']];
  const out = [];
  for (const [m, he, en] of defs) {
    const rows = await A.commMetricRows(m, units);
    out.push({ m, he, en, pts: rows.filter((r) => ck[r.comm] && r.e.d >= 30).map((r) => ({ c: ck[r.comm], reg: ['B-SAMARIA', 'B-LOWER-GALILEE', 'B-UPPER-GALILEE', 'A-JUDEA'].indexOf(r.scope.id), v: r.v, n: r.e.d })) });
  }
  return out;
}

/** which colonies fit the expected story: four deviations (in standard deviations) and a class */
export async function storyFit(T, ids = null) {
  const rows = ids ? T.rows.filter((r) => ids.includes(r.id)) : T.rows, all = rows.map((r) => r.id), base = analyse(T, all), ax = axes(T, all, base);
  const z = new Map(rows.map((r) => [r.id, [null, null, null, null]]));
  zResidInto(z, 0, rows.map((r) => r.id), rows.map((r) => r.size), rows.map((r) => r.age));
  const cc = ax.cc;
  zResidInto(z, 1, cc, ax.scores.map((s) => s[0]), cc.map((id) => T.byId.get(id).age));
  zResidInto(z, 2, cc, ax.scores.map((s) => s[1]), cc.map((id) => T.byId.get(id).size));
  const hj = hebrewJump(T).filter((r) => all.includes(r.id));
  zResidInto(z, 3, hj.map((r) => r.id), hj.map((r) => r.son - r.par), hj.map((r) => r.par));
  return rows.map((r) => {
    const zz = z.get(r.id), have = zz.filter((v) => v !== null), big = have.filter((v) => Math.abs(v) >= 1.5).length, mid = have.filter((v) => Math.abs(v) >= 1).length, mx = Math.max(...have.map(Math.abs));
    const cls = mid === 0 ? 'f' : ((big >= 1 && mid >= 2) || mx >= 2 ? 'e' : 'm');
    return { ...r, z: zz, cls };
  });
}
function zResidInto(map, k, ids, y, x) { const z = A.zResid(y, x); ids.forEach((id, i) => { map.get(id)[k] = z[i]; }); }
