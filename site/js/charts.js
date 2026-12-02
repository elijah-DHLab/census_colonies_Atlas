// Chart components (v3.3): small, dependency-free, returned as HTML/SVG strings.
// Every mark carries data-k (a place id "p:PL001", a group "g:type:city", a year "y:5670"...). bindLinks() gives the
// cross-highlighting between charts, maps and tables of a screen. Colour is never the only carrier of information.
import { esc, fmt } from './ui.js?v=4.1';
import { getLang } from './i18n.js?v=4.1';
const tr = (h, e) => (getLang() === 'he' ? h : e);
export const MIN_BASE = 20;   // communities / groups counted on fewer than this many households or persons are shown as "small base"

export function fmtv(v, unit = '', digits) {
  if (v === null || v === undefined || Number.isNaN(v)) return '—';
  const d = digits ?? (unit === '%' ? 1 : Math.abs(v) < 10 && !Number.isInteger(v) ? 2 : Math.abs(v) < 100 && !Number.isInteger(v) ? 1 : 0);
  return fmt(v, d) + (unit && unit !== '' ? (unit === '%' ? '%' : ' ' + unit) : '');
}

/** rows: [{k,label,sub,v,color,base,note}] -> ranked bars (largest first, missing last) */
export function rankBars(rows, { unit = '', digits, limit = 0, sort = true, max = null, minBase = 0, empty = '' } = {}) {
  let rs = rows.slice();
  if (sort) rs.sort((a, b) => (Number.isFinite(b.v) ? b.v : -Infinity) - (Number.isFinite(a.v) ? a.v : -Infinity));
  const missing = rs.filter((r) => !Number.isFinite(r.v)).length;
  if (limit) rs = rs.filter((r) => Number.isFinite(r.v)).slice(0, limit);
  if (!rs.length) return `<p class="empty">${esc(empty || tr('אין נתונים להצגה בבחירה הזו.', 'No data to show for this selection.'))}</p>`;
  const m = max ?? Math.max(...rs.map((r) => (Number.isFinite(r.v) ? Math.abs(r.v) : 0)), 1e-9);
  const out = rs.map((r, i) => {
    const ok = Number.isFinite(r.v), thin = ok && minBase && r.base != null && r.base < minBase;
    const w = ok ? Math.max(1.5, (Math.abs(r.v) / m) * 100) : 0;
    return `<li class="rk${ok ? '' : ' na'}${thin ? ' thin' : ''}" data-k="${esc(r.k)}" tabindex="0" style="--w:${w.toFixed(1)}%;--c:${r.color || 'var(--accent)'};--i:${Math.min(i, 24)}"${r.note ? ` title="${esc(r.note)}"` : ''}>
      <span class="rk-l">${r.href ? `<a href="${esc(r.href)}">${esc(r.label)}</a>` : esc(r.label)}${r.sub ? ` <small>${esc(r.sub)}</small>` : ''}</span><span class="rk-t"><i></i></span>
      <b class="rk-v">${fmtv(r.v, unit, digits)}</b>${thin ? `<em class="rk-thin" title="${esc(tr('בסיס קטן', 'small base'))}">n=${fmt(r.base)}</em>` : r.base != null && !minBase ? `<em class="rk-n">n=${fmt(r.base)}</em>` : ''}</li>`;
  }).join('');
  return `<ol class="rk-list">${out}</ol>${missing && !limit ? `<p class="small">${missing} ${tr('ללא ערך (לא נדפס או לא ניתן לחישוב).', 'without a value (not printed or not computable).')}</p>` : ''}`;
}

export function legend(keys) { return `<div class="legend">${keys.map((k) => `<span data-k="${esc(k.k || '')}"><i style="background:${k.color}"></i>${esc(k.label)}</span>`).join('')}</div>`; }

/** rows: [{k,label,n,parts:[{key,v}]}], keys:[{key,label,color}]; v in percent; remainder shown as 'other' if rest=true */
export function stackedShares(rows, keys, { rest = null } = {}) {
  const ks = rest ? [...keys, { key: '__rest', label: rest, color: '#cfc9b8' }] : keys;
  const body = rows.map((r) => {
    const parts = r.parts.map((p) => ({ ...p, v: Math.max(0, p.v ?? 0) }));
    const sum = parts.reduce((a, p) => a + p.v, 0);
    if (rest && sum < 100) parts.push({ key: '__rest', v: 100 - sum });
    const norm = Math.max(100, sum);
    return `<div class="stk-row" data-k="${esc(r.k)}" tabindex="0"><span class="stk-l">${esc(r.label)}${r.n != null ? ` <small>n=${fmt(r.n)}</small>` : ''}</span><span class="stk-bar">${parts.map((p) => {
      const k = ks.find((x) => x.key === p.key);
      return p.v > 0 ? `<i style="--w:${((p.v / norm) * 100).toFixed(2)}%;background:${k ? k.color : '#999'}" title="${esc(r.label)} · ${esc(k ? k.label : p.key)}: ${fmtv(p.v, '%')}"></i>` : '';
    }).join('')}</span></div>`;
  }).join('');
  return `<div class="stk">${body}</div>${legend(ks.map((k) => ({ label: k.label, color: k.color })))}`;
}

