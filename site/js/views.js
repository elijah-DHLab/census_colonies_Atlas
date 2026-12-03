// Portal views (v3.3): each view draws itself into a container and returns a controller
// {dispose, hover(k,on), setSelected(set)} so that charts, maps and tables of one portal stay linked.
import { DB, foundingYear, placeShard, isTot } from './data.js?v=4.5';
import { getLang, termText, placeKey } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import * as A from './analytics.js?v=4.5';
import * as C from './charts.js?v=4.5';
import { mountPlaceMap, mountWorldMap, TYPE_COLORS, PALESTINE, seqColor } from './maps.js?v=4.5.2';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const pn = (p) => termText(placeKey(p.id), p.n);
export const PAL = ['#356b64', '#a54d35', '#c58b2a', '#75658b', '#5a7fa8', '#4f8a5b', '#b0707a', '#8a6a3b', '#8c8c8c', '#2f4858'];

// ------------------------------------------------------------------ place sets and small UI helpers
const hoodsOf = (par) => DB.places.filter((p) => p.t === 'neighborhood' && p.par === par);
export const PLACE_SETS = {
  all: { f: () => A.placesOf(['city', 'colony']), h: 'ערים ומושבות', e: 'Cities & colonies' },
  colonies: { f: () => A.placesOf(['colony']), h: 'מושבות', e: 'Colonies' },
  cities: { f: () => A.placesOf(['city']), h: 'ערים', e: 'Cities' },
  'hoods:PL058': { f: () => hoodsOf('PL058'), h: 'שכונות ירושלים', e: 'Jerusalem neighborhoods' },
  'hoods:PL059': { f: () => hoodsOf('PL059'), h: 'שכונות יפו', e: 'Jaffa neighborhoods' },
};
export const chips = (name, items, cur) => `<div class="chips" role="radiogroup" data-ctl="${esc(name)}">${items.map((o) => `<button type="button" role="radio" aria-checked="${o.v === cur}" data-v="${esc(o.v)}">${esc(tr(o.h, o.e))}</button>`).join('')}</div>`;
export function metricCtl(name, ids, cur) {
  if (ids.length <= 5) return chips(name, ids.map((id) => ({ v: id, h: A.METRICS[id].he, e: A.METRICS[id].en })), cur);
  const groups = A.METRIC_GROUPS.map((g) => ({ g, ids: ids.filter((id) => A.METRICS[id].grp === g.id) })).filter((x) => x.ids.length);
  return `<label class="sel"><select data-sel="${esc(name)}" aria-label="${esc(tr('מדד', 'Measure'))}">${groups.map((x) => `<optgroup label="${esc(tr(x.g.he, x.g.en))}">${x.ids.map((id) => `<option value="${esc(id)}"${id === cur ? ' selected' : ''}>${esc(tr(A.METRICS[id].he, A.METRICS[id].en))}</option>`).join('')}</optgroup>`).join('')}</select></label>`;
}
const grouperCtl = (name, ids, cur) => chips(name, ids.map((id) => ({ v: id, h: A.GROUPERS[id].he, e: A.GROUPERS[id].en })), cur);
/** event wiring for the controls inside a view body; cb(name) is called after state[name] changed */
export function wire(body, st, cb) {
  const click = (e) => { const b = e.target.closest?.('[data-ctl] button'); if (!b) return; const n = b.parentElement.dataset.ctl; st[n] = b.dataset.v; cb(n); };
  const change = (e) => { const s = e.target.closest?.('select[data-sel]'); if (!s) return; st[s.dataset.sel] = s.value; cb(s.dataset.sel); };
  body.addEventListener('click', click); body.addEventListener('change', change);
  return () => { body.removeEventListener?.('click', click); body.removeEventListener?.('change', change); };
}
const setCtl = (cfg, cur) => (cfg.sets && cfg.sets.length > 1 ? chips('set', cfg.sets.map((s) => ({ v: s, h: PLACE_SETS[s].h, e: PLACE_SETS[s].e })), cur) : '');
const mName = (id) => A.metricName(id);
const mUnit = (id) => A.METRICS[id].unit;
const colorFor = (p) => TYPE_COLORS[p.t] || '#2d6871';
const note = (h, e) => `<p class="small vnote">${tr(h, e)}</p>`;
const fv = C.fmtv;

