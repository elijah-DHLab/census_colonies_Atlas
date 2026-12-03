// Query builder: scope -> population -> dimension (and a printed cross-tab only where the book prints one)
// -> measure -> filters (categories; a condition on places = separate margins) -> output (table, chart,
// map colouring, CSV/JSON, permalink with the data version, citation). The availability matrix is built
// from the cells (xtabs.json), not written by hand.
import { DB, load, dimShard, placeShard, unitShard, distribution, norm, GROUP_UNITS, isHouseholdCol } from './data.js?v=4.5';
import { T, termHTML, termText, placeKey, groupKey, catText, catHTML, getLang } from './i18n.js?v=4.5';
import { esc, fmt, download, toCSV, stackedBars, legend, PALETTE, copyText } from './ui.js?v=4.5';
import { tableHTML, sourceLine, dimName, dimText } from './tables.js?v=4.5';
import { go, STATE } from './app.js?v=4.5.2';

const QDIMS = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I', 'J', 'K', 'L', 'P', 'Q', 'T'];
const LEVELS = ['colony', 'chapter', 'city', 'neighborhood', 'entry'];

function scopePlaces(q) {
  if (q.sc === 'places' || q.sc === 'map') {
    const ids = (q.sc === 'map' ? STATE.selection : (q.p || '').split(',')).filter((x) => DB.byId[x]);
    return ids.map((x) => DB.byId[x]).filter(p=>q.level==='hoods'?p.t==='neighborhood':['city','colony'].includes(p.t));
  }
  return DB.places.filter((p) => p.g === q.g && p.t !== 'aggregate');
}

