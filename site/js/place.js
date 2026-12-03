// Place card: header (book), enrichment block, one table + chart per dimension, toggles
// (as printed / corrected, population, parents / children), flags with provenance, notes, group average.
import { WING, DB, placeShard, dimShard, distribution, isTot } from './data.js?v=4.5';
import { T, getLang, termHTML, termText, placeKey, groupKey, catText } from './i18n.js?v=4.5';
import { esc, fmt, barChart, download, toCSV } from './ui.js?v=4.5';
import { tableHTML, sourceLine, correctedMap, tableCSV, dimName } from './tables.js?v=4.5';
import { go, setParams } from './app.js?v=4.5.2';

const DIM_ORDER = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'M', 'T', 'P', 'Q', 'R', 'S', 'V', 'U'];
const FAM_RANK = { colony_page: 0, chapter: 1, city: 2, entry: 3 };

function picker() {
  const opts = DB.places.filter((p) => ['city','colony'].includes(p.t))
    .map((p) => `<option value="${esc(termText(placeKey(p.id), p.n))} [${p.id}]"></option>`).join('');
  return `<div class="picker"><label>${esc(T('choose_place'))}: <input id="pl-search" list="pl-list" placeholder="${esc(T('search_place'))}" autocomplete="off"></label>
    <datalist id="pl-list">${opts}</datalist></div>`;
}