// ------------------------------------------------------------------ view 1: map + ranking (linked)
export function mapRank(cfg) {
  return {
    ...cfg, kind: 'mapRank',
    async mount(body, ctx) {
      const st = { metric: ctx.lensMetric?.(cfg) ?? cfg.def, set: cfg.sets[0], color: 'value' };
      body.innerHTML = `<div class="vctl"></div><div class="mr"><div class="mr-map" role="application" aria-label="${esc(tr('מפה', 'Map'))}"></div><div class="mr-side"><div class="mr-find"></div><div class="mr-rank"></div></div></div><p class="small mr-note"></p>`;
      const ctlEl = body.querySelector('.vctl'), rankEl = body.querySelector('.mr-rank'), findEl = body.querySelector('.mr-find'), noteEl = body.querySelector('.mr-note');
      let rows = [], map = null;
      const drawCtl = () => { ctlEl.innerHTML = metricCtl('metric', cfg.metrics, st.metric) + setCtl(cfg, st.set) + `<span class="vl">${tr('צבע העיגולים', 'Circle colour')}</span>` + chips('color', [{ v: 'value', h: 'לפי הערך', e: 'By value' }, { v: 'type', h: 'לפי סוג יישוב', e: 'By type' }], st.color); };
      const compute = async () => { rows = await A.metricRows(st.metric, PLACE_SETS[st.set].f()); };
      const paint = (animate, fit) => {
        const m = A.METRICS[st.metric], ok = rows.filter((r) => Number.isFinite(r.v)).sort((a, b) => b.v - a.v);
        rankEl.innerHTML = C.rankBars(rows.map((r) => ({ k: 'p:' + r.p.id, label: pn(r.p), sub: r.p.t === 'city' ? tr('עיר', 'city') : r.p.t === 'colony' ? tr('מושבה', 'colony') : '', v: r.v, color: st.color === 'value' && ok.length ? seqColor((r.v - ok[ok.length - 1].v) / ((ok[0].v - ok[ok.length - 1].v) || 1)) : colorFor(r.p), href: '#/place/' + r.p.id })), { unit: m.unit });
        findEl.innerHTML = ok.length ? C.findings([
          `${tr('הגבוה ביותר', 'Highest')}: <b>${esc(pn(ok[0].p))}</b> (${fv(ok[0].v, m.unit)})`,
          ok.length > 1 ? `${tr('הנמוך ביותר', 'Lowest')}: <b>${esc(pn(ok[ok.length - 1].p))}</b> (${fv(ok[ok.length - 1].v, m.unit)})` : '',
          `${ok.length}/${rows.length} ${tr('מקומות עם ערך', 'places with a value')}`].filter(Boolean)) : '';
        noteEl.innerHTML = m.kind === 'mean' || m.kind === 'sum' ? '' : tr('אחוזים ויחסים מחושבים מהתאים המודפסים של כל מקום.', 'Shares and ratios are computed from each place’s printed cells.');
        map?.update(rows.map((r) => ({ p: r.p, v: r.v })), { animate, fit });
      };
      drawCtl(); await compute();
      map = mountPlaceMap(body.querySelector('.mr-map'), rows.map((r) => ({ p: r.p, v: r.v })), { unit: mUnit(st.metric), colorMode: st.color, color: colorFor, label: pn, onHover: (k) => ctx.hoverFrom(k), onSelect: (k) => ctx.toggle(k), maxZoom: st.set.startsWith('hoods') ? 14 : 10 });
      paint(false, false);
      const off = wire(body, st, async (name) => { if (name === 'color') { drawCtl(); map?.setColorMode(st.color); paint(false, false); return; } await compute(); drawCtl(); paint(true, name === 'set'); });
      return { dispose() { off(); map?.destroy(); }, hover: (k, on) => map?.highlight(k, on), setSelected: (s) => map?.setSelected(s) };
    },
  };
}

