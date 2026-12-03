// Region view: a group of the book (or a free selection of places). For each dimension: the sum over the
// places (computed) beside the printed total of the chapter's summary table and the difference; the
// printed-vs-computed gaps of the chapter pages; a places table with column choice and export.
import { DB, dimShard, unitShard, distribution, norm, GROUP_UNITS, censusYear, isTot } from './data.js?v=4.5';
import { T, termHTML, termText, placeKey, groupKey, catText, getLang } from './i18n.js?v=4.5';
import { esc, fmt, download, toCSV } from './ui.js?v=4.5';
import { dimName, dimText, sourceLine } from './tables.js?v=4.5';
import { go, STATE } from './app.js?v=4.5.2';

const DIMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'P', 'Q'];
const PCOLS = ['type', 'households', 'persons', 'founded', 'census_date', 'age_at_census', 'group'];

export async function render(el, arg, params) {
  const groups = [...Object.keys(DB.meta.regions), 'שכונה בירושלים', 'שכונה ביפו'];
  let places = [], title = '', g = params.g || '';
  if (params.p) {
    const ids = params.p.split(',').filter((x) => DB.byId[x]);
    places = ids.map((x) => DB.byId[x]);
    title = `${T('region_selected')}: ${places.length} ${T('places_word')}`;
    g = '';
  } else if (g) {
    places = DB.places.filter((p) => p.g === g && p.t !== 'aggregate');
    title = termText(groupKey(g), g);
  }
  if(new Set(places.map(p=>p.t)).size>1){
    el.innerHTML=`<h2>${T('region')}</h2><p>${getLang()==='he'?'הבחירה כוללת סוגי מקומות שונים. השוו אותם במעבדה במפות ובגרפים נפרדים, ללא סכום משותף.':'Selection contains different place types. Compare them in the lab without a combined total.'}</p><a class="btn primary" href="#/query?ids=${places.filter(p=>p.t!=='neighborhood').map(p=>p.id).join('|')}">${getLang()==='he'?'השוואת ערים ומושבות':'Compare cities & colonies'}</a><a class="btn" href="#/query?level=hoods&ids=${places.filter(p=>p.t==='neighborhood').map(p=>p.id).join('|')}">${getLang()==='he'?'ניתוח השכונות בנפרד':'Analyze neighborhoods separately'}</a>`;return;
  }
  const pop = ['general', 'yemenites', 'workers'].includes(params.pop) ? params.pop : 'general';
  const excl = params.excl === '1';
  const cols = params.cols ? params.cols.split(',') : PCOLS.slice(0, 6);
  const head = `<h2>${esc(T('region'))}${title ? ': ' + esc(title) : ''}</h2>
    <div class="toolbar">
      <label>${esc(T('group'))}: <select id="r-g"><option value="">—</option>${groups.map((x) => `<option value="${esc(x)}" ${x === g ? 'selected' : ''}>${esc(termText(groupKey(x), x))}</option>`).join('')}</select></label>
      ${STATE.selection.length ? `<a class="btn" href="#/region?p=${STATE.selection.join(',')}">${esc(T('q_scope_map'))} (${STATE.selection.length})</a>` : ''}
      <fieldset><legend>${esc(T('population'))}</legend>${['general', 'yemenites', 'workers'].map((x) => `<label><input type="radio" name="r-pop" value="${x}" ${x === pop ? 'checked' : ''}> ${esc(T('pop_' + x))}</label>`).join('')}</fieldset>
      <label class="chk"><input type="checkbox" id="r-excl" ${excl ? 'checked' : ''}> ${esc(T('exclude_pending'))}</label>
    </div>`;
  if (!places.length) { el.innerHTML = head + `<p>${esc(T('region_choose'))}</p>`; bind(el, params); return; }

  const years = [...new Set(places.map(censusYear).filter(Boolean))];
  const warn = years.length > 1 ? `<p class="warn">⚠ ${esc(T('warn_dates'))}: ${years.sort().map((y) => `${y} (${y - 3761}/${String(y - 3760).slice(-2)})`).join(', ')}</p>` : '';
  const unit = g && GROUP_UNITS[g] && pop === 'general' ? GROUP_UNITS[g][pop] : null;

  el.innerHTML = head + warn + `<p class="small note">${esc(excl ? '' : T('pending_included'))} ${esc(T('pop_note'))}</p>
    <section><h3>${esc(T('places_table'))}</h3><div id="r-places"></div></section>
    <section id="r-dims"></section><section id="r-pvc"></section>`;
  bind(el, params);
  renderPlaces(el.querySelector('#r-places'), places, cols, params);

  let U = null;
  if (unit) { try { U = await unitShard(unit); } catch (e) { U = null; } }
  const host = el.querySelector('#r-dims');
  if (!unit) host.innerHTML = `<p class="small note">${esc(T('no_printed_sum'))}</p>`;
  for (const d of DIMS) {
    let D;
    try { D = await dimShard(d); } catch (e) { continue; }
    const per = [];
    for (const p of places) {
      const t = D.get(p.id, pop);
      if (!t) continue;
      per.push({ p, dist: distribution(t, { want: 'persons', exclude: excl }) });
    }
    if (!per.length) continue;
    // one column for the whole region: the most common one
    const cnt = {};
    per.forEach((x) => { const k = norm(x.dist.col); cnt[k] = (cnt[k] || 0) + 1; });
    const col = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0];
    const used = per.filter((x) => norm(x.dist.col) === col);
    const sums = new Map(); let tot = 0, pending = 0;
    used.forEach(({ dist }) => {
      dist.items.forEach((it) => {
        const k = norm(it.label);
        const e = sums.get(k) || { label: it.label, cid: it.cid, v: 0, n: 0, fl: 0 };
        e.v += it.value || 0; e.n++; if (it.fl) e.fl++;
        sums.set(k, e);
      });
      tot += dist.printedTotal ?? dist.computedTotal;
    });
    // printed chapter total (summary table of the chapter: the 'סך-הכל' block)
    let printed = null, ptab = null;
    if (U) {
      const cand = U.tables.filter((t) => t.cd === d && t.sp === 'סך-הכל' && t.pop === pop);
      for (const t of cand) {
        const m = new Map();
        t.cells.filter((c) => norm(c.k) === col && (!c.sec || c.sec === t.cells[0].sec)).forEach((c) => {
          const label = isTot(c.r) ? c.c : c.r;
          m.set(norm(label), c);
        });
        if (m.size) { printed = m; ptab = t; break; }
      }
    }
    const rows = [...sums.values()].map((e) => {
      const pc = printed ? printed.get(norm(e.label)) : null;
      const pv = pc ? pc.v : null;
      return `<tr><th scope="row">${esc(catText(e.label, e.cid))}${e.fl ? ` <span class="flag" title="${esc(T('pending_included'))}">⚑</span>` : ''}</th>
        <td class="num">${fmt(e.v)}</td>${printed ? `<td class="num">${pc ? esc(pc.p) : ''}</td><td class="num ${pv !== null && pv !== e.v ? 'gap' : ''}">${pv !== null ? fmt(e.v - pv) : ''}</td>` : ''}</tr>`;
    }).join('');
    const ptot = printed ? [...printed.entries()].find(([k]) => isTot(k)) : null;
    const sec = document.createElement('section');
    sec.className = 'dim';
    sec.innerHTML = `<h3>${dimName(d)} <span class="small">(${esc(catText(used[0].dist.col))}, ${used.length} ${esc(T('places_word'))})</span></h3>
      <div class="scroll"><table class="data"><thead><tr><th></th><th>${esc(T('computed_sum'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span></th>
      ${printed ? `<th>${esc(T('printed_sum'))} <span class="layer layer-book">${esc(T('layer_book'))}</span></th><th>${esc(T('difference'))}</th>` : ''}</tr></thead>
      <tbody>${rows}<tr class="tot"><th>${esc(T('total'))}</th><td class="num">${fmt(tot)}</td>${printed ? `<td class="num">${ptot ? esc(ptot[1].p) : ''}</td><td class="num">${ptot && ptot[1].v !== null ? fmt(tot - ptot[1].v) : ''}</td>` : ''}</tr></tbody></table></div>
      ${ptab ? `<p>${sourceLine(ptab)}</p>` : ''}`;
    host.appendChild(sec);
  }
  if (U && U.pvc && U.pvc.length) renderPVC(el.querySelector('#r-pvc'), U, params);
}

