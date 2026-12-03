// Timeline: three separate time axes.
// (1) age of the colony at its census (census year - founding year, both printed) against a chosen variable;
// (2) timing of immigration from the order-of-entry tables (year of arrival x origin);
// (3) the historical series the book prints (Haifa, Jaffa, ...).
import { DB, VARIABLES, variableValues, censusYear, foundingYear, unitShard, placeShard, isTot, norm } from './data.js?v=4.5';
import { T, termText, termHTML, placeKey, groupKey, catText } from './i18n.js?v=4.5';
import { esc, fmt, stackedBars, legend, PALETTE, barChart, download, toCSV } from './ui.js?v=4.5';
import { tableHTML, sourceLine } from './tables.js?v=4.5';
import { go } from './app.js?v=4.5.2';

export async function render(el, arg, params) {
  const ax = ['age', 'mig', 'ser'].includes(params.ax) ? params.ax : 'age';
  el.innerHTML = `<h2>${esc(T('timeline'))}</h2>
    <nav class="subtabs">${[['age', 'tl_age'], ['mig', 'tl_migration'], ['ser', 'tl_series']].map(([k, l]) =>
      `<a href="#/timeline?ax=${k}" aria-current="${k === ax ? 'page' : 'false'}">${esc(T(l))}</a>`).join('')}</nav><div id="tl-body"></div>`;
  const body = el.querySelector('#tl-body');
  if (ax === 'age') await ageAxis(body, params);
  else if (ax === 'mig') await migration(body, params);
  else await series(body, params);
}

// ------------------------------------------------------------------ (1) age at census
async function ageAxis(body, params) {
  const yvar = VARIABLES[params.y] && params.y !== 'age' ? params.y : 'farmers';
  const kind = params.fk === 'secondary' ? 'secondary' : 'primary';
  const cyear = params.cy || '';
  const colonies = DB.places.filter((p) => p.t === 'colony');
  const vals = await variableValues(yvar, colonies);
  const pts = [], missing = [];
  for (const p of colonies) {
    const c = censusYear(p), f = foundingYear(p, kind);
    if (!c || !f) { missing.push(p); continue; }
    if (cyear && String(c) !== cyear) continue;
    const y = vals[p.id];
    if (y === null || y === undefined) { missing.push(p); continue; }
    pts.push({ p, age: c - f, y });
  }
  const years = [...new Set(colonies.map(censusYear).filter(Boolean))].sort();
  const unit = VARIABLES[yvar].unit;
  body.innerHTML = `<div class="toolbar">
      <label>${esc(T('tl_y'))}: <select id="tl-y">${Object.entries(VARIABLES).filter(([k]) => k !== 'age').map(([k, v]) => `<option value="${k}" ${k === yvar ? 'selected' : ''}>${esc(T(v.key))}</option>`).join('')}</select></label>
      <fieldset><legend>${esc(T('tl_founding_kind'))}</legend>
        <label><input type="radio" name="fk" value="primary" ${kind === 'primary' ? 'checked' : ''}> ${esc(T('founded_primary'))}</label>
        <label><input type="radio" name="fk" value="secondary" ${kind === 'secondary' ? 'checked' : ''}> ${esc(T('founded_secondary'))}</label></fieldset>
      <label>${esc(T('tl_census_filter'))}: <select id="tl-cy"><option value="">${esc(T('all'))}</option>${years.map((y) => `<option value="${y}" ${String(y) === cyear ? 'selected' : ''}>${y} (${y - 3761}/${String(y - 3760).slice(-2)})</option>`).join('')}</select></label>
    </div>
    <p class="small"><span class="layer layer-computed">${esc(T('layer_computed'))}</span> ${esc(T('age_at_census'))} = ${esc(T('census_date'))} − ${esc(T('founded'))} · ${esc(T('tl_bins'))}
      ${kind === 'secondary' ? ' · ' + esc(T('founded_secondary')) + ' ⚑' : ''}</p>
    <div id="tl-chart"></div><div id="tl-legend"></div>
    <details><summary>${esc(T('table_alt'))}</summary><div class="scroll"><table class="data"><thead><tr><th>${esc(T('place'))}</th><th>${esc(T('age_at_census'))}</th><th>${esc(T(VARIABLES[yvar].key))}</th><th>${esc(T('founded'))}</th><th>${esc(T('census_date'))}</th></tr></thead>
      <tbody>${pts.sort((a, b) => a.age - b.age).map((d) => `<tr><th><a href="#/place/${d.p.id}">${termHTML(placeKey(d.p.id), d.p.n)}</a></th><td class="num">${d.age}</td><td class="num">${fmt(d.y, 1)}${unit}</td>
      <td>${esc(((d.p.f || []).find((f) => f[0] === 'primary') || [])[1] || '')}</td><td>${esc(d.p.ce ? d.p.ce[0] + ' ' + d.p.ce[1] : '')}</td></tr>`).join('')}</tbody></table></div></details>
    <details><summary>${esc(T('tl_missing'))} (${missing.length})</summary><p>${missing.map((p) => `<a href="#/place/${p.id}">${termHTML(placeKey(p.id), p.n)}</a>`).join(' · ')}</p></details>`;
  body.querySelector('#tl-chart').innerHTML = scatter(pts, unit);
  body.querySelectorAll('#tl-chart circle').forEach((c) => c.addEventListener('click', () => go('place', c.dataset.id)));
  const groups = [...new Set(pts.map((d) => d.p.g))];
  body.querySelector('#tl-legend').innerHTML = legend(groups.map((g) => ({ label: termText(groupKey(g), g), color: (DB.meta.regions[g] || {}).color || '#777' })));
  const nav = (k, v) => go('timeline', '', { ...params, ax: 'age', [k]: v });
  body.querySelector('#tl-y').addEventListener('change', (e) => nav('y', e.target.value));
  body.querySelector('#tl-cy').addEventListener('change', (e) => nav('cy', e.target.value));
  body.querySelectorAll('input[name=fk]').forEach((i) => i.addEventListener('change', () => nav('fk', i.value)));
}

