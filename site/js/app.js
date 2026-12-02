// Entry point: loads the first-load data, routes between the views (hash routing, so every view has a
// permanent link and works on GitHub Pages without a server), handles the language toggle.
import { init, DB, WING, switchWing } from './data.js?v=4.1';
import { setTranslations, T, getLang, setLang, applyDir, applyStatic } from './i18n.js?v=4.1';
import { esc } from './ui.js?v=4.1';

const VIEWS = {
  map: () => import('./map.js?v=4.1'),
  portals: () => import('./portals.js?v=4.1'),
  atlas: () => import('./atlas.js?v=4.1'),
  place: () => import('./place.js?v=4.1'),
  region: () => import('./region.js?v=4.1'),
  timeline: () => import('./timeline.js?v=4.1'),
  query: () => import('./lab.js?v=4.1'),
  research: () => import('./research-page.js?v=4.1'),
  diff: () => import('./diff-page.js?v=4.1'),
  advanced: () => import('./query.js?v=4.1'),
  examples: () => import('./examples.js?v=4.1'),
  about: () => import('./about.js?v=4.1'),
};

// Shared state between views (map selection, map colouring requested by the query view)
export const STATE = { selection: [], mapVar: null, mapValues: null, mapVarLabel: '' };

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  return { view: parts[0] || (WING === 'compare' ? 'diff' : 'map'), arg: parts[1] ? decodeURIComponent(parts[1]) : '', params };
}
export function go(view, arg = '', params = {}) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
  const h = '#/' + view + (arg ? '/' + encodeURIComponent(arg) : '') + (qs ? '?' + qs : '');
  if (location.hash === h) route(); else location.hash = h;
}
// Replace the URL without re-rendering (keeps permalinks in sync with toggles)
export function setParams(view, arg, params) {
  const qs = new URLSearchParams(Object.entries(params).filter(([, v]) => v !== '' && v !== undefined && v !== null)).toString();
  history.replaceState(null, '', '#/' + view + (arg ? '/' + encodeURIComponent(arg) : '') + (qs ? '?' + qs : ''));
}


