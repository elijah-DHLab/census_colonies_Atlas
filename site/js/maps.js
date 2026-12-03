import { addMapExpand } from './map-expand.js?v=4.5';
import { acquireHomeMap } from './home-map.js?v=4.5.2';
// Map components (v3.3). Both use the shared basemap control (present-day map by default, gentle switch to the others).
import { esc, fmt } from './ui.js?v=4.5';
import { getLang, termText, placeKey } from './i18n.js?v=4.5';
import { addCoast, attachBases } from './basemaps.js?v=4.5.2';
import { fmtv } from './charts.js?v=4.5';
const tr = (h, e) => (getLang() === 'he' ? h : e);
const pname = (p) => termText(placeKey(p.id), p.n);
export const TYPE_COLORS = { city: '#a54d35', colony: '#2d6871', neighborhood: '#75658b' };
const ease = (t) => 1 - Math.pow(1 - t, 3);

function tween(items, ms, step) {          // items: [{from,to,set}]
  const t0 = performance.now();
  const id = { halted: false, stop() { this.halted = true; } };
  const frame = (now) => {
    if (id.halted) return;
    const t = Math.min(1, (now - t0) / ms), e = ease(t);
    items.forEach((it) => it.set(it.from + (it.to - it.from) * e));
    step?.(e);
    if (t < 1) requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
  return id;
}

// sequential colour scale for values (light sand -> deep teal)
const STOPS = [[242, 232, 201], [168, 207, 186], [74, 150, 140], [28, 82, 98]];
export function seqColor(t) {
  t = Math.max(0, Math.min(1, Number.isFinite(t) ? t : 0));
  const x = t * (STOPS.length - 1), i = Math.min(STOPS.length - 2, Math.floor(x)), f = x - i;
  return `rgb(${STOPS[i].map((c, k) => Math.round(c + (STOPS[i + 1][k] - c) * f)).join(',')})`;
}
export const SEQ_GRADIENT = `linear-gradient(90deg,${[0, 0.33, 0.66, 1].map(seqColor).join(',')})`;

/** rows: [{p, v}] ; opts: {unit, colorMode:'value'|'type', color:(p)=>css, maxRadius, onHover(k), onSelect(k), popup, multi, fit, label} */
export function mountPlaceMap(host, rows, opts = {}) {
  if (typeof L === 'undefined') return { update() {}, highlight() {}, setSelected() {}, setColorMode() {}, refreshLegend() {}, setLabels() {}, setNoValue() {}, destroy() {}, map: null };
  // on the atlas page the floating panel sits at the start of the line: keep the zoom, the basemap button and the legend on the other side
  const side = opts.avoidPanel ? (document.documentElement.dir === 'rtl' ? 'left' : 'right') : 'left';
  const lease = opts.persistent ? acquireHomeMap(host, side) : null;
  if (lease) host = lease.host;
  const map = lease?.map || L.map(host, { scrollWheelZoom: true, wheelPxPerZoomLevel: 100, zoomSnap: 0.5, zoomDelta: 0.5, dragging: true, boxZoom: false, zoomControl: false, attributionControl: true }).setView([32.1, 35.1], 8);
  if (!lease) addMapExpand(map);
  if (!lease) L.control.zoom({ position: 'top' + side }).addTo(map);
  host.__map = map;           // handle for tests
  if (!lease) addCoast(map);
  const dispose = lease ? () => {} : attachBases(map, { position: 'top' + side });
  let dead = false, mode = opts.colorMode || 'value', range = [0, 1], labelsOn = !!opts.labels, showNoVal = opts.noValue !== false;
  const isGroup = () => mode === 'group' || mode === 'type';
  const typeColor = opts.color || ((p) => TYPE_COLORS[p.t] || '#2d6871');
  const markers = new Map(), values = new Map();
  let anim = null, selected = new Map(), legendEl = null, current = rows;
  const maxR = opts.maxRadius ?? (opts.small ? 14 : 24);
  const radius = (v, max) => (Number.isFinite(v) ? 4 + (maxR - 4) * Math.sqrt(Math.max(0, Math.abs(v)) / (max || 1)) : 4);
  const baseFill = (p, v) => (!Number.isFinite(v) ? '#9a9a92' : isGroup() ? typeColor(p) : seqColor((v - range[0]) / (range[1] - range[0] || 1)));
  const styleOf = (p, v) => {
    const k = 'p:' + p.id, on = selected.has(k), any = selected.size > 0;
    return { color: on ? '#111' : '#fff', weight: on ? 3 : 1, fillColor: on ? selected.get(k) || '#111' : baseFill(p, v), fillOpacity: on ? 0.95 : any ? 0.28 : Number.isFinite(v) ? 0.82 : 0.45, dashArray: p.cm === 'proxy' ? '3 3' : null };
  };
  const unitOf = () => opts.unit ?? '';
  const draw = (rs, animate) => {
    if (dead) return;
    current = rs;
    const all = rs; rs = showNoVal ? rs : rs.filter((r) => Number.isFinite(r.v));
    const vals = rs.map((r) => r.v).filter(Number.isFinite), max = Math.max(...vals.map(Math.abs), 1e-9);
    const labelled = new Set(labelsOn ? rs.filter((r) => Number.isFinite(r.v) && r.p.ll).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, opts.labelCount ?? 16).map((r) => r.p.id) : []);
    range = vals.length ? [Math.min(...vals), Math.max(...vals)] : [0, 1];
    anim?.stop();
    const items = [], seen = new Set();
    for (const r of rs) {
      const p = r.p; if (!p.ll) continue; seen.add(p.id); values.set(p.id, r.v);
      const target = radius(r.v, max);
      let m = markers.get(p.id);
      if (!m) {
        m = L.circleMarker(p.ll, { radius: animate ? 2 : target, ...styleOf(p, r.v) }).addTo(map);
        m.on('mouseover', () => opts.onHover?.('p:' + p.id)); m.on('mouseout', () => opts.onHover?.(null));
        m.on('click', () => { if (opts.popup && !(opts.multi && opts.multi())) { m.unbindPopup(); m.bindPopup(opts.popup(p), { maxWidth: 300 }).openPopup(); } else opts.onSelect?.('p:' + p.id, p); });
        markers.set(p.id, m);
      }
      m.setStyle(styleOf(p, r.v));
      m.unbindTooltip();
      if (labelled.has(p.id)) m.bindTooltip(esc(opts.label ? opts.label(p) : pname(p)), { permanent: true, direction: 'right', offset: [6, 0], className: 'mlabel' });
      else m.bindTooltip(`${esc(opts.label ? opts.label(p) : pname(p))} · ${fmtv(r.v, unitOf())}`, { direction: 'top' });
      items.push({ from: m.getRadius(), to: target, set: (x) => m.setRadius(x) });
    }
    for (const [id, m] of markers) if (!seen.has(id)) { map.removeLayer(m); markers.delete(id); values.delete(id); }
    if (animate) anim = tween(items, 520); else items.forEach((i) => i.set(i.to));
    legend(max);
    void all;
  };
  const legend = (max) => {
    if (!map || dead) return;
    if (legendEl) map.removeControl(legendEl);
    const C = L.Control.extend({ options: { position: 'bottom' + side }, onAdd() {
      const d = L.DomUtil.create('div', 'map-legend');
      const stops = [1, 0.5, 0.15];
      const gl = isGroup() && opts.groupsLegend ? opts.groupsLegend() : null;
      const colorKey = mode === 'value'
        ? `<div class="ml-grad" style="background:${SEQ_GRADIENT}"></div><div class="ml-range"><span>${fmtv(range[0], unitOf())}</span><span>${fmtv(range[1], unitOf())}</span></div>`
        : gl && gl.length ? `<div class="ml-groups" role="group" aria-label="${tr('קבוצות: לחיצה מדליקה או מכבה', 'Groups: click to switch on or off')}">${gl.map((x) => `<button type="button" class="${x.on ? '' : 'off'}" data-g="${esc(x.g)}" aria-pressed="${x.on}" style="--c:${x.color}"><i></i>${esc(x.label)}</button>`).join('')}</div>`
        : `<div class="ml-types"><span><i style="background:${TYPE_COLORS.city}"></i>${tr('עיר', 'City')}</span><span><i style="background:${TYPE_COLORS.colony}"></i>${tr('מושבה', 'Colony')}</span><span><i style="background:${TYPE_COLORS.neighborhood}"></i>${tr('שכונה', 'Neighborhood')}</span></div>`;
      if (gl && gl.length) { L.DomEvent.disableClickPropagation(d); d.addEventListener('click', (e) => { const b = e.target.closest('[data-g]'); if (b) opts.onGroup?.(b.dataset.g); }); }
      d.innerHTML = `<div class="ml-sizes">${stops.map((s) => { const r = radius(max * s, max); return `<span><i style="width:${2 * r}px;height:${2 * r}px"></i>${fmtv(max * s, unitOf())}</span>`; }).join('')}</div>${colorKey}<small>${tr('גודל = הערך', 'Size = value')}${mode === 'value' ? tr(' · צבע = הערך', ' · colour = value') : tr(' · צבע = קבוצה', ' · colour = group')} · ${tr('מקווקו: מיקום מקורב · אפור: אין ערך', 'dashed: approximate · grey: no value')}</small>`;
      return d;
    } });
    legendEl = new C(); legendEl.addTo(map);
  };
  draw(rows, false);
  const fitTo = (rs) => {
    if (dead) return;
    const c = rs.filter((r) => r.p.ll).map((r) => r.p.ll);
    if (!c.length) return;
    const pad = typeof opts.fitPad === 'function' ? opts.fitPad() : { padding: [30, 30] };
    map.fitBounds(c, { ...pad, maxZoom: opts.maxZoom ?? 10, animate: false });
  };
  const refit = () => { if (dead) return; map.invalidateSize({pan:false}); if (opts.fit !== false && (!lease || lease.fresh)) fitTo(current); };
  requestAnimationFrame(() => requestAnimationFrame(refit));      // after the container has its real size
  let ro = null;
  if (typeof ResizeObserver !== 'undefined') { let first = true; ro = new ResizeObserver(() => { if (dead) return; map.invalidateSize({pan:false}); if (first) { first = false; if (opts.fit !== false && (!lease || lease.fresh)) fitTo(current); } }); ro.observe(host); }
  const restyle = () => { for (const [id, m] of markers) m.setStyle(styleOf(DB_P(id), values.get(id))); };
  const DB_P = (id) => current.find((r) => r.p.id === id)?.p;
  return {
    map,
    fit() { fitTo(current); },
    update(rs, o = {}) { if(o.unit!==undefined)opts.unit=o.unit; draw(rs, o.animate !== false); if (o.fit) fitTo(rs); },
    highlight(k, on) { const id = k?.startsWith('p:') ? k.slice(2) : null; const m = id && markers.get(id); if (m) { m.setStyle({ weight: on ? 4 : selected.has(k) ? 3 : 1, color: on ? '#222' : selected.has(k) ? '#111' : '#fff' }); if (on) m.bringToFront(); } },
    /** sel: Set of keys, or Map key -> colour (each selected place keeps its own colour) */
    setSelected(sel) { selected = sel instanceof Map ? new Map(sel) : new Map([...(sel || [])].map((k) => [k, null])); restyle(); for (const k of selected.keys()) markers.get(k?.slice(2))?.bringToFront(); },
    setColorMode(m) { mode = m; restyle(); legend(Math.max(...[...values.values()].filter(Number.isFinite).map(Math.abs), 1e-9)); },
    refreshLegend() { legend(Math.max(...[...values.values()].filter(Number.isFinite).map(Math.abs), 1e-9)); },
    setLabels(on) { labelsOn = !!on; draw(current, false); },
    setNoValue(on) { showNoVal = !!on; draw(current, false); },
    destroy() { dead = true; anim?.stop(); ro?.disconnect(); dispose(); if(lease){for(const m of markers.values())map.removeLayer(m);if(legendEl)map.removeControl(legendEl);lease.release();}else map.remove(); },
  };
}