function scatter(pts, unit) {
  if (!pts.length) return `<p>${esc(T('no_data'))}</p>`;
  const W = 760, H = 360, pad = { l: 50, r: 12, t: 12, b: 40 };
  const maxA = Math.max(...pts.map((d) => d.age), 5);
  const maxY = Math.max(...pts.map((d) => d.y), 1);
  const bins = Math.ceil((maxA + 1) / 5);
  const X = (a) => pad.l + ((W - pad.l - pad.r) * a) / (bins * 5);
  const Y = (v) => pad.t + (H - pad.t - pad.b) * (1 - v / maxY);
  let s = `<svg class="chart" direction="ltr" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(T('tl_age'))}">`;
  for (let b = 0; b < bins; b++) {
    const inBin = pts.filter((d) => d.age >= b * 5 && d.age < b * 5 + 5);
    s += `<rect x="${X(b * 5)}" y="${pad.t}" width="${X(5) - X(0)}" height="${H - pad.t - pad.b}" class="${b % 2 ? 'band1' : 'band0'}"></rect>`;
    s += `<text x="${X(b * 5 + 2.5)}" y="${H - pad.b + 16}" text-anchor="middle" class="c-tick">${b * 5}–${b * 5 + 4}</text>`;
    if (inBin.length) {
      const m = inBin.reduce((a, d) => a + d.y, 0) / inBin.length;
      s += `<line x1="${X(b * 5) + 3}" x2="${X(b * 5 + 5) - 3}" y1="${Y(m)}" y2="${Y(m)}" class="binmean"><title>${b * 5}–${b * 5 + 4}: ${fmt(m, 1)}${unit} (n=${inBin.length})</title></line>`;
    }
  }
  for (let i = 0; i <= 4; i++) {
    const v = (maxY * i) / 4;
    s += `<text x="${pad.l - 6}" y="${Y(v) + 4}" text-anchor="end" class="c-val">${fmt(v, 0)}${unit}</text>`;
  }
  s += `<text x="${W / 2}" y="${H - 4}" text-anchor="middle" class="c-lab">${esc(T('age_at_census'))} (${esc(T('years'))})</text>`;
  pts.forEach((d) => {
    const col = (DB.meta.regions[d.p.g] || {}).color || '#777';
    const f = (d.p.f || []).find((x) => x[0] === 'primary');
    s += `<circle cx="${X(d.age + 0.5)}" cy="${Y(d.y)}" r="6" style="fill:${col}" class="pt" data-id="${d.p.id}" tabindex="0">
      <title>${esc(termText(placeKey(d.p.id), d.p.n))} · ${esc(T('age_at_census'))} ${d.age} · ${fmt(d.y, 1)}${unit} · ${esc(T('founded'))} ${esc(f ? f[1] : '')} · ${esc(T('census_date'))} ${esc(d.p.ce ? d.p.ce[0] + ' ' + d.p.ce[1] : '')}${d.p.ce && d.p.ce[4] ? ' · ' + esc(d.p.ce[4]) : ''}</title></circle>`;
  });
  return s + '</svg>';
}

