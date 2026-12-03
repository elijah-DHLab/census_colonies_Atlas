import { addMapExpand } from './map-expand.js?v=4.5';
// The world of differences (v4.0): print against draft. Colour code used everywhere in this wing:
//   teal  = the printed book,   amber = the draft notebooks.
// All numbers come from data/diff/*.json, produced by build/compare_atlases.py from the two databases.
import { getLang } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import { loadDiff } from './data.js?v=4.5';
import { addCoast, attachBases } from './basemaps.js?v=4.5.2';
import { arcPoints, PALESTINE } from './maps.js?v=4.5.2';
const tr = (h, e) => (getLang() === 'he' ? h : e);
export const PC = '#2d6e6a', DC = '#c27a2c', GREY = '#b9b5a5', RED = '#b4432f';
const nz = (v) => (v === null || v === undefined ? 0 : v);
const WING_LINK = (wing, hash) => `?d=${wing}${hash}`;

// ------------------------------------------------------------------ small chart helpers
const svg = (w, h, inner, label) => `<svg class="chart dfc" viewBox="0 0 ${w} ${h}" width="100%" role="img" aria-label="${esc(label)}">${inner}</svg>`;
const bar2 = (rows, o = {}) => {                      // two bars per row: print (teal) and draft (amber)
  const W = 680, rh = o.rh || 34, xl = 200, xr = 640, max = Math.max(...rows.flatMap((r) => [nz(r.p), nz(r.d)]), 1), X = (v) => (v / max) * (xr - xl);
  let s = '';
  rows.forEach((r, i) => {
    const y = i * rh;
    s += `<text x="${xl - 8}" y="${y + rh / 2 + 4}" text-anchor="end" class="c-lab">${esc(r.l)}</text>`;
    s += `<rect x="${xl}" y="${y + 4}" width="${Math.max(1, X(nz(r.p)))}" height="${rh / 2 - 5}" fill="${PC}"><title>${esc(tr('דפוס', 'print'))}: ${fmt(nz(r.p))}</title></rect><text x="${xl + X(nz(r.p)) + 5}" y="${y + rh / 2 - 2}" class="c-val">${fmt(nz(r.p))}</text>`;
    s += `<rect x="${xl}" y="${y + rh / 2 + 1}" width="${Math.max(1, X(nz(r.d)))}" height="${rh / 2 - 5}" fill="${DC}"><title>${esc(tr('טיוטה', 'draft'))}: ${fmt(nz(r.d))}</title></rect><text x="${xl + X(nz(r.d)) + 5}" y="${y + rh - 5}" class="c-val">${fmt(nz(r.d))}</text>`;
  });
  return svg(W, rows.length * rh + 6, s, o.label || '');
};
const key = (items) => `<div class="legend dfl">${items.map(([c, t]) => `<span><i style="background:${c}"></i>${esc(t)}</span>`).join('')}</div>`;
const KEY_PD = () => key([[PC, tr('הספר המודפס', 'the printed book')], [DC, tr('מחברות הטיוטה', 'the draft notebooks')]]);
const pill = (n, t, c) => `<div class="dfk"><b style="color:${c}">${n}</b><span>${esc(t)}</span></div>`;
const placeLink = (p) => `<a href="${WING_LINK(p.p ? 'printed' : 'draft', '#/place/' + p.id)}">${esc(p.n)}</a>`;
const ctrl = () => ({ dispose() {}, hover() {}, setSelected() {} });

// ------------------------------------------------------------------ map with half-circle marks (print | draft)
export function mark(p, r) {
  const L = !!p.p, R = !!p.d, st = p.st, ring = st === 'exiles' || st === 'diff' ? `<circle cx="${r}" cy="${r}" r="${r - 0.6}" fill="none" stroke="${RED}" stroke-width="2"/>` : st === 'merged_in_print' ? `<circle cx="${r}" cy="${r}" r="${r - 0.6}" fill="none" stroke="#5b4a8a" stroke-width="2"/>` : '';
  const half = (side, on, c) => `<path d="M${r} 0 A${r} ${r} 0 0 ${side} ${r} ${2 * r}Z" fill="${on ? c : '#fff'}" ${on ? '' : `stroke="${c}" stroke-dasharray="2 2"`} fill-opacity="${on ? 0.9 : 0.5}"/>`;
  return `<svg width="${2 * r}" height="${2 * r}" viewBox="0 0 ${2 * r} ${2 * r}">${half(0, L, PC)}${half(1, R, DC)}<line x1="${r}" y1="0" x2="${r}" y2="${2 * r}" stroke="#fff" stroke-width="1"/>${ring}</svg>`;
}
export function mountDiffMap(host, places, o = {}) {
  if (typeof L === 'undefined') return { update() {}, destroy() {}, map: null };
  const map = L.map(host, { scrollWheelZoom: true, wheelPxPerZoomLevel: 100, zoomSnap: 0.5, zoomDelta: 0.5, dragging: true }).setView([32.1, 35.1], 8);
  host.__map = map; addMapExpand(map); addCoast(map);
  const dispose = attachBases(map, { position: 'topright' });
  let layer = L.layerGroup().addTo(map), shown = [];
  const draw = (rows) => {
    layer.clearLayers(); shown = rows;
    rows.filter((p) => p.ll).forEach((p) => {
      const size = Math.max(p.p?.ps ?? 0, p.d?.ps ?? 0), r = Math.round(8 + 20 * Math.sqrt(size / 26605));
      const m = L.marker(p.ll, { icon: L.divIcon({ className: 'dm-icon', html: mark(p, r), iconSize: [2 * r, 2 * r], iconAnchor: [r, r] }), keyboard: true, title: p.n }).addTo(layer);
      m.bindTooltip(`${esc(p.n)}`, { direction: 'top' });
      m.bindPopup(o.popup(p), { maxWidth: 320 });
      m.on('mouseover', () => o.onHover?.('q:' + p.id)); m.on('mouseout', () => o.onHover?.(null));
    });
  };
  draw(places);
  requestAnimationFrame(() => requestAnimationFrame(() => { map.invalidateSize(); const c = places.filter((p) => p.ll).map((p) => p.ll); if (c.length) map.fitBounds(c, { padding: [30, 30], maxZoom: 10, animate: false }); }));
  return { map, update(rows) { draw(rows); }, destroy() { dispose(); map.remove(); } };
}
const STATUS = () => ({ same: [tr('זהה', 'identical'), '#4f8a5b'], exiles: [tr('נבדל בגולי יפו', 'differs by the Jaffa exiles'), RED], merged_in_print: [tr('איחוד בדפוס', 'merged in the print'), '#5b4a8a'], diff: [tr('נבדל', 'differs'), RED], print_only: [tr('רק בדפוס', 'print only'), PC], draft_only: [tr('רק בטיוטה', 'draft only'), DC], none: [tr('אין גודל', 'no size'), GREY] });