function renderPlaces(host, places, cols, params) {
  const val = (p, c) => {
    switch (c) {
      case 'type': return T('type_' + p.t);
      case 'households': return p.hh ?? '';
      case 'persons': return p.ps ?? '';
      case 'founded': { const f = (p.f || []).find((x) => x[0] === 'primary'); return f ? f[1] : ''; }
      case 'census_date': return p.ce ? `${p.ce[0]} ${p.ce[1]}` : '';
      case 'age_at_census': return p.age && p.age.primary ? p.age.primary[0] : '';
      case 'group': return termText(groupKey(p.g), p.g);
      default: return '';
    }
  };
  const lab = (c) => T(c);
  host.innerHTML = `<details><summary>${esc(T('columns'))}</summary>${PCOLS.map((c) => `<label class="chk"><input type="checkbox" value="${c}" ${cols.includes(c) ? 'checked' : ''}> ${esc(lab(c))}</label>`).join(' ')}</details>
    <div class="scroll"><table class="data sortable"><thead><tr><th>${esc(T('place'))}</th>${cols.map((c) => `<th>${esc(lab(c))}</th>`).join('')}</tr></thead>
    <tbody>${places.map((p) => `<tr><th scope="row"><a href="#/place/${p.id}">${termHTML(placeKey(p.id), p.n)}</a></th>${cols.map((c) => `<td class="${['households', 'persons', 'age_at_census'].includes(c) ? 'num' : ''}">${esc(typeof val(p, c) === 'number' ? fmt(val(p, c)) : val(p, c))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <button type="button" class="btn small" id="r-csv">${esc(T('export_csv'))}</button>`;
  host.querySelectorAll('details input').forEach((i) => i.addEventListener('change', () => {
    const sel = [...host.querySelectorAll('details input:checked')].map((x) => x.value);
    go('region', '', { ...params, cols: sel.join(',') });
  }));
  host.querySelector('#r-csv').addEventListener('click', () => {
    download('region_places.csv', toCSV([['place_id', 'name_printed', ...cols], ...places.map((p) => [p.id, p.n, ...cols.map((c) => val(p, c))])]));
  });
}

function renderPVC(host, U, params) {
  const gapsOnly = params.gaps !== '0';
  const rows = U.pvc.filter((r) => !gapsOnly || r[11] !== 0);
  host.innerHTML = `<h3>${esc(T('pvc_title'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span></h3>
    <label class="chk"><input type="checkbox" id="pvc-gaps" ${gapsOnly ? 'checked' : ''}> ${esc(T('pvc_only_gaps'))}</label>
    <p class="small">${U.pvc.length} · ${esc(T('difference'))} ≠ 0: ${U.pvc.filter((r) => r[11] !== 0).length}</p>
    <div class="scroll"><table class="data"><thead><tr><th>${esc(T('pdf_page'))}</th><th>${esc(T('table'))}</th><th>${esc(T('subgroup'))}</th><th>${esc(T('value'))}</th>
      <th></th><th>${esc(T('printed_sum'))}</th><th>${esc(T('computed_sum'))}</th><th>${esc(T('difference'))}</th></tr></thead><tbody>
    ${rows.slice(0, 400).map((r) => `<tr><td>${esc(r[0])}</td><td>${dimName(r[1])}<br><span class="small">${termHTML('title:' + r[2], r[2])}</span></td><td>${esc(r[3])}</td>
      <td>${esc(catText(r[4]))} / ${esc(catText(r[5]))}</td><td>${esc(T('pvc_basis_' + r[6]))}</td><td class="num">${esc(r[8])}</td><td class="num">${fmt(r[10])}</td>
      <td class="num ${r[11] ? 'gap' : ''}">${fmt(r[11])}</td></tr>`).join('')}</tbody></table></div>`;
  host.querySelector('#pvc-gaps').addEventListener('change', (e) => go('region', '', { ...params, gaps: e.target.checked ? '' : '0' }));
}

function bind(el, params) {
  const s = el.querySelector('#r-g');
  if (s) s.addEventListener('change', () => go('region', '', { g: s.value, pop: params.pop }));
  el.querySelectorAll('input[name=r-pop]').forEach((i) => i.addEventListener('change', () => go('region', '', { ...params, pop: i.value })));
  const x = el.querySelector('#r-excl');
  if (x) x.addEventListener('change', () => go('region', '', { ...params, excl: x.checked ? '1' : '' }));
}