// ---- the three wings (v4.0): printed atlas | draft atlas | world of differences
const DIFF_TABS = [['overview', 'המפה', 'The map'], ['inventory', 'המצאי', 'Inventory'], ['data', 'הנתונים', 'The numbers'], ['exiles', 'הפער והגולים', 'The gap and the exiles'], ['knowledge', 'סידור הידע', 'Knowledge order'], ['questions', 'עשרים שאלות', 'Twenty questions']];
export const diffPages = () => DIFF_TABS.map(([id]) => id);
let DEFAULT_TABS = null;
function setupWings() {
  document.body.dataset.wing = WING;
  const mark = document.querySelector('.edition-mark');
  if (mark) mark.innerHTML = WING === 'draft' ? 'אטלס הטיוטה / DRAFT ATLAS <b>4.1</b>' : WING === 'compare' ? 'עולם ההבדלים / DIFFERENCES <b>4.1</b>' : 'אטלס / ATLAS <b>4.1</b>';
  const nav = document.querySelector('.tabs');
  if (DEFAULT_TABS === null) DEFAULT_TABS = nav.innerHTML;
  nav.innerHTML = WING === 'compare'
    ? DIFF_TABS.map(([id, h, e]) => `<a href="#/diff/${id}" data-tab="diff-${id}" data-label-he="${h}" data-label-en="${e}">${getLang() === 'he' ? h : e}</a>`).join('') + `<a href="#/about" data-tab="about" data-label-he="המקור והשיטה" data-label-en="Source & method">${getLang() === 'he' ? 'המקור והשיטה' : 'Source & method'}</a>`
    : DEFAULT_TABS;
  document.querySelectorAll('.wings a').forEach((w) => w.setAttribute('aria-current', String(w.dataset.wing === WING)));
}
/** switch the wing without reloading the page: data folder, caches, branding, tabs and the current route */
async function goWing(to, push = true, hash = null) {
  if (to === WING) { if (hash && location.hash !== hash) location.hash = hash; return; }
  status(T('loading'));
  await switchWing(to);
  setTranslations(DB.i18n);
  setupWings(); refreshStatic();
  let h = hash || location.hash || '#/';
  if (to === 'compare' && !/^#\/diff/.test(h)) h = '#/diff';
  if (to !== 'compare' && /^#\/diff/.test(h)) h = '#/map';
  if (push) history.pushState(null, '', `?d=${to}${h}`);
  await route();
}
// the wing links keep the reader where they are when both wings have the page (place records, map, lab); the comparison wing has its own home
function syncWingLinks() {
  const h = location.hash || '#/';
  document.querySelectorAll('.wings a').forEach((w) => {
    const to = w.dataset.wing;
    const keep = to !== 'compare' && !/^#\/diff/.test(h) ? h : to === 'compare' ? '#/diff' : '#/map';
    w.setAttribute('href', `?d=${to}${keep}`);
  });
}

const status = (msg) => { document.getElementById('status').textContent = msg || ''; };

let current = null;
let currentModule=null;
let routing=Promise.resolve();
function route(){routing=routing.catch(()=>{}).then(renderRoute);return routing;}
async function renderRoute() {
  const { view, arg, params } = parseHash();
  currentModule?.cleanup?.();
  if (current !== view || view === 'atlas' || view === 'portals' || view === 'research') window.scrollTo(0,0);
  const name = VIEWS[view] ? view : 'map';
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  document.querySelectorAll('.tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.tab === (name === 'diff' ? 'diff-' + (arg || 'overview') : ['region','timeline','examples','advanced','research'].includes(name) ? 'query' : name === 'atlas' ? 'portals' : name) ? 'page' : 'false'));
  syncWingLinks();
  document.body.dataset.view = name;
  const el = document.getElementById('view-' + name);
  try {
    status(T('loading'));
    const mod = await VIEWS[name]();
    currentModule=mod;
    await mod.render(el, arg, params);
    el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
    if (['query','advanced','region','timeline','examples','research'].includes(name)) {
      const old=el.querySelector('.lab-links'); if(old)old.remove();
      const nav=document.createElement('nav'); nav.className='lab-links';
      nav.innerHTML=[['query','מפות והשוואות','Maps & comparisons'],['research','גרפי המחקר: ותק וגודל','Research charts: age & size'],['advanced','הצלבות מודפסות','Printed cross-tabs'],['region','השוואת אזורים','Regional comparison'],['timeline','צירי זמן','Timelines'],['examples','שאלות נוספות','Further questions']].map(([r,h,e])=>`<a href="#/${r}" ${name===r?'aria-current="page"':''}>${getLang()==='he'?h:e}</a>`).join(''); el.prepend(nav);
    }
    current = name;
    status('');
  } catch (e) {
    console.error(e);
    status(T('error_load') + ' (' + e.message + ')');
    el.insertAdjacentHTML('beforeend','<p class=load-error role=alert>'+esc(e.message)+'</p>');
  }
}

function refreshStatic() {
  applyDir();
  applyStatic();
  document.querySelectorAll('[data-label-he]').forEach(n=>n.textContent=getLang()==='he'?n.dataset.labelHe:n.dataset.labelEn);
  document.title = WING === 'compare' ? 'עולם ההבדלים · מפקד יהודי ארץ ישראל, 1916–1919' : T('site_title');
  if (WING === 'compare') { const h = document.getElementById('site-title'); if (h) h.textContent = getLang() === 'he' ? 'הדפוס מול הטיוטה, 1916–1919' : 'Print against draft, 1916–1919'; }
  document.getElementById('lang').textContent = T('lang_toggle');
  document.getElementById('ver').textContent = DB.meta ? DB.meta.version : '';
}

async function start() {
  applyDir();
  try {
    await init();
  } catch (e) {
    document.getElementById('status').innerHTML = esc('שגיאה בטעינת הנתונים / Could not load the data. ' +
      'אם פתחת את הקובץ ישירות, הפעל שרת מקומי (python serve.py). If you opened the file directly, run a local server (python serve.py).');
    return;
  }
  setTranslations(DB.i18n);
  setupWings();
  refreshStatic();
  // the top bar wraps instead of hiding anything: tell the layout how tall it really is
  const hdr = document.querySelector('header.top');
  if (hdr && typeof ResizeObserver !== 'undefined') new ResizeObserver(() => document.documentElement.style.setProperty('--hdr', hdr.offsetHeight + 'px')).observe(hdr);
  document.getElementById('lang').addEventListener('click', () => {
    setLang(getLang() === 'he' ? 'en' : 'he');
    refreshStatic();
    route();
  });
  document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#/"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();history.pushState(null,'',a.getAttribute('href'));route();},true);
  document.addEventListener('click', (e) => { const w = e.target.closest?.('.wings a, a[data-wing-link]'); if (!w || e.ctrlKey || e.metaKey || e.shiftKey || e.button !== 0) return; e.preventDefault(); const u = new URL(w.getAttribute('href'), location.href); goWing(u.searchParams.get('d') || w.dataset.wing, true, u.hash || null); }, true);
  window.addEventListener('popstate', async () => { const w = new URLSearchParams(location.search).get('d') || 'printed'; if (w !== WING) await goWing(w, false); else route(); });
  window.addEventListener('hashchange', route);
  route();
}
if (typeof document !== 'undefined') start();
