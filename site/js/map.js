// Atlas home (v3.3): a full-screen map with one floating panel. Choose WHAT to show (measure chips), WHICH places
// (cities & colonies, Jerusalem or Jaffa neighbourhoods, book groups), and read the linked ranking beside the map.
// Circles animate when the measure changes. Everything the earlier URLs asked for still works (ids, groups, types,
// level=hoods, metrics=, color=query from the lab).
import { DB } from './data.js?v=3.4';
import { getLang, termText, placeKey } from './i18n.js?v=3.4';
import { esc, fmt } from './ui.js?v=3.4';
import { go, STATE, setParams } from './app.js?v=3.4';
import { choosePlaces, split } from './scope.js?v=3.4';
import * as A from './analytics.js?v=3.4';
import * as C from './charts.js?v=3.4';
import { mountPlaceMap, TYPE_COLORS } from './maps.js?v=3.4';
import { PORTALS } from './portals.js?v=3.4';
import { colorBook, renderCompare } from './compare.js?v=3.4';
import { seqColor } from './maps.js?v=3.4';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const pn = (p) => termText(placeKey(p.id), p.n);
const ALIAS = { yemenites: 'yem' };
const QUICK = ['persons', 'households', 'hhsize', 'age', 'farmers', 'yem', 'hebrew', 'native', 'recent'];
const QUICK_HOODS = ['persons', 'hhsize', 'child', 'seph', 'ashk', 'kol_sep', 'cit_ott', 'founded'];
let ctl = null;
export function cleanup() { ctl?.dispose(); ctl = null; }

