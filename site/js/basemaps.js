// Basemaps (v3.3). The present-day OpenStreetMap map is the DEFAULT, as in the earlier versions.
// A small layers button on every map lets the reader move gently to the historical maps (laid over the
// present-day map, with an opacity slider) or to a schematic background without tiles.
// If the tile service cannot be reached, the map falls back to the schematic background by itself.
import { getLang } from './i18n.js?v=4.1';
const tr = (h, e) => (getLang() === 'he' ? h : e);

export const BASEMAPS = [
  { id: 'modern', h: 'מפה עכשווית', e: 'Present-day map', url: 'https://tile.openstreetmap.org/{z}/{x}/{y}.png', maxNativeZoom: 19,
    attr: '© OpenStreetMap contributors', noteH: 'ברירת המחדל.', noteE: 'The default.' },
  { id: 'pom1880', h: 'מפת PEF משנת 1880', e: 'PEF survey, 1880', hist: true, maxNativeZoom: 15,
    url: 'https://palopenmaps.org/tiles/pal63k-1880/{z}/{x}/{y}@2x.jpg',
    noteH: 'סקר מן המאה ה־19, קודם למפקד בכמה עשורים. מונחת מעל המפה העכשווית.', noteE: 'A nineteenth-century survey, decades before the census. Laid over the present-day map.' },
  { id: 'pom1940', h: 'מפות המנדט, שנות ה־1940', e: 'Mandate maps, 1940s', hist: true, maxNativeZoom: 17,
    url: 'https://palopenmaps.org/tiles/pal20k-1940s/{z}/{x}/{y}@2x.jpg',
    noteH: 'מאוחרות למפקד; להתמצאות והשוואה בלבד. מונחות מעל המפה העכשווית.', noteE: 'Postdate the census; for orientation and comparison only. Laid over the present-day map.' },
  { id: 'local', h: 'רקע סכמטי, בלי אריחים', e: 'Schematic background, no tiles', noteH: 'חוף סכמטי, פועל גם בלי רשת. אינו מפה היסטורית.', noteE: 'Schematic coast; works offline. Not a historical map.' },
];
const IDS = BASEMAPS.map((b) => b.id);
export const DEFAULT_BASEMAP = 'modern';

// preference shared by all maps (and remembered between visits)
let pref = DEFAULT_BASEMAP;
try { const s = localStorage.getItem('census-basemap'); if (IDS.includes(s)) pref = s; } catch (e) { /* storage may be blocked */ }
let opacityPref = 0.7;
const subs = new Set();
export const currentBasemap = () => pref;
export function chooseBasemap(id, remember = true) {
  if (!IDS.includes(id)) return;
  pref = id;
  if (remember) { try { localStorage.setItem('census-basemap', id); } catch (e) { /* ignore */ } }
  subs.forEach((s) => s.apply());
}

// kept for compatibility with older callers: the control now lives on the map itself
export function baseControls() { return ''; }

let coastPromise;
export async function addCoast(map) {
  if (typeof L === 'undefined') return;
  coastPromise ??= fetch('./data/coast.geojson').then((r) => r.json());
  if (!map.getPane('coast')) { map.createPane('coast'); map.getPane('coast').style.zIndex = 150; }   // under the tiles and the markers
  try { L.geoJSON(await coastPromise, { pane: 'coast', interactive: false, style: { color: '#b5b29b', weight: 1, fillColor: '#ede9dc', fillOpacity: 1 } }).addTo(map); } catch (e) { /* the map still works */ }
}

export function attachBases(map, o = {}) {
  if (typeof L === 'undefined') return () => {};
  let layers = [], disposed = false, loads = 0, errors = 0, fell = false, note = '';
  const clear = () => { layers.forEach((l) => map.removeLayer(l)); layers = []; };
  const tile = (b, opacity) => {
    const layer = L.tileLayer(b.url, { maxZoom: 18, maxNativeZoom: b.maxNativeZoom, opacity, attribution: b.attr || '<a href="https://palopenmaps.org/en/maps" target="_blank" rel="noopener">Palestine Open Maps</a>' }).addTo(map);
    layer.on('tileload', () => { loads++; });
    layer.on('tileerror', () => {
      errors++;
      if (!disposed && !fell && loads === 0 && errors >= 3) {   // the service is unreachable: never leave the reader with a blank map
        fell = true; note = tr('אריחי הרקע אינם זמינים כרגע; מוצג הרקע הסכמטי.', 'Background tiles are unavailable; showing the schematic background.');
        chooseBasemap('local', false);
      }
    });
    return layer;
  };
  let ui = null;
  const refresh = () => {
    if (!ui) return;
    ui.querySelectorAll('input[name=bm]').forEach((r) => { r.checked = r.value === pref; });
    const b = BASEMAPS.find((x) => x.id === pref) || BASEMAPS[0];
    const range = ui.querySelector('.bm-opacity'); if (range) range.hidden = !b.hist;
    const n = ui.querySelector('.bm-note'); if (n) n.textContent = (note ? note + ' ' : '') + tr(b.noteH, b.noteE);
    const btn = ui.querySelector('.bm-btn'); if (btn) btn.title = btn.getAttribute('aria-label') + ': ' + tr(b.h, b.e);
  };
  const apply = () => {
    if (disposed) return;
    clear();
    const b = BASEMAPS.find((x) => x.id === pref) || BASEMAPS[0];
    if (b.id !== 'local') layers.push(tile(BASEMAPS[0], 1));
    if (b.hist) layers.push(tile(b, opacityPref));
    refresh();
  };
  const Control = L.Control.extend({
    options: { position: o.position || 'topleft' },
    onAdd() {
      const box = L.DomUtil.create('div', 'leaflet-bar census-layers' + ((o.position || '').endsWith('right') ? ' right' : ''));
      box.innerHTML = `<button type="button" class="bm-btn" aria-expanded="false" aria-label="${tr('מפות רקע', 'Basemaps')}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true"><path d="M12 3 3 8l9 5 9-5-9-5Zm-9 9 9 5 9-5M3 16l9 5 9-5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linejoin="round"/></svg></button>
        <div class="bm-panel" hidden><p class="bm-title">${tr('מפת רקע', 'Basemap')}</p>${BASEMAPS.map((b) => `<label><input type="radio" name="bm" value="${b.id}"> ${tr(b.h, b.e)}</label>`).join('')}
        <label class="bm-opacity" hidden>${tr('שקיפות המפה ההיסטורית', 'Historical map opacity')} <input type="range" min="15" max="100" value="${Math.round(opacityPref * 100)}"></label><p class="bm-note small"></p></div>`;
      L.DomEvent.disableClickPropagation(box); L.DomEvent.disableScrollPropagation(box);
      const btn = box.querySelector('.bm-btn'), panel = box.querySelector('.bm-panel');
      btn.addEventListener('click', () => { panel.hidden = !panel.hidden; btn.setAttribute('aria-expanded', String(!panel.hidden)); });
      box.addEventListener('change', (e) => { if (e.target.name === 'bm') chooseBasemap(e.target.value); });
      box.addEventListener('input', (e) => { if (e.target.type === 'range') { opacityPref = Number(e.target.value) / 100; layers.forEach((l, i) => { if (i > 0) l.setOpacity(opacityPref); }); } });
      ui = box; refresh();
      return box;
    },
  });
  const control = new Control(); control.addTo(map);
  const sub = { apply }; subs.add(sub); apply();
  return () => { disposed = true; subs.delete(sub); clear(); try { map.removeControl(control); } catch (e) { /* map already removed */ } };
}