export async function render(el, arg, params) {
  if (!arg || !DB.byId[arg]) {
    const tr=(h,e)=>getLang()==='he'?h:e;
    const hood=params.level==='hoods';const ps=DB.places.filter(p=>hood?p.t==='neighborhood'&&(!params.parents||params.parents.split('|').includes(p.par)):['city','colony'].includes(p.t));
    el.innerHTML=`<div class="chapter-heading"><p class="eyebrow">${tr('מפתח גאוגרפי','GEOGRAPHICAL INDEX')}</p><h2>${tr('מקומות במפקד','Places in the census')}</h2><p>${tr('ערים ומושבות במפקד. לשכונות נכנסים מתוך תיק עיר האם.','Cities and colonies in the census. Enter neighborhoods through their parent city.')}</p></div>${picker()}<div class="answer-controls"><label>${tr('חיפוש חופשי','Search')} <input id="index-filter" type="search" placeholder="${tr('שם או כתיב חלופי','Name or variant')}"></label><label>${tr('סוג מקום','Place type')} <select id="index-type"><option value="">${tr('הכול','All')}</option>${(hood?['neighborhood']:['colony','city']).map(t=>`<option value="${t}">${esc(T('type_'+t))}</option>`).join('')}</select></label></div><p id="index-count" class="small"></p><div class="place-index-grid" id="index-results"></div>`;
    bindPicker(el);
    const draw=()=>{const needle=el.querySelector('#index-filter').value.toLowerCase(),kind=el.querySelector('#index-type').value;const rows=ps.filter(p=>(!kind||p.t===kind)&&[p.n,p.v,termText(placeKey(p.id),p.n),p.g].some(x=>String(x||'').toLowerCase().includes(needle)));el.querySelector('#index-count').textContent=rows.length+' '+tr('מקומות','places');el.querySelector('#index-results').innerHTML=rows.map(p=>`<a class="index-card" href="#/place/${p.id}"><span class="small">${esc(T('type_'+p.t))} · ${termHTML(groupKey(p.g),p.g)}</span><strong>${termHTML(placeKey(p.id),p.n)}</strong><span>${p.ps==null?'—':fmt(p.ps)} ${tr('נפשות','persons')} · ${p.hh==null?'—':fmt(p.hh)} ${tr('בתי־אב','households')}</span></a>`).join('');};el.querySelector('#index-filter').addEventListener('input',draw);el.querySelector('#index-type').addEventListener('change',draw);draw();
    return;
  }
  const p = DB.byId[arg];
  const sh = await placeShard(p.id);
  const pops = [...new Set(sh.tables.map((t) => t.pop))].sort((a, b) => ['general', 'yemenites', 'workers'].indexOf(a) - ['general', 'yemenites', 'workers'].indexOf(b));
  const pop = pops.includes(params.pop) ? params.pop : (pops[0] || 'general');
  const mode = params.mode === 'corrected' ? 'corrected' : 'printed';
  const sub = ['parents', 'children'].includes(params.sub) ? params.sub : 'all';
  const corrected = mode === 'corrected' ? correctedMap(sh.issues) : null;
  const colFilter = sub === 'all' ? null : (k) => (sub === 'parents' ? /הורים|ההורים/.test(k) || !/בנים/.test(k) : /בנים/.test(k) || !/הורים/.test(k));

  // ---------------- header (book layer)
  const fPrim = (p.f || []).filter((f) => f[0] === 'primary');
  const fSec = (p.f || []).filter((f) => f[0].startsWith('secondary'));
  const found = fPrim.map((f) => `${esc(f[1])}${f[3] ? ` (${esc(f[3])})` : ''}${f[7] && f[7] !== f[1] ? ` <span class="small">(${esc(T('as_printed'))}: ${esc(f[7])})</span>` : ''}${f[6] ? ' <span class="flag" title="' + esc(T('layer_editorial')) + '">⚑</span>' : ''}
      <span class="src">${esc(T('founded_primary'))} · ${esc(T('pdf_page'))} ${esc(f[5])}</span>`).join('<br>');
  const found2 = fSec.map((f) => `${esc(f[1])}${f[3] ? ` (${esc(f[3])})` : ''} — <q>${esc(f[4])}</q>
      <span class="src">${esc(T('founded_secondary'))} · ${esc(T('pdf_page'))} ${esc(f[5])}</span> <span class="flag" title="${esc(T('layer_editorial'))}">⚑</span>`).join('<br>');
  const ce = p.ce ? `${esc(p.ce[0])} ${esc(p.ce[1])}${p.ce[3] ? ` (${esc(p.ce[3])})` : ''}${p.ce[6] !== p.id ? ` <span class="small">— ${esc(T('census_of_city'))}: ${termHTML(placeKey(p.ce[6]), DB.byId[p.ce[6]]?.n)}</span>` : ''}
      <span class="src">${esc(T('pdf_page'))} ${esc(p.ce[5])}</span>` : '—';
  const ages = p.age ? Object.entries(p.age).map(([k, a]) => `${fmt(a[0])} ${esc(T('years'))} <span class="small">(${esc(k === 'primary' ? T('founded_primary') : T('founded_secondary'))})</span>`).join(' · ') : '—';
  const parent = p.par ? `<a href="#/place/${p.par}">${termHTML(placeKey(p.par), DB.byId[p.par]?.n)}</a>` : '';
  const kids = p.ch ? `<p><a class="btn primary" href="#/map?level=hoods&parents=${p.id}">${getLang()==='he'?'מעבר למפת שכונות העיר':'Explore city neighborhoods'}</a> <a class="btn" href="#/query?level=hoods&parents=${p.id}">${getLang()==='he'?'ניתוח שכונות במעבדה':'Analyze neighborhoods'}</a></p><details><summary>${esc(T('type_neighborhood'))} (${p.ch.length})</summary><p class="kids">${p.ch.map((c) => `<a href="#/place/${c}">${termHTML(placeKey(c), DB.byId[c].n)}</a>`).join(' · ')}</p></details>` : '';
  const enrich = `<div class="enrich"><h4>${esc(T('enrichment_block'))} <span class="layer layer-enrichment">${esc(T('layer_enrichment'))}</span></h4>
      <dl><dt>${esc(T('wikidata'))}</dt><dd>${p.q ? `<a href="https://www.wikidata.org/wiki/${esc(p.q)}" rel="noopener" target="_blank">${esc(p.q)}</a>${p.ql ? ' · ' + esc(p.ql) : ''}` : '—'}</dd>
      <dt>${esc(T('location'))}</dt><dd>${p.ll ? esc(p.ll.join(', ')) : esc(T('no_location'))}</dd>
      <dt>${esc(T('coord_method'))}</dt><dd>${esc(p.cm)}${p.cm === 'proxy' ? ' — ' + esc(T('proxy_coord')) : ''}</dd>
      ${p.cn ? `<dt>${esc(T('rv_note'))}</dt><dd>${esc(p.cn)}</dd>` : ''}</dl></div>`;

  el.innerHTML = `<p class="eyebrow"><a href="#/place">${getLang()==='he'?'מפתח מקומות':'Place index'}</a> / <a href="#/map">${getLang()==='he'?'האטלס':'Atlas'}</a></p>${picker()}
    <nav class="diff-local-nav"><a href="#/workspace?table=observations&q=${encodeURIComponent(p.id)}&source=${WING==='draft'?'draft':'printed'}">${getLang()==='he'?'תאי המקור ובקרה':'Source cells & review'}</a><a href="?d=compare#/diff/data?pl=${p.id}" data-wing-link="compare">${getLang()==='he'?'השוואת המקורות':'Compare sources'}</a></nav>
    <article class="card">
      <header class="card-head">
        <h2>${esc(p.n)}${document.documentElement.lang === 'en' ? ` <span class="en-name">${esc(termText(placeKey(p.id), p.n).split(' · ')[0])}</span>` : ''}
          <span class="layer layer-book">${esc(T('layer_book'))}</span>${p.nr ? ` <span class="flag" title="${esc(T('layer_editorial'))}: needs review">⚑</span>` : ''}</h2>
        <dl class="facts">
          ${p.v ? `<dt>${esc(T('variants'))}</dt><dd>${esc(p.v.split('|').join(', '))}</dd>` : ''}
          <dt>${esc(T('type'))}</dt><dd>${esc(T('type_' + p.t))}${parent ? ' · ' + esc(T('parent')) + ' ' + parent : ''}</dd>
          <dt>${esc(T('group'))}</dt><dd>${termHTML(groupKey(p.g), p.g)}</dd>
          ${p.ps ? `<dt>${esc(T('households'))} / ${esc(T('persons'))}</dt><dd>${fmt(p.hh)} / ${fmt(p.ps)} <span class="src">${esc(T('pdf_page'))} ${esc(p.szs ? p.szs[1] : '')}</span></dd>` : ''}
          <dt>${esc(T('founded'))}</dt><dd>${found || '—'}${found2 ? `<details class="sec-date"><summary>${esc(T('founded_secondary'))}</summary>${found2}</details>` : ''}</dd>
          <dt>${esc(T('census_date'))}</dt><dd>${ce}</dd>
          <dt>${esc(T('age_at_census'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span></dt><dd>${ages}</dd>
        </dl>
        ${kids}
      </header>
      ${enrich}
      <div class="toolbar">
        <fieldset><legend>${esc(T('population'))}</legend>${pops.map((x) => `<label><input type="radio" name="pop" value="${x}" ${x === pop ? 'checked' : ''}> ${esc(T('pop_' + x))}</label>`).join('')}</fieldset>
        <fieldset><legend>${esc(T('as_printed'))} / ${esc(T('corrected'))}</legend>
          <label><input type="radio" name="mode" value="printed" ${mode === 'printed' ? 'checked' : ''}> ${esc(T('as_printed'))}</label>
          <label><input type="radio" name="mode" value="corrected" ${mode === 'corrected' ? 'checked' : ''}> ${esc(T('corrected'))}</label></fieldset>
        <fieldset><legend>${esc(T('subgroup'))}</legend>
          ${['all', 'parents', 'children'].map((x) => `<label><input type="radio" name="sub" value="${x}" ${x === sub ? 'checked' : ''}> ${esc(T(x))}</label>`).join('')}</fieldset>
        <a class="btn" href="#/region?g=${encodeURIComponent(p.g)}">${esc(T('region'))}: ${termHTML(groupKey(p.g), p.g)}</a>
      </div>
      ${pops.length > 1 ? `<p class="small note">${esc(T('pop_note'))}</p>` : ''}
      <div id="pl-dims"></div>
      <section class="notes"><h3>${esc(T('notes_book'))}</h3>
        ${sh.notes.length ? `<ul>${sh.notes.map((n) => `<li>${esc(n[1])} <span class="src">${esc(T('pdf_page'))} ${esc(n[2])}</span></li>`).join('')}</ul>` : '<p>—</p>'}
        ${sh.issues.length ? `<details><summary>${esc(T('issues'))} (${sh.issues.length}) <span class="layer layer-editorial">${esc(T('layer_editorial'))}</span></summary><ul class="issues">
          ${sh.issues.map((x) => `<li>${x[0] === 'c' ? '✎' : '⚑'} ${esc(T('pdf_page'))} ${esc(x[2])} · ${esc(x[3])} · ${esc(x[4])} · ${esc(x[5])}${x[0] === 'c' ? ` · ${esc(x[6])} → ${esc(x[7])}` : ''} — ${esc(x[8])} <em>(${esc(T('rv_' + (x[9] === 'needs_source' ? 'needs_source' : x[9] === 'in_review' ? 'in_review' : x[9])))})</em></li>`).join('')}</ul></details>` : ''}
      </section>
    </article>`;
  bindPicker(el);
  const upd = (k, v) => go('place', p.id, { pop, mode, sub, [k]: v });  // focus is dropped on purpose
  el.querySelectorAll('input[name=pop]').forEach((i) => i.addEventListener('change', () => upd('pop', i.value)));
  el.querySelectorAll('input[name=mode]').forEach((i) => i.addEventListener('change', () => upd('mode', i.value)));
  el.querySelectorAll('input[name=sub]').forEach((i) => i.addEventListener('change', () => upd('sub', i.value)));

  // ---------------- dimensions
  const tabs = sh.tables.filter((t) => t.pop === pop);
  const byDim = {};
  tabs.forEach((t) => { (byDim[t.cd] = byDim[t.cd] || []).push(t); });
  // default table of a dimension: not about an earlier year, then the one whose printed total equals the place
  // total (the main table; detail tables such as 'husbands abroad' have smaller totals), then the family rank
  const sizes = new Set([p.hh, p.ps].filter((x) => x));
  const main = (t) => (t.cells.some((c) => (isTot(c.r) || isTot(c.c)) && sizes.has(c.v)) ? 0 : 1);
  Object.values(byDim).forEach((list) => list.sort((a, b) => (a.hist - b.hist) || (main(a) - main(b)) ||
    (FAM_RANK[a.f] - FAM_RANK[b.f]) || (b.cells.length - a.cells.length)));
  const host = el.querySelector('#pl-dims');
  if (!tabs.length) { host.innerHTML = `<p>${esc(T('no_tables'))}</p>`; return; }
  const dims = DIM_ORDER.filter((d) => byDim[d]);
  host.insertAdjacentHTML('beforebegin',`<nav class="place-dim-nav">${dims.map(d=>`<button type="button" class="btn small" data-dim="${d}">${dimName(d)}</button>`).join('')}</nav>`);
  el.querySelectorAll('[data-dim]').forEach(b=>b.onclick=()=>host.querySelector('#dim-'+b.dataset.dim)?.scrollIntoView({behavior:'smooth'}));
  host.innerHTML = dims.map((d) => `<section class="dim" id="dim-${d}"><h3>${dimName(d)}</h3><div class="dim-body"></div></section>`).join('');
  for (const d of dims) {
    const sec = host.querySelector('#dim-' + d + ' .dim-body');
    const list = byDim[d];
    const chosen = Number(params['t' + d] || 0) < list.length ? Number(params['t' + d] || 0) : 0;
    await renderDim(sec, p, d, list, chosen, { corrected, colFilter, issues: sh.issues, pop, params, mode, sub });
  }
  if (params.focus && host.querySelector('#dim-' + params.focus)) host.querySelector('#dim-' + params.focus).scrollIntoView();
}