// ================================================================== OVERVIEW
export function overviewNumbers() {
  return { kind: 'dOverview', async mount(body) {
    const [ov, ag, kn, dims] = await Promise.all([loadDiff('overview.json'), loadDiff('agree.json'), loadDiff('knowledge.json'), loadDiff('dims.json')]);
    const rows = [
      { l: tr('מקומות עם גודל', 'Places with a size'), p: ov.places.both + ov.places.print_only, d: ov.places.both + ov.places.draft_only },
      { l: tr('תאי נתונים (אלפים)', 'Data cells (thousands)'), p: Math.round(ov.obs.p / 1000), d: Math.round(ov.obs.d / 1000) },
      { l: tr('טבלאות', 'Tables'), p: kn.counts.p.tables, d: kn.counts.d.tables },
      { l: tr('ממדים (משפחות טבלאות)', 'Dimensions (table families)'), p: ov.dims.p.length, d: ov.dims.d.length },
      { l: tr('אוכלוסיות', 'Populations'), p: ov.pops.p.length, d: ov.pops.d.length },
      { l: tr('ישויות מזוהות', 'Identified entities'), p: ov.cats.p, d: ov.cats.d },
      { l: tr('יחידות (פרקים, ערים)', 'Units (chapters, cities)'), p: ov.units.p.length, d: ov.units.d.length },
      { l: tr('תיקונים', 'Corrections'), p: kn.counts.p.corrections, d: kn.counts.d.corrections }];
    body.innerHTML = `<div class="dfks">${pill(ov.places.both, tr('מקומות בשני האטלסים', 'places in both'), '#4f8a5b')}${pill(ov.places.print_only, tr('רק בדפוס', 'print only'), PC)}${pill(ov.places.draft_only + 1, tr('רק בטיוטה (קטגוריה מאוחדת ושכונה)', 'draft only (a combined category and a neighbourhood)'), DC)}${pill(fmt(ag.tot.equal), tr('תאים זהים בדיוק', 'cells identical'), '#4f8a5b')}${pill(fmt(ag.n_diffs), tr('תאים שונים', 'cells that differ'), RED)}</div>${KEY_PD()}${bar2(rows, { label: tr('היקף שני האטלסים', 'Scale of the two atlases') })}`;
    return ctrl();
  } };
}
export function presenceMap() {
  return { kind: 'dMap', async mount(body, ctx) {
    const places = await loadDiff('places.json'), ST = STATUS(), st = { f: 'all' };
    body.innerHTML = `<div class="vctl"></div><div class="dmap" role="application" aria-label="${esc(tr('מפת המקומות בשני האטלסים', 'Map of places in the two atlases'))}"></div><div class="legend dfl dfm"></div>`;
    const sel = (f) => places.filter((p) => p.ll && (f === 'all' || (f === 'both' && p.p && p.d) || (f === 'print' && p.p && !p.d) || (f === 'draft' && p.d && !p.p) || (f === 'diff' && ['exiles', 'diff', 'merged_in_print'].includes(p.st))));
    const popup = (p) => { const s = ST[p.st]; return `<div class="place-peek"><p class="eyebrow" style="color:${s[1]}">${esc(s[0])}</p><h3>${esc(p.n)}</h3><table class="dpk"><tr><th></th><th style="color:${PC}">${tr('דפוס', 'print')}</th><th style="color:${DC}">${tr('טיוטה', 'draft')}</th></tr><tr><td>${tr('נפשות', 'persons')}</td><td>${p.p ? fmt(p.p.ps) : '·'}</td><td>${p.d ? fmt(p.d.ps) : '·'}</td></tr><tr><td>${tr('בתי אב', 'households')}</td><td>${p.p ? fmt(p.p.hh) : '·'}</td><td>${p.d ? fmt(p.d.hh) : '·'}</td></tr><tr><td>${tr('תאים', 'cells')}</td><td>${fmt(p.op)}</td><td>${fmt(p.od)}</td></tr></table>${p.ex ? `<p class="small">${tr('גולי יפו בטיוטה', 'Jaffa exiles in the draft')}: <b>${fmt(p.ex.ps)}</b></p>` : ''}<a href="${WING_LINK('printed', '#/place/' + p.id)}">${tr('תיק המקום בדפוס', 'record in the print')}</a>${p.d ? ` · <a href="${WING_LINK('draft', '#/place/' + p.id)}">${tr('תיק המקום בטיוטה', 'record in the draft')}</a>` : ''}</div>`; };
    const draw = () => {
      body.querySelector('.vctl').innerHTML = `<div class="chips" role="radiogroup">${[['all', tr('כל המקומות', 'All places')], ['both', tr('בשני האטלסים', 'In both')], ['diff', tr('נבדלים', 'Differing')], ['print', tr('רק בדפוס', 'Print only')], ['draft', tr('רק בטיוטה', 'Draft only')]].map(([v, t]) => `<button type="button" role="radio" data-f="${v}" aria-checked="${st.f === v}">${esc(t)}</button>`).join('')}</div>`;
      body.querySelector('.dfm').innerHTML = `<span><svg width="22" height="12">${[0, 1].map((i) => `<rect x="${i * 11}" width="11" height="12" fill="${i ? DC : PC}"/>`).join('')}</svg>${tr('חצי שמאל: דפוס, חצי ימין: טיוטה. חצי ריק: אין שם נתונים', 'Left half: print, right half: draft. An empty half: no data there')}</span><span><i class="ringk" style="border-color:${RED}"></i>${tr('טבעת אדומה: ההפרש בגולי יפו', 'red ring: the difference is the Jaffa exiles')}</span><span><i class="ringk" style="border-color:#5b4a8a"></i>${tr('סגול: איחוד בדפוס', 'purple: merged in the print')}</span><span>${tr('גודל: נפשות (הגדול משני האטלסים)', 'size: persons (the larger of the two atlases)')}</span>`;
    };
    draw(); const m = mountDiffMap(body.querySelector('.dmap'), sel('all'), { popup, onHover: (k) => ctx.hoverFrom?.(k) });
    const onClick = (e) => { const b = e.target.closest('[data-f]'); if (!b) return; st.f = b.dataset.f; draw(); m.update(sel(st.f)); };
    body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('click', onClick); m.destroy(); }, hover() {}, setSelected() {} };
  } };
}

