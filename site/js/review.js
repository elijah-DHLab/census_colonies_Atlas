// Hidden verification page. Read-only with respect to the data: decisions are collected here and
// downloaded as a CSV in the format of review/review_log.csv, then submitted by pull request.
// Bulk approval writes one row per item with method=bulk and the criterion.
import { load } from './data.js?v=4.1';
import { setTranslations, T, getLang, setLang, applyDir, applyStatic } from './i18n.js?v=4.1';
import { esc, toCSV, download, fmt } from './ui.js?v=4.1';

const STATUSES = ['pending', 'in_review', 'verified', 'rejected', 'needs_source'];
const PAGE = 200;
let R = null, items = [], shown = PAGE;
const decisions = new Map();  // item key -> {decision, note, method, criterion}
const key = (it) => it[0] + '|' + it[1];

function loadDraft() {
  try {
    const d = JSON.parse(localStorage.getItem('census-review-draft') || '{}');
    Object.entries(d).forEach(([k, v]) => decisions.set(k, v));
    document.getElementById('rv-name').value = localStorage.getItem('census-reviewer') || '';
  } catch (e) { /* storage blocked */ }
}
function saveDraft() {
  try {
    localStorage.setItem('census-review-draft', JSON.stringify(Object.fromEntries(decisions)));
    localStorage.setItem('census-reviewer', document.getElementById('rv-name').value);
  } catch (e) { /* ignore */ }
  document.getElementById('rv-dirty').textContent = decisions.size ? `${T('rv_decided_here')}: ${decisions.size}` : '';
}
const st = (s) => T('rv_' + s);

function filtered() {
  const ft = document.getElementById('f-type').value, fc = document.getElementById('f-ch').value;
  const fs = document.getElementById('f-st').value, q = document.getElementById('f-q').value.trim();
  return items.filter((it) => (!ft || it[0] === ft) && (!fc || it[2] === fc) && (!fs || it[7] === fs) &&
    (!q || it.slice(2, 7).join(' ').includes(q)));
}

function summary() {
  const byStatus = {}; STATUSES.forEach((s) => { byStatus[s] = 0; });
  items.forEach((it) => { byStatus[it[7]] = (byStatus[it[7]] || 0) + 1; });
  const grp = {};
  items.forEach((it) => {
    const k = it[2] + '|' + it[0];
    grp[k] = grp[k] || [0, 0]; grp[k][0]++; if (it[7] === 'verified') grp[k][1]++;
  });
  document.getElementById('rv-summary').innerHTML = `<h3>${esc(T('rv_counts'))}</h3>
    <p>${STATUSES.map((s) => `<span class="chip">${esc(st(s))}: ${fmt(byStatus[s] || 0)}</span>`).join(' ')} · ${fmt(items.length)}</p>
    <details><summary>${esc(T('rv_pct'))}</summary><div class="scroll"><table class="data"><thead><tr><th>${esc(T('rv_chapter'))}</th><th>${esc(T('rv_type'))}</th><th>#</th><th>%</th></tr></thead><tbody>
    ${Object.entries(grp).sort().map(([k, [n, v]]) => { const [c, t] = k.split('|'); return `<tr><td>${esc(c)}</td><td>${esc(t)}</td><td class="num">${n}</td><td class="num">${fmt((100 * v) / n, 1)}%</td></tr>`; }).join('')}
    </tbody></table></div></details>`;
}