export async function render(el, arg, params = {}) {
  cleanup();
  const q = { ...params };
  q.level = q.level === 'hoods' || q.hoods === '1' ? 'hoods' : 'places';
  if (q.level === 'hoods' && q.parents === undefined) q.parents = 'PL058';
  const queryMode = params.color === 'query' && STATE.mapValues;
  if (params.color === 'query' && !STATE.mapValues) {
    el.innerHTML = `<p class="load-error">${tr('תוצאת החישוב אינה זמינה אחרי טעינה מחדש. חזרו לשאלה או למעבדה והפעילו שוב את ההצגה במפה.', 'The computed result is unavailable after a reload. Return to the question or lab and display the map again.')}</p><a href="#/portals">${tr('לשערים', 'Portals')}</a> · <a href="#/query">${tr('למעבדה', 'Lab')}</a>`;
    return;
  }
  const first = split(q.metrics)[0] || params.color || 'persons';
  const st = { metric: A.METRICS[ALIAS[first] ?? first] ? (ALIAS[first] ?? first) : 'persons', groups: new Set(split(q.groups)), multi: false, all: false, cm: 'value' };
  const sel = new Set(), colors = colorBook();
  const hoodMode = () => q.level === 'hoods';
  const groupsAvail = ['עיר', 'מושבות שומרון', 'מושבות הגליל התחתון', 'מושבות הגליל העליון', 'יהודה'];

  el.innerHTML = `<div class="atlas3"><div class="a3-map" role="application" aria-label="${esc(tr('מפת המקומות', 'Map of places'))}"></div>
    <button type="button" class="a3-toggle" aria-expanded="true" aria-controls="a3-panel">${tr('הסתרת החלונית', 'Hide panel')}</button>
    <aside class="a3-panel" id="a3-panel"><header class="a3-head"><p class="eyebrow">${tr('אטלס המפקד', 'CENSUS ATLAS')} · 1916–1919</p><h2></h2><p class="small a3-count"></p></header>
      <section class="a3-sec"><h4>${tr('מה להציג', 'What to show')}</h4><div class="a3-metrics"></div><div class="a3-colors"></div></section>
      <section class="a3-sec"><h4>${tr('אילו מקומות', 'Which places')}</h4><div class="a3-sets"></div><div class="a3-groups"></div></section>
      <section class="a3-sec a3-rank-sec"><h4>${tr('דירוג', 'Ranking')} <small class="a3-unit"></small></h4><div class="a3-find"></div><div class="a3-rank"></div></section>
      <section class="a3-sec a3-actions"><label class="chk"><input type="checkbox" class="a3-multi"> ${tr('בחירה מרובה בלחיצה (במקום חלון פרטים)', 'Select several by clicking (instead of the detail card)')}</label><div class="a3-sel" hidden></div></section>
      <section class="a3-sec"><h4>${tr('שערים לנושאים', 'Gateways')}</h4><nav class="a3-portals">${PORTALS.map((p) => `<a href="#/portals/${p.id}">${esc(tr(p.he, p.en))}</a>`).join('')}</nav></section></aside></div>`;

  const $ = (s) => el.querySelector(s);
  let rows = [], map = null, links = null;
  const places = () => choosePlaces({ ...q, groups: [...st.groups].join('|') });
  const metricDef = () => (queryMode ? { he: STATE.mapVarLabel, en: STATE.mapVarLabel, unit: STATE.mapUnit || '', kind: 'sum' } : A.METRICS[st.metric]);
  const quick = () => (hoodMode() ? QUICK_HOODS : QUICK).filter((id) => A.METRICS[id]);
  const drawControls = () => {
    $('.a3-metrics').innerHTML = queryMode ? `<p class="small">${esc(STATE.mapVarLabel)}</p>` : `<div class="chips wrap" role="radiogroup">${quick().map((id) => `<button type="button" role="radio" data-m="${id}" aria-checked="${id === st.metric}">${esc(A.metricName(id))}</button>`).join('')}</div>
      <label class="sel"><select class="a3-more" aria-label="${esc(tr('מדדים נוספים', 'More measures'))}"><option value="">${tr('מדדים נוספים…', 'More measures…')}</option>${A.METRIC_GROUPS.map((g) => { const ids = Object.keys(A.METRICS).filter((id) => A.METRICS[id].grp === g.id && (hoodMode() || !A.METRICS[id].hoodOnly) && !quick().includes(id)); return ids.length ? `<optgroup label="${esc(tr(g.he, g.en))}">${ids.map((id) => `<option value="${id}">${esc(A.metricName(id))}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>`;
    $('.a3-colors').innerHTML = `<h4>${tr('צבע העיגולים', 'Circle colour')}</h4><div class="chips" role="radiogroup"><button type="button" role="radio" data-cm="value" aria-checked="${st.cm === 'value'}">${tr('לפי הערך', 'By value')}</button><button type="button" role="radio" data-cm="type" aria-checked="${st.cm === 'type'}">${tr('לפי סוג יישוב', 'By type')}</button></div>`;
    $('.a3-sets').innerHTML = `<div class="chips wrap" role="radiogroup">${[['places', tr('ערים ומושבות', 'Cities & colonies'), ''], ['hoods', tr('שכונות ירושלים', 'Jerusalem neighborhoods'), 'PL058'], ['hoods', tr('שכונות יפו', 'Jaffa neighborhoods'), 'PL059']].map(([lv, label, par]) => `<button type="button" role="radio" data-lv="${lv}" data-par="${par}" aria-checked="${lv === 'places' ? !hoodMode() : hoodMode() && q.parents === par}">${esc(label)}</button>`).join('')}</div>`;
    $('.a3-groups').innerHTML = hoodMode() ? '' : `<div class="chips wrap groups" aria-label="${esc(tr('קבוצות הספר', 'Book groups'))}">${groupsAvail.map((g) => `<button type="button" class="gchip" data-g="${esc(g)}" aria-pressed="${st.groups.has(g)}" style="--c:${DB.meta.regions[g]?.color || '#888'}"><i></i>${esc(DB.meta.regions[g] ? tr(g, DB.meta.regions[g].en) : g)}</button>`).join('')}</div><p class="small">${tr('ללא סימון: כל הקבוצות.', 'None marked: all groups.')}</p>`;
  };
  const compute = async () => {
    const ps = places();
    if (queryMode) rows = ps.map((p) => ({ p, v: Number.isFinite(STATE.mapValues[p.id]) ? STATE.mapValues[p.id] : null }));
    else rows = (await A.metricRows(st.metric, ps)).map((r) => ({ p: r.p, v: r.v }));
  };
  const paint = (animate, fit) => {
    const m = metricDef(), ok = rows.filter((r) => Number.isFinite(r.v)).sort((a, b) => b.v - a.v);
    $('.a3-head h2').textContent = hoodMode() ? (q.parents === 'PL059' ? tr('שכונות יפו', 'Jaffa neighborhoods') : tr('שכונות ירושלים', 'Jerusalem neighborhoods')) : tr('ערים ומושבות על המפה', 'Cities & colonies on the map');
    $('.a3-count').textContent = `${rows.length} ${tr('מקומות', 'places')} · ${ok.length} ${tr('עם ערך', 'with a value')} · ${tr(m.he, m.en)}`;
    $('.a3-unit').textContent = m.unit ? `(${m.unit})` : '';
    $('.a3-rank').innerHTML = C.rankBars(rows.map((r) => ({ k: 'p:' + r.p.id, label: pn(r.p), sub: r.p.t === 'city' ? tr('עיר', 'city') : r.p.t === 'colony' ? tr('מושבה', 'colony') : '', v: r.v, color: st.cm === 'value' && ok.length ? seqColor((r.v - ok[ok.length - 1].v) / ((ok[0].v - ok[ok.length - 1].v) || 1)) : TYPE_COLORS[r.p.t], href: '#/place/' + r.p.id })), { unit: m.unit });
    $('.a3-find').innerHTML = ok.length > 1 ? C.findings([`${tr('הגבוה ביותר', 'Highest')}: <b>${esc(pn(ok[0].p))}</b> (${C.fmtv(ok[0].v, m.unit)})`, `${tr('הנמוך ביותר', 'Lowest')}: <b>${esc(pn(ok[ok.length - 1].p))}</b> (${C.fmtv(ok[ok.length - 1].v, m.unit)})`]) : '';
    map?.update(rows, { animate, fit });
    links?.refresh();
  };
  const popup = (p) => `<div class="place-peek"><p class="eyebrow">${p.t === 'city' ? tr('עיר', 'City') : p.t === 'colony' ? tr('מושבה', 'Colony') : tr('שכונה', 'Neighborhood')}</p><h3>${esc(pn(p))}</h3><div class="peek-counts"><span><b>${fmt(p.ps)}</b>${tr('נפשות', 'Persons')}</span><span><b>${fmt(p.hh)}</b>${tr('בתי אב', 'Households')}</span></div>
    <button type="button" class="btn small primary" data-sel="${p.id}">${sel.has('p:' + p.id) ? tr('ביטול הסימון', 'Unmark') : tr('סימון להשוואה או לצבירה', 'Mark to compare or add up')}</button>
    <a href="#/place/${p.id}">${tr('תיק המקום והמקורות', 'Place record & sources')}</a><a href="#/query?level=${p.t === 'neighborhood' ? 'hoods' : 'places'}&ids=${p.id}">${tr('ניתוח במעבדה', 'Analyse in the lab')}</a>${p.ch?.length ? `<a class="peek-primary" href="#/map?level=hoods&parents=${p.id}">${tr('כניסה לשכונות העיר', 'Enter the city’s neighborhoods')} (${p.ch.length}) ←</a>` : ''}</div>`;
  const drawSel = async () => {
    const box = $('.a3-sel'), ids = [...sel].filter((k) => k.startsWith('p:')).map((k) => k.slice(2));
    box.hidden = !ids.length;
    if (!ids.length) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="sb-head"><b>${ids.length} ${tr('מסומנים', 'selected')}</b> ${ids.map((id) => `<span class="chip pc" style="--sc:${colors.of('p:' + id) || '#999'}"><i></i>${esc(pn(DB.byId[id]))}</span>`).join('')} <a class="btn small" href="#/query?${hoodMode() ? 'level=hoods&' : ''}ids=${ids.join('|')}">${tr('ניתוח במעבדה', 'Analyse in the lab')}</a> <button type="button" class="btn small a3-clear">${tr('ניקוי', 'Clear')}</button></div><div class="cmp-host"></div>`;
    box.querySelector('.a3-clear')?.addEventListener('click', () => { sel.clear(); colors.sync(sel); map?.setSelected(colors.map()); links?.refresh(); drawSel(); });
    await renderCompare(box.querySelector('.cmp-host'), ids.map((id) => DB.byId[id]).filter(Boolean), (k) => colors.of(k));
    links?.refresh();
  };

  drawControls(); await compute();
  if (!el.isConnected) return;
  map = mountPlaceMap($('.a3-map'), rows, { unit: metricDef().unit, colorMode: st.cm, color: (p) => TYPE_COLORS[p.t], label: pn, popup, multi: () => st.multi, maxRadius: 26, maxZoom: hoodMode() ? 14 : 10,
    fitPad: () => { const w = Math.min(390, el.querySelector('.atlas3').clientWidth) + 28, wide = el.querySelector('.atlas3').clientWidth > 820, rtl = document.documentElement.dir === 'rtl', closed = el.querySelector('.atlas3').classList.contains('panel-closed'); if (!wide || closed) return { padding: [40, 40] }; return rtl ? { paddingTopLeft: [40, 40], paddingBottomRight: [w, 40] } : { paddingTopLeft: [w, 40], paddingBottomRight: [40, 40] }; },
    onHover: (k) => { if (k) links?.mark(k, true); else el.querySelectorAll('.hl').forEach((n) => n.classList.remove('hl')); },
    onSelect: (k) => links?.toggle(k) });
  const select = (set) => { colors.sync(set); map?.setSelected(colors.map()); links?.refresh(); drawSel(); };
  if (typeof CSS !== 'undefined') links = C.bindLinks($('.a3-rank'), { sel, colorOf: (k) => colors.of(k), selectable: (k) => k.startsWith('p:'), onHover: (k) => { map?.highlight(k, !!k); }, onSelect: (s) => select(s) });
  paint(false, true);
  const sync = () => setParams('map', '', { ...q, groups: [...st.groups].join('|'), metrics: queryMode ? '' : st.metric, color: queryMode ? 'query' : '' });
  const onClick = async (e) => {
    const sb = e.target.closest('[data-sel]');
    if (sb) { links?.toggle('p:' + sb.dataset.sel); sb.textContent = sel.has('p:' + sb.dataset.sel) ? tr('ביטול הסימון', 'Unmark') : tr('סימון להשוואה או לצבירה', 'Mark to compare or add up'); return; }
    const cm = e.target.closest('[data-cm]'), m = e.target.closest('[data-m]'), lv = e.target.closest('[data-lv]'), g = e.target.closest('[data-g]'), tg = e.target.closest('.a3-toggle');
    if (tg) { const open = tg.getAttribute('aria-expanded') !== 'true'; tg.setAttribute('aria-expanded', String(open)); el.querySelector('.atlas3').classList.toggle('panel-closed', !open); tg.textContent = open ? tr('הסתרת החלונית', 'Hide panel') : tr('הצגת החלונית', 'Show panel'); setTimeout(() => map?.map?.invalidateSize(), 260); return; }
    if (cm) { st.cm = cm.dataset.cm; drawControls(); map?.setColorMode(st.cm); paint(false, false); }
    else if (m) { st.metric = m.dataset.m; await compute(); drawControls(); paint(true, false); sync(); }
    else if (lv) { q.level = lv.dataset.lv; q.parents = lv.dataset.par || undefined; st.groups.clear(); st.metric = quick().includes(st.metric) ? st.metric : 'persons'; await compute(); drawControls(); paint(true, true); sync(); }
    else if (g) { const k = g.dataset.g; st.groups.has(k) ? st.groups.delete(k) : st.groups.add(k); await compute(); drawControls(); paint(true, true); sync(); }
  };
  const onChange = async (e) => {
    if (e.target.classList.contains('a3-more') && e.target.value) { st.metric = e.target.value; await compute(); drawControls(); paint(true, false); sync(); }
    if (e.target.classList.contains('a3-multi')) st.multi = e.target.checked;
  };
  el.addEventListener('click', onClick); el.addEventListener('change', onChange);
  ctl = { dispose() { el.removeEventListener('click', onClick); el.removeEventListener('change', onChange); map?.destroy(); } };
}