export async function render(el, arg, params) {
  const q = {
    level: params.level==='hoods'?'hoods':'places', sc: params.sc || 'group', g: params.g || 'מושבות שומרון', p: params.p || '', pop: params.pop || 'general',
    d: QDIMS.includes(params.d) ? params.d : 'A', m: ['households', 'persons', 'pct'].includes(params.m) ? params.m : 'persons',
    cats: params.cats || '', cd: params.cd || '', cc: params.cc || '', cmin: params.cmin || '', x: params.x || '',
    k: params.k || '',
  };
  const groups = q.level==='hoods'?['שכונה בירושלים','שכונה ביפו']:Object.keys(DB.meta.regions);
  if(!groups.includes(q.g))q.g=groups[0];
  const places = scopePlaces(q);
  const xt = await load('xtabs.json');
  const set = (o) => go('advanced', '', { ...q, ...o, v: DB.meta.version });

  el.innerHTML = `<p><a href="#/advanced?level=places">${getLang()==='he'?'ערים ומושבות':'Cities & colonies'}</a> · <a href="#/advanced?level=hoods">${getLang()==='he'?'שכונות בלבד':'Neighborhoods only'}</a></p><h2>${esc(T('query'))}</h2>
  <form class="qb" onsubmit="return false">
    <fieldset><legend>${esc(T('q_scope'))}</legend>
      <label><input type="radio" name="sc" value="group" ${q.sc === 'group' ? 'checked' : ''}> ${esc(T('q_scope_group'))}</label>
      <select id="q-g" ${q.sc !== 'group' ? 'disabled' : ''}>${groups.map((g) => `<option value="${esc(g)}" ${g === q.g ? 'selected' : ''}>${esc(termText(groupKey(g), g))}</option>`).join('')}</select>
      <label><input type="radio" name="sc" value="places" ${q.sc === 'places' ? 'checked' : ''}> ${esc(T('q_scope_places'))}</label>
      <input id="q-add" list="q-pl" placeholder="${esc(T('q_add_place'))}" ${q.sc !== 'places' ? 'disabled' : ''}>
      <datalist id="q-pl">${DB.places.filter((p) => q.level==='hoods'?p.t==='neighborhood':['city','colony'].includes(p.t)).map((p) => `<option value="${esc(termText(placeKey(p.id), p.n))} [${p.id}]"></option>`).join('')}</datalist>
      <label><input type="radio" name="sc" value="map" ${q.sc === 'map' ? 'checked' : ''} ${STATE.selection.length ? '' : 'disabled'}> ${esc(T('q_scope_map'))} (${STATE.selection.length})</label>
      <p class="chips">${places.map((p) => `<span class="chip">${termHTML(placeKey(p.id), p.n)}${q.sc === 'places' ? ` <button type="button" data-rm="${p.id}" aria-label="x">×</button>` : ''}</span>`).join('')}
        ${q.sc === 'places' && places.length ? `<button type="button" class="btn small" id="q-clear">${esc(T('q_clear'))}</button>` : ''}</p>
    </fieldset>
    <fieldset><legend>${esc(T('q_pop'))}</legend>${['general', 'yemenites', 'workers'].map((x) => `<label><input type="radio" name="pop" value="${x}" ${x === q.pop ? 'checked' : ''}> ${esc(T('pop_' + x))}</label>`).join('')}
      <p class="small">${esc(T('pop_note'))}</p></fieldset>
    <fieldset><legend>${esc(T('q_dim'))}</legend>
      <select id="q-d">${QDIMS.filter((d) => DB.meta.dim_files.includes(d)).map((d) => `<option value="${d}" ${d === q.d ? 'selected' : ''}>${esc(dimText(d))}</option>`).join('')}</select>
      <div id="q-xt"></div></fieldset>
    <fieldset><legend>${esc(T('q_measure'))}</legend>${['households', 'persons', 'pct'].map((x) => `<label><input type="radio" name="m" value="${x}" ${x === q.m ? 'checked' : ''}> ${esc(T(x === 'pct' ? 'share' : x))}</label>`).join('')}
      <label>${esc(T('columns'))}: <select id="q-k"></select></label></fieldset>
    <fieldset><legend>${esc(T('q_filter'))}</legend><div id="q-cats"></div>
      <details ${q.cd ? 'open' : ''}><summary>${esc(T('q_place_cond'))}</summary><p class="small">${esc(T('q_place_cond_help'))}</p>
        <label>${esc(T('q_cond_dim'))}: <select id="q-cd"><option value="">—</option>${QDIMS.filter((d) => DB.meta.dim_files.includes(d)).map((d) => `<option value="${d}" ${d === q.cd ? 'selected' : ''}>${esc(dimText(d))}</option>`).join('')}</select></label>
        <label>${esc(T('q_cond_cat'))}: <select id="q-cc"></select></label>
        <label>${esc(T('q_cond_min'))}: <input id="q-cmin" type="number" min="0" max="100" step="1" value="${esc(q.cmin)}" style="width:5em"></label>
      </details></fieldset>
  </form>
  <section id="q-xt-out"></section>
  <section id="q-out"></section>
  <section class="matrix"><details><summary>${esc(T('q_matrix'))}</summary><div id="q-matrix"></div></details></section>`;

  // ---- events
  el.querySelectorAll('input[name=sc]').forEach((i) => i.addEventListener('change', () => set({ sc: i.value, p: i.value === 'map' ? STATE.selection.join(',') : q.p })));
  el.querySelector('#q-g').addEventListener('change', (e) => set({ g: e.target.value, cats: '' }));
  el.querySelector('#q-add').addEventListener('change', (e) => {
    const m = e.target.value.match(/\[(PL\d+)\]$/);
    if (m) set({ p: [...new Set([...(q.p ? q.p.split(',') : []), m[1]])].join(',') });
  });
  el.querySelectorAll('[data-rm]').forEach((b) => b.addEventListener('click', () => set({ p: q.p.split(',').filter((x) => x !== b.dataset.rm).join(',') })));
  const clr = el.querySelector('#q-clear'); if (clr) clr.addEventListener('click', () => set({ p: '' }));
  el.querySelectorAll('input[name=pop]').forEach((i) => i.addEventListener('change', () => set({ pop: i.value })));
  el.querySelector('#q-d').addEventListener('change', (e) => set({ d: e.target.value, cats: '', x: '' }));
  el.querySelectorAll('input[name=m]').forEach((i) => i.addEventListener('change', () => set({ m: i.value })));
  el.querySelector('#q-cd').addEventListener('change', (e) => set({ cd: e.target.value, cc: '' }));
  el.querySelector('#q-cmin').addEventListener('change', (e) => set({ cmin: e.target.value }));

  renderMatrix(el.querySelector('#q-matrix'), xt);
  renderXT(el.querySelector('#q-xt'), q, places, xt, set);
  if (!places.length) { el.querySelector('#q-out').innerHTML = `<p>${esc(T('region_choose'))}</p>`; return; }

  // ---- compute the distribution per place (computed layer)
  const D = await dimShard(q.d);
  const per = [];
  for (const p of places) {
    const t = D.get(p.id, q.pop);
    if (!t) continue;
    per.push({ p, t, dist: distribution(t, { want: q.m === 'households' ? 'households' : 'persons', col: q.k || undefined }) });
  }
  // column choice (e.g. parents / children / total) - the columns printed in the chosen tables
  const allCols = [...new Set(per.flatMap((x) => x.dist.columns))];
  el.querySelector('#q-k').innerHTML = `<option value="">${esc(T('all'))} / ${esc(T('total'))}</option>` +
    allCols.map((c) => `<option value="${esc(c)}" ${c === q.k ? 'selected' : ''}>${esc(catText(c))}</option>`).join('');
  el.querySelector('#q-k').addEventListener('change', (e) => set({ k: e.target.value }));
  // condition on places (separate margins)
  let condNote = '';
  const ccSel = el.querySelector('#q-cc');
  if (q.cd) {
    const D2 = await dimShard(q.cd);
    const labs = new Map();
    const shares = {};
    for (const p of places) {
      const t = D2.get(p.id, q.pop);
      if (!t) continue;
      const dist = distribution(t, {});
      dist.items.forEach((x) => labs.set(norm(x.label), x));
      const den = dist.printedTotal ?? dist.computedTotal;
      const it = dist.items.find((x) => norm(x.label) === norm(q.cc));
      shares[p.id] = den && it ? (100 * (it.value || 0)) / den : 0;
    }
    ccSel.innerHTML = `<option value="">—</option>` + [...labs.values()].map((x) => `<option value="${esc(x.label)}" ${norm(x.label) === norm(q.cc) ? 'selected' : ''}>${esc(catText(x.label, x.cid))}</option>`).join('');
    ccSel.addEventListener('change', (e) => set({ cc: e.target.value }));
    if (q.cc && q.cmin !== '') {
      const before = per.length;
      for (let i = per.length - 1; i >= 0; i--) if (!(shares[per[i].p.id] >= Number(q.cmin))) per.splice(i, 1);
      condNote = `${dimText(q.cd)}: ${catText(q.cc)} ≥ ${q.cmin}% → ${per.length}/${before} ${T('places_word')}. ${T('q_place_cond_help')}`;
    }
  }
  if (!per.length) { el.querySelector('#q-out').innerHTML = `<p>${esc(T('no_data'))}</p>${condNote ? `<p class="warn">${esc(condNote)}</p>` : ''}`; return; }

  // categories: union by printed label, ordered by total
  const agg = new Map();
  per.forEach(({ dist }) => dist.items.forEach((x) => {
    const k = norm(x.label);
    const e = agg.get(k) || { label: x.label, cid: x.cid, v: 0 };
    e.v += x.value || 0; agg.set(k, e);
  }));
  const allCats = [...agg.values()].sort((a, b) => b.v - a.v);
  const chosen = q.cats ? q.cats.split('|').filter((c) => agg.has(norm(c))) : allCats.slice(0, 12).map((c) => c.label);
  el.querySelector('#q-cats').innerHTML = `<details><summary>${esc(T('q_cats'))} (${chosen.length}/${allCats.length})</summary><div class="cats">
    ${allCats.map((c) => `<label class="chk"><input type="checkbox" value="${esc(c.label)}" ${chosen.some((x) => norm(x) === norm(c.label)) ? 'checked' : ''}> ${esc(catText(c.label, c.cid))}</label>`).join('')}</div></details>`;
  el.querySelectorAll('#q-cats input').forEach((i) => i.addEventListener('change', () => set({ cats: [...el.querySelectorAll('#q-cats input:checked')].map((x) => x.value).join('|') })));

  // ---- result table
  const colsUsed = [...new Set(per.map((x) => x.dist.col))];
  const rows = per.map(({ p, t, dist }) => {
    const den = dist.printedTotal ?? dist.computedTotal;
    const vals = chosen.map((c) => {
      const it = dist.items.find((x) => norm(x.label) === norm(c));
      if (!it || it.value === null) return null;
      return q.m === 'pct' ? (den ? (100 * it.value) / den : null) : it.value;
    });
    return { p, t, dist, den, vals };
  });
  const unit = q.m === 'pct' ? '%' : '';
  const cite = citation(q, places);
  const permalink = location.href.split('#')[0] + '#/advanced?' + new URLSearchParams({ ...Object.fromEntries(Object.entries(q).filter(([, v]) => v)), v: DB.meta.version }).toString();
  const keys = chosen.map((c, i) => ({ key: c, label: catText(c), color: PALETTE[i % PALETTE.length] }));
  const out = el.querySelector('#q-out');
  out.innerHTML = `<h3>${esc(T('q_result'))} <span class="layer layer-book">${esc(T('layer_book'))}</span>${q.m === 'pct' ? ` <span class="layer layer-computed">${esc(T('layer_computed'))}</span>` : ''}</h3>
    ${condNote ? `<p class="warn">⚠ ${esc(condNote)}</p>` : ''}
    <p class="small">${esc(dimText(q.d))} · ${esc(T('pop_' + q.pop))} · ${esc(T('value'))}: ${colsUsed.map((c) => esc(catText(c))).join(', ')}${q.m === 'pct' ? ' · ' + esc(T('q_denominator')) : ''}
      ${q.m === 'households' && !colsUsed.every(isHouseholdCol) ? ` · <span class="warn">${esc(T('households'))}: ${esc(T('no_data'))} → ${esc(T('persons'))}</span>` : ''}</p>
    <div class="scroll"><table class="data"><thead><tr><th>${esc(T('place'))}</th>${chosen.map((c) => `<th>${catHTML(c, agg.get(norm(c)).cid)}</th>`).join('')}<th>${esc(T('total'))}</th><th>${esc(T('source'))}</th></tr></thead>
      <tbody>${rows.map((r) => `<tr><th scope="row"><a href="#/place/${r.p.id}">${termHTML(placeKey(r.p.id), r.p.n)}</a></th>${r.vals.map((v) => `<td class="num">${v === null ? '' : fmt(v, q.m === 'pct' ? 1 : 0) + unit}</td>`).join('')}
        <td class="num">${fmt(r.den)}</td><td class="small">PDF ${esc(r.t.pdf)}</td></tr>`).join('')}</tbody></table></div>
    <div class="q-actions">
      <button type="button" class="btn" id="q-csv">${esc(T('export_csv'))}</button>
      <button type="button" class="btn" id="q-json">${esc(T('export_json'))}</button>
      <button type="button" class="btn" id="q-map">${esc(T('q_color_map'))}</button>
      <button type="button" class="btn" id="q-link">${esc(T('q_permalink'))}</button>
    </div>
    <h4>${esc(T('q_chart'))}</h4>
    ${stackedBars(rows.map((r) => ({ label: termText(placeKey(r.p.id), r.p.n), parts: chosen.map((c, i) => ({ key: c, value: r.vals[i] || 0 })) })), keys)}${legend(keys)}
    <h4>${esc(T('q_cite'))}</h4><p class="cite">${esc(cite)}</p>`;
  const exportRows = [['place_id', 'name_printed', ...chosen, 'total', 'pdf_page', 'measure', 'population', 'dimension', 'data_version'],
    ...rows.map((r) => [r.p.id, r.p.n, ...r.vals.map((v) => (v === null ? '' : v)), r.den, r.t.pdf, q.m, q.pop, q.d, DB.meta.version])];
  out.querySelector('#q-csv').addEventListener('click', () => download(`query_${q.d}.csv`, toCSV(exportRows)));
  out.querySelector('#q-json').addEventListener('click', () => download(`query_${q.d}.json`, JSON.stringify({ query: q, version: DB.meta.version, citation: cite, rows: exportRows }, null, 1), 'application/json'));
  out.querySelector('#q-link').addEventListener('click', (e) => { copyText(permalink); e.target.textContent = T('q_copied'); });
  out.querySelector('#q-map').addEventListener('click', () => {
    const c0 = chosen[0];
    STATE.mapValues = {};
    rows.forEach((r) => { const it = r.dist.items.find((x) => norm(x.label) === norm(c0)); STATE.mapValues[r.p.id] = it && r.den ? (100 * (it.value || 0)) / r.den : null; });
    STATE.mapVar = 'query'; STATE.mapUnit='%';
    STATE.mapVarLabel = `${dimText(q.d)}: ${catText(c0)} (%)`;
    go('map', '', { color: 'query', level:q.level, ids:rows.map(r=>r.p.id).join('|') });
  });
}