// curved arc between two [lat,lon] points (quadratic Bezier approximated by a polyline)
export function arcPoints(a, b, bend = 0.22, n = 28) {
  const mid = [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2], dx = b[1] - a[1], dy = b[0] - a[0];
  const c = [mid[0] + dx * bend, mid[1] - dy * bend];
  return Array.from({ length: n + 1 }, (_, i) => { const t = i / n; return [(1 - t) * (1 - t) * a[0] + 2 * (1 - t) * t * c[0] + t * t * b[0], (1 - t) * (1 - t) * a[1] + 2 * (1 - t) * t * c[1] + t * t * b[1]]; });
}
export const PALESTINE = [32.0, 35.0];

/** arcs: [{k,label,from:[lat,lon],to:[lat,lon],v,color}] ; draws widths proportional to v */
export function mountWorldMap(host, opts = {}) {
  if (typeof L === 'undefined') return { update() {}, highlight() {}, destroy() {}, map: null };
  const map = L.map(host, { scrollWheelZoom: true, wheelPxPerZoomLevel: 100, zoomSnap: 0.5, zoomDelta: 0.5, dragging: true, worldCopyJump: false, minZoom: 2 }).setView(opts.center ?? [34, 22], opts.zoom ?? 3);
  host.__map=map;addMapExpand(map);addCoast(map); const dispose = attachBases(map);
  let dead = false;
  const layer = L.layerGroup().addTo(map);
  const lines = new Map(), dots = new Map();
  let maxSeen = 1;
  const dest = L.circleMarker(PALESTINE, { radius: 7, color: '#fff', weight: 2, fillColor: '#a54d35', fillOpacity: 1 }).addTo(map).bindTooltip(tr('ארץ ישראל', 'Palestine'), { permanent: false });
  const draw = (arcs, o = {}) => {
    if (dead) return;
    maxSeen = Math.max(maxSeen, ...arcs.map((a) => a.v || 0), 1);
    const seen = new Set();
    for (const a of arcs) {
      seen.add(a.k);
      const w = a.v > 0 ? 1.2 + 9 * Math.sqrt(a.v / maxSeen) : 0;
      let ln = lines.get(a.k);
      if (!ln) { ln = L.polyline(arcPoints(a.from, a.to), { color: a.color, weight: 0, opacity: 0.7, lineCap: 'round' }).addTo(layer); lines.set(a.k, ln); ln.on('mouseover', () => opts.onHover?.(a.k)); ln.on('mouseout', () => opts.onHover?.(null)); }
      ln.unbindTooltip(); ln.bindTooltip(`${esc(a.label)} · ${fmt(a.v)}`, { sticky: true });
      const from = ln.options.weight || 0;
      tween([{ from, to: w, set: (x) => ln.setStyle({ weight: x }) }], o.animate === false ? 1 : 420);
      let d = dots.get(a.k);
      if (!d) { d = L.circleMarker(a.from, { radius: 5, color: '#fff', weight: 1, fillColor: a.color, fillOpacity: 0.95 }).addTo(layer); dots.set(a.k, d); d.on('mouseover', () => opts.onHover?.(a.k)); d.on('mouseout', () => opts.onHover?.(null)); }
      d.unbindTooltip(); d.bindTooltip(a.v > 0 ? `${esc(a.label)} ${fmt(a.v)}` : esc(a.label), { direction: 'top', permanent: a.v > 0, className: 'wlabel', offset: [0, -4] });
      d.setStyle({ fillOpacity: a.v > 0 ? 0.95 : 0.3 });
    }
    for (const [k, ln] of lines) if (!seen.has(k)) { layer.removeLayer(ln); lines.delete(k); const d = dots.get(k); if (d) { layer.removeLayer(d); dots.delete(k); } }
  };
  draw(opts.arcs || [], { animate: false });
  requestAnimationFrame(() => { if (!dead) map.invalidateSize(); });
  return {
    map, update: draw,
    highlight(k, on) { const ln = lines.get(k); if (ln) ln.setStyle({ opacity: on ? 1 : 0.7 }); },
    destroy() { dead = true; dispose(); map.remove(); },
  };
}