async function renderDim(sec, p, d, list, chosen, o) {
  const t = list[chosen];
  const sel = list.length > 1 ? `<label class="small">${esc(T('other_sources'))}: <select class="t-sel">${list.map((x, i) =>
    `<option value="${i}" ${i === chosen ? 'selected' : ''}>${esc(x.pdf)} · ${esc(termText('title:' + x.t, x.t))}${x.hist ? ' ⌛' : ''}</option>`).join('')}</select></label>` : '';
  // chart + group average from the dim file (only for the preferred table of the dim file)
  let chart = '', avg = '';
  const dist = distribution(t, { want: 'persons', corrected: o.corrected });
  const items = dist.items.filter((x) => x.value !== null);
  if (items.length > 1 && items.length <= 40 && !['R', 'S', 'U', 'V'].includes(d)) {
    const den = dist.printedTotal ?? dist.computedTotal;
    let gavg = null;
    try { gavg = await groupAverage(p, d, o.pop, dist.col, dist.sec); } catch (e) { gavg = null; }
    chart = barChart(items.map((x) => ({ label: catText(x.label, x.cid), value: x.value, marked: !!x.fl })), {});
    if (den) {
      avg = `<details class="avg"><summary>${esc(T('share'))} / ${esc(T('region_avg'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span></summary>
        <table class="data"><thead><tr><th></th><th>${esc(T('share'))}</th>${gavg ? `<th>${esc(T('region_avg'))}</th>` : ''}</tr></thead><tbody>
        ${items.map((x) => `<tr><th scope="row">${esc(catText(x.label, x.cid))}</th><td class="num">${fmt((100 * x.value) / den, 1)}%</td>
          ${gavg ? `<td class="num">${gavg[x.cid || x.label] !== undefined ? fmt(gavg[x.cid || x.label], 1) + '%' : ''}</td>` : ''}</tr>`).join('')}
        </tbody></table><p class="small">${esc(T('q_denominator'))}: ${fmt(den)} (${esc(catText(dist.col))})${gavg ? ` · ${esc(T('region_avg'))}: ${termHTML(groupKey(p.g), p.g)}, ${gavg._n} ${esc(T('places_word'))}` : ''}</p></details>`;
    }
  }
  sec.innerHTML = `${sel}<p>${sourceLine(t)}${t.hist ? ` <span class="warn">⌛ ${esc(T('historical_table'))}</span>` : ''}</p>
    <div class="dim-grid"><div>${tableHTML(t, o)}</div><div>${chart}${avg}</div></div>
    <button type="button" class="btn small t-csv">${esc(T('export_csv'))}</button>`;
  const s = sec.querySelector('.t-sel');
  if (s) s.addEventListener('change', () => {
    o.params['t' + d] = s.value;
    setParams('place', p.id, { ...o.params, ['t' + d]: s.value });
    renderDim(sec, p, d, list, Number(s.value), o);
  });
  sec.querySelector('.t-csv').addEventListener('click', () => download(`${p.id}_${d}_${t.pdf}.csv`, toCSV(tableCSV(t))));
}

// Average share per category over the places of the same group (computed; same column and section)
async function groupAverage(p, d, pop, col, sec) {
  const D = await dimShard(d);
  const peers = DB.places.filter((q) => q.g === p.g && q.t === p.t);
  const sums = {}; let den = 0, n = 0;
  for (const q of peers) {
    const t = D.get(q.id, pop);
    if (!t) continue;
    const dist = distribution(t, { col, sec });
    if (dist.col !== col) continue;
    const tot = dist.printedTotal ?? dist.computedTotal;
    if (!tot) continue;
    den += tot; n++;
    dist.items.forEach((x) => { const k = x.cid || x.label; sums[k] = (sums[k] || 0) + (x.value || 0); });
  }
  if (n < 2 || !den) return null;
  const out = { _n: n };
  Object.entries(sums).forEach(([k, v]) => { out[k] = (100 * v) / den; });
  return out;
}

function bindPicker(el) {
  const inp = el.querySelector('#pl-search');
  if (!inp) return;
  inp.addEventListener('change', () => {
    const m = inp.value.match(/\[(PL\d+)\]$/);
    if (m) go('place', m[1]);
  });
}