// ------------------------------------------------------------------ (2) immigration timing
async function migration(body, params) {
  const shards = [];
  for (const u of ['B-ENTRY', 'A-ENTRY']) { try { shards.push(await unitShard(u)); } catch (e) { /* missing */ } }
  const tables = [];
  shards.forEach((s) => s.tables.filter((t) => t.d === 'V' && t.sp === 'לפי השנים').forEach((t) => {
    [...new Set(t.cells.map((c) => c.sec))].forEach((sec) => tables.push({ t, sec }));
  }));
  if (!tables.length) { body.innerHTML = `<p>${esc(T('no_data'))}</p>`; return; }
  const i = Math.min(Number(params.t || 0), tables.length - 1);
  const { t, sec } = tables[i];
  const cells = t.cells.filter((c) => c.sec === sec);
  const ks = [...new Set(cells.map((c) => c.k))];
  const k = ks.includes(params.k) ? params.k : (ks.find((x) => /נפש|סך|ס"ה/.test(x)) || ks[0]);
  const years = [...new Set(cells.map((c) => c.r))];
  const cats = [...new Set(cells.filter((c) => !isTot(c.c)).map((c) => c.c))];
  const totals = cats.map((c) => [c, cells.filter((x) => x.c === c && x.k === k).reduce((a, x) => a + (x.v || 0), 0)]).sort((a, b) => b[1] - a[1]);
  const chosen = params.cats ? params.cats.split('|').filter((c) => cats.includes(c)) : totals.slice(0, 8).map((x) => x[0]);
  const keys = chosen.map((c, j) => ({ key: c, label: catText(c), color: PALETTE[j % PALETTE.length] }));
  const groups = years.filter((y) => !isTot(y)).map((y) => ({ label: y, parts: chosen.map((c) => ({ key: c, value: (cells.find((x) => x.r === y && x.c === c && x.k === k) || {}).v || 0 })) }));
  body.innerHTML = `<div class="toolbar">
      <label>${esc(T('tl_table'))}: <select id="mg-t">${tables.map((x, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(x.t.u)} · PDF ${esc(x.t.pdf)} · ${esc(termText('title:' + x.t.t, x.t.t))}${x.sec ? ' · ' + esc(catText(x.sec)) : ''}</option>`).join('')}</select></label>
      <label>${esc(T('value'))}: <select id="mg-k">${ks.map((x) => `<option ${x === k ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select></label>
    </div>
    <p class="warn small">ⓘ ${esc(T('tl_relative'))}</p>
    <p>${sourceLine(t)}</p>
    ${stackedBars(groups, keys)}${legend(keys)}
    <details><summary>${esc(T('tl_categories'))}</summary><div class="cats">${totals.map(([c, v]) => `<label class="chk"><input type="checkbox" value="${esc(c)}" ${chosen.includes(c) ? 'checked' : ''}> ${esc(catText(c))} (${fmt(v)})</label>`).join('')}</div></details>
    <details><summary>${esc(T('table_alt'))}</summary>${tableHTML({ ...t, cells })}</details>`;
  const nav = (o) => go('timeline', '', { ax: 'mig', t: i, k, ...o });
  body.querySelector('#mg-t').addEventListener('change', (e) => go('timeline', '', { ax: 'mig', t: e.target.value }));
  body.querySelector('#mg-k').addEventListener('change', (e) => nav({ k: e.target.value }));
  body.querySelectorAll('.cats input').forEach((c) => c.addEventListener('change', () => nav({ cats: [...body.querySelectorAll('.cats input:checked')].map((x) => x.value).join('|') })));
}

// ------------------------------------------------------------------ (3) historical series
async function series(body, params) {
  const owners = (DB.meta.series_places || []).map((id) => DB.byId[id]).filter(Boolean);
  const shards = await Promise.all(owners.map((p) => placeShard(p.id).catch(() => null)));
  const tables = [];
  owners.forEach((p, i) => { if (shards[i]) shards[i].tables.filter((t) => t.d === 'S').forEach((t) => tables.push({ p, t })); });
  if (!tables.length) { body.innerHTML = `<p>${esc(T('no_data'))}</p>`; return; }
  const i = Math.min(Number(params.t || 0), tables.length - 1);
  const { p, t } = tables[i];
  const cats = [...new Set(t.cells.map((c) => c.c + '\u0001' + c.k))];
  const ck = cats.includes(params.c) ? params.c : cats[0];
  const [cc, kk] = ck.split('\u0001');
  const items = t.cells.filter((c) => c.c === cc && c.k === kk && c.v !== null).map((c) => ({ label: c.r, value: c.v, title: c.r }));
  body.innerHTML = `<div class="toolbar">
      <label>${esc(T('tl_table'))}: <select id="sr-t">${tables.map((x, j) => `<option value="${j}" ${j === i ? 'selected' : ''}>${esc(termText(placeKey(x.p.id), x.p.n))} · ${esc(termText('title:' + x.t.t, x.t.t))} · ${esc(x.t.sp)}</option>`).join('')}</select></label>
      <label>${esc(T('value'))}: <select id="sr-c">${cats.map((x) => { const [a, b] = x.split('\u0001'); return `<option value="${esc(x)}" ${x === ck ? 'selected' : ''}>${esc(catText(a))} / ${esc(catText(b))}</option>`; }).join('')}</select></label>
    </div>
    <p>${sourceLine(t)}</p>
    ${barChart(items, { width: 560 }) || `<p>${esc(T('no_data'))}</p>`}
    <details open><summary>${esc(T('table_alt'))}</summary>${tableHTML(t)}</details>`;
  body.querySelector('#sr-t').addEventListener('change', (e) => go('timeline', '', { ax: 'ser', t: e.target.value }));
  body.querySelector('#sr-c').addEventListener('change', (e) => go('timeline', '', { ax: 'ser', t: i, c: e.target.value }));
}
