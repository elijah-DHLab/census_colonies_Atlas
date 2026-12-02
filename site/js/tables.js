// Rendering of a printed table (decoded shard table) as an HTML pivot, with provenance and flag icons.
import { T, termHTML, termText, catHTML, titleKey, dimKey, labelKey } from './i18n.js?v=4.1';
import { esc, fmt } from './ui.js?v=4.1';
import { catAxis, sections, isTot } from './data.js?v=4.1';

export function sourceLine(t) {
  const book = t.b === 'A' ? 'א' : t.b === 'B' ? 'ב' : t.b;
  return `<span class="src">${esc(T('booklet'))} ${esc(book)} · ${esc(T('pdf_page'))} ${esc(t.pdf)}` +
    (t.pp ? ` · ${esc(T('printed_page'))} ${esc(t.pp)}` : '') + ` · ${esc(T('table'))}: ${termHTML(titleKey(t.t), t.t)}` +
    (t.sp ? ` · ${termHTML(labelKey(t.sp), t.sp)}` : '') + ` <span class="layer layer-book">${esc(T('layer_book'))}</span></span>`;
}

export function flagTitle(fl, issues = []) {
  if (!fl) return '';
  if (fl === 'p') return T('flag_printed_error');
  if (fl === 'q') return T('flag_unreadable');
  const kind = fl[0], i = Number(fl.slice(1));
  const it = issues.find((x) => x[0] === kind && x[1] === i);
  if (kind === 'c') return T('flag_correction') + (it ? `: ${it[6]} → ${it[7]}. ${it[8]}` : '');
  return T('flag_flag') + (it ? `: ${it[8]}` : '');
}

/** Corrected values that may enter the 'corrected' view: only verified corrections with a numeric value. */
export function correctedMap(issues = []) {
  const m = new Map();
  issues.forEach((x) => {
    if (x[0] === 'c' && x[9] === 'verified' && /^\d+$/.test(String(x[7]).trim())) m.set('c' + x[1], Number(x[7]));
  });
  return m;
}

/** Pivot HTML of one table. opts: {colFilter(k)->bool, corrected:Map, issues, maxRows} */
export function tableHTML(t, opts = {}) {
  const out = [];
  for (const sec of sections(t)) {
    let cells = t.cells.filter((c) => c.sec === sec && (!opts.colFilter || opts.colFilter(c.k)));
    if (!cells.length) continue;
    const axis = catAxis(cells);
    const other = axis === 'r' ? 'c' : 'r';
    // the category entity id belongs to the category axis only (in a rows-orientation table it names the column)
    const rid = (c) => c[axis] + '\u0001' + (axis === 'c' ? c.cid : '');
    const rows = [...new Set(cells.map(rid))];
    const others = [...new Set(cells.map((c) => c[other]))];
    const ks = [...new Set(cells.map((c) => c.k))];
    const cols = [];
    if (others.length > 1) others.forEach((o) => ks.forEach((k) => cols.push([o, k])));
    else ks.forEach((k) => cols.push([others[0], k]));
    const idx = new Map();
    cells.forEach((c) => idx.set(rid(c) + '\u0002' + c[other] + '\u0002' + c.k, c));
    const ocid = new Map(cells.map((c) => [c[other], axis === 'r' ? c.cid : '']));
    const head = cols.map(([o, k]) => `<th>${others.length > 1 ? catHTML(o, ocid.get(o)) + (ks.length > 1 ? '<br>' : '') : ''}${ks.length > 1 || others.length === 1 ? catHTML(k) : ''}</th>`).join('');
    const body = rows.slice(0, opts.maxRows || 1e9).map((rk) => {
      const [label, cid] = rk.split('\u0001');
      const tds = cols.map(([o, k]) => {
        const c = idx.get(rk + '\u0002' + o + '\u0002' + k);
        if (!c) return '<td></td>';
        let shown = esc(c.p);
        if (opts.corrected && c.fl && opts.corrected.has(c.fl)) {
          shown = `<span class="corr" title="${esc(T('as_printed'))}: ${esc(c.p)}">${fmt(opts.corrected.get(c.fl))}</span> <span class="layer layer-editorial">✎</span>`;
        }
        const icon = c.fl ? ` <span class="flag" tabindex="0" title="${esc(flagTitle(c.fl, opts.issues))} · ${esc(T('pdf_page'))} ${esc(t.pdf)}">⚑</span>` : '';
        return `<td class="num${c.fl ? ' flagged' : ''}">${shown}${icon}</td>`;
      }).join('');
      return `<tr${isTot(label) ? ' class="tot"' : ''}><th scope="row">${catHTML(label, cid)}</th>${tds}</tr>`;
    }).join('');
    out.push(`${sec ? `<h5>${termHTML(labelKey(sec), sec)}</h5>` : ''}<div class="scroll"><table class="data"><thead><tr><th></th>${head}</tr></thead><tbody>${body}</tbody></table></div>`);
  }
  return out.join('');
}

export function tableCSV(t) {
  const rows = [['section', 'row', 'category', 'column', 'value_printed', 'value_num', 'category_id', 'flag', 'pdf_page', 'printed_page', 'table']];
  t.cells.forEach((c) => rows.push([c.sec, c.r, c.c, c.k, c.p, c.v ?? '', c.cid, c.fl, t.pdf, t.pp, t.t]));
  return rows;
}

export function dimName(code) { return termHTML(dimKey(code)); }
export function dimText(code) { return termText(dimKey(code)); }
