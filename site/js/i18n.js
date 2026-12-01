// Language state and translation helpers. The printed Hebrew term always stays visible:
// in English mode a term renders as "English · עברית".
import { esc } from './ui.js?v=3.4';

let TR = {};
let lang = 'he';
try { lang = localStorage.getItem('census-lang') || 'he'; } catch (e) { /* storage may be blocked */ }

export function setTranslations(t) { TR = t || {}; }
export function getLang() { return lang; }
export function setLang(l) {
  lang = l === 'en' ? 'en' : 'he';
  try { localStorage.setItem('census-lang', lang); } catch (e) { /* ignore */ }
  applyDir();
}
export function applyDir() {
  document.documentElement.lang = lang;
  document.documentElement.dir = lang === 'he' ? 'rtl' : 'ltr';
}

// UI string
export function T(key) {
  const r = TR['ui:' + key];
  if (!r) return key;
  return lang === 'he' ? r[0] : (r[1] || r[0]);
}

function lookup(key, he) {
  const r = TR[key];
  return r && r[1] ? r[1] : null;
}

// Term with the printed Hebrew kept visible. Returns HTML.
export function termHTML(key, he) {
  he = he ?? (TR[key] ? TR[key][0] : '');
  if (lang === 'he') return esc(he);
  const en = lookup(key, he);
  if (!en || en === he) return esc(he);
  return `${esc(en)} <span class="he-term" lang="he" dir="rtl">${esc(he)}</span>`;
}
// Plain-text version (for SVG titles, CSV, selects)
export function termText(key, he) {
  he = he ?? (TR[key] ? TR[key][0] : '');
  if (lang === 'he') return he;
  const en = lookup(key, he);
  return en && en !== he ? `${en} · ${he}` : he;
}

export const labelKey = (he) => 'label:' + he;
export const placeKey = (id) => 'place:' + id;
export const entityKey = (id) => 'entity:' + id;
export const titleKey = (he) => 'title:' + he;
export const groupKey = (he) => 'group:' + he;
export const dimKey = (code) => 'dim:' + code;

// A table label: entity id if known, else the printed label
export function catHTML(he, cid) {
  if (cid && TR['entity:' + cid]) return termHTML('entity:' + cid, he);
  if (cid && TR['place:' + cid]) return termHTML('place:' + cid, he);
  return termHTML('label:' + he, he);
}
export function catText(he, cid) {
  if (cid && TR['entity:' + cid]) return termText('entity:' + cid, he);
  if (cid && TR['place:' + cid]) return termText('place:' + cid, he);
  return termText('label:' + he, he);
}

// Apply [data-i18n] attributes in static markup
export function applyStatic(root = document) {
  root.querySelectorAll('[data-i18n]').forEach((n) => { n.textContent = T(n.dataset.i18n); });
  root.querySelectorAll('[data-i18n-title]').forEach((n) => { n.title = T(n.dataset.i18nTitle); });
  root.querySelectorAll('[data-i18n-ph]').forEach((n) => { n.placeholder = T(n.dataset.i18nPh); });
}
