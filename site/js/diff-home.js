import { acquireHomeMap } from './home-map.js?v=4.5.2';
// Home of the world of differences (v4.1): a full-screen map and one floating panel, like the two atlases.
// Layers = the status of a place (identical, differs by the exiles, ...), size = persons, colour = status or agreement.
import { getLang } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import { loadDiff } from './data.js?v=4.5';
import { addCoast, attachBases } from './basemaps.js?v=4.5.2';
import { mark, PC, DC, RED } from './diff-views.js?v=4.5';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const ST = () => ({ same: [tr('זהה בשני האטלסים', 'identical in both'), '#4f8a5b'], exiles: [tr('נבדל בגולי יפו', 'differs by the Jaffa exiles'), RED], merged_in_print: [tr('איחוד בדפוס', 'merged in the print'), '#5b4a8a'], diff: [tr('נבדל', 'differs'), '#d4733a'], print_only: [tr('רק בדפוס', 'print only'), PC], draft_only: [tr('רק בטיוטה', 'draft only'), DC], none: [tr('אין גודל', 'no size'), '#b9b5a5'] });
let ctl = null; const expanded=new Set();
export function cleanup() { ctl?.dispose(); ctl = null; delete document.body.dataset.diffhome; }

export async function render(el) {
  cleanup(); document.body.dataset.diffhome = '1';
  const [places, ag, ov] = await Promise.all([loadDiff('places.json'), loadDiff('agree.json'), loadDiff('overview.json')]);
  const S = ST(), order = ['same', 'exiles', 'merged_in_print', 'diff', 'print_only', 'draft_only', 'none'], pct = {};
  Object.entries(ag.byplace).forEach(([id, v]) => { const c = v.equal + v.diff + v.exiles; if (c) pct[id] = v.equal / c; });
  const st = { on: new Set(order.filter((k) => k !== 'none')), size: 'max', color: 'status', rank: 'gap', labels: false };
  const excluded=new Set();
  const present = (k) => places.filter((p) => p.st === k).length;
  const pers = (p) => (st.size === 'p' ? p.p?.ps : st.size === 'd' ? p.d?.ps : st.size === 'gap' ? Math.abs((p.d?.ps ?? 0) - (p.p?.ps ?? 0)) : Math.max(p.p?.ps ?? 0, p.d?.ps ?? 0)) || 0;
  const vis = () => places.filter((p) => p.ll && st.on.has(p.st) && !excluded.has(p.id));
  el.innerHTML = `<div class="atlas3"><div class="a3-map" role="application" aria-label="${esc(tr('מפת ההבדלים בין האטלסים', 'Map of the differences between the atlases'))}"></div>
    <button type="button" class="a3-toggle" aria-expanded="true" aria-controls="a3-panel">${tr('הסתרת החלונית', 'Hide panel')}</button>
    <aside class="a3-panel" id="a3-panel"><header class="a3-head"><p class="eyebrow">${tr('עולם ההבדלים', 'WORLD OF DIFFERENCES')} · 1916–1919</p><h2>${tr('הדפוס מול הטיוטה', 'Print against draft')}</h2><p class="small a3-count"></p></header>
      <section class="a3-sec a3-read" aria-live="polite"><div class="rd-row"></div></section>
      <section class="a3-sec"><h4><b class="step">1</b> ${tr('אילו מקומות מוצגים', 'Which places are shown')}</h4><p class="a3-help">${tr('לחצו על החץ ליד כל קבוצה לפתיחת רשימת היישובים; סמנו או בטלו כל יישוב בנפרד.', 'Open each group with its arrow and select individual places.')}</p><div class="a3-layers"></div><button class="btn small" data-fit-map>${tr('התאמת המפה למקומות המוצגים','Fit map to visible places')}</button></section>
      <section class="a3-sec"><h4><b class="step">2</b> ${tr('גודל וצבע', 'Size and colour')}</h4><h5>${tr('גודל העיגול מראה', 'Circle size shows')}</h5><div class="chips wrap" role="radiogroup" data-g="size">${[['max', tr('נפשות (הגדול משניהם)', 'persons (the larger)')], ['p', tr('נפשות בדפוס', 'persons, print')], ['d', tr('נפשות בטיוטה', 'persons, draft')], ['gap', tr('הפער בין האטלסים', 'the gap between atlases')]].map(([v, t]) => `<button type="button" role="radio" data-size="${v}">${esc(t)}</button>`).join('')}</div>
        <h5>${tr('צבע העיגול', 'Circle colour')}</h5><div class="chips" role="radiogroup" data-g="color">${[['status', tr('לפי סטטוס (חצי דפוס, חצי טיוטה)', 'by status (half print, half draft)')], ['agree', tr('לפי אחוז ההסכמה', 'by percent agreement')]].map(([v, t]) => `<button type="button" role="radio" data-color="${v}">${esc(t)}</button>`).join('')}</div><div class="a3-grad"></div></section>
      <section class="a3-sec a3-rank-sec"><h4><b class="step">3</b> ${tr('דירוג', 'Ranking')}</h4><div class="chips" role="radiogroup" data-g="rank">${[['gap', tr('לפי הפער בנפשות', 'by the gap in persons')], ['agree', tr('לפי ההסכמה (הנמוכה ראשונה)', 'by agreement (lowest first)')]].map(([v, t]) => `<button type="button" role="radio" data-rank="${v}">${esc(t)}</button>`).join('')}</div><div class="a3-rank dhr"></div></section>
      <section class="a3-sec"><h4>${tr('עמודי העולם', 'Pages of this world')}</h4><nav class="a3-portals"><a class="lab" href="#/diff/data">${tr('הנתונים: חוקר התאים', 'The numbers: cell explorer')}</a><a href="#/diff/inventory">${tr('המצאי', 'Inventory')}</a><a href="#/diff/exiles">${tr('הפער והגולים', 'The gap and the exiles')}</a><a href="#/diff/knowledge">${tr('סידור הידע', 'Knowledge order')}</a><a href="#/diff/questions">${tr('עשרים שאלות', 'Twenty questions')}</a></nav></section></aside></div>`;
  const $ = (q) => el.querySelector(q), rtl = document.documentElement.dir === 'rtl', side = rtl ? 'left' : 'right';
  const lease = acquireHomeMap($('.a3-map'), side), map = lease.map;
  const layer = L.layerGroup().addTo(map);
  const colAgree = (t) => `rgb(${Math.round(196 - 140 * t)},${Math.round(90 + 90 * t)},${Math.round(70 + 20 * t)})`;
  const popup = (p) => `<div class="place-peek"><p class="eyebrow" style="color:${S[p.st][1]}">${esc(S[p.st][0])}</p><h3>${esc(p.n)}</h3><table class="dpk"><tr><th></th><th style="color:${PC}">${tr('דפוס', 'print')}</th><th style="color:${DC}">${tr('טיוטה', 'draft')}</th></tr><tr><td>${tr('נפשות', 'persons')}</td><td>${p.p ? fmt(p.p.ps) : '·'}</td><td>${p.d ? fmt(p.d.ps) : '·'}</td></tr><tr><td>${tr('בתי אב', 'households')}</td><td>${p.p ? fmt(p.p.hh) : '·'}</td><td>${p.d ? fmt(p.d.hh) : '·'}</td></tr><tr><td>${tr('תאים', 'cells')}</td><td>${fmt(p.op)}</td><td>${fmt(p.od)}</td></tr></table>${p.ex ? `<p class="small">${tr('גולי יפו בטיוטה', 'Jaffa exiles in the draft')}: <b>${fmt(p.ex.ps)}</b></p>` : ''}${pct[p.id] !== undefined ? `<p class="small">${tr('תאים זהים', 'cells identical')}: <b>${Math.round(100 * pct[p.id])}%</b></p>` : ''}${p.p && p.d ? `<a class="btn small primary" href="#/diff/data?pl=${p.id}">${tr('חוקר התאים', 'open the cell explorer')}</a>` : ''}<p class="small"><a href="?d=printed#/place/${p.id}" data-wing-link="printed">${tr('תיק המקום בדפוס', 'record in the print')}</a>${p.d ? ` · <a href="?d=draft#/place/${p.id}" data-wing-link="draft">${tr('בטיוטה', 'in the draft')}</a>` : ''}</p></div>`;
  const draw = (fit) => {
    layer.clearLayers(); const rows = vis(), max = Math.max(...rows.map(pers), 1);
    rows.forEach((p) => {
      const r = Math.round(6 + 20 * Math.sqrt(pers(p) / max)); let m;
      if (st.color === 'status') m = L.marker(p.ll, { icon: L.divIcon({ className: 'dm-icon', html: mark(p, r), iconSize: [2 * r, 2 * r], iconAnchor: [r, r] }), title: p.n });
      else { const a = pct[p.id]; m = L.circleMarker(p.ll, { radius: r, color: '#fff', weight: 1, fillColor: a === undefined ? '#b9b5a5' : colAgree(a), fillOpacity: a === undefined ? 0.5 : 0.9 }); }
      m.addTo(layer).bindPopup(popup(p), { maxWidth: 320 }).bindTooltip(esc(p.n) + (st.labels ? '' : ''), { direction: 'top' });
    });
    if (fit) { const c = rows.map((p) => p.ll); if (c.length) map.fitBounds(c, { padding: [40, 40], maxZoom: 10, animate: false }); }
  };
  const drawPanel = () => {
    $('.a3-count').textContent = `${vis().length} ${tr('מקומות מוצגים מתוך', 'places shown of')} ${places.filter((p) => p.ll).length} · ${ov.places.both} ${tr('בשני האטלסים', 'in both')}`;
    $('.rd-row').innerHTML = `<span class="rd"><b>${tr('גודל', 'Size')}</b> ${tr('העיגול =', 'of the circle =')} ${esc({ max: tr('נפשות', 'persons'), p: tr('נפשות בדפוס', 'persons, print'), d: tr('נפשות בטיוטה', 'persons, draft'), gap: tr('הפער בנפשות', 'the gap in persons') }[st.size])}</span><span class="rd"><b>${tr('צבע', 'Colour')}</b> = ${st.color === 'status' ? tr('חצי שמאל דפוס, חצי ימין טיוטה', 'left half print, right half draft') : tr('אחוז התאים הזהים', 'share of identical cells')}</span><span class="rd"><b>${tr('לחיצה', 'Click')}</b> = ${tr('פרטים וקישור לחוקר התאים', 'details and a link to the cell explorer')}</span>`;
    $('.a3-layers').innerHTML = `<div class="lay-tools"><button type="button" class="linkbtn" data-lay="all">${tr('הדלקת הכול', 'All on')}</button> · <button type="button" class="linkbtn" data-lay="none">${tr('כיבוי הכול', 'All off')}</button></div>` + order.map((k) => { const n = present(k); if (!n) return ''; const members=places.filter(p=>p.st===k), active=members.filter(p=>st.on.has(k)&&!excluded.has(p.id)).length, on=active>0; return `<div class="layer-tree"><div class="layer-head" style="--c:${S[k][1]}"><button type="button" class="layer-arrow" data-expand="${k}" aria-expanded="${expanded.has(k)}" aria-label="${esc(S[k][0])}">${expanded.has(k)?'▾':'▸'}</button><label class="lay${on?' on':''}" style="--c:${S[k][1]}"><input type="checkbox" data-st="${k}" ${active===n?'checked':''}><i class="sw"></i><span class="nm">${esc(S[k][0])}</span><span class="ct">${active}/${n}</span><button type="button" class="solo" data-solo="${k}">${tr('רק זה','Only this')}</button></label></div>${expanded.has(k)?`<div class="layer-children">${members.map(p=>`<label><input type="checkbox" data-member="${esc(p.id)}" ${st.on.has(k)&&!excluded.has(p.id)?'checked':''}><span>${esc(p.n)}</span><small>${fmt(pers(p))}</small></label>`).join('')}</div>`:''}</div>`; }).join('');
    el.querySelectorAll('input[data-st]').forEach(c=>{const m=places.filter(p=>p.st===c.dataset.st),n=m.filter(p=>st.on.has(p.st)&&!excluded.has(p.id)).length;c.indeterminate=n>0&&n<m.length;});
    el.querySelectorAll('[data-size]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.size === st.size)));
    el.querySelectorAll('[data-color]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.color === st.color)));
    el.querySelectorAll('[data-rank]').forEach((b) => b.setAttribute('aria-checked', String(b.dataset.rank === st.rank)));
    $('.a3-grad').innerHTML = st.color === 'agree' ? `<div class="ml-grad" style="background:linear-gradient(90deg,${colAgree(0)},${colAgree(0.5)},${colAgree(1)})"></div><div class="ml-range"><span>${tr('רובם שונים', 'mostly different')}</span><span>${tr('כולם זהים', 'all identical')}</span></div>` : `<div class="legend dfl dfm"><span><svg width="22" height="12"><rect width="11" height="12" fill="${PC}"/><rect x="11" width="11" height="12" fill="${DC}"/></svg>${tr('חצי מלא: יש נתונים באטלס', 'a filled half: the atlas has data')}</span></div>`;
    const rows = vis().filter((p) => (st.rank === 'gap' ? p.p && p.d : pct[p.id] !== undefined)).map((p) => ({ p, v: st.rank === 'gap' ? Math.abs(p.d.ps - p.p.ps) : pct[p.id] })).sort((a, b) => (st.rank === 'gap' ? b.v - a.v : a.v - b.v)).slice(0, 40), mx = Math.max(...rows.map((r) => r.v), 1);
    $('.dhr').innerHTML = rows.length ? rows.map((r) => `<a class="rk dhrk" href="#/diff/data?pl=${r.p.id}"><span class="rk-l">${esc(r.p.n)}</span><span class="rk-b"><i style="width:${Math.round(100 * r.v / mx)}%;background:${st.rank === 'gap' ? S[r.p.st][1] : colAgree(r.v)}"></i></span><b>${st.rank === 'gap' ? fmt(r.v) : Math.round(100 * r.v) + '%'}</b></a>`).join('') : `<p class="empty">${tr('אין מקומות להצגה.', 'No places to show.')}</p>`;
  };
  const onClick = (e) => {
    const exp=e.target.closest('[data-expand]');if(exp){const k=exp.dataset.expand;expanded.has(k)?expanded.delete(k):expanded.add(k);drawPanel();return;}
    if(e.target.closest('[data-fit-map]')){draw(true);return;}
    const solo = e.target.closest('[data-solo]'); if (solo) { e.preventDefault(); st.on = new Set([solo.dataset.solo]);excluded.clear(); drawPanel(); draw(false); return; }
    const lay = e.target.closest('[data-lay]'); if (lay) { st.on = lay.dataset.lay === 'all' ? new Set(order) : new Set();excluded.clear(); drawPanel(); draw(false); return; }
    const b = e.target.closest('[data-size],[data-color],[data-rank]'); if (b) { if (b.dataset.size) st.size = b.dataset.size; if (b.dataset.color) st.color = b.dataset.color; if (b.dataset.rank) st.rank = b.dataset.rank; drawPanel(); draw(false); return; }
    const tg = e.target.closest('.a3-toggle'); if (tg) { const open = tg.getAttribute('aria-expanded') !== 'true'; tg.setAttribute('aria-expanded', String(open)); $('.atlas3').classList.toggle('panel-closed', !open); tg.textContent = open ? tr('הסתרת החלונית', 'Hide panel') : tr('הצגת החלונית', 'Show panel'); setTimeout(() => map.invalidateSize(), 260); }
  };
  const onChange = (e) => { const m=e.target.closest('input[data-member]');if(m){const p=places.find(p=>p.id===m.dataset.member);if(!p)return;if(m.checked){if(!st.on.has(p.st)){places.filter(x=>x.st===p.st).forEach(x=>excluded.add(x.id));st.on.add(p.st);}excluded.delete(p.id);}else excluded.add(p.id);drawPanel();draw(false);return;}const c = e.target.closest('input[data-st]'); if (!c) return; if(c.checked){st.on.add(c.dataset.st);places.filter(p=>p.st===c.dataset.st).forEach(p=>excluded.delete(p.id));}else st.on.delete(c.dataset.st); drawPanel(); draw(false); };
  el.addEventListener('click', onClick); el.addEventListener('change', onChange);
  drawPanel(); draw(lease.fresh);
  requestAnimationFrame(() => { if(lease.host.isConnected)map.invalidateSize({pan:false}); });
  ctl = { dispose() { el.removeEventListener('click', onClick); el.removeEventListener('change', onChange); map.removeLayer(layer); lease.release(); } };
}