/** points: [{k,label,x,y,color,r}] -> scatter with a descriptive trend line and Pearson r */
export function scatter(points, { xLabel = '', yLabel = '', xUnit = '', yUnit = '', r = null, width = 560, height = 340, note = '', legendKeys = null } = {}) {
  const pts = points.filter((p) => Number.isFinite(p.x) && Number.isFinite(p.y));
  if (pts.length < 2) return `<p class="empty">${tr('אין מספיק מקומות עם שני הערכים.', 'Not enough places with both values.')}</p>`;
  const pad = { l: 46, r: 14, t: 14, b: 40 }, W = width - pad.l - pad.r, H = height - pad.t - pad.b;
  const ext = (a, unit) => { let lo = Math.min(...a), hi = Math.max(...a); if (lo === hi) { lo -= 1; hi += 1; } const s = (hi - lo) * 0.06; let l = lo - s, h = hi + s; if (lo >= 0) l = Math.max(0, l); if (unit === '%') h = Math.min(100, h); return [l, h]; };
  const [x0, x1] = ext(pts.map((p) => p.x), xUnit), [y0, y1] = ext(pts.map((p) => p.y), yUnit);
  const X = (v) => pad.l + ((v - x0) / (x1 - x0)) * W, Y = (v) => pad.t + H - ((v - y0) / (y1 - y0)) * H;
  const ticks = (lo, hi) => Array.from({ length: 5 }, (_, i) => lo + ((hi - lo) * i) / 4);
  let g = '';
  ticks(x0, x1).forEach((t) => { g += `<line x1="${X(t)}" x2="${X(t)}" y1="${pad.t}" y2="${pad.t + H}" class="c-grid"/><text x="${X(t)}" y="${pad.t + H + 14}" text-anchor="middle" class="c-val">${fmt(t, Math.abs(x1 - x0) < 8 ? 1 : 0)}</text>`; });
  ticks(y0, y1).forEach((t) => { g += `<line x1="${pad.l}" x2="${pad.l + W}" y1="${Y(t)}" y2="${Y(t)}" class="c-grid"/><text x="${pad.l - 5}" y="${Y(t) + 4}" text-anchor="end" class="c-val">${fmt(t, Math.abs(y1 - y0) < 8 ? 1 : 0)}</text>`; });
  let line = '';
  if (pts.length >= 5) {
    const mx = pts.reduce((a, p) => a + p.x, 0) / pts.length, my = pts.reduce((a, p) => a + p.y, 0) / pts.length;
    const sxx = pts.reduce((a, p) => a + (p.x - mx) ** 2, 0), sxy = pts.reduce((a, p) => a + (p.x - mx) * (p.y - my), 0);
    if (sxx) { const b = sxy / sxx, a = my - b * mx; const xa = Math.min(...pts.map((p) => p.x)), xb = Math.max(...pts.map((p) => p.x)); line = `<line class="trend" x1="${X(xa)}" y1="${Y(a + b * xa)}" x2="${X(xb)}" y2="${Y(a + b * xb)}"/>`; }
  }
  const dots = pts.map((p) => `<circle class="sc-dot" data-k="${esc(p.k)}" tabindex="0" cx="${X(p.x).toFixed(1)}" cy="${Y(p.y).toFixed(1)}" r="${p.r ?? 5}" style="fill:${p.color || 'var(--accent)'}"><title>${esc(p.label)}: ${fmtv(p.x, xUnit)} · ${fmtv(p.y, yUnit)}</title></circle>`).join('');
  return `<figure class="scatter"><svg viewBox="0 0 ${width} ${height}" direction="ltr" role="img" aria-label="${esc(yLabel)} / ${esc(xLabel)}">${g}${line}${dots}
    <text x="${pad.l + W / 2}" y="${height - 6}" text-anchor="middle" class="c-ax">${esc(xLabel)}</text><text transform="translate(12,${pad.t + H / 2}) rotate(-90)" text-anchor="middle" class="c-ax">${esc(yLabel)}</text></svg>
    <figcaption class="small">${r !== null && r !== undefined ? `<b>r = ${r.toFixed(2)}</b> · ` : ''}${pts.length} ${tr('מקומות', 'places')}${note ? ' · ' + esc(note) : ''}</figcaption>${legendKeys ? legend(legendKeys) : ''}</figure>`;
}

