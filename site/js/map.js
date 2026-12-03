// Atlas home (v3.6): a full-screen map with one floating panel organised as three questions:
//  1. WHAT is on the map: layers (the book groups) that are switched on and off by clicking them, in the panel or in the map legend;
//  2. SIZE and COLOUR: the circle size shows the chosen measure, the colour shows the group (or the value, light to dark);
//  3. what a CLICK does: a detail card, or selection for comparison.
// A strip at the top of the panel always states, in words, what size, colour and click mean right now. Everything the earlier URLs asked for still works (ids, groups, types,
// level=hoods, metrics=, color=query from the lab).
import { DB } from './data.js?v=4.5';
import { getLang, termText, placeKey } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import { go, STATE, setParams } from './app.js?v=4.5.2';
import { choosePlaces, split } from './scope.js?v=4.5';
import * as A from './analytics.js?v=4.5';
import * as C from './charts.js?v=4.5';
import { mountPlaceMap, TYPE_COLORS, SEQ_GRADIENT } from './maps.js?v=4.5.2';
import { visiblePortals } from './portals.js?v=4.5';
import { colorBook, renderCompare } from './compare.js?v=4.5';
import { seqColor } from './maps.js?v=4.5.2';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const pn = (p) => termText(placeKey(p.id), p.n);
const ALIAS = { yemenites: 'yem' };
const QUICK = ['persons', 'households', 'hhsize', 'age', 'farmers', 'yem', 'hebrew', 'native', 'recent'];
const QUICK_HOODS = ['persons', 'hhsize', 'child', 'seph', 'ashk', 'kol_sep', 'cit_ott', 'founded'];
let ctl = null;
const expanded = new Set();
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
  const groupsAvail = ['עיר', 'מושבות שומרון', 'מושבות הגליל התחתון', 'מושבות הגליל העליון', 'יהודה'];
  const wanted = split(q.groups).filter((g) => groupsAvail.includes(g));
  const st = { metric: A.METRICS[ALIAS[first] ?? first] ? (ALIAS[first] ?? first) : 'persons', on: new Set(q.groups === "none" ? [] : wanted.length ? wanted : groupsAvail), multi: false, cm: 'group', labels: false, noval: true };
  const excluded = new Set(split(q.exclude));
  const sel = new Set(STATE.selection.filter(id=>DB.byId[id]).map(id=>'p:'+id)), colors = colorBook(); colors.sync(sel);
  const hoodMode = () => q.level === 'hoods';

  el.innerHTML = `<div class="atlas3"><div class="a3-map" role="application" aria-label="${esc(tr('מפת המקומות', 'Map of places'))}"></div>
    <button type="button" class="a3-toggle" aria-expanded="true" aria-controls="a3-panel">${tr('הסתרת החלונית', 'Hide panel')}</button>
    <aside class="a3-panel" id="a3-panel"><header class="a3-head"><p class="eyebrow">${tr('אטלס המפקד', 'CENSUS ATLAS')} · 1916–1919</p><h2></h2><p class="small a3-count"></p></header>
      <section class="a3-sec a3-read" aria-live="polite"><div class="rd-row"></div></section>
      <section class="a3-sec"><h4><b class="step">1</b> ${tr('מה מוצג על המפה', 'What is on the map')}</h4><p class="a3-help">${tr('לחצו על החץ ליד כל קבוצה לפתיחת רשימת היישובים; סמנו או בטלו כל יישוב בנפרד.', 'Open each group with its arrow and select individual places.')}</p><div class="a3-sets"></div><div class="a3-layers"></div><div class="a3-toggles"></div><button type="button" class="btn small" data-fit-map>${tr('התאמת המפה למקומות המוצגים','Fit map to visible places')}</button></section>
      <section class="a3-sec"><h4><b class="step">2</b> ${tr('גודל וצבע העיגולים', 'Circle size and colour')}</h4><div class="a3-metrics"></div><div class="a3-colors"></div></section>
      <section class="a3-sec a3-rank-sec"><h4><b class="step">3</b> ${tr('דירוג', 'Ranking')} <small class="a3-unit"></small></h4><div class="a3-find"></div><div class="a3-rank"></div></section>
      <section class="a3-sec a3-actions"><h4><b class="step">4</b> ${tr('מה עושה לחיצה', 'What a click does')}</h4><div class="chips" role="radiogroup" aria-label="${esc(tr('מה עושה לחיצה על עיגול', 'What clicking a circle does'))}"><button type="button" role="radio" data-click="card" aria-checked="true">${tr('חלון פרטים', 'Detail card')}</button><button type="button" role="radio" data-click="select" aria-checked="false">${tr('בחירה להשוואה', 'Select to compare')}</button></div><div class="a3-sel" hidden></div></section>
      <section class="a3-sec"><h4>${tr('שערים ומעבדת המחקר', 'Gateways and the research lab')}</h4><nav class="a3-portals"><a class="lab" href="#/research">${tr('גרפי המחקר: ותק וגודל', 'Research charts: age and size')}</a>${visiblePortals().map((p) => `<a href="#/portals/${p.id}">${esc(tr(p.he, p.en))}</a>`).join('')}</nav></section></aside></div>`;

  const $ = (s) => el.querySelector(s);
  let rows = [], allRows = [], map = null, links = null;
  const gcolor = (g) => DB.meta.regions[g]?.color || '#888';
  const gname = (g) => (DB.meta.regions[g] ? tr(g, DB.meta.regions[g].en) : g);
  const placeColor = (p) => (hoodMode() ? TYPE_COLORS.neighborhood : gcolor(p.g));
  const metricDef = () => (queryMode ? { he: STATE.mapVarLabel, en: STATE.mapVarLabel, unit: STATE.mapUnit || '', kind: 'sum' } : A.METRICS[st.metric]);
  const quick = () => (hoodMode() ? QUICK_HOODS : QUICK).filter((id) => A.METRICS[id]);
  const visible = () => allRows.filter((r) => (hoodMode() || st.on.has(r.p.g)) && !excluded.has(r.p.id));
  const drawRead = () => {
    const m = metricDef();
    $('.a3-read .rd-row').innerHTML = `<span class="rd"><b>${tr('גודל', 'Size')}</b> ${tr('העיגול =', 'of the circle =')} ${esc(tr(m.he, m.en))}</span><span class="rd"><b>${tr('צבע', 'Colour')}</b> = ${st.cm === 'group' ? tr('קבוצת הספר', 'book group') : tr('הערך, מבהיר לכהה', 'the value, light to dark')}</span><span class="rd"><b>${tr('לחיצה', 'Click')}</b> = ${st.multi ? tr('בחירה להשוואה', 'select to compare') : tr('חלון פרטים', 'detail card')}</span>`;
  };
  const drawSets = () => {
    $('.a3-sets').innerHTML = `<div class="chips wrap" role="radiogroup" aria-label="${esc(tr('מערך הנתונים', 'Data set'))}">${[['places', tr('ערים ומושבות', 'Cities & colonies'), ''], ['hoods', tr('שכונות ירושלים', 'Jerusalem neighborhoods'), 'PL058'], ['hoods', tr('שכונות יפו', 'Jaffa neighborhoods'), 'PL059']].map(([lv, label, par]) => `<button type="button" role="radio" data-lv="${lv}" data-par="${par}" aria-checked="${lv === 'places' ? !hoodMode() : hoodMode() && q.parents === par}">${esc(label)}</button>`).join('')}</div>`;
  };
  const drawLayers = () => {
    const m = metricDef(), summable = m.kind === 'sum';
    if (hoodMode()) { $('.a3-layers').innerHTML = `<p class="small">${tr('בשכונות אין חלוקה לקבוצות; כל השכונות מוצגות.', 'Neighborhoods are not split into groups; all are shown.')} (${allRows.length})</p>`; return; }
    const stat = (g) => { const rs = allRows.filter((r) => r.p.g === g), ok = rs.filter((r) => st.on.has(g)&&!excluded.has(r.p.id)&&Number.isFinite(r.v)); return { n: rs.length, sum: ok.reduce((a, r) => a + r.v, 0) }; };
    $('.a3-layers').innerHTML = `<div class="lay-tools"><button type="button" class="linkbtn" data-lay="all">${tr('הדלקת הכול', 'All on')}</button> · <button type="button" class="linkbtn" data-lay="none">${tr('כיבוי הכול', 'All off')}</button></div>` + groupsAvail.map((g) => {
      const s = stat(g), members=allRows.filter(r=>r.p.g===g), n=members.filter(r=>st.on.has(g)&&!excluded.has(r.p.id)).length, on=n>0;
      return `<div class="layer-tree"><div class="layer-head" style="--c:${gcolor(g)}"><button type="button" class="layer-arrow" data-expand="${esc(g)}" aria-expanded="${expanded.has(g)}" aria-label="${esc(gname(g))}">${expanded.has(g)?"▾":"▸"}</button><label class="lay${on ? ' on' : ''}" style="--c:${gcolor(g)}"><input type="checkbox" data-g="${esc(g)}"${on ? ' checked' : ''}><i class="sw" aria-hidden="true"></i><span class="nm">${esc(gname(g))}</span><span class="ct" title="${esc(tr('מספר מקומות', 'places'))}">${n}/${s.n}</span>${summable ? `<span class="sm">${C.fmtv(s.sum, m.unit)}</span>` : ''}<button type="button" class="solo" data-solo="${esc(g)}">${tr('רק זה', 'Only this')}</button></label></div>${expanded.has(g)?`<div class="layer-children">${members.map(r=>`<label><input type="checkbox" data-member="${esc(r.p.id)}" ${st.on.has(g)&&!excluded.has(r.p.id)?"checked":""}> <span>${esc(pn(r.p))}</span><small>${C.fmtv(r.v,m.unit)}</small></label>`).join('')}</div>`:""}</div>`;
    }).join('');
    $('.a3-layers').querySelectorAll('input[data-g]').forEach(c=>{const rs=allRows.filter(r=>r.p.g===c.dataset.g),n=rs.filter(r=>st.on.has(r.p.g)&&!excluded.has(r.p.id)).length;c.indeterminate=n>0&&n<rs.length;c.checked=n===rs.length&&n>0;});
  };
  const drawToggles = () => {
    $('.a3-toggles').innerHTML = `<label class="chk"><input type="checkbox" data-opt="noval"${st.noval ? ' checked' : ''}> ${tr('להציג גם מקומות בלי ערך (אפור)', 'Also show places without a value (grey)')}</label><label class="chk"><input type="checkbox" data-opt="labels"${st.labels ? ' checked' : ''}> ${tr('שמות על המפה (הגדולים ביותר)', 'Names on the map (the largest)')}</label>`;
  };
  const drawMetrics = () => {
    $('.a3-metrics').innerHTML = queryMode ? `<p class="small">${tr('גודל העיגול', 'Circle size')}: ${esc(STATE.mapVarLabel)}</p>` : `<h5>${tr('גודל העיגול מראה', 'Circle size shows')}</h5><div class="chips wrap" role="radiogroup">${quick().map((id) => `<button type="button" role="radio" data-m="${id}" aria-checked="${id === st.metric}">${esc(A.metricName(id))}</button>`).join('')}</div>
      <label class="sel"><select class="a3-more" aria-label="${esc(tr('מדדים נוספים', 'More measures'))}"><option value="">${tr('מדדים נוספים…', 'More measures…')}</option>${A.METRIC_GROUPS.map((g) => { const ids = Object.keys(A.METRICS).filter((id) => A.METRICS[id].grp === g.id && (hoodMode() || !A.METRICS[id].hoodOnly) && !quick().includes(id)); return ids.length ? `<optgroup label="${esc(tr(g.he, g.en))}">${ids.map((id) => `<option value="${id}">${esc(A.metricName(id))}</option>`).join('')}</optgroup>` : ''; }).join('')}</select></label>`;
  };
  const drawColors = () => {
    $('.a3-colors').innerHTML = `<h5>${tr('צבע העיגול', 'Circle colour')}</h5><div class="chips" role="radiogroup"><button type="button" role="radio" data-cm="group" aria-checked="${st.cm === 'group'}">${tr('לפי קבוצה', 'By group')}</button><button type="button" role="radio" data-cm="value" aria-checked="${st.cm === 'value'}">${tr('לפי הערך', 'By value')}</button></div>${st.cm === 'group' ? `<p class="small">${tr('הצבעים הם של השכבות למעלה (וגם של המקרא במפה).', 'The colours are those of the layers above (and of the map legend).')}</p>` : '<div class="a3-grad"></div>'}`;
  };
  const paintGrad = (ok) => {
    const host = $('.a3-grad'); if (!host || !ok.length) return;
    const m = metricDef();
    host.innerHTML = `<div class="ml-grad" style="background:${SEQ_GRADIENT}"></div><div class="ml-range"><span>${C.fmtv(ok[ok.length - 1].v, m.unit)}</span><span>${C.fmtv(ok[0].v, m.unit)}</span></div><p class="small">${tr('בהיר: נמוך. כהה: גבוה.', 'Light: low. Dark: high.')}</p>`;
  };
  const drawControls = () => { drawRead(); drawSets(); drawLayers(); drawToggles(); drawMetrics(); drawColors(); };
  const compute = async () => {
    const ps = choosePlaces({ ...q, groups: '' });
    if (queryMode) allRows = ps.map((p) => ({ p, v: Number.isFinite(STATE.mapValues[p.id]) ? STATE.mapValues[p.id] : null }));
    else allRows = (await A.metricRows(st.metric, ps)).map((r) => ({ p: r.p, v: r.v }));
    rows = visible();
  };
  const paint = (animate, fit) => {
    rows = visible();
    const m = metricDef(), ok = rows.filter((r) => Number.isFinite(r.v)).sort((a, b) => b.v - a.v);
    $('.a3-head h2').textContent = hoodMode() ? (q.parents === 'PL059' ? tr('שכונות יפו', 'Jaffa neighborhoods') : tr('שכונות ירושלים', 'Jerusalem neighborhoods')) : tr('ערים ומושבות על המפה', 'Cities & colonies on the map');
    $('.a3-count').textContent = `${rows.length} ${tr('מקומות מוצגים', 'places shown')}${hoodMode() ? '' : ` ${tr('מתוך', 'of')} ${allRows.length}`} · ${ok.length} ${tr('עם ערך', 'with a value')}`;
    $('.a3-unit').textContent = m.unit ? `(${m.unit})` : '';
    $('.a3-rank').innerHTML = rows.length ? C.rankBars(rows.map((r) => ({ k: 'p:' + r.p.id, label: pn(r.p), sub: r.p.t === 'city' ? tr('עיר', 'city') : r.p.t === 'colony' ? tr('מושבה', 'colony') : '', v: r.v, color: st.cm === 'value' && ok.length ? seqColor((r.v - ok[ok.length - 1].v) / ((ok[0].v - ok[ok.length - 1].v) || 1)) : placeColor(r.p), href: '#/place/' + r.p.id })), { unit: m.unit }) : `<p class="empty">${tr('כל השכבות כבויות. הדליקו שכבה כדי לראות מקומות.', 'All layers are off. Switch a layer on to see places.')}</p>`;
    $('.a3-find').innerHTML = ok.length > 1 ? C.findings([`${tr('הגבוה ביותר', 'Highest')}: <b>${esc(pn(ok[0].p))}</b> (${C.fmtv(ok[0].v, m.unit)})`, `${tr('הנמוך ביותר', 'Lowest')}: <b>${esc(pn(ok[ok.length - 1].p))}</b> (${C.fmtv(ok[ok.length - 1].v, m.unit)})`]) : '';
    paintGrad(ok);
    drawRead();
    map?.update(rows, { animate, fit, unit:m.unit });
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
    box.querySelector('.a3-clear')?.addEventListener('click', () => { sel.clear(); STATE.selection=[]; colors.sync(sel); map?.setSelected(colors.map()); links?.refresh(); drawSel(); });
    await renderCompare(box.querySelector('.cmp-host'), ids.map((id) => DB.byId[id]).filter(Boolean), (k) => colors.of(k));
    links?.refresh();
  };

  await compute(); drawControls();
  if (!el.isConnected) return;
  map = mountPlaceMap($('.a3-map'), rows, { avoidPanel: true, persistent:true, unit: metricDef().unit, colorMode: st.cm, color: placeColor, label: pn, popup, multi: () => st.multi, maxRadius: 26,
    groupsLegend: () => (hoodMode() ? [] : groupsAvail.map((g) => ({ g, label: gname(g), color: gcolor(g), on: st.on.has(g) && allRows.some(r=>r.p.g===g&&!excluded.has(r.p.id)) }))), onGroup: (g) => toggleGroup(g), maxZoom: hoodMode() ? 14 : 10,
    fitPad: () => ({padding:[40,40]}),
    onHover: (k) => { if (k) links?.mark(k, true); else el.querySelectorAll('.hl').forEach((n) => n.classList.remove('hl')); },
    onSelect: (k) => links?.toggle(k) });
  const select = (set) => { STATE.selection=[...set].map(k=>k.slice(2)); colors.sync(set); map?.setSelected(colors.map()); links?.refresh(); drawSel(); };
  if (typeof CSS !== 'undefined') links = C.bindLinks($('.a3-rank'), { sel, colorOf: (k) => colors.of(k), selectable: (k) => k.startsWith('p:'), onHover: (k) => { map?.highlight(k, !!k); }, onSelect: (s) => select(s) });
  paint(false, false); if(sel.size) select(sel);
  const sync = () => setParams('map', '', { ...q, groups: st.on.size === groupsAvail.length ? '' : [...st.on].join('|') || 'none', exclude:[...excluded].join('|'), metrics: queryMode ? '' : st.metric, color: queryMode ? 'query' : '' });
  const refilter = (fit = false) => { drawLayers(); paint(true, fit); map?.refreshLegend?.(); sync(); };
  const setGroup=(g,on)=>{if(on){st.on.add(g);allRows.filter(r=>r.p.g===g).forEach(r=>excluded.delete(r.p.id));}else st.on.delete(g);};
  const toggleGroup = (g) => { setGroup(g,!(st.on.has(g)&&allRows.some(r=>r.p.g===g&&!excluded.has(r.p.id)))); refilter(); };
  const setClickMode = (multi) => { st.multi = multi; el.querySelectorAll('[data-click]').forEach((b) => b.setAttribute('aria-checked', String((b.dataset.click === 'select') === multi))); drawRead(); };
  const onClick = async (e) => {
    const exp=e.target.closest('[data-expand]');if(exp){const g=exp.dataset.expand;expanded.has(g)?expanded.delete(g):expanded.add(g);drawLayers();return;}
    if(e.target.closest('[data-fit-map]')){map?.fit?.();return;}
    const sb = e.target.closest('[data-sel]');
    if (sb) { links?.toggle('p:' + sb.dataset.sel); sb.textContent = sel.has('p:' + sb.dataset.sel) ? tr('ביטול הסימון', 'Unmark') : tr('סימון להשוואה או לצבירה', 'Mark to compare or add up'); return; }
    const solo = e.target.closest('[data-solo]');
    if (solo) { e.preventDefault(); st.on = new Set([solo.dataset.solo]); setGroup(solo.dataset.solo,true); refilter(); return; }
    const lay = e.target.closest('[data-lay]');
    if (lay) { st.on = lay.dataset.lay === 'all' ? new Set(groupsAvail) : new Set(); excluded.clear(); refilter(); return; }
    const ck = e.target.closest('[data-click]');
    if (ck) { setClickMode(ck.dataset.click === 'select'); return; }
    const cm = e.target.closest('[data-cm]'), m = e.target.closest('[data-m]'), lv = e.target.closest('[data-lv]'), tg = e.target.closest('.a3-toggle');
    if (tg) { const open = tg.getAttribute('aria-expanded') !== 'true'; tg.setAttribute('aria-expanded', String(open)); el.querySelector('.atlas3').classList.toggle('panel-closed', !open); tg.textContent = open ? tr('הסתרת החלונית', 'Hide panel') : tr('הצגת החלונית', 'Show panel'); setTimeout(() => map?.map?.invalidateSize(), 260); return; }
    if (cm) { st.cm = cm.dataset.cm; drawColors(); map?.setColorMode(st.cm); paint(false, false); }
    else if (m) { st.metric = m.dataset.m; await compute(); drawMetrics(); drawLayers(); paint(true, false); sync(); }
    else if (lv) { q.level = lv.dataset.lv; q.parents = lv.dataset.par || undefined; st.on = new Set(groupsAvail); excluded.clear(); st.metric = quick().includes(st.metric) ? st.metric : 'persons'; await compute(); drawControls(); paint(true, true); map?.refreshLegend?.(); sync(); }
  };
  const onChange = async (e) => {
    const t = e.target;
    if (t.matches?.('input[data-g]')) { const g = t.dataset.g; setGroup(g,t.checked); refilter(); return; }
    if(t.matches?.('input[data-member]')){const r=allRows.find(r=>r.p.id===t.dataset.member);if(!r)return;const g=r.p.g;if(t.checked){if(!st.on.has(g)){allRows.filter(x=>x.p.g===g).forEach(x=>excluded.add(x.p.id));st.on.add(g);}excluded.delete(r.p.id);}else excluded.add(r.p.id);refilter();return;}
    if (t.matches?.('input[data-opt]')) { if (t.dataset.opt === 'labels') { st.labels = t.checked; map?.setLabels(st.labels); } else { st.noval = t.checked; map?.setNoValue(st.noval); } return; }
    if (t.classList.contains('a3-more') && t.value) { st.metric = t.value; await compute(); drawMetrics(); drawLayers(); paint(true, false); sync(); }
  };
  el.addEventListener('click', onClick); el.addEventListener('change', onChange); map.map?.getContainer().addEventListener('click',onClick);
  ctl = { dispose() { el.removeEventListener('click', onClick); el.removeEventListener('change', onChange); map?.map?.getContainer().removeEventListener('click',onClick); map?.destroy(); } };
}