function citation(q, places) {
  const scope = q.sc === 'group' ? termText(groupKey(q.g), q.g) : places.map((p) => p.n).join(', ');
  const today = new Date().toISOString().slice(0, 10);
  return getLang() === 'he'
    ? `מפקד יהודי ארץ ישראל, 1916–1919: מסד נתונים (גרסת נתונים ${DB.meta.version}). שאילתה: ${dimText(q.d)}, ${T('pop_' + q.pop)}, ${scope}. מעבדת אליהו, אוניברסיטת חיפה. נצפה ${today}. מקור הנתונים: ספירת יהודי ארץ ישראל (המשרד הארצישראלי, יפו, תרע"ח–תרע"ט).`
    : `Census of the Jews of Palestine, 1916–1919: a browsable database (data version ${DB.meta.version}). Query: ${dimText(q.d)}, ${T('pop_' + q.pop)}, ${scope}. eLijah-Lab, University of Haifa. Accessed ${today}. Source: the printed census (Palestine Office, Jaffa, 1918–1919).`;
}

// Printed cross-tabs available for the chosen dimension and scope
async function renderXT(host, q, places, xt, set) {
  const ids = new Set(places.map((p) => p.id));
  const units = new Set();
  places.forEach((p) => { const gu = GROUP_UNITS[p.g]; if (gu) units.add(gu[q.pop] || gu.general); });
  const hoodCities = new Set(places.filter((p) => p.t === 'neighborhood' || p.ch).map((p) => (p.t === 'neighborhood' ? p.par : p.id)));
  const list = xt.xt.filter((x) => (x.cd === q.d || x.rd === q.d) && x.pop === q.pop &&
    (ids.has(x.own) || units.has(x.own) || (x.own === 'neighborhoods' && [...hoodCities].some((c) => (c === 'PL058' && x.u === 'A-JERUSALEM') || (c === 'PL059' && x.u === 'A-JAFFA')))));
  if (!list.length) { host.innerHTML = `<p class="small">${esc(T('q_dim2'))}: ${esc(T('q_xt_none'))}</p>`; return; }
  host.innerHTML = `<label>${esc(T('q_dim2'))}: <select id="q-x"><option value="">—</option>${list.map((x, i) =>
    `<option value="${i}" ${String(i) === q.x ? 'selected' : ''}>${esc(x.rd === 'A' ? dimText('A') : x.rd === 'R' ? T('type_neighborhood') : '…')} × ${esc(dimText(x.cd))} · ${esc(x.own === 'neighborhoods' ? x.u : termText(placeKey(x.own), DB.byId[x.own]?.n || x.own))} · PDF ${esc(x.pdf)}</option>`).join('')}</select></label>
    <p class="small">${esc(T('q_xt_note'))}</p>`;
  host.querySelector('#q-x').addEventListener('change', (e) => set({ x: e.target.value }));
  if (q.x === '' || !list[Number(q.x)]) return;
  const x = list[Number(q.x)];
  const outEl = document.getElementById('q-xt-out');
  if (x.own === 'neighborhoods') {
    outEl.innerHTML = `<p class="small">→ <a href="#/query?sc=group&g=${encodeURIComponent(x.u === 'A-JAFFA' ? 'שכונה ביפו' : 'שכונה בירושלים')}&d=${x.cd}&pop=${q.pop}">${esc(T('q_scope_group'))}: ${esc(termText(groupKey(x.u === 'A-JAFFA' ? 'שכונה ביפו' : 'שכונה בירושלים')))}</a> (PDF ${esc(x.pdf)}, ${termHTML('title:' + x.t, x.t)})</p>`;
    return;
  }
  const sh = DB.byId[x.own] ? await placeShard(x.own) : await unitShard(x.own);
  const t = sh.tables.find((tt) => tt.id === x.tid);
  if (t) outEl.innerHTML = `<h3>${esc(T('q_dim2'))} <span class="layer layer-book">${esc(T('layer_book'))}</span></h3><p class="small">${esc(T('q_xt_note'))}</p>
    <p>${sourceLine(t)}</p>${tableHTML(t, { maxRows: 300 })}`;
}