function rows() {
  const list = filtered();
  document.getElementById('rv-body').innerHTML = list.slice(0, shown).map((it) => {
    const d = decisions.get(key(it));
    return `<tr data-k="${esc(key(it))}"><td>${esc(it[0])}</td><td>${esc(it[2])}</td><td>${esc(it[3])}</td><td>${esc(it[4])}</td>
      <td class="small">${esc(it[5])}</td><td class="small">${esc(it[6])}</td><td>${esc(st(it[7]))}${it[8] ? `<br><span class="small">${esc(it[8])} ${esc(it[9])}</span>` : ''}</td>
      <td><select class="dec"><option value="">—</option>${STATUSES.map((s) => `<option value="${s}" ${d && d.decision === s ? 'selected' : ''}>${esc(st(s))}</option>`).join('')}</select>${d && d.method === 'bulk' ? ' <span class="small">bulk</span>' : ''}</td>
      <td><input class="note" value="${esc(d ? d.note : '')}" size="16"></td></tr>`;
  }).join('');
  document.getElementById('more').hidden = list.length <= shown;
  document.querySelectorAll('#rv-body tr').forEach((tr) => {
    const k = tr.dataset.k;
    tr.querySelector('.dec').addEventListener('change', (e) => {
      if (!e.target.value) decisions.delete(k);
      else decisions.set(k, { ...(decisions.get(k) || {}), decision: e.target.value, method: 'single', criterion: '', note: tr.querySelector('.note').value });
      saveDraft();
    });
    tr.querySelector('.note').addEventListener('change', (e) => {
      const d = decisions.get(k); if (d) { d.note = e.target.value; saveDraft(); }
    });
  });
}

function refresh() { applyDir(); applyStatic(); document.getElementById('lang').textContent = T('lang_toggle'); document.title = T('review_title'); fillFilters(); summary(); rows(); }

function fillFilters() {
  const opt = (id, vals, lab = (x) => x) => {
    const s = document.getElementById(id), cur = s.value;
    s.innerHTML = `<option value="">${esc(T('all'))}</option>` + vals.map((v) => `<option value="${esc(v)}">${esc(lab(v))}</option>`).join('');
    s.value = cur;
  };
  opt('f-type', [...new Set(items.map((i) => i[0]))].sort());
  opt('f-ch', [...new Set(items.map((i) => i[2]))].sort());
  opt('f-st', STATUSES, st);
}

function exportCSV() {
  const name = document.getElementById('rv-name').value.trim();
  if (!name) { alert(T('rv_reviewer')); return; }
  const today = new Date().toISOString().slice(0, 10);
  const out = [['item_type', 'item_id', 'decision', 'reviewer', 'date', 'method', 'criterion', 'note']];
  decisions.forEach((d, k) => {
    const [type, ...id] = k.split('|');
    out.push([type, id.join('|'), d.decision, name, today, d.method || 'single', d.criterion || '', d.note || '']);
  });
  download(`review_decisions_${today}_${name.replace(/\W+/g, '_')}.csv`, toCSV(out));
}

async function start() {
  applyDir();
  const [i18n, rv] = await Promise.all([load('i18n.json'), load('review.json')]);
  setTranslations(i18n);
  R = rv; items = rv.items;
  loadDraft();
  ['f-type', 'f-ch', 'f-st'].forEach((id) => document.getElementById(id).addEventListener('change', () => { shown = PAGE; rows(); }));
  document.getElementById('f-q').addEventListener('input', () => { shown = PAGE; rows(); });
  document.getElementById('more').addEventListener('click', () => { shown += PAGE; rows(); });
  document.getElementById('rv-name').addEventListener('change', saveDraft);
  document.getElementById('dl').addEventListener('click', exportCSV);
  document.getElementById('bulk').addEventListener('click', () => {
    const crit = document.getElementById('bulk-crit').value.trim();
    if (!crit) { alert(T('rv_bulk_criterion')); return; }
    filtered().forEach((it) => decisions.set(key(it), { decision: 'verified', method: 'bulk', criterion: crit, note: '' }));
    saveDraft(); rows();
  });
  document.getElementById('lang').addEventListener('click', () => { setLang(getLang() === 'he' ? 'en' : 'he'); refresh(); });
  refresh();
  saveDraft();
}
start().catch((e) => { document.getElementById('status').textContent = 'Error: ' + e.message; });