/** heat table. rowDefs:[{k,label}], colDefs:[{k,label}], cell(r,c)->{v,d}|null */
export function heat(rowDefs, colDefs, cell, { unit = '', max = null, minBase = MIN_BASE, digits } = {}) {
  const vals = [];
  rowDefs.forEach((r) => colDefs.forEach((c) => { const x = cell(r, c); if (x && Number.isFinite(x.v)) vals.push(x.v); }));
  if (!vals.length) return `<p class="empty">${tr('לא נדפסה הצלבה מתאימה.', 'No matching cross-tab was printed.')}</p>`;
  const m = max ?? Math.max(...vals, 1e-9), lo = Math.min(...vals, 0);
  const head = `<tr><th></th>${colDefs.map((c) => `<th data-k="${esc(c.k)}">${esc(c.label)}</th>`).join('')}</tr>`;
  const body = rowDefs.map((r) => `<tr data-k="${esc(r.k)}"><th scope="row">${esc(r.label)}</th>${colDefs.map((c) => {
    const x = cell(r, c);
    if (!x || !Number.isFinite(x.v)) return '<td class="na">·</td>';
    const thin = x.d != null && x.d < minBase, a = Math.round(8 + 78 * ((x.v - lo) / (m - lo || 1)));
    return `<td class="${thin ? 'thin' : ''}" data-k="${esc(c.k)}" style="--a:${a}%" title="${esc(r.label)} · ${esc(c.label)}: ${fmtv(x.v, unit, digits)}${x.d != null ? ` (n=${fmt(x.d)})` : ''}${thin ? ' · ' + tr('בסיס קטן', 'small base') : ''}">${fmtv(x.v, unit, digits)}</td>`;
  }).join('')}</tr>`).join('');
  return `<div class="scroll"><table class="heat">${head}${body}</table></div><p class="small">${tr('בסיס קטן (פחות מ־', 'Small bases (under ')}${minBase}${tr(') מסומן באפור ובקו נטוי. הצבע מציג את גודל הערך באותה לוח.', ') are greyed and italic. Colour shows the size of the value on the same scale.')}</p>`;
}

/** pyramids: groups [{k,label,rows:[{age,m,f}]}] drawn side by side on a shared scale */
export function pyramids(groups) {
  const max = Math.max(1, ...groups.flatMap((g) => g.rows.map((r) => Math.max(r.m, r.f) / (g.total || 1))));
  return `<div class="pyr-grid">${groups.map((g) => `<section class="pyr" data-k="${esc(g.k)}" tabindex="0"><h5>${esc(g.label)} <small>n=${fmt(g.total)}</small></h5>${g.rows.map((r) => {
    const m = ((r.m / (g.total || 1)) / max) * 100, f = ((r.f / (g.total || 1)) / max) * 100;
    return `<div class="pyr-row" title="${esc(r.age)}: ${fmt(r.m)} ${tr('זכרים', 'males')} · ${fmt(r.f)} ${tr('נקבות', 'females')}"><span class="pyr-m"><i style="--w:${m.toFixed(1)}%"></i></span><span class="pyr-a">${esc(r.age)}</span><span class="pyr-f"><i style="--w:${f.toFixed(1)}%"></i></span></div>`;
  }).join('')}<p class="pyr-key small"><span>${tr('זכרים', 'Males')}</span><span>${tr('נקבות', 'Females')}</span></p></section>`).join('')}</div>`;
}

/** vertical stacked columns (entry by year): columns [{k,label,parts:[{key,v}],on}], keys [{key,label,color}] */
export function stackedColumns(cols, keys, { height = 240, unit = '' } = {}) {
  if (!cols.length) return `<p class="empty">${tr('אין נתונים.', 'No data.')}</p>`;
  const W = Math.max(520, cols.length * 14), pad = { l: 40, r: 6, t: 8, b: 34 }, H = height - pad.t - pad.b, bw = (W - pad.l - pad.r) / cols.length;
  const tot = cols.map((c) => c.parts.reduce((a, p) => a + (p.v || 0), 0)), m = Math.max(...tot, 1);
  let g = '';
  for (let i = 0; i <= 4; i++) { const y = pad.t + H - (H * i) / 4; g += `<line x1="${pad.l}" x2="${W - pad.r}" y1="${y}" y2="${y}" class="c-grid"/><text x="${pad.l - 4}" y="${y + 4}" text-anchor="end" class="c-val">${fmt((m * i) / 4)}</text>`; }
  cols.forEach((c, i) => {
    const x = pad.l + i * bw; let y = pad.t + H;
    g += `<g class="col${c.on === false ? ' off' : ''}" data-k="${esc(c.k)}" tabindex="0">`;
    c.parts.forEach((p) => { const h = (H * (p.v || 0)) / m; y -= h; const k = keys.find((q) => q.key === p.key); if (h > 0) g += `<rect x="${(x + 1).toFixed(1)}" y="${y.toFixed(1)}" width="${Math.max(1, bw - 2).toFixed(1)}" height="${h.toFixed(1)}" style="fill:${k ? k.color : '#888'}"><title>${esc(c.label)} · ${esc(k ? k.label : p.key)}: ${fmt(p.v)}${unit}</title></rect>`; });
    if (i % Math.ceil(cols.length / 18) === 0) g += `<text transform="translate(${x + bw / 2},${pad.t + H + 8}) rotate(55)" class="c-tick">${esc(c.label)}</text>`;
    g += '</g>';
  });
  return `<div class="scroll"><svg class="chart stkcols" viewBox="0 0 ${W} ${height}" direction="ltr" role="img" style="min-width:${W}px">${g}</svg></div>${legend(keys.map((k) => ({ label: k.label, color: k.color })))}`;
}