// ================================================================== INVENTORY
export function groupCoverage() {
  return { kind: 'dGroups', async mount(body) {
    const places = await loadDiff('places.json'), order = ['עיר', 'יהודה', 'מושבות שומרון', 'מושבות הגליל התחתון', 'מושבות הגליל העליון', 'שכונה בירושלים', 'שכונה ביפו', 'קטגוריה מאוחדת'];
    const names = { 'עיר': ['ערים', 'Cities'], 'יהודה': ['מושבות יהודה', 'Judea colonies'], 'מושבות שומרון': ['מושבות שומרון', 'Samaria colonies'], 'מושבות הגליל התחתון': ['הגליל התחתון', 'Lower Galilee'], 'מושבות הגליל העליון': ['הגליל העליון', 'Upper Galilee'], 'שכונה בירושלים': ['שכונות ירושלים', 'Jerusalem neighbourhoods'], 'שכונה ביפו': ['שכונות יפו', 'Jaffa neighbourhoods'], 'קטגוריה מאוחדת': ['קטגוריה מאוחדת', 'Combined category'] };
    const rows = order.map((g) => { const ps = places.filter((p) => p.g === g && (p.p || p.d)); return { g, n: ps.length, both: ps.filter((p) => p.p && p.d).length, po: ps.filter((p) => p.p && !p.d).length, dd: ps.filter((p) => p.d && !p.p).length }; }).filter((r) => r.n);
    const W = 680, rh = 34, xl = 190, xr = 640, max = Math.max(...rows.map((r) => r.n));
    let s = '';
    rows.forEach((r, i) => { const y = i * rh, X = (v) => (v / max) * (xr - xl); let x = xl;
      s += `<text x="${xl - 8}" y="${y + 21}" text-anchor="end" class="c-lab">${esc(tr(...names[r.g]))}</text>`;
      [[r.po, PC, tr('רק בדפוס', 'print only')], [r.both, 'url(#dg)', tr('בשניהם', 'both')], [r.dd, DC, tr('רק בטיוטה', 'draft only')]].forEach(([v, c, t]) => { if (!v) return; s += `<rect x="${x}" y="${y + 6}" width="${X(v)}" height="${rh - 12}" fill="${c}"><title>${esc(t)}: ${v}</title></rect>${X(v) > 22 ? `<text x="${x + X(v) / 2}" y="${y + 21}" text-anchor="middle" style="fill:#fff;font-size:11px">${v}</text>` : ''}`; x += X(v); }); });
    body.innerHTML = KEY_PD() + svg(W, rows.length * rh + 4, `<defs><linearGradient id="dg" x1="0" x2="1"><stop offset="50%" stop-color="${PC}"/><stop offset="50%" stop-color="${DC}"/></linearGradient></defs>${s}`, tr('כיסוי לפי קבוצות מקומות', 'Coverage by group of places'));
    return ctrl();
  } };
}
export function nameTable() {
  return { kind: 'dNames', async mount(body) {
    const places = await loadDiff('places.json');
    const rows = places.filter((p) => p.np.length && p.nd.length && p.t === 'colony');
    const clean = (a) => a.filter((x) => x.length > 2 && !/^\d+$/.test(x.trim()));
    const diff = rows.filter((p) => !clean(p.np).some((x) => clean(p.nd).includes(x)));
    body.innerHTML = `<p class="small">${tr(`מושבות שיש להן עמוד בשני המקורות: ${rows.length}. בטבלה: אלה שבהן אין שם בעל כתיב זהה.`, `Colonies with a page in both sources: ${rows.length}. Shown: those with no identically spelled name.`)}</p><table class="data dfn"><thead><tr><th>${tr('מקום (שם האטלס)', 'Place (atlas name)')}</th><th style="color:${PC}">${tr('בדפוס', 'In the print')}</th><th style="color:${DC}">${tr('בטיוטה', 'In the draft')}</th></tr></thead><tbody>${diff.map((p) => `<tr><td>${esc(p.n)}</td><td>${esc(clean(p.np).join(' · '))}</td><td>${esc(clean(p.nd).join(' · '))}</td></tr>`).join('')}</tbody></table>`;
    return ctrl();
  } };
}
export function dimsMatrix() {
  return { kind: 'dDims', async mount(body) {
    const dims = await loadDiff('dims.json'), ov = await loadDiff('overview.json');
    const rows = dims.map((d) => ({ l: `${d.k} · ${d.he_p || d.he_d}${d.he_p && d.he_d && d.he_p !== d.he_d ? ' / ' + d.he_d : ''}`, p: d.p.obs, d: d.d.obs, k: d.k }));
    const pops = [...new Set([...ov.pops.p, ...ov.pops.d])];
    const PN = { general: ['כללי', 'General'], workers: ['פועלים', 'Workers'], yemenites: ['תימנים', 'Yemenites'], jaffa_exiles: ['גולי יפו', 'Jaffa exiles'], jaffa_returned_exiles: ['שבי הגולה', 'Returned exiles'], jerusalem_wanderers: ['נודדי ירושלים', 'Jerusalem wanderers'], general_excl_exiles: ['כללי בלי הגולים', 'General w/o exiles'], general_excl_exiles_wanderers: ['כללי בלי גולים ונודדים', 'General w/o exiles and wanderers'], tel_aviv_5675: ['תל-אביב תרע"ה', 'Tel Aviv 1915'], vaad_mekhalkel_5676: ['ועד המכלכלת תרע"ו', 'Provisions Committee 1916'], general_incl_jaffa_exiles: ['כללי כולל גולי יפו', 'General incl. Jaffa exiles'] };
    body.innerHTML = `${KEY_PD()}<h4 class="vh">${tr('תאים בכל ממד (משפחת טבלאות)', 'Cells in every table family')}</h4>${bar2(rows.map((r) => ({ ...r, p: r.p, d: r.d })), { label: tr('תאים בכל ממד', 'Cells per dimension') })}<p class="small dfr">${tr('שימו לב: האות R משמשת בדפוס לטבלאות ירושלים, ובטיוטה לגולי יפו לפי מושבה: אותו קוד, שני דברים שונים.', 'Note: the letter R is a Jerusalem table in the print and the Jaffa exiles by colony in the draft: one code, two different things.')}</p><h4 class="vh">${tr('אוכלוסיות', 'Populations')}</h4><div class="dpops">${pops.map((p) => { const a = ov.pops.p.includes(p), b = ov.pops.d.includes(p); return `<span class="dpop ${a && b ? 'both' : a ? 'p' : 'd'}"><i></i>${esc(tr(...(PN[p] || [p, p])))}</span>`; }).join('')}</div>`;
    return ctrl();
  } };
}
export function categoryLadder() {
  return { kind: 'dCats', async mount(body) {
    const dims = (await loadDiff('dims.json')).filter((d) => 'ABCDEFGHIJ'.includes(d.k)), st = { k: 'J' };
    const draw = () => {
      const d = dims.find((x) => x.k === st.k), cats = d.cats;
      const col = (c) => (c.lp && c.ld ? (c.same ? '#4f8a5b' : '#c58b2a') : c.lp ? PC : DC);
      body.innerHTML = `<div class="chips" role="radiogroup" aria-label="${esc(tr('ממד', 'Dimension'))}">${dims.map((x) => `<button type="button" role="radio" data-k="${x.k}" aria-checked="${x.k === st.k}">${x.k} · ${esc(x.he)}</button>`).join('')}</div>
      <p class="small">${d.shared} ${tr('קטגוריות משותפות', 'shared categories')}, ${d.renamed} ${tr('בניסוח שונה', 'worded differently')}, ${d.only_p} ${tr('רק בדפוס', 'print only')}, ${d.only_d} ${tr('רק בטיוטה', 'draft only')}.</p>
      <div class="dladder"><div class="dl-h" style="color:${PC}">${tr('בדפוס', 'In the print')}</div><div></div><div class="dl-h" style="color:${DC}">${tr('בטיוטה', 'In the draft')}</div>${cats.map((c) => `<div class="dl-c p ${c.lp ? '' : 'none'}">${c.lp ? esc(c.lp) : '·'}</div><div class="dl-m"><i style="background:${col(c)}" title="${esc(c.lp && c.ld ? (c.same ? tr('אותו שם', 'same name') : tr('אותה ישות, ניסוח שונה', 'same entity, different wording')) : c.lp ? tr('רק בדפוס', 'print only') : tr('רק בטיוטה', 'draft only'))}"></i></div><div class="dl-c d ${c.ld ? '' : 'none'}">${c.ld ? esc(c.ld) : '·'}</div>`).join('')}</div>
      ${key([['#4f8a5b', tr('אותה ישות, אותו שם', 'same entity, same name')], ['#c58b2a', tr('אותה ישות, ניסוח שונה', 'same entity, different wording')], [PC, tr('רק בדפוס', 'print only')], [DC, tr('רק בטיוטה', 'draft only')]])}`;
    };
    draw();
    const onClick = (e) => { const b = e.target.closest('[data-k]'); if (!b || !b.closest('.chips')) return; st.k = b.dataset.k; draw(); };
    body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('click', onClick); }, hover() {}, setSelected() {} };
  } };
}