function renderMatrix(host, xt) {
  const dims = [...new Set(xt.avail.map((a) => a[1]))].sort();
  const cell = (lv, d) => {
    const pops = xt.avail.filter((a) => a[0] === lv && a[1] === d);
    return pops.length ? pops.map((a) => `${T('pop_' + a[2])[0]}:${a[3]}`).join(' ') : '';
  };
  const xtRows = {};
  xt.xt.forEach((x) => { const k = `${x.lvl}|${x.rd}|${x.cd}`; xtRows[k] = (xtRows[k] || 0) + 1; });
  host.innerHTML = `<p class="small">${esc(T('q_matrix_note'))} <span class="layer layer-computed">${esc(T('layer_computed'))}</span></p>
    <div class="scroll"><table class="data"><thead><tr><th></th>${LEVELS.map((l) => `<th>${esc(T('lvl_' + l))}</th>`).join('')}</tr></thead><tbody>
    ${dims.map((d) => `<tr><th scope="row">${dimName(d)}</th>${LEVELS.map((l) => `<td class="small">${esc(cell(l, d))}</td>`).join('')}</tr>`).join('')}</tbody></table></div>
    <h5>${esc(T('q_dim2'))}</h5><div class="scroll"><table class="data"><thead><tr><th>${esc(T('lvl_' + 'city'))}/${esc(T('lvl_chapter'))}</th><th>×</th><th>${esc(T('q_dim'))}</th><th>#</th></tr></thead><tbody>
    ${Object.entries(xtRows).sort().map(([k, n]) => { const [lv, rd, cd] = k.split('|'); return `<tr><td>${esc(T('lvl_' + lv))}</td><td>${rd === 'A' ? dimName('A') : rd === 'R' ? esc(T('type_neighborhood')) : esc(rd)}</td><td>${dimName(cd)}</td><td class="num">${n}</td></tr>`; }).join('')}</tbody></table></div>`;
}