// ------------------------------------------------------------------ view 2: metric by group (bars)
export function groupBars(cfg) {
  return {
    ...cfg, kind: 'groupBars',
    async mount(body, ctx) {
      const st = { metric: cfg.def, grouper: cfg.defGrouper };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const ctl = body.querySelector('.vctl'), out = body.querySelector('.vout');
      const draw = async () => {
        ctl.innerHTML = metricCtl('metric', cfg.metrics, st.metric) + grouperCtl('grouper', cfg.groupers, st.grouper);
        const G = A.GROUPERS[st.grouper], places = (G.colonyOnly ? A.placesOf(['colony']) : PLACE_SETS[cfg.set || 'all'].f());
        const rows = await A.groupValues(st.metric, places, st.grouper), m = A.METRICS[st.metric];
        const ok = rows.filter((r) => Number.isFinite(r.value) && r.n >= 3);
        const lines = [];
        if (ok.length >= 2) { const hi = ok.reduce((a, b) => (b.value > a.value ? b : a)), lo = ok.reduce((a, b) => (b.value < a.value ? b : a)); lines.push(`${tr('הפער הגדול ביותר', 'Widest gap')}: <b>${esc(hi.label)}</b> ${fv(hi.value, m.unit)} ${tr('לעומת', 'vs')} <b>${esc(lo.label)}</b> ${fv(lo.value, m.unit)}`); }
        out.innerHTML = `<h4 class="vh">${esc(tr(m.he, m.en))} · ${esc(tr(G.he, G.en))}</h4>` + C.rankBars(rows.map((r) => ({ k: `g:${st.grouper}:${r.key}`, label: r.label, v: r.value, base: r.n, color: r.color, note: `${r.n}/${r.total} ${tr('מקומות עם ערך', 'places with a value')}` })), { unit: m.unit, sort: false, minBase: 3 })
          + C.findings(lines) + note(`הערך של קבוצה מחושב מסכום המונים והמכנים של מקומותיה, לא כממוצע אחוזים. n = מספר המקומות עם ערך; קבוצה של פחות משלושה מסומנת כבסיס קטן.`, 'A group’s value is computed from the summed numerators and denominators of its places, not as a mean of percentages. n = places with a value; groups of fewer than three are marked as small base.');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 3: composition by group (100% bars)
export function composition(cfg) {
  return {
    ...cfg, kind: 'composition',
    async mount(body, ctx) {
      const st = { grouper: cfg.defGrouper };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = grouperCtl('grouper', cfg.groupers, st.grouper);
        const G = A.GROUPERS[st.grouper], places = G.colonyOnly ? A.placesOf(['colony']) : PLACE_SETS[cfg.set || 'all'].f();
        const groups = A.groupPlaces(places, st.grouper);
        const loaded = {};
        for (const id of cfg.parts) loaded[id] = await A.loadMetric(id, places);
        const rows = groups.map((g) => ({ k: `g:${st.grouper}:${g.key}`, label: g.label, n: g.places.length, parts: cfg.parts.map((id) => ({ key: id, v: A.aggregate(A.METRICS[id], g.places.map((p) => loaded[id].get(p.id))).value ?? 0 })) }));
        const keys = cfg.parts.map((id, i) => ({ key: id, label: mName(id), color: cfg.colors?.[i] ?? A.METRICS[id].color ?? PAL[i % PAL.length] }));
        body.querySelector('.vout').innerHTML = C.stackedShares(rows, keys, { rest: cfg.rest ? tr(cfg.rest[0], cfg.rest[1]) : null }) + note('כל פס מסכם את מקומות הקבוצה יחד. n = מספר המקומות בקבוצה.', 'Each bar adds up the places of the group. n = number of places in the group.');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 4: scatter (place level)
export function scatterView(cfg) {
  return {
    ...cfg, kind: 'scatter',
    async mount(body, ctx) {
      const st = { x: cfg.defX, y: cfg.defY, set: cfg.sets?.[0] || 'all', colorBy: 'type' };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = `<span class="vl">${tr('ציר אופקי', 'Horizontal')}</span>${metricCtl('x', cfg.xs, st.x)}<span class="vl">${tr('ציר אנכי', 'Vertical')}</span>${metricCtl('y', cfg.ys, st.y)}${setCtl(cfg, st.set)}<span class="vl">${tr('צבע הנקודות', 'Dot colour')}</span>${chips('colorBy', (st.set.startsWith('hoods') ? ['era', 'type'] : ['type', 'book', 'area', 'size']).map((g) => ({ v: g, h: A.GROUPERS[g].he, e: A.GROUPERS[g].en })), st.set.startsWith('hoods') && !['era', 'type'].includes(st.colorBy) ? 'era' : st.colorBy)}`;
        const places = PLACE_SETS[st.set].f(), X = await A.metricRows(st.x, places), Y = await A.metricRows(st.y, places);
        const pts = [];
        const gId = st.set.startsWith('hoods') && !['era', 'type'].includes(st.colorBy) ? 'era' : st.colorBy, G = A.GROUPERS[gId];
        const colorOfP = (p) => { const k = G.key(p); return k === null || k === undefined ? '#9a9a92' : G.color(k); };
        X.forEach((r, i) => { if (Number.isFinite(r.v) && Number.isFinite(Y[i].v)) pts.push({ k: 'p:' + r.p.id, label: pn(r.p), x: r.v, y: Y[i].v, color: colorOfP(r.p) }); });
        const legendKeys = A.groupPlaces(places.filter((p) => pts.some((q) => q.k === 'p:' + p.id)), gId).map((g) => ({ label: g.label, color: g.color }));
        const r = A.pearson(pts.map((p) => p.x), pts.map((p) => p.y));
        const strength = r === null ? '' : Math.abs(r) < 0.2 ? tr('קשר חלש מאוד', 'a very weak relation') : Math.abs(r) < 0.4 ? tr('קשר חלש', 'a weak relation') : Math.abs(r) < 0.6 ? tr('קשר בינוני', 'a moderate relation') : tr('קשר חזק', 'a strong relation');
        const dir = r === null ? '' : r > 0 ? tr('חיובי', 'positive') : tr('שלילי', 'negative');
        body.querySelector('.vout').innerHTML = C.scatter(pts, { xLabel: mName(st.x), yLabel: mName(st.y), xUnit: mUnit(st.x), yUnit: mUnit(st.y), r, legendKeys })
          + (r !== null ? C.findings([`${tr('בין המקומות', 'Across the places')}: ${strength} ${dir} (r = ${r.toFixed(2)}, n = ${pts.length}).`]) : '')
          + note('זהו קשר בין מקומות, לא בין אנשים: הספר אינו מדפיס הצלבה של שני הממדים על אותם אנשים. הקשר תיאורי ואינו מוכיח סיבתיות.', 'This is a relation between places, not between people: the book does not print the two dimensions cross-tabulated on the same persons. It is descriptive and does not show causation.');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 5: profile grid (many metrics by one grouper)
export function profileGrid(cfg) {
  return {
    ...cfg, kind: 'profile',
    async mount(body, ctx) {
      const st = { grouper: cfg.grouper };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = cfg.groupers ? grouperCtl('grouper', cfg.groupers, st.grouper) : '';
        const G = A.GROUPERS[st.grouper], places = G.colonyOnly ? A.placesOf(['colony']) : PLACE_SETS[cfg.set || 'all'].f();
        const figs = [];
        for (const id of cfg.metrics) {
          const rows = await A.groupValues(id, places, st.grouper), m = A.METRICS[id];
          figs.push(C.miniBars(rows.map((r) => ({ k: `g:${st.grouper}:${r.key}`, label: r.label, v: r.n >= 2 ? r.value : null, n: r.n, color: r.color, short: r.label })), { unit: m.unit, title: tr(m.he, m.en) }));
        }
        body.querySelector('.vout').innerHTML = `<div class="mini-grid">${figs.join('')}</div>` + note('כל גרף מראה אחד מהמדדים לפי הקבוצה שנבחרה; מעבר עכבר על קבוצה מדגיש אותה בכל הגרפים. קבוצה בת מקום אחד אינה מוצגת.', 'Each chart shows one measure by the selected grouping; hovering a group highlights it in all charts. A group of one place is not shown.');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 6/7: community cross-tabs
const SMALL = C.MIN_BASE;
async function commColumns(metricId) {
  const rows = await A.commMetricRows(metricId), scopes = new Map(), comms = new Map();
  rows.forEach((r) => { scopes.set(r.scope.id, r.scope); comms.set(r.comm, true); });
  return { rows, scopes: [...scopes.values()], comms: A.COMMUNITIES.filter((c) => comms.has(c.id)) };
}
export function commHeat(cfg) {
  return {
    ...cfg, kind: 'commHeat',
    async mount(body, ctx) {
      const st = { metric: cfg.def };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = chips('metric', cfg.metrics.map((id) => ({ v: id, h: A.COMM_METRICS[id].he, e: A.COMM_METRICS[id].en })), st.metric);
        const m = A.COMM_METRICS[st.metric], { rows, scopes, comms } = await commColumns(st.metric);
        const idx = new Map(rows.map((r) => [r.comm + '|' + r.scope.id, r]));
        const table = C.heat(comms.map((c) => ({ k: 'c:' + c.id, label: tr(c.he, c.en) })), scopes.map((s) => ({ k: 's:' + s.id, label: s.name() })), (rd, cd) => { const r = idx.get(rd.k.slice(2) + '|' + cd.k.slice(2)); return r ? { v: r.v, d: r.e.d } : null; }, { unit: m.unit || '', minBase: SMALL });
        // same community, different places: the widest range among communities with a solid base in at least two scopes
        const lines = [];
        const range = comms.map((c) => { const xs = rows.filter((r) => r.comm === c.id && r.e.d >= SMALL * 1.5 && Number.isFinite(r.v)); if (xs.length < 2) return null; const hi = xs.reduce((a, b) => (b.v > a.v ? b : a)), lo = xs.reduce((a, b) => (b.v < a.v ? b : a)); return { c, hi, lo, w: hi.v - lo.v }; }).filter(Boolean).sort((a, b) => b.w - a.w).slice(0, 3);
        range.forEach((x) => lines.push(`<b>${esc(tr(x.c.he, x.c.en))}</b>: ${esc(tr(m.he, m.en))} ${tr('נע בין', 'ranges from')} ${fv(x.lo.v, m.unit || '')} (${esc(x.lo.scope.name())}) ${tr('ל', 'to')} ${fv(x.hi.v, m.unit || '')} (${esc(x.hi.scope.name())})`));
        body.querySelector('.vout').innerHTML = `<h4 class="vh">${esc(tr(m.he, m.en))} · ${tr('עדה × מקום', 'community × place')}</h4>${table}${lines.length ? `<p class="vl">${tr('אותה עדה, מקומות שונים', 'The same community in different places')}</p>${C.findings(lines)}` : ''}`
          + note('כל תא נקרא מטבלת ההצלבה המודפסת של הפרק (מושבות לפי אזור) או של העיר: אלה אנשים אמיתיים מאותה עדה. אין לחבר בין מקומות שאינם באותה טבלה.', 'Each cell is read from the printed cross-tab of the chapter (colonies by region) or of the city: the same people of the same community. Places from different tables must not be summed.');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}
/** one community: occupations, languages and age pyramids in each scope (needs ctx.lens) */
export function commProfile(cfg) {
  return {
    ...cfg, kind: 'commProfile',
    async mount(body, ctx) {
      const lens = ctx.lens(), c = A.commInfo(lens);
      body.innerHTML = '<div class="vout"></div>';
      const out = body.querySelector('.vout');
      const parts = async (ids) => { const per = new Map(); for (const id of ids) for (const r of await A.commMetricRows(id)) if (r.comm === lens) { const e = per.get(r.scope.id) || { scope: r.scope, d: r.e.d, v: {} }; e.v[id] = r.v; per.set(r.scope.id, e); } return [...per.values()]; };
      const occ = await parts(['farmers', 'laborers', 'merchants']), lang = await parts(['hebrew', 'yiddish']);
      const mkRows = (xs, ids, minD = 10) => xs.filter((x) => x.d >= minD).map((x) => ({ k: 's:' + x.scope.id, label: x.scope.name(), n: x.d, parts: ids.map((id) => ({ key: id, v: x.v[id] ?? 0 })) }));
      const keysOf = (ids, off = 0) => ids.map((id, i) => ({ key: id, label: A.COMM_METRICS[id].he && tr(A.COMM_METRICS[id].he, A.COMM_METRICS[id].en), color: PAL[(i + off) % PAL.length] }));
      const pyr = [];
      for (const scope of A.scopeList()) {
        const x = await A.scopeCross(scope, 'D'); if (!x || !x.comms.includes(lens)) continue;
        const males = A.commItems(x, lens, 'זכרים'), fem = A.commItems(x, lens, 'נקבות');
        if (!males.length) continue;
        const bins = A.AGE_BINS.map((b) => ({ age: tr(b.he, b.en), m: 0, f: 0 }));
        const add = (items, key) => items.forEach((it) => { const u = it.label.match(/\d+/g); if (!u) return; const ub = Math.max(...u.map(Number)); const bi = A.AGE_BINS.findIndex((b) => ub <= b.ub); if (bi >= 0 && Number.isFinite(it.value)) bins[bi][key] += it.value; });
        add(males, 'm'); add(fem, 'f');
        const total = bins.reduce((a, r) => a + r.m + r.f, 0);
        if (total >= 30) pyr.push({ k: 's:' + scope.id, label: scope.name(), total, rows: bins });
      }
      out.innerHTML = `<h4 class="vh">${esc(tr(c.he, c.en))}: ${tr('פרנסות ראשי בתי האב', 'occupations of household heads')}</h4>${C.stackedShares(mkRows(occ, ['farmers', 'laborers', 'merchants']), keysOf(['farmers', 'laborers', 'merchants']), { rest: tr('אחר', 'Other') })}`
        + `<h4 class="vh">${tr('שפת הדיבור', 'Spoken language')}</h4>${C.stackedShares(mkRows(lang, ['hebrew', 'yiddish']), keysOf(['hebrew', 'yiddish'], 3), { rest: tr('אחר', 'Other') })}`
        + `<h4 class="vh">${tr('מבנה הגילים והמין', 'Age and sex structure')}</h4>${pyr.length ? C.pyramids(pyr) : `<p class="empty">${tr('אין מספיק נתונים לעדה הזו.', 'Not enough data for this community.')}</p>`}`
        + note(`מוצגים רק מקומות (אזורי מושבות וערים) שבהם יש לעדה לפחות ${SMALL} בתי אב. כל פס או פירמידה נקראים מהטבלה המודפסת.`, `Only places (colony regions and cities) where the community has at least ${SMALL} households are shown. Each bar or pyramid is read from a printed table.`);
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 8: age pyramids by group
export function pyramidView(cfg) {
  return {
    ...cfg, kind: 'pyramid',
    async mount(body, ctx) {
      const st = { grouper: cfg.defGrouper };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = grouperCtl('grouper', cfg.groupers, st.grouper);
        const G = A.GROUPERS[st.grouper], base = cfg.pop === 'workers' ? A.placesOf(['colony']) : (G.colonyOnly ? A.placesOf(['colony']) : PLACE_SETS[cfg.set || 'all'].f());
        const groups = A.groupPlaces(base, st.grouper), out = [];
        for (const g of groups) { const py = await A.pyramidFor(g.places, cfg.pop || 'general'); if (py.total >= 30) out.push({ k: `g:${st.grouper}:${g.key}`, label: g.label, total: py.total, rows: py.rows }); }
        const sr = out.map((g) => { const m = g.rows.reduce((a, r) => a + r.m, 0), f = g.rows.reduce((a, r) => a + r.f, 0); return f ? `<b>${esc(g.label)}</b>: ${fmt((100 * m) / f, 0)}` : ''; }).filter(Boolean);
        body.querySelector('.vout').innerHTML = C.pyramids(out) + (sr.length ? `<p class="vl">${tr('זכרים לכל 100 נקבות', 'Males per 100 females')}</p>${C.findings([sr.join(' · ')])}` : '')
          + note(cfg.pop === 'workers' ? 'פרק הפועלים כולל את הפועלים ובני משפחותיהם כפי שהספר מגדיר; קבוצות הגיל המודפסות הוכנסו לשבע קבוצות קבועות.' : 'קבוצות הגיל המודפסות שונות בין הטבלאות, ולכן הן מוכנסות לשבע קבוצות קבועות. כל פירמידה על קנה מידה משותף (חלק מן הנפשות בקבוצה).', cfg.pop === 'workers' ? 'The workers chapter covers workers and their family members as the book defines them; printed age groups were folded into seven fixed groups.' : 'Printed age groups differ between tables, so they are folded into seven fixed groups. All pyramids share one scale (share of the group’s persons).');
        ctx.relink();
      };
      await draw();
      const off = wire(body, st, draw);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 9: top categories (detailed occupations, children's work by sex)
export function topCats(cfg) {
  return {
    ...cfg, kind: 'topCats',
    async mount(body, ctx) {
      const places = A.placesOf(['colony']);
      body.innerHTML = '<div class="vout"></div>';
      let html = '';
      if (cfg.mode === 'sex') {
        const m = await A.aggDist('K', 'general', places, { col: 'זכרים' }), f = await A.aggDist('K', 'general', places, { col: 'נקבות' });
        const labels = new Map(); m.items.forEach((i) => labels.set(i.label, { m: i.value, f: 0 })); f.items.forEach((i) => { const a = labels.get(i.label) || { m: 0, f: 0 }; a.f = i.value; labels.set(i.label, a); });
        const rows = [...labels.entries()].map(([age, v]) => ({ age, m: v.m, f: v.f })).filter((r) => !/אי.?מסומן|עד 3|סה|סך/.test(r.age)).sort((a, b) => b.m + b.f - (a.m + a.f)).slice(0, 12);
        const total = rows.reduce((a, r) => a + r.m + r.f, 0);
        html = C.pyramids([{ k: 'g:K:all', label: tr('עיסוקי הבנים והבנות במושבות (12 הנפוצים)', 'Occupations of sons and daughters in the colonies (the 12 most frequent)'), total, rows }]) + note('זכרים לשמאל, נקבות לימין. הקטגוריות כפי שהודפסו (למשל "מורים" ו"מורות" נפרדות). נספרו המושבות שבהן הטבלה מודפסת.', 'Males left, females right. Categories as printed (for instance teachers masculine and feminine are separate). Colonies where the table is printed are counted.');
      } else {
        const sec = undefined;
        const r = await A.aggDist('L', 'general', places, { sec, want: 'households' });
        const rows = r.items.sort((a, b) => b.value - a.value).slice(0, 18);
        html = C.rankBars(rows.map((i) => ({ k: 'o:' + i.label, label: i.label, v: i.value })), { unit: '', sort: false }) + note(`סכום ראשי בתי האב לפי המקצוע המפורט, ב־${r.n} מושבות. מקצועות בכתיבים שונים נאספו לפי הכתיב המודפס.`, `Households by detailed occupation across ${r.n} colonies. Occupations are merged by their printed spelling.`);
      }
      body.querySelector('.vout').innerHTML = html;
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ view 10: founding timeline with play (map + cumulative chart)
export function foundingPlay(cfg) {
  return {
    ...cfg, kind: 'founding',
    async mount(body, ctx) {
      const places = PLACE_SETS[cfg.set].f();
      const info = places.map((p) => { const y = foundingYear(p, 'primary'); return y ? { p, y: y - 3761 } : null; }).filter(Boolean);
      if (!info.length) { body.innerHTML = `<p class="empty">${tr('אין שנות הקמה.', 'No founding years.')}</p>`; return { dispose() {}, hover() {}, setSelected() {} }; }
      const minY = Math.min(...info.map((x) => x.y)), maxY = Math.max(...info.map((x) => x.y));
      const st = { y: maxY }; let timer = null, map = null;
      body.innerHTML = `<div class="play"><button type="button" class="btn primary play-btn" aria-label="${tr('הפעלה', 'Play')}">▶ ${tr('הפעלה', 'Play')}</button><input class="play-range" type="range" min="${minY}" max="${maxY}" step="1" value="${maxY}" aria-label="${tr('שנה', 'Year')}"><output class="play-year" aria-live="polite"></output><span class="play-count small"></span></div><div class="mr"><div class="mr-map" role="application" aria-label="${esc(tr('מפה', 'Map'))}"></div><div class="mr-side"><div class="mr-find"></div><div class="mr-cols"></div></div></div>`;
      const yearEl = body.querySelector('.play-year'), countEl = body.querySelector('.play-count'), findEl = body.querySelector('.mr-find'), colsEl = body.querySelector('.mr-cols'), range = body.querySelector('.play-range'), btn = body.querySelector('.play-btn');
      const groupKeys = [...new Set(info.map((x) => x.p.g))];
      const hoodSet = cfg.set.startsWith('hoods');
      const keys = groupKeys.map((g, i) => ({ key: g, label: hoodSet ? tr('שכונות', 'Neighborhoods') : A.GROUPERS.book.label(g), color: hoodSet ? TYPE_COLORS.neighborhood : (A.GROUPERS.book.color(g) || PAL[i]) }));
      const draw = (animate) => {
        const have = info.filter((x) => x.y <= st.y), ps = have.reduce((a, x) => a + (x.p.ps || 0), 0);
        yearEl.textContent = `${st.y}`;
        countEl.textContent = `${have.length}/${info.length} ${tr('נוסדו', 'founded')} · ${fmt(ps)} ${tr('נפשות בספירה', 'persons at the census')}`;
        const now = info.filter((x) => x.y === st.y).map((x) => pn(x.p));
        findEl.innerHTML = now.length ? C.findings([`${tr('נוסדו בשנה זו', 'Founded this year')}: <b>${esc(now.join(', '))}</b>`]) : '';
        map?.update(have.map((x) => ({ p: x.p, v: x.p.ps })), { animate });
        const years = []; for (let y = minY; y <= maxY; y++) years.push(y);
        colsEl.innerHTML = C.stackedColumns(years.map((y) => ({ k: 'y:' + y, label: String(y), on: y <= st.y, parts: keys.map((k) => ({ key: k.key, v: info.filter((x) => x.y === y && x.p.g === k.key).length })) })), keys, { height: 220 }) + note('גובה העמודה: מספר היישובים שנוסדו באותה שנה; הצבע לפי קבוצת הספר. שנת הקמה לפי טבלת הייסוד.', 'Column height: places founded that year; colour by book group. Year from the founding table.');
        ctx.relink();
      };
      map = mountPlaceMap(body.querySelector('.mr-map'), info.map((x) => ({ p: x.p, v: x.p.ps })), { unit: tr('נפשות', 'persons'), color: (p) => (cfg.set.startsWith('hoods') ? TYPE_COLORS.neighborhood : A.GROUPERS.book.color(p.g)), label: pn, onHover: (k) => ctx.hoverFrom(k), onSelect: (k) => ctx.toggle(k), maxZoom: cfg.set.startsWith('hoods') ? 14 : 10 });
      draw(false);
      const stop = () => { clearInterval(timer); timer = null; btn.textContent = `▶ ${tr('הפעלה', 'Play')}`; };
      range.addEventListener('input', () => { st.y = Number(range.value); stop(); draw(true); });
      btn.addEventListener('click', () => {
        if (timer) return stop();
        if (st.y >= maxY) { st.y = minY; range.value = minY; }
        btn.textContent = `❚❚ ${tr('השהיה', 'Pause')}`;
        timer = setInterval(() => { st.y += 1; range.value = st.y; draw(true); if (st.y >= maxY) stop(); }, 380);
      });
      return { dispose() { stop(); map?.destroy(); }, hover: (k, on) => map?.highlight(k, on), setSelected: (s) => map?.setSelected(s) };
    },
  };
}

// ------------------------------------------------------------------ view 11: arrival by year and origin (world map + stacked columns, with play)
const DEST = { 'שומרון': [32.4, 34.95], 'הגליל התחתון': [32.75, 35.35], 'הגליל העליון': [33.0, 35.55] };
export function entryWorld(cfg) {
  return {
    ...cfg, kind: 'entry',
    async mount(body, ctx) {
      const st = { set: 'b-colonies', y: null }; let timer = null, worldMap = null, M = null;
      body.innerHTML = '<div class="vctl"></div><div class="play"><button type="button" class="btn primary play-btn"></button><input class="play-range" type="range" step="1" aria-label="' + esc(tr('שנת הגעה', 'Arrival year')) + '"><output class="play-year" aria-live="polite"></output></div><div class="mr"><div class="mr-map world" role="application" aria-label="' + esc(tr('מפת עולם', 'World map')) + '"></div><div class="mr-side"><div class="mr-find"></div><div class="mr-cols"></div></div></div>';
      const ctl = body.querySelector('.vctl'), range = body.querySelector('.play-range'), btn = body.querySelector('.play-btn'), yearEl = body.querySelector('.play-year'), findEl = body.querySelector('.mr-find'), colsEl = body.querySelector('.mr-cols');
      const secChips = () => (M.secs.length > 1 ? chips('sec', M.secs.map((s) => ({ v: s, h: s, e: s })), st.sec) : '');
      const load = async () => {
        M = await A.entryMatrix(st.set);
        if (!M) { ctl.innerHTML = '<p class="note">' + esc(tr('אין טבלאות של סדר הכניסה לקבוצה זו.', 'No order-of-entry tables for this set.')) + '</p>'; body.querySelector('.play').hidden = true; return; }
        st.sec = M.secs.includes(st.sec) ? st.sec : (M.secs.includes('הסכום הכולל') ? 'הסכום הכולל' : M.secs[0]);
        const ys = M.rows.map((r) => r.greg).filter((v) => v);
        st.min = Math.min(...ys); st.max = Math.max(...ys); st.y = st.y && st.y >= st.min && st.y <= st.max ? st.y : st.max;
        range.min = st.min; range.max = st.max; range.value = st.y;
        ctl.innerHTML = chips('set', A.ENTRY_SETS.map((s) => ({ v: s.id, h: s.he, e: s.en })), st.set) + secChips();
      };
      const originCols = () => {
        const by = new Map();
        M.origins.forEach((c) => { if (!c.o || c.o.id === 'native') return; (by.get(c.o.id) || by.set(c.o.id, { o: c.o, cols: [] }).get(c.o.id)).cols.push(c.label); });
        return [...by.values()];
      };
      const totalsUpTo = (Y) => originCols().map((g) => ({ ...g, v: M.rows.filter((r) => r.greg && r.greg <= Y).reduce((a, r) => a + g.cols.reduce((s, c) => s + (M.get(r.label, c, st.sec) || 0), 0), 0) }));
      const draw = (animate) => {
        if (!M) return;
        const tot = totalsUpTo(st.y).filter((x) => x.v > 0).sort((a, b) => b.v - a.v);
        const dest = DEST[st.sec] || PALESTINE;
        worldMap?.update(originCols().map((g, i) => ({ k: 'o:' + g.o.id, label: tr(g.o.he, g.o.en), from: g.o.ll, to: dest, v: tot.find((t) => t.o.id === g.o.id)?.v || 0, color: PAL[i % PAL.length] })), { animate });
        yearEl.textContent = `${st.y}`;
        const nat = M.rows.filter((r) => r.greg && r.greg <= st.y).reduce((a, r) => a + M.origins.filter((c) => c.o?.id === 'native').reduce((s, c) => s + (M.get(r.label, c.label, st.sec) || 0), 0), 0);
        findEl.innerHTML = C.findings([
          tot.length ? `${tr('עד שנה זו הגיעו', 'By this year')}: ${tot.slice(0, 4).map((t) => `<b>${esc(tr(t.o.he, t.o.en))}</b> ${fmt(t.v)}`).join(' · ')}` : tr('אין הגעות מתועדות עד שנה זו.', 'No arrivals recorded up to this year.'),
          `${tr('ילידי הארץ באותה סדרה (אינם מוצגים כקשתות)', 'Born in the country in the same series (not drawn as arcs)')}: ${fmt(nat)}`]);
        const top = originCols().map((g) => ({ ...g, all: totalsUpTo(M.max).find((t) => t.o.id === g.o.id)?.v || 0 })).sort((a, b) => b.all - a.all).slice(0, 7);
        const keys = top.map((g, i) => ({ key: g.o.id, label: tr(g.o.he, g.o.en), color: PAL[i % PAL.length] })).concat([{ key: 'rest', label: tr('אחר', 'Other'), color: '#cfc9b8' }]);
        const cols = M.rows.filter((r) => r.greg).sort((a, b) => a.greg - b.greg).map((r) => {
          const parts = top.map((g) => ({ key: g.o.id, v: g.cols.reduce((s, c) => s + (M.get(r.label, c, st.sec) || 0), 0) }));
          const all = originCols().reduce((a, g) => a + g.cols.reduce((s, c) => s + (M.get(r.label, c, st.sec) || 0), 0), 0);
          parts.push({ key: 'rest', v: Math.max(0, all - parts.reduce((a, p) => a + p.v, 0)) });
          return { k: 'y:' + r.greg, label: `${r.label} · ${r.greg}`, on: r.greg <= st.y, parts };
        });
        colsEl.innerHTML = C.stackedColumns(cols, keys, { height: 230 }) + note('גובה העמודה: נפשות לפי שנת העלייה העברית (מסומנת בשנה הלועזית שבה היא מתחילה). הספר מדפיס "ערך יחסי" ושנים מוקדמות חלקיות; חוסרים אינם מושלמים.', 'Column height: persons by Hebrew year of arrival (shown by the Gregorian year in which it begins). The book prints relative values and partial early years; gaps are not filled in.');
        ctx.relink();
      };
      const mounted = async () => { await load(); worldMap ??= mountWorldMap(body.querySelector('.mr-map'), { arcs: [] }); draw(false); };
      await mounted();
      const stop = () => { clearInterval(timer); timer = null; btn.textContent = `▶ ${tr('הפעלה', 'Play')}`; };
      stop();
      range.addEventListener('input', () => { st.y = Number(range.value); stop(); draw(true); });
      btn.addEventListener('click', () => {
        if (timer) return stop();
        if (st.y >= st.max) { st.y = st.min; range.value = st.min; }
        btn.textContent = `❚❚ ${tr('השהיה', 'Pause')}`;
        timer = setInterval(() => { st.y += 1; range.value = st.y; draw(true); if (st.y >= st.max) stop(); }, 300);
      });
      const off = wire(body, st, async (name) => { stop(); if (name === 'set') st.y = null; await load(); ctl.innerHTML = chips('set', A.ENTRY_SETS.map((s) => ({ v: s.id, h: s.he, e: s.en })), st.set) + secChips(); draw(true); });
      return { dispose() { stop(); off(); worldMap?.destroy(); }, hover: (k, on) => worldMap?.highlight(k, on), setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ simple facts strip
export function facts(cfg) {
  return {
    ...cfg, kind: 'facts',
    async mount(body) {
      const items = await cfg.items();
      body.innerHTML = C.kpis(items) + (cfg.note ? note(cfg.note[0], cfg.note[1]) : '');
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ the printed historical series (Haifa)
export function seriesView(cfg) {
  return {
    ...cfg, kind: 'series',
    async mount(body, ctx) {
      body.innerHTML = '<div class="vout"></div>';
      const place = DB.byId[cfg.place || 'PL049'], sh = await placeShard(place.id);
      const t = sh.tables.find((q) => q.hist && /בשנים הקודמות/.test(q.t || '') && q.cells.some((c) => c.r === 'נפשות'));
      let html = `<p class="empty">${tr('הסדרה אינה זמינה.', 'The series is not available.')}</p>`;
      if (t) {
        const years = [...new Set(t.cells.map((c) => c.c))], comms = [...new Set(t.cells.map((c) => c.k))].filter((k) => !isTot(k) && k !== 'ס"ה');
        const keys = comms.map((k, i) => ({ key: k, label: k, color: PAL[i % PAL.length] }));
        const idx = new Map(t.cells.map((c) => [`${c.r}|${c.c}|${c.k}`, c.v]));
        const cols = years.map((y) => ({ k: 'y:' + y, label: `${y} · ${A.hebYearNum(y) ? A.gregYear(A.hebYearNum(y)) : ''}`, parts: keys.map((k) => ({ key: k.key, v: idx.get(`נפשות|${y}|${k.key}`) || 0 })) }));
        const tot = years.map((y) => ({ y, v: idx.get(`נפשות|${y}|ס"ה`) })).filter((x) => Number.isFinite(x.v));
        html = `<h4 class="vh">${esc(pn(place))}: ${tr('יהודים בשנים הקודמות, לפי הסדרה שבספר', 'Jews in earlier years, by the printed series')}</h4>${C.stackedColumns(cols, keys, { height: 240 })}${C.findings([tot.length ? tot.map((x) => `${esc(x.y)}: <b>${fmt(x.v)}</b>`).join(' · ') : '', place.ps ? `${tr('במפקד עצמו', 'In the census itself')}: <b>${fmt(place.ps)}</b> ${tr('נפשות', 'persons')}` : ''].filter(Boolean))}${note('שש תצפיות שהספר מביא בסעיף הראשון של פרק העיר (העדות כפי שהודפסו: מערבי, ספרדי, אשכנזי). המרווחים בין השנים אינם שווים.', 'Six observations printed in the first section of the city chapter (communities as printed: Maghrebi, Sephardi, Ashkenazi). The intervals between years are unequal.')}`;
      }
      body.querySelector('.vout').innerHTML = html;
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}
