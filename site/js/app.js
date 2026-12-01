// Entry point: loads the first-load data, routes between the views (hash routing, so every view has a
// permanent link and works on GitHub Pages without a server), handles the language toggle.
import { init, DB } from './data.js?v=3.4';
import { setTranslations, T, getLang, setLang, applyDir, applyStatic } from './i18n.js?v=3.4';
import { esc } from './ui.js?v=3.4';

const VIEWS = {
  map: () => import('./map.js?v=3.4'),
  portals: () => import('./portals.js?v=3.4'),
  atlas: () => import('./atlas.js?v=3.4'),
  place: () => import('./place.js?v=3.4'),
  region: () => import('./region.js?v=3.4'),
  timeline: () => import('./timeline.js?v=3.4'),
  query: () => import('./lab.js?v=3.4'),
  advanced: () => import('./query.js?v=3.4'),
  examples: () => import('./examples.js?v=3.4'),
  about: () => import('./about.js?v=3.4'),
};

// Shared state between views (map selection, map colouring requested by the query view)
export const STATE = { selection: [], mapVar: null, mapValues: null, mapVarLabel: '' };

export function parseHash() {
  const raw = location.hash.replace(/^#\/?/, '');
  const [path, qs] = raw.split('?');
  const parts = path.split('/').filter(Boolean);
  const params = Object.fromEntries(new URLSearchParams(qs || ''));
  return { view: parts[0] || 'map', arg: parts[1] ? decodeURIComponent(parts[1]) : '', params };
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

const status = (msg) => { document.getElementById('status').textContent = msg || ''; };

let current = null;
let currentModule=null;
let routing=Promise.resolve();
function route(){routing=routing.catch(()=>{}).then(renderRoute);return routing;}
async function renderRoute() {
  const { view, arg, params } = parseHash();
  currentModule?.cleanup?.();
  if (current !== view || view === 'atlas' || view === 'portals') window.scrollTo(0,0);
  const name = VIEWS[view] ? view : 'map';
  document.querySelectorAll('.view').forEach((v) => { v.hidden = v.id !== 'view-' + name; });
  document.querySelectorAll('.tabs a').forEach((a) => a.setAttribute('aria-current', a.dataset.tab === (['region','timeline','examples','advanced'].includes(name) ? 'query' : name === 'atlas' ? 'portals' : name) ? 'page' : 'false'));
  document.body.dataset.view = name;
  const el = document.getElementById('view-' + name);
  try {
    status(T('loading'));
    const mod = await VIEWS[name]();
    currentModule=mod;
    await mod.render(el, arg, params);
    el.classList.remove('enter'); void el.offsetWidth; el.classList.add('enter');
    if (['query','advanced','region','timeline','examples'].includes(name)) {
      const old=el.querySelector('.lab-links'); if(old)old.remove();
      const nav=document.createElement('nav'); nav.className='lab-links';
      nav.innerHTML=[['query','מפות והשוואות','Maps & comparisons'],['advanced','הצלבות מודפסות','Printed cross-tabs'],['region','השוואת אזורים','Regional comparison'],['timeline','צירי זמן','Timelines'],['examples','שאלות נוספות','Further questions']].map(([r,h,e])=>`<a href="#/${r}" ${name===r?'aria-current="page"':''}>${getLang()==='he'?h:e}</a>`).join(''); el.prepend(nav);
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
  document.title = T('site_title');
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
  refreshStatic();
  document.getElementById('lang').addEventListener('click', () => {
    setLang(getLang() === 'he' ? 'en' : 'he');
    refreshStatic();
    route();
  });
  document.addEventListener('click',e=>{const a=e.target.closest?.('a[href^="#/"]');if(!a||e.ctrlKey||e.metaKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();history.pushState(null,'',a.getAttribute('href'));route();},true);
  window.addEventListener('popstate',route);
  window.addEventListener('hashchange', route);
  route();
}
if (typeof document !== 'undefined') start();