// ================================================================== THE NUMBERS
const CLS = () => [['equal', tr('זהים', 'identical'), '#4f8a5b'], ['exiles_included', tr('נבדלים: גולי יפו בטבלת הפרק', 'differ: exiles in the chapter table'), RED], ['diff', tr('נבדלים', 'differ'), '#d4733a'], ['cat_only_draft', tr('קטגוריה או טווח רק בטיוטה', 'category or range in the draft only'), DC], ['cell_missing', tr('אין תא מקביל בדפוס', 'no matching cell in the print'), '#d8b98c'], ['printed_only', tr('תאים רק בדפוס', 'cells in the print only'), '#7fa9a4'], ['pop_only_draft', tr('אוכלוסייה רק בטיוטה', 'population in the draft only'), '#a67c52']];
export function agreementByDim() {
  return { kind: 'dAgree', async mount(body) {
    const ag = await loadDiff('agree.json'), dims = await loadDiff('dims.json'), cl = CLS();
    const rows = 'ABCDEFGHIJ'.split('').map((k) => ({ k, v: ag.bydim[k] || {}, he: dims.find((d) => d.k === k)?.he || k }));
    const W = 680, rh = 30, xl = 200, xr = 660; let s = '';
    rows.forEach((r, i) => { const tot = cl.reduce((a, [c]) => a + (r.v[c] || 0), 0) || 1; let x = xl; const y = i * rh;
      s += `<text x="${xl - 8}" y="${y + 19}" text-anchor="end" class="c-lab">${r.k} · ${esc(r.he)}</text>`;
      cl.forEach(([c, t, col]) => { const v = r.v[c] || 0; if (!v) return; const w = (v / tot) * (xr - xl); s += `<rect x="${x}" y="${y + 4}" width="${w}" height="${rh - 8}" fill="${col}"><title>${esc(t)}: ${fmt(v)} (${(100 * v / tot).toFixed(0)}%)</title></rect>`; x += w; }); });
    body.innerHTML = key(cl.map(([, t, c]) => [c, t])) + svg(W, rows.length * rh + 4, s, tr('הסכמה לפי ממד', 'Agreement by dimension'));
    return ctrl();
  } };
}
export function placeDimGrid() {
  return { kind: 'dGrid', async mount(body, ctx) {
    const [ag, places] = await Promise.all([loadDiff('agree.json'), loadDiff('places.json')]);
    const byId = Object.fromEntries(places.map((p) => [p.id, p])), dims = 'ABCDEFGHIJ'.split(''), ids = Object.keys(ag.grid).filter((id) => byId[id]).sort((a, b) => (ag.byplace[b].equal + ag.byplace[b].diff) - (ag.byplace[a].equal + ag.byplace[a].diff));
    const colr = (v) => { const e = v[0], d = v[1] + v[2]; if (e + d === 0) return '#efeadf'; const t = e / (e + d); return `rgb(${Math.round(196 - 140 * t)},${Math.round(90 + 90 * t)},${Math.round(70 + 20 * t)})`; };
    const cw = 40, rh = 22, xl = 180; let s = '';
    dims.forEach((d, j) => { s += `<text x="${xl + j * cw + cw / 2}" y="14" text-anchor="middle" class="c-lab">${d}</text>`; });
    ids.forEach((id, i) => { const y = 24 + i * rh, g = ag.grid[id];
      s += `<text x="${xl - 8}" y="${y + 15}" text-anchor="end" class="c-lab" data-k="q:${id}">${esc(byId[id].n)}</text>`;
      dims.forEach((d, j) => { const v = g[d] || [0, 0, 0, 0, 0], e = v[0], df = v[1] + v[2]; s += `<rect class="dcell" data-pl="${id}" data-dim="${d}" x="${xl + j * cw + 1}" y="${y}" width="${cw - 2}" height="${rh - 2}" rx="3" fill="${colr(v)}"><title>${esc(byId[id].n)} · ${d}: ${tr('זהים', 'identical')} ${e}, ${tr('נבדלים', 'differ')} ${df}, ${tr('בלי מקביל', 'no counterpart')} ${v[3]}, ${tr('רק בדפוס', 'print only')} ${v[4]}</title></rect><text x="${xl + j * cw + cw / 2}" y="${y + 14}" text-anchor="middle" style="font-size:10px;fill:#fff;pointer-events:none">${e + df ? Math.round(100 * e / (e + df)) : ''}</text>`; }); });
    body.innerHTML = `<div class="legend dfl"><span><i style="background:rgb(56,180,90)"></i>${tr('כל התאים זהים', 'all cells identical')}</span><span><i style="background:rgb(196,90,70)"></i>${tr('רובם שונים', 'mostly different')}</span><span><i style="background:#efeadf"></i>${tr('אין תאים להשוואה', 'nothing to compare')}</span><span>${tr('המספר: אחוז זהים מבין התאים ברי ההשוואה. לחיצה על תא: רשימת ההבדלים', 'The number: % identical among comparable cells. Click a cell for its differences')}</span></div>${svg(xl + dims.length * cw + 10, ids.length * rh + 30, s, tr('מקום × ממד', 'Place × dimension'))}<div class="dcellist" aria-live="polite"></div>`;
    const onClick = (e) => { const c = e.target.closest('.dcell'); if (!c) return; const rows = ag.diffs.filter((x) => x.pl === c.dataset.pl && x.dim === c.dataset.dim).slice(0, 14);
      body.querySelector('.dcellist').innerHTML = `<h4 class="vh">${esc(byId[c.dataset.pl].n)} · ${c.dataset.dim}</h4>` + (rows.length ? `<table class="data"><thead><tr><th>${tr('קטגוריה', 'Category')}</th><th>${tr('עמודה', 'Column')}</th><th style="color:${PC}">${tr('דפוס', 'Print')}</th><th style="color:${DC}">${tr('טיוטה', 'Draft')}</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(x.cat)}</td><td>${esc(x.col)}</td><td>${fmt(x.pv)}</td><td>${fmt(x.dv)}</td></tr>`).join('')}</tbody></table>` : `<p class="small">${tr('אין הפרשים ברשימת 400 הגדולים לתא זה.', 'No differences in the list of the 400 largest for this cell.')}</p>`); };
    body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('click', onClick); }, hover() {}, setSelected() {} };
  } };
}
export function sizeGaps() {
  return { kind: 'dGaps', async mount(body, ctx) {
    const places = (await loadDiff('places.json')).filter((p) => p.p && p.d && p.t !== 'neighborhood' || (p.p && p.d && p.g === 'שכונה ביפו'));
    const rows = places.map((p) => ({ ...p, gap: p.d.ps - p.p.ps })).sort((a, b) => b.gap - a.gap), ST = STATUS();
    const W = 680, rh = 24, xl = 150, xr = 560, max = Math.log10(Math.max(...rows.flatMap((r) => [r.p.ps, r.d.ps])) + 1), X = (v) => xl + (Math.log10(v + 1) / max) * (xr - xl);
    let s = '';
    [10, 100, 1000].forEach((v) => { s += `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="${rows.length * rh}" class="c-grid"/><text x="${X(v)}" y="${rows.length * rh + 14}" text-anchor="middle" class="c-val">${fmt(v)}</text>`; });
    rows.forEach((r, i) => { const y = i * rh + rh / 2, c = (ST[r.st] || ST.none)[1];
      s += `<text x="${xl - 8}" y="${y + 4}" text-anchor="end" class="c-lab" data-k="q:${r.id}">${esc(r.n)}</text><line x1="${X(r.p.ps)}" x2="${X(r.d.ps)}" y1="${y}" y2="${y}" stroke="${c}" stroke-width="3"/><circle cx="${X(r.p.ps)}" cy="${y}" r="5" fill="${PC}"><title>${esc(r.n)}: ${tr('דפוס', 'print')} ${fmt(r.p.ps)}</title></circle><circle cx="${X(r.d.ps)}" cy="${y}" r="5" fill="${DC}"><title>${esc(r.n)}: ${tr('טיוטה', 'draft')} ${fmt(r.d.ps)}</title></circle>`;
      if (r.gap) s += `<text x="${xr + 14}" y="${y + 4}" class="c-val" style="fill:${c}">${r.gap > 0 ? '+' : '−'}${fmt(Math.abs(r.gap))}${r.ex ? ' ' + tr('גולים', 'exiles') : r.st === 'merged_in_print' ? ' ' + tr('איחוד', 'merge') : ''}</text>`; });
    body.innerHTML = key([[PC, tr('נפשות בדפוס', 'persons in the print')], [DC, tr('נפשות בטיוטה', 'persons in the draft')], [RED, tr('ההפרש הוא גולי יפו', 'the gap is the Jaffa exiles')], ['#5b4a8a', tr('איחוד בדפוס', 'merged in the print')], ['#4f8a5b', tr('זהה', 'identical')]]) + svg(W, rows.length * rh + 20, s, tr('גודל המקומות בשני האטלסים', 'Size of the places in the two atlases')) + `<p class="small">${tr('סולם לוגריתמי. הקו מחבר את הערך בדפוס לערך בטיוטה.', 'Logarithmic scale. The line joins the print value to the draft value.')}</p>`;
    return ctrl();
  } };
}
export function reasonsAndIdentity() {
  return { kind: 'dReasons', async mount(body) {
    const ag = await loadDiff('agree.json'), id = ag.identity, T = (id.general_minus_exiles || 0) + (id.general_minus_exiles_minus_wanderers || 0) + (id.draft_excluding_population || 0) + (id.no_identity || 0);
    const parts = [['general_minus_exiles', tr('הערך המודפס = כללי בטיוטה פחות הגולים', 'printed = draft general minus the exiles'), '#4f8a5b'], ['general_minus_exiles_minus_wanderers', tr('... ופחות הנודדים', '... and minus the wanderers'), '#7fb07f'], ['draft_excluding_population', tr('הערך המודפס = אוכלוסיית "בלי גולים" של הטיוטה', 'printed = the draft\'s "without exiles" population'), '#7fa9a4'], ['no_identity', tr('אין זהות: הפער פתוח', 'no identity: the gap is open'), RED]];
    let x = 0; const W = 680, bw = 640;
    const bar = parts.map(([k, t, c]) => { const v = id[k] || 0, w = (v / T) * bw, r = `<rect x="${x}" y="8" width="${w}" height="34" fill="${c}"><title>${esc(t)}: ${v}</title></rect>${w > 28 ? `<text x="${x + w / 2}" y="30" text-anchor="middle" style="fill:#fff;font-size:12px">${v}</text>` : ''}`; x += w; return r; }).join('');
    const nx = ag.no_exile, e = nx.equal || 0, d = nx.diff || 0;
    body.innerHTML = `<h4 class="vh">${tr('האם הדפוס הוריד את הגולים? (תאי עמוד מושבה במושבות עם גולים)', 'Did the print take the exiles out? (colony-page cells in colonies with exiles)')}</h4>${key(parts.map(([, t, c]) => [c, t]))}${svg(W, 54, bar, tr('זהות הדפוס מול הטיוטה', 'Identity between print and draft'))}<h4 class="vh">${tr('המדד המחמיר: מושבות בלי גולים', 'The strict check: colonies without exiles')}</h4>${svg(W, 54, `<rect x="0" y="8" width="${(e / (e + d)) * bw}" height="34" fill="#4f8a5b"><title>${e}</title></rect><rect x="${(e / (e + d)) * bw}" y="8" width="${(d / (e + d)) * bw}" height="34" fill="${RED}"><title>${d}</title></rect><text x="${(e / (e + d)) * bw / 2}" y="30" text-anchor="middle" style="fill:#fff;font-size:12px">${e} ${tr('זהים', 'identical')} (${(100 * e / (e + d)).toFixed(1)}%)</text>`, tr('מושבות בלי גולים', 'Colonies without exiles'))}<p class="small">${tr('הר טוב, מוצא, נחלת יהודה וכפר אוריה.', 'Har Tov, Moza, Nahalat Yehuda and Kfar Uriah.')}</p>`;
    return ctrl();
  } };
}
export function diffCellsTable() {
  return { kind: 'dCells', async mount(body) {
    const [ag, places, dims] = await Promise.all([loadDiff('agree.json'), loadDiff('places.json'), loadDiff('dims.json')]);
    const byId = Object.fromEntries(places.map((p) => [p.id, p])), st = { dim: '', pl: '' };
    const draw = () => {
      const rows = ag.diffs.filter((x) => (!st.dim || x.dim === st.dim) && (!st.pl || x.pl === st.pl)).slice(0, 60);
      body.innerHTML = `<div class="vctl"><label class="sel">${tr('ממד', 'Dimension')} <select data-s="dim"><option value="">${tr('הכול', 'All')}</option>${'ABCDEFGHIJ'.split('').map((k) => `<option value="${k}"${st.dim === k ? ' selected' : ''}>${k} · ${esc(dims.find((d) => d.k === k).he)}</option>`).join('')}</select></label><label class="sel">${tr('מקום', 'Place')} <select data-s="pl"><option value="">${tr('הכול', 'All')}</option>${[...new Set(ag.diffs.map((x) => x.pl))].filter((i) => byId[i]).map((i) => `<option value="${i}"${st.pl === i ? ' selected' : ''}>${esc(byId[i].n)}</option>`).join('')}</select></label></div><p class="small">${tr(`${fmt(ag.n_diffs)} תאים נבדלים; מוצגים 60 הגדולים לפי ההפרש מתוך 400 שנשמרו.`, `${fmt(ag.n_diffs)} cells differ; the 60 largest by difference are shown, out of 400 kept.`)}</p><table class="data dfn"><thead><tr><th>${tr('מקום', 'Place')}</th><th>${tr('ממד', 'Dim.')}</th><th>${tr('קטגוריה', 'Category')}</th><th>${tr('עמודה', 'Column')}</th><th style="color:${PC}">${tr('דפוס', 'Print')}</th><th style="color:${DC}">${tr('טיוטה', 'Draft')}</th><th>${tr('הפרש', 'Diff.')}</th></tr></thead><tbody>${rows.map((x) => `<tr><td>${esc(byId[x.pl]?.n || x.pl)}</td><td>${x.dim}</td><td>${esc(x.cat)}</td><td>${esc(x.col)}</td><td>${fmt(x.pv)}</td><td>${fmt(x.dv)}</td><td>${fmt((x.dv || 0) - (x.pv || 0))}</td></tr>`).join('')}</tbody></table>`;
    };
    draw();
    const onChange = (e) => { const s = e.target.closest('[data-s]'); if (!s) return; st[s.dataset.s] = s.value; draw(); };
    body.addEventListener('change', onChange);
    return { dispose() { body.removeEventListener?.('change', onChange); }, hover() {}, setSelected() {} };
  } };
}

// ================================================================== JAFFA EXILES
export function exilesMap(o = {}) {
  return { kind: 'dExMap', async mount(body, ctx) {
    const ex = await loadDiff('exiles.json');
    body.innerHTML = `<div class="dmap" role="application" aria-label="${esc(tr('גולי יפו במושבות', 'Jaffa exiles in the colonies'))}"></div><div class="legend dfl"><span><i style="background:${DC}"></i>${tr('קשת: גולים מיפו למושבה, עובי לפי מספרם', 'arc: exiles from Jaffa to a colony, width by number')}</span><span><i class="ringk" style="border-color:${PC}"></i>${o.draft ? tr('טבעת: תושבי המושבה בלי הגולים', 'ring: the colony’s residents without the exiles') : tr('טבעת: תושבי המושבה לפי הדפוס', 'ring: the colony’s residents according to the print')}</span></div>`;
    if (typeof L === 'undefined') return ctrl();
    const host = body.querySelector('.dmap'), map = L.map(host, { scrollWheelZoom: true, wheelPxPerZoomLevel: 100, zoomSnap: 0.5, zoomDelta: 0.5, dragging: true }).setView([32.05, 34.9], 10); host.__map = map; addMapExpand(map); addCoast(map); const dispose = attachBases(map, { position: 'topright' });
    const jaffa = ex.jaffa?.ll || [32.05, 34.75], max = Math.max(...ex.by_colony.map((c) => c.ps));
    ex.by_colony.filter((c) => c.ll).forEach((c) => {
      const w = 1.5 + 12 * Math.sqrt(c.ps / max), rr = 5 + 22 * Math.sqrt(c.pps / 3008);
      const line = L.polyline(arcPoints(jaffa, c.ll, 0.18), { color: DC, weight: w, opacity: 0.55, lineCap: 'round' }).addTo(map).bindTooltip(`${esc(c.n)}: ${fmt(c.ps)} ${tr('גולים', 'exiles')}`, { sticky: true });
      const ring = L.circleMarker(c.ll, { radius: rr, color: PC, weight: 2, fillColor: PC, fillOpacity: 0.12 }).addTo(map).bindPopup(`<div class="place-peek"><h3>${esc(c.n)}</h3><table class="dpk"><tr><td>${o.draft ? tr('תושבים בלי הגולים', 'residents without the exiles') : tr('תושבים בדפוס', 'residents in the print')}</td><td>${fmt(c.pps)}</td></tr><tr><td>${tr('גולי יפו בטיוטה', 'Jaffa exiles in the draft')}</td><td><b>${fmt(c.ps)}</b></td></tr><tr><td>${tr('סך הכול בטיוטה', 'draft total')}</td><td>${fmt(c.dps)}</td></tr><tr><td>${tr('חלק הגולים', 'exiles’ share')}</td><td>${c.share}%</td></tr></table></div>`);
      ring.on('mouseover', () => ctx.hoverFrom?.('q:' + c.id)); ring.on('mouseout', () => ctx.hoverFrom?.(null)); line.on('mouseover', () => ctx.hoverFrom?.('q:' + c.id));
    });
    L.circleMarker(jaffa, { radius: 9, color: '#fff', weight: 2, fillColor: DC, fillOpacity: 1 }).addTo(map).bindTooltip(tr('יפו', 'Jaffa'), { permanent: true, direction: 'left' });
    requestAnimationFrame(() => requestAnimationFrame(() => { map.invalidateSize(); map.fitBounds([jaffa, ...ex.by_colony.filter((c) => c.ll).map((c) => c.ll)], { padding: [30, 30], maxZoom: 11, animate: false }); }));
    return { dispose() { dispose(); map.remove(); }, hover() {}, setSelected() {} };
  } };
}
export function exilesStack(o = {}) {
  return { kind: 'dExBars', async mount(body) {
    const ex = await loadDiff('exiles.json'), rows = ex.by_colony;
    const W = 680, rh = 28, xl = 130, xr = 560, max = Math.max(...rows.map((r) => r.dps)), X = (v) => (v / max) * (xr - xl);
    let s = '';
    rows.forEach((r, i) => { const y = i * rh; s += `<text x="${xl - 8}" y="${y + 18}" text-anchor="end" class="c-lab" data-k="q:${r.id}">${esc(r.n)}</text><rect x="${xl}" y="${y + 4}" width="${X(r.pps)}" height="${rh - 8}" fill="${PC}"><title>${(o.draft ? tr('תושבים בלי הגולים', 'residents without the exiles') : tr('תושבים בדפוס', 'print residents'))}: ${fmt(r.pps)}</title></rect><rect x="${xl + X(r.pps)}" y="${y + 4}" width="${X(r.ps)}" height="${rh - 8}" fill="${DC}"><title>${tr('גולי יפו', 'Jaffa exiles')}: ${fmt(r.ps)}</title></rect><text x="${xl + X(r.dps) + 6}" y="${y + 18}" class="c-val">${fmt(r.dps)} · ${r.share}%</text>`; });
    body.innerHTML = key([[PC, o.draft ? tr('תושבי המושבה בלי הגולים', 'residents without the exiles') : tr('תושבי המושבה (הדפוס)', 'residents of the colony (print)')], [DC, o.draft ? tr('גולי יפו', 'Jaffa exiles') : tr('גולי יפו (תוספת הטיוטה)', 'Jaffa exiles (the draft’s addition)')]]) + svg(W, rows.length * rh + 4, s, tr('גולים ותושבים בכל מושבה', 'Exiles and residents in every colony')) + `<p class="small">${tr('הסכום של שני הפסים הוא מספר הנפשות בטיוטה. מימין לכל פס: סך הכול וחלק הגולים.', 'The two bars add up to the persons in the draft. To the right: the total and the exiles’ share.')} ${tr('סך הגולים', 'All exiles')}: <b>${fmt(ex.total_ps)}</b>, ${fmt(ex.total_hh)} ${tr('בתי אב', 'households')}.</p>`;
    return ctrl();
  } };
}
export function exilesProfile(o = {}) {
  return { kind: 'dExProfile', async mount(body) {
    const ex = await loadDiff('exiles.json'), a = ex.age, o = ex.occ;
    const W = 680, H = 190, xl = 40, xr = 650, n = a.exiles.length, X = (i) => xl + (i / (n - 1)) * (xr - xl), max = Math.max(...a.exiles, ...a.residents), Y = (v) => H - 24 - (v / max) * (H - 50);
    const line = (arr, c) => `<polyline fill="none" stroke="${c}" stroke-width="2.5" points="${arr.map((v, i) => `${X(i)},${Y(v)}`).join(' ')}"/>${arr.map((v, i) => `<circle cx="${X(i)}" cy="${Y(v)}" r="3.5" fill="${c}"><title>${esc(a.labels[i])}: ${v}%</title></circle>`).join('')}`;
    let ax = a.labels.map((l, i) => (i % 2 === 0 ? `<text x="${X(i)}" y="${H - 6}" text-anchor="middle" class="c-val">${esc(l)}</text>` : '')).join('');
    const ob = o.keys.map((k, i) => ({ l: o.labels[i], p: o.residents[i], d: o.exiles[i] }));
    const sx = ex.sex, rt = (m, f) => Math.round((100 * m) / f);
    body.innerHTML = `<div class="dfks">${pill(rt(sx['זכרים'].jaffa_exiles, sx['נקבות'].jaffa_exiles), tr('גברים לכל 100 נשים בגולים', 'men per 100 women, exiles'), DC)}${pill(rt(sx['זכרים'].general, sx['נקבות'].general), tr('בתושבים (דפוס)', 'residents (print)'), PC)}${pill(o.farmers.exiles + '%', tr('חקלאים בגולים', 'farmers among exiles'), DC)}${pill(o.farmers.residents + '%', tr('חקלאים בתושבים', 'farmers among residents'), PC)}</div>
    <h4 class="vh">${tr('התפלגות הגילאים (אחוז מהקבוצה)', 'Age distribution (% of the group)')}</h4>${key([[DC, tr('גולי יפו', 'Jaffa exiles')], [PC, tr('תושבי אותן מושבות (דפוס)', 'residents of the same colonies (print)')]])}${svg(W, H, `<line x1="${xl}" x2="${xr}" y1="${H - 24}" y2="${H - 24}" class="c-axis"/>${line(a.residents, PC)}${line(a.exiles, DC)}${ax}`, tr('גילאים', 'Ages'))}
    <h4 class="vh">${tr('הפרנסות הנפוצות בגולים (אחוז בתי האב)', 'Most common livelihoods of the exiles (% of households)')}</h4>${KEY_PD().replace(tr('הספר המודפס', 'the printed book'), o.draft ? tr('תושבי אותן מושבות', 'residents of the same colonies') : tr('תושבים (דפוס)', 'residents (print)')).replace(tr('מחברות הטיוטה', 'the draft notebooks'), tr('גולי יפו', 'Jaffa exiles'))}${bar2(ob, { label: tr('פרנסות', 'Livelihoods') })}`;
    return ctrl();
  } };
}
export function onlyDraftPops(o = {}) {
  return { kind: 'dPops', async mount(body) {
    const ex = await loadDiff('exiles.json');
    body.innerHTML = `<table class="data dfn"><thead><tr><th>${tr('אוכלוסייה', 'Population')}</th><th>${tr('תאים', 'Cells')}</th><th>${tr('מקומות', 'Places')}</th>${o.draft ? '' : `<th>${tr('בדפוס?', 'In the print?')}</th>`}</tr></thead><tbody>${ex.pops.map((p) => `<tr><td>${esc(tr(p.he, p.en))}</td><td>${fmt(p.obs)}</td><td>${p.places}</td>${o.draft ? '' : `<td>${p.in_print ? `<span class="dpop both"><i></i>${tr('כן', 'yes')}</span>` : `<span class="dpop d"><i></i>${tr('רק בטיוטה', 'draft only')}</span>`}</td>`}</tr>`).join('')}</tbody></table>`;
    return ctrl();
  } };
}

// ================================================================== ORDER OF KNOWLEDGE
export function structureFlow() {
  return { kind: 'dFlow', async mount(body) {
    const kn = await loadDiff('knowledge.json');
    const left = [['chapter|לפי המושבות|A-JUDEA', tr('טבלת סיכום לפי מושבות (יהודה)', 'summary by colony (Judea)')], ['chapter|לפי המושבות|A-WORKERS', tr('פועלים: סיכום לפי מושבות', 'workers: summary by colony')], ['chapter|לפי העדות|A-WORKERS', tr('פועלים לפי עדה (טפסים)', 'workers by community (forms)')], ['city|לפי השכונות|A-JAFFA', tr('יפו לפי שכונות', 'Jaffa by neighbourhood')], ['colony_page||', tr('טופס מובנה לכל מושבה', 'pre-printed form of each colony')]];
    const map = Object.fromEntries(kn.kinds.map((k) => [`${k.fam}|${k.split}|${k.unit}`, k]));
    const rows = left.map(([k, t]) => ({ k, t, d: map[k]?.draft || 0, p: map[k]?.print || 0 }));
    const W = 680, rh = 52, xl = 250, xm = 340, H = rows.length * rh + 20, max = Math.max(...rows.flatMap((r) => [r.d, r.p]));
    let s = '';
    rows.forEach((r, i) => { const y = i * rh + 26, wd = 6 + 70 * Math.sqrt(r.d / max), wp = 6 + 70 * Math.sqrt(r.p / max);
      s += `<text x="${xl - 8}" y="${y + 4}" text-anchor="end" class="c-lab">${esc(r.t)}</text>`;
      s += `<rect x="${xl - wd - 0}" y="${y - 12}" width="0" height="0"/>`;
      s += `<rect x="${xl + 6}" y="${y - 11}" width="${wd}" height="22" rx="4" fill="${DC}"><title>${tr('טיוטה', 'draft')}: ${fmt(r.d)}</title></rect><text x="${xl + 12 + wd}" y="${y + 4}" class="c-val">${fmt(r.d)}</text>`;
      s += `<path d="M${xl + 6 + wd + 58} ${y} C ${xm + 130} ${y}, ${xm + 130} ${y}, ${xm + 190} ${y}" fill="none" stroke="#bdb59f" stroke-width="2" stroke-dasharray="${r.p ? '' : '3 3'}"/>`;
      s += `<rect x="${xm + 190}" y="${y - 11}" width="${wp}" height="22" rx="4" fill="${PC}" fill-opacity="${r.p ? 1 : 0.25}"><title>${tr('דפוס', 'print')}: ${fmt(r.p)}</title></rect><text x="${xm + 196 + wp}" y="${y + 4}" class="c-val">${r.p ? fmt(r.p) : tr('אין', 'none')}</text>`; });
    body.innerHTML = `<p class="small">${tr('שמאל: כך מסודר הידע במחברות הטיוטה; ימין: הטבלאות המקבילות בספר (באותן יחידות). האורך הוא מספר התאים.', 'Left: how knowledge is arranged in the draft notebooks; right: the parallel tables of the book (same units). Length is the number of cells.')}</p>${svg(W, H, s, tr('סידור הידע בשני המקורות', 'How the two sources arrange knowledge'))}${KEY_PD()}
    <h4 class="vh">${tr('היחידות של הספר ומה מהן יש בטיוטה', 'The units of the book and how much of each the draft has')}</h4>${bar2(kn.units_p.map((u) => ({ l: `${u.unit || tr('עמודי מושבות', 'colony pages')}`, p: u.obs, d: u.draft })), { label: tr('יחידות', 'Units'), rh: 30 })}`;
    return ctrl();
  } };
}
export function orderView() {
  return { kind: 'dOrder', async mount(body) {
    const kn = await loadDiff('knowledge.json'), dims = await loadDiff('dims.json'), st = { k: 'H' };
    const draw = () => {
      const o = kn.orders[st.k], d = dims.find((x) => x.k === st.k), cs = Object.entries(kn.orders).filter(([, v]) => v.rho !== null);
      const W = 680, rh = 26, xl = 190, xr = 600; let s = '';
      cs.forEach(([k, v], i) => { const y = i * rh, w = Math.max(2, ((v.rho + 1) / 2) * (xr - xl)); s += `<text x="${xl - 8}" y="${y + 17}" text-anchor="end" class="c-lab">${k} · ${esc(dims.find((x) => x.k === k).he)}</text><rect x="${xl}" y="${y + 4}" width="${w}" height="${rh - 9}" fill="${v.rho > 0.9 ? '#4f8a5b' : v.rho > 0.6 ? '#c58b2a' : RED}" rx="3"><title>${v.rho}</title></rect><text x="${xl + w + 6}" y="${y + 17}" class="c-val">${v.rho}</text>`; });
      const shared = (a) => a.filter((x) => (st.k ? true : true));
      body.innerHTML = `<h4 class="vh">${tr('מתאם סדר הקטגוריות בין שני האטלסים (דירוג, פתח תקווה)', 'Correlation of the order of categories between the atlases (rank, Petah Tikva)')}</h4>${svg(W, cs.length * rh + 4, s, tr('סדר הקטגוריות', 'Order of categories'))}<p class="small">${tr('1.0: אותו סדר. נמוך: הרשימה מסודרת אחרת.', '1.0: the same order. Low: the list is arranged differently.')}</p>
      <div class="chips" role="radiogroup">${Object.keys(kn.orders).map((k) => `<button type="button" role="radio" data-k="${k}" aria-checked="${k === st.k}">${k} · ${esc(dims.find((x) => x.k === k).he)}</button>`).join('')}</div>
      <div class="dladder"><div class="dl-h" style="color:${PC}">${tr('בדפוס (לפי סדר העמוד)', 'In the print (page order)')}</div><div></div><div class="dl-h" style="color:${DC}">${tr('בטיוטה', 'In the draft')}</div>${Array.from({ length: Math.max(o.print.length, o.draft.length) }, (_, i) => `<div class="dl-c p ${o.print[i] ? '' : 'none'}">${o.print[i] ? `${i + 1}. ${esc(o.print[i])}` : '·'}</div><div class="dl-m"><i style="background:${o.print[i] && o.print[i] === o.draft[i] ? '#4f8a5b' : '#c58b2a'}"></i></div><div class="dl-c d ${o.draft[i] ? '' : 'none'}">${o.draft[i] ? `${i + 1}. ${esc(o.draft[i])}` : '·'}</div>`).join('')}</div>`;
      void shared; void d;
    };
    draw();
    const onClick = (e) => { const b = e.target.closest('.chips [data-k]'); if (!b) return; st.k = b.dataset.k; draw(); };
    body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('click', onClick); }, hover() {}, setSelected() {} };
  } };
}
export function auditCounts() {
  return { kind: 'dAudit', async mount(body) {
    const kn = await loadDiff('knowledge.json'), p = kn.counts.p, d = kn.counts.d, r = (a, b) => (10000 * a) / b;
    const rows = [{ l: tr('תיקונים לכל 10,000 תאים', 'Corrections per 10,000 cells'), p: +r(p.corrections, p.obs).toFixed(1), d: +r(d.corrections, d.obs).toFixed(1) }, { l: tr('דגלים לכל 10,000 תאים', 'Flags per 10,000 cells'), p: +r(p.flags, p.obs).toFixed(1), d: +r(d.flags, d.obs).toFixed(1) }, { l: tr('תאים לטבלה (ממוצע)', 'Cells per table (mean)'), p: Math.round(p.obs / p.tables), d: Math.round(d.obs / d.tables) }, { l: tr('בדיקות חשבון שנשמרו', 'Arithmetic checks kept'), p: p.checks, d: d.checks }];
    body.innerHTML = `${KEY_PD()}${bar2(rows, { label: tr('תיקונים, דגלים ובדיקות', 'Corrections, flags and checks') })}<p class="small">${tr('בטיוטה לא נשמרה טבלת בדיקות; התיקונים והדגלים הם אלה שנרשמו בתמלול.', 'The draft has no checks table; its corrections and flags are those recorded during transcription.')}</p>`;
    return ctrl();
  } };
}

// ================================================================== THE TWENTY QUESTIONS
export function questionsList() {
  return { kind: 'dQuestions', async mount(body) {
    const Q = await loadDiff('questions.json'), st = { open: new Set([1]) };
    const where = { overview: ['המפה', 'The map'], inventory: ['המצאי', 'Inventory'], data: ['הנתונים', 'The numbers'], exiles: ['הפער והגולים', 'The gap and the exiles'], knowledge: ['סידור הידע', 'Knowledge order'], 'draft-exiles': ['אטלס הטיוטה: גולי יפו', 'Draft atlas: the Jaffa exiles'] };
    body.innerHTML = `<div class="dq">${Q.map((q) => `<details class="dq-i" id="dq-${q.n}"${st.open.has(q.n) ? ' open' : ''}><summary><b>${q.n}</b><span>${esc(tr(q.qh, q.qe))}</span></summary><div class="dq-a"><p>${esc(tr(q.ah, q.ae))}</p><a class="btn small" ${q.go === 'draft-exiles' ? 'data-wing-link="draft" href="?d=draft#/portals/draft-exiles"' : `href="#/diff/${q.go}"`}>${tr('לגרף: ', 'To the chart: ')}${esc(tr(...where[q.go]))} →</a></div></details>`).join('')}</div>`;
    return ctrl();
  } };
}

// ================================================================== DEPTH (v4.1): cell explorer, portrait shift, gap by category
const CLASS = () => ({ e: [tr('זהה', 'identical'), '#4f8a5b', 'transparent'], d: [tr('נבדל', 'differs'), '#d4733a', '#fbe6d8'], x: [tr('נבדל: גולים בטבלת הפרק', 'differs: exiles in the chapter table'), RED, '#f7dcd5'], g: [tr('כללי בטיוטה (עם הגולים)', 'draft general (with the exiles)'), '#a67c52', '#f3e8d6'], c: [tr('קטגוריה או טווח רק בטיוטה', 'category or range in the draft only'), DC, '#fbf1e3'], m: [tr('אין תא בדפוס', 'no cell in the print'), '#b09c7f', '#f5f0e6'], p: [tr('אוכלוסייה רק בטיוטה', 'population only in the draft'), '#8a6a3b', '#f5ecdd'], o: [tr('תא רק בדפוס', 'cell in the print only'), PC, '#e3efed'] });
const POPN = () => ({ general: tr('כללי', 'general'), workers: tr('פועלים', 'workers'), yemenites: tr('תימנים', 'Yemenites'), jaffa_exiles: tr('גולי יפו', 'Jaffa exiles'), jaffa_returned_exiles: tr('שבי הגולה', 'returned exiles'), jerusalem_wanderers: tr('נודדי ירושלים', 'Jerusalem wanderers'), general_excl_exiles: tr('כללי בלי הגולים', 'general w/o exiles'), general_excl_exiles_wanderers: tr('כללי בלי גולים ונודדים', 'general w/o exiles, wanderers'), tel_aviv_5675: tr('תל-אביב תרע"ה', 'Tel Aviv 1915'), vaad_mekhalkel_5676: tr('ועד המכלכלת', 'Provisions Committee') });
export function cellExplorer() {
  return { kind: 'dExplorer', async mount(body, ctx) {
    const places = (await loadDiff('places.json')).filter((p) => p.p && p.d), dimsMeta = await loadDiff('dims.json'), CL = CLASS(), PN = POPN();
    const st = { pl: places.some((p) => p.id === ctx.params?.pl) ? ctx.params.pl : 'PL038', dim: 'B', only: false, rows: [] };
    body.innerHTML = '<div class="dexp"></div>';
    const host = body.querySelector('.dexp');
    const draw = () => {
      const byDim = {}; st.rows.forEach((r) => { (byDim[r[0]] ||= { e: 0, d: 0, x: 0, other: 0 }); const b = byDim[r[0]]; if (r[7] === 'e') b.e++; else if (r[7] === 'd') b.d++; else if (r[7] === 'x') b.x++; else b.other++; });
      const dim = 'ABCDEFGHIJ'.split('').filter((d) => byDim[d]).includes(st.dim) ? st.dim : ('ABCDEFGHIJ'.split('').find((d) => byDim[d]) || 'A');
      st.dim = dim;
      const rows = st.rows.filter((r) => r[0] === dim && (!st.only || !['e'].includes(r[7]))), sum = byDim[dim] || { e: 0, d: 0, x: 0, other: 0 };
      const pl = places.find((p) => p.id === st.pl);
      host.innerHTML = `<div class="vctl"><label class="sel">${tr('מקום', 'Place')} <select data-x="pl">${places.slice().sort((a, b) => a.n.localeCompare(b.n, 'he')).map((p) => `<option value="${p.id}"${p.id === st.pl ? ' selected' : ''}>${esc(p.n)}</option>`).join('')}</select></label><label class="chk"><input type="checkbox" data-x="only"${st.only ? ' checked' : ''}> ${tr('רק מה שאינו זהה', 'only what is not identical')}</label></div>
        <div class="chips" role="radiogroup" aria-label="${esc(tr('ממד', 'Dimension'))}">${'ABCDEFGHIJ'.split('').filter((d) => byDim[d]).map((d) => `<button type="button" role="radio" data-x="dim" data-v="${d}" aria-checked="${d === dim}">${d} · ${esc(dimsMeta.find((x) => x.k === d).he)}${byDim[d].d + byDim[d].x ? ` <small class="dbadge">${byDim[d].d + byDim[d].x}</small>` : ''}</button>`).join('')}</div>
        <div class="dfks">${pill(fmt(pl.p.ps), tr('נפשות בדפוס', 'persons, print'), PC)}${pill(fmt(pl.d.ps), tr('נפשות בטיוטה', 'persons, draft'), DC)}${pill(sum.e, tr('תאים זהים בממד', 'identical cells here'), '#4f8a5b')}${pill(sum.d + sum.x, tr('נבדלים', 'different'), RED)}${pill(sum.other, tr('בלי מקביל / אוכלוסייה אחרת', 'no counterpart / other population'), '#a67c52')}</div>
        <table class="data dfn dxt"><thead><tr><th>${tr('קטגוריה', 'Category')}</th><th>${tr('עמודה', 'Column')}</th><th>${tr('אוכלוסייה בטיוטה', 'Draft population')}</th><th style="color:${PC}">${tr('דפוס', 'Print')}</th><th style="color:${DC}">${tr('טיוטה', 'Draft')}</th><th>${tr('הפרש', 'Diff.')}</th><th>${tr('סטטוס', 'Status')}</th></tr></thead><tbody>${rows.slice(0, 220).map((r) => { const c = CL[r[7]], df = r[5] !== null && r[6] !== null ? r[6] - r[5] : null; return `<tr style="background:${c[2]}"><td>${esc(r[2] || r[1] || '')}${r[1] && r[2] && r[1] !== r[2] ? `<small class="dsub"> (${esc(tr('בדפוס', 'print'))}: ${esc(r[1])})</small>` : ''}</td><td>${esc(r[3])}</td><td>${esc(PN[r[4]] || r[4])}</td><td>${r[5] === null ? '·' : fmt(r[5])}</td><td>${r[6] === null ? '·' : fmt(r[6])}</td><td>${df === null || df === 0 ? '' : (df > 0 ? '+' : '−') + fmt(Math.abs(df))}</td><td><span class="dst" style="color:${c[1]}">${esc(c[0])}</span></td></tr>`; }).join('')}</tbody></table>${rows.length > 220 ? `<p class="small">${tr(`מוצגות 220 מתוך ${rows.length} שורות.`, `220 of ${rows.length} rows shown.`)}</p>` : ''}`;
    };
    const load = async () => { host.innerHTML = `<p class="loading">${tr('טוען…', 'Loading…')}</p>`; st.rows = await loadDiff(`cells/${st.pl}.json`); draw(); };
    await load();
    const onChange = async (e) => { const x = e.target.closest('[data-x]'); if (!x) return; if (x.dataset.x === 'pl') { st.pl = x.value; await load(); } else if (x.dataset.x === 'only') { st.only = x.checked; draw(); } };
    const onClick = (e) => { const b = e.target.closest('button[data-x=dim]'); if (b) { st.dim = b.dataset.v; draw(); } };
    body.addEventListener('change', onChange); body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('change', onChange); body.removeEventListener?.('click', onClick); }, hover() {}, setSelected() {} };
  } };
}
export function portraitShift() {
  return { kind: 'dPortrait', async mount(body) {
    const rows = (await loadDiff('portrait.json')).slice().sort((a, b) => b.exiles / b.dps - a.exiles / a.dps);
    const IND = [['hh', tr('נפשות לבית אב', 'persons per household'), (v) => v.toFixed(1)], ['farm', tr('חקלאים (% בתי אב)', 'farmers (% households)'), (v) => Math.round(100 * v) + '%'], ['heb', tr('עברית (%)', 'Hebrew (%)'), (v) => Math.round(100 * v) + '%'], ['nat', tr('ילידי הארץ (%)', 'native-born (%)'), (v) => Math.round(100 * v) + '%'], ['sex', tr('זכרים לנקבה', 'men per woman'), (v) => v.toFixed(2)]];
    const W = 760, xl = 150, cw = 118, rh = 21, H = rows.length * rh + 54; let s = '';
    IND.forEach(([k, t, f], j) => {
      const vals = rows.flatMap((r) => r[k].filter((v) => v !== null)), lo = Math.min(...vals), hi = Math.max(...vals), x0 = xl + j * (cw + 12), X = (v) => x0 + 6 + ((v - lo) / ((hi - lo) || 1)) * (cw - 12);
      s += `<text x="${x0 + cw / 2}" y="14" text-anchor="middle" class="c-lab" style="font-weight:600">${esc(t)}</text><text x="${x0 + 4}" y="30" class="c-val">${f(lo)}</text><text x="${x0 + cw - 4}" y="30" text-anchor="end" class="c-val">${f(hi)}</text>`;
      rows.forEach((r, i) => { const y = 40 + i * rh + rh / 2, [a, b] = r[k]; if (a === null || b === null) return; const moved = Math.abs(a - b) > (hi - lo) * 0.04;
        s += `<line x1="${x0}" x2="${x0 + cw}" y1="${y}" y2="${y}" class="c-grid"/>${moved ? `<line x1="${X(a)}" x2="${X(b)}" y1="${y}" y2="${y}" stroke="${RED}" stroke-width="2.5"/>` : ''}<circle cx="${X(a)}" cy="${y}" r="4.5" fill="${PC}"><title>${esc(r.n)}: ${tr('דפוס', 'print')} ${f(a)}</title></circle><circle cx="${X(b)}" cy="${y}" r="4.5" fill="${DC}"><title>${esc(r.n)}: ${tr('טיוטה', 'draft')} ${f(b)}</title></circle>`; }); });
    rows.forEach((r, i) => { s += `<text x="${xl - 8}" y="${40 + i * rh + rh / 2 + 4}" text-anchor="end" class="c-lab" data-k="q:${r.id}">${esc(r.n)}${r.exiles ? ` <tspan class="c-val">${Math.round(100 * r.exiles / r.dps)}%</tspan>` : ''}</text>`; });
    body.innerHTML = `${key([[PC, tr('כפי שבדפוס', 'as in the print')], [DC, tr('כפי שבטיוטה (כולל גולי יפו)', 'as in the draft (including the Jaffa exiles)')], [RED, tr('הקו מראה כמה הגולים הזיזו את הדיוקן', 'the line shows how far the exiles move the portrait')]])}${svg(W, H, s, tr('דיוקן המושבה בשני האטלסים', 'The colony’s portrait in the two atlases'))}<p class="small">${tr('המושבות ממוינות לפי חלק הגולים (באחוזים ליד השם). כל עמודה בסולם משלה, מהערך הנמוך לגבוה.', 'Colonies are sorted by the exiles’ share (percent beside the name). Each column has its own scale, from the lowest to the highest value.')}</p>`;
    return ctrl();
  } };
}
export function gapDecomp() {
  return { kind: 'dGapDecomp', async mount(body) {
    const gd = await loadDiff('gapdecomp.json'), st = { d: 'J' }, names = { A: [tr('עדות (נפשות)', 'Communities (persons)')], J: [tr('פרנסות (נפשות)', 'Livelihoods (persons)')], D: [tr('גילאים (נפשות)', 'Ages (persons)')] };
    const draw = () => {
      const rows = gd[st.d], W = 680, rh = 38, xl = 180, xr = 430, max = Math.max(...rows.flatMap((r) => [Math.abs(r.gap), Math.abs(r.ex), Math.abs(r.res)]), 1), cx = (xl + xr) / 2, X = (v) => (v / max) * ((xr - xl) / 2 - 20);
      let s = `<line x1="${cx}" x2="${cx}" y1="0" y2="${rows.length * rh}" class="c-axis"/>`;
      rows.forEach((r, i) => { const y = i * rh, b = (v, c, dy, t) => `<rect x="${v >= 0 ? cx : cx + X(v)}" y="${y + dy}" width="${Math.abs(X(v))}" height="9" fill="${c}"><title>${esc(t)}: ${fmt(v)}</title></rect>`;
        s += `<text x="${xl - 8}" y="${y + 22}" text-anchor="end" class="c-lab">${esc(r.l)}</text>${b(r.gap, '#8a5a2b', 3, tr('הפער בין האטלסים', 'gap between the atlases'))}${b(r.ex, RED, 14, tr('גולי יפו', 'Jaffa exiles'))}${b(r.res, '#5b4a8a', 25, tr('נשאר לא מוסבר', 'left unexplained'))}<text x="${xr + 8}" y="${y + 22}" class="c-val">${r.gap > 0 ? '+' : r.gap < 0 ? '−' : ''}${fmt(Math.abs(r.gap))} · ${fmt(r.ex)} · ${r.res > 0 ? '+' : r.res < 0 ? '−' : ''}${fmt(Math.abs(r.res))}</text>`; });
      body.innerHTML = `<div class="chips" role="radiogroup">${Object.keys(gd).map((d) => `<button type="button" role="radio" data-d="${d}" aria-checked="${d === st.d}">${esc(names[d][0])}</button>`).join('')}</div>${key([['#8a5a2b', tr('הפער: טיוטה פחות דפוס', 'the gap: draft minus print')], [RED, tr('גולי יפו באותה קטגוריה', 'Jaffa exiles in the same category')], ['#5b4a8a', tr('שארית: הפער פחות הגולים', 'remainder: the gap minus the exiles')]])}${svg(W, rows.length * rh + 4, s, tr('פירוק הפער לפי קטגוריה', 'Decomposing the gap by category'))}<p class="small">${tr('סכום 14 המושבות עם גולים, תאי עמוד המושבה. מימין: פער · גולים · שארית.', 'The 14 colonies with exiles together, colony-page cells. Right: gap · exiles · remainder.')}</p>`;
    };
    draw();
    const onClick = (e) => { const b = e.target.closest('[data-d]'); if (!b) return; st.d = b.dataset.d; draw(); };
    body.addEventListener('click', onClick);
    return { dispose() { body.removeEventListener?.('click', onClick); }, hover() {}, setSelected() {} };
  } };
}