/** profile mini-charts: groups [{k,label,color,v,n}] -> compact vertical bars (one small multiple) */
export function miniBars(groups, { unit = '', title = '', max = null } = {}) {
  const ok = groups.filter((g) => Number.isFinite(g.v));
  const m = max ?? Math.max(...ok.map((g) => Math.abs(g.v)), 1e-9);
  return `<figure class="mini"><figcaption>${esc(title)}</figcaption><div class="mini-bars">${groups.map((g) => `<span class="mb${Number.isFinite(g.v) ? '' : ' na'}" data-k="${esc(g.k)}" tabindex="0" title="${esc(g.label)}: ${fmtv(g.v, unit)}${g.n != null ? ` (n=${g.n})` : ''}" style="--h:${Number.isFinite(g.v) ? Math.max(2, (Math.abs(g.v) / m) * 100).toFixed(1) : 0}%;--c:${g.color || 'var(--accent)'}"><i></i><b>${Number.isFinite(g.v) ? fmtv(g.v, unit, unit === '%' ? 0 : undefined) : ''}</b><u>${esc(g.short ?? g.label)}</u></span>`).join('')}</div></figure>`;
}

export function findings(lines) { return lines.length ? `<ul class="finds">${lines.map((l) => `<li>${l}</li>`).join('')}</ul>` : ''; }
export function kpis(items) { return `<div class="kpis">${items.map((i) => `<div class="kpi"><b>${esc(i.v)}</b><span>${esc(i.l)}</span></div>`).join('')}</div>`; }

// ------------------------------------------------------------------ linking
/** Hover and click linking inside root. api: {onHover(k|null), onSelect(set)}; `sel` is a Set of keys. */
export function bindLinks(root, api = {}) {
  const sel = api.sel ?? new Set();
  const mark = (k, on) => { if (k) root.querySelectorAll(`[data-k="${CSS.escape(k)}"]`).forEach((n) => n.classList.toggle('hl', on)); };
  const refresh = () => root.querySelectorAll('[data-k]').forEach((n) => {
    const on = sel.has(n.dataset.k), c = on ? api.colorOf?.(n.dataset.k) : null;
    n.classList.toggle('sel', on);
    if (c) n.style.setProperty('--sc', c); else n.style.removeProperty('--sc');
  });
  const keyOf = (e) => e.target.closest?.('[data-k]')?.dataset.k;
  const onOver = (e) => { const k = keyOf(e); if (k) { mark(k, true); api.onHover?.(k); } };
  const onOut = (e) => { const k = keyOf(e); if (k) { mark(k, false); api.onHover?.(null); } };
  const can = (k) => (typeof api.selectable === 'function' ? api.selectable(k) : api.selectable);
  const toggle = (k) => { if (!k || !can(k)) return; sel.has(k) ? sel.delete(k) : sel.add(k); refresh(); api.onSelect?.(sel, k); };
  root.addEventListener('pointerover', onOver); root.addEventListener('pointerout', onOut);
  root.addEventListener('focusin', onOver); root.addEventListener('focusout', onOut);
  root.addEventListener('click', (e) => { if (e.target.closest('a,select,input,button:not(.rk)')) return; toggle(keyOf(e)); });
  root.addEventListener('keydown', (e) => { if (e.key === 'Enter' || e.key === ' ') { const k = keyOf(e); if (k && can(k)) { e.preventDefault(); toggle(k); } } });
  refresh();
  return { sel, refresh, mark, toggle, dispose() { root.removeEventListener('pointerover', onOver); root.removeEventListener('pointerout', onOut); } };
}
