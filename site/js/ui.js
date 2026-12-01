// Small DOM, formatting, chart and export helpers (no dependencies).

export function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
export function h(html) {
  const t = document.createElement('template');
  t.innerHTML = html.trim();
  return t.content.firstElementChild;
}
export function fmt(v, digits = 0) {
  if (v === null || v === undefined || Number.isNaN(v)) return '';
  return Number(v).toLocaleString('en-US', { maximumFractionDigits: digits, minimumFractionDigits: 0 });
}
export function pct(a, b, digits = 1) {
  if (!b) return '';
  return fmt((100 * a) / b, digits) + '%';
}
export function layerBadge(layer, T) {
  return `<span class="layer layer-${layer}" title="${esc(T('layer_' + layer))}">${esc(T('layer_' + layer))}</span>`;
}

// CSV from an array of arrays (first row = header). Excel-friendly with BOM.
export function toCSV(rows) {
  return '﻿' + rows.map((r) => r.map((x) => {
    const s = String(x ?? '');
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }).join(',')).join('\r\n');
}
export function download(name, text, mime = 'text/csv;charset=utf-8') {
  const blob = new Blob([text], { type: mime });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = name;
  document.body.appendChild(a);
  a.click();
  setTimeout(() => { URL.revokeObjectURL(a.href); a.remove(); }, 500);
}

// Palette for series (colour-blind friendly, works on light and dark)
export const PALETTE = ['#1b9e77', '#d95f02', '#7570b3', '#e7298a', '#66a61e', '#e6ab02', '#a6761d', '#1f78b4',
  '#b2df8a', '#fb9a99', '#cab2d6', '#666666'];

// Horizontal bar chart. items: [{label, value, title, marked}]; returns SVG markup.
export function barChart(items, { width = 420, unit = '', max = null } = {}) {
  const rows = items.filter((d) => d.value !== null && d.value !== undefined);
  if (!rows.length) return '';
  const rh = 18, gap = 4, lw = Math.min(170, width * 0.42), vw = 54;
  const m = max ?? Math.max(...rows.map((d) => d.value), 1);
  const bw = width - lw - vw - 8;
  const H = rows.length * (rh + gap) + 4;
  const rtl = document.documentElement.dir === 'rtl';
  let out = `<svg class="chart" direction="ltr" role="img" viewBox="0 0 ${width} ${H}" width="100%" style="max-width:${width}px" aria-hidden="true">`;
  rows.forEach((d, i) => {
    const y = i * (rh + gap) + 2;
    const w = Math.max(0, (bw * d.value) / m);
    const lx = rtl ? width - 4 : 4;
    const bx = rtl ? width - lw - w : lw;
    const vx = rtl ? width - lw - w - 4 : lw + w + 4;
    out += `<g><title>${esc(d.title || d.label)}: ${esc(fmt(d.value, 1))}${unit}</title>`;
    out += `<text x="${lx}" y="${y + rh - 5}" text-anchor="${rtl ? 'end' : 'start'}" class="c-lab">${esc(trunc(d.label, 26))}</text>`;
    out += `<rect x="${bx}" y="${y}" width="${w}" height="${rh}" class="c-bar${d.marked ? ' c-marked' : ''}" ${d.color ? `style="fill:${d.color}"` : ''}></rect>`;
    out += `<text x="${vx}" y="${y + rh - 5}" text-anchor="${rtl ? 'end' : 'start'}" class="c-val">${esc(fmt(d.value, 1))}${unit}</text></g>`;
  });
  return out + '</svg>';
}

// Vertical stacked bars. groups: [{label, parts:[{key, value}]}], keys: [{key,label,color}]
export function stackedBars(groups, keys, { width = 760, height = 280 } = {}) {
  if (!groups.length) return '';
  const pad = { l: 46, r: 8, t: 8, b: 64 };
  const W = width - pad.l - pad.r, H = height - pad.t - pad.b;
  const tot = groups.map((g) => g.parts.reduce((a, p) => a + (p.value || 0), 0));
  const m = Math.max(...tot, 1);
  const bw = W / groups.length;
  const rtl = document.documentElement.dir === 'rtl';
  let out = `<svg class="chart" direction="ltr" role="img" viewBox="0 0 ${width} ${height}" width="100%" aria-hidden="true">`;
  for (let i = 0; i <= 4; i++) {
    const y = pad.t + H - (H * i) / 4;
    out += `<line x1="${pad.l}" x2="${width - pad.r}" y1="${y}" y2="${y}" class="c-grid"></line>`;
    out += `<text x="${pad.l - 4}" y="${y + 4}" text-anchor="end" class="c-val">${fmt((m * i) / 4)}</text>`;
  }
  groups.forEach((g, gi) => {
    const idx = rtl ? groups.length - 1 - gi : gi;
    const x = pad.l + idx * bw;
    let y = pad.t + H;
    g.parts.forEach((p) => {
      const k = keys.find((kk) => kk.key === p.key);
      const hh = (H * (p.value || 0)) / m;
      y -= hh;
      out += `<rect x="${x + 1}" y="${y}" width="${Math.max(1, bw - 2)}" height="${hh}" style="fill:${k ? k.color : '#888'}"><title>${esc(g.label)} · ${esc(k ? k.label : p.key)}: ${fmt(p.value)}</title></rect>`;
    });
    if (groups.length <= 60 || gi % Math.ceil(groups.length / 60) === 0) {
      out += `<text transform="translate(${x + bw / 2},${pad.t + H + 6}) rotate(60)" class="c-tick">${esc(trunc(g.label, 14))}</text>`;
    }
  });
  return out + '</svg>';
}

export function legend(keys) {
  return `<div class="legend">${keys.map((k) => `<span><i style="background:${k.color}"></i>${esc(k.label)}</span>`).join('')}</div>`;
}

export function trunc(s, n) {
  s = String(s ?? '');
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

export function copyText(text) {
  if (navigator.clipboard) return navigator.clipboard.writeText(text).catch(() => fallbackCopy(text));
  fallbackCopy(text);
  return Promise.resolve();
}
function fallbackCopy(text) {
  const t = document.createElement('textarea');
  t.value = text;
  document.body.appendChild(t);
  t.select();
  try { document.execCommand('copy'); } catch (e) { /* ignore */ }
  t.remove();
}

// Parse an upper bound in years from a printed age/time label: 'עד 3' -> 3, '4-6' -> 6, '5' -> 5, 'למעלה מ-70' -> Inf
export function upperBound(label) {
  const s = String(label);
  if (/למעלה|ומעלה|ולמעלה/.test(s)) return Infinity;
  if (/^עד שנה/.test(s)) return 1;
  const nums = s.match(/\d+/g);
  if (!nums) return null;
  return Math.max(...nums.map(Number));
}
