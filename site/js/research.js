// Research views (v3.5): the colony age/size analysis as live, linked charts inside the portals.
// Every dot is a colony (data-k="p:ID"): hover highlights it in all charts, a click selects it for the comparison bar.
// The charts share two controls (exclude the five largest colonies; colour chart 1 by a measure picked in the matrix).
import { getLang, termText, placeKey } from './i18n.js?v=4.5';
import { esc, fmt } from './ui.js?v=4.5';
import * as A from './analytics.js?v=4.5';
import * as R from './research-data.js?v=4.5';
import { seqColor, SEQ_GRADIENT } from './maps.js?v=4.5.2';
import { chips, wire, metricCtl } from './views.js?v=4.5';
const fx2 = (x) => (x == null || !Number.isFinite(x) ? '–' : x.toFixed(2));   // a region without colonies has no correlation
const tr = (h, e) => (getLang() === 'he' ? h : e);
const RC = { s: '#257de0', l: '#f47230', u: '#00b894', j: '#f2a600' };
const rname = (s) => tr(...R.REGION_NAME[s]);
const pname = (r) => termText(placeKey(r.id), r.name);
const mname = (m) => A.metricName(m);
const f2 = (v) => (v === null || v === undefined || Number.isNaN(v) ? '·' : (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(v).toFixed(2));
const sum = (a) => a.reduce((x, y) => x + y, 0);
const ols = (xs, ys) => { const n = xs.length, mx = sum(xs) / n, my = sum(ys) / n, b = sum(xs.map((x, i) => (x - mx) * (ys[i] - my))) / sum(xs.map((x) => (x - mx) ** 2)); return { a: my - b * mx, b }; };

function placeLabels(pts, box) {
  const placed = [], out = new Map();
  pts.map((p, i) => ({ p, i })).filter((o) => o.p.want).sort((a, b) => b.p.r - a.p.r).forEach(({ p, i }) => {
    const w = 6.3 * p.text.length;
    for (const [dx, dy, an] of [[p.r + 4, 4, 'start'], [-p.r - 4, 4, 'end'], [0, -p.r - 5, 'middle'], [0, p.r + 13, 'middle'], [p.r + 4, -9, 'start'], [-p.r - 4, -9, 'end'], [p.r + 4, 17, 'start'], [-p.r - 4, 17, 'end']]) {
      const cx = p.x + dx, cy = p.y + dy, x0 = an === 'start' ? cx : an === 'end' ? cx - w : cx - w / 2, b = [x0, cy - 10, x0 + w, cy + 3];
      if (b[0] < box.x0 - 30 || b[2] > box.x1 + 30 || b[1] < box.y0 - 18 || b[3] > box.y1 + 8) continue;
      if (placed.some((q) => !(b[2] < q[0] || b[0] > q[2] || b[3] < q[1] || b[1] > q[3]))) continue;
      if (pts.some((o, j) => j !== i && b[0] - o.r < o.x && o.x < b[2] + o.r && b[1] - o.r < o.y && o.y < b[3] + o.r)) continue;
      placed.push(b); out.set(i, { dx, dy, an }); break;
    }
  });
  return out;
}
const dot = (r, cx, cy, rad, fill, title, extra = '') => `<circle class="rs-dot" data-k="p:${r.id}" tabindex="0" cx="${cx.toFixed(1)}" cy="${cy.toFixed(1)}" r="${rad.toFixed(1)}" style="fill:${fill}" ${extra}><title>${esc(title)}</title></circle>`;
const exclCtl = (ctx) => `<label class="chk"><input type="checkbox" data-shared="excl"${ctx.shared.excl ? ' checked' : ''}> ${tr('בלי חמש המושבות הגדולות (פתח תקווה, ראשון לציון, רחובות, זכרון יעקב, חדרה)', 'Without the five largest colonies (Petah Tikva, Rishon, Rehovot, Zikhron, Hadera)')}</label>`;
function bindShared(body, ctx, redraw, keys = ['excl', 'color']) {
  const onChange = (e) => { const c = e.target.closest?.('[data-shared]'); if (c) ctx.setShared({ [c.dataset.shared]: c.type === 'checkbox' ? c.checked : c.value || null }); };
  body.addEventListener('change', onChange);
  const off = ctx.subscribe?.((patch) => { if (!patch || keys.some((k) => k in patch)) redraw(); });
  return () => { body.removeEventListener?.('change', onChange); off?.(); };
}
const note = (h, e) => `<p class="small vnote">${tr(h, e)}</p>`;
const colorLegend = (mname_, lo, hi, unit) => `<div class="legend"><span><i style="background:${SEQ_GRADIENT};width:46px;border-radius:3px"></i>${esc(mname_)}: ${fmt(lo, 1)}${unit} → ${fmt(hi, 1)}${unit}</span><span><i style="background:#c8c4b4"></i>${tr('אין ערך (בסיס קטן)', 'no value (small base)')}</span></div>`;

// ------------------------------------------------------------------ 1. age against size, one panel per region
export function ageSizeView(cfg) {
  return {
    ...cfg, kind: 'ageSize',
    async mount(body, ctx) {
      const T = await R.colonyTable(), st = { line: 'global' };
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = () => {
        const color = ctx.shared.color || '';
        body.querySelector('.vctl').innerHTML = `${chips('line', [{ v: 'global', h: 'קו כללי', e: 'General line' }, { v: 'region', h: 'קו של כל אזור', e: 'Each region’s line' }], st.line)}<label class="sel"><select data-shared="color" aria-label="${esc(tr('צבע הנקודות לפי', 'Colour dots by'))}"><option value="">${tr('צבע: מעל או מתחת לקו הכללי', 'Colour: above or below the general line')}</option>${T.cands.map((m) => `<option value="${m}"${m === color ? ' selected' : ''}>${esc(mname(m))}</option>`).join('')}</select></label>`;
        const g = ols(T.rows.map((r) => r.age), T.rows.map((r) => r.size)), W = 340, H = 222, mL = 42, mR = 8, mT = 26, mB = 30, iw = W - mL - mR, ih = H - mT - mB, hi = Math.log10(5000);
        const X = (a) => mL + (a / 50) * iw, Y = (p) => mT + ih - ((Math.log10(p) - 1) / (hi - 1)) * ih;
        const vals = color ? T.rows.map((r) => T.metric(color, r.id)).filter((v) => v !== null) : [], lo = Math.min(...vals), up = Math.max(...vals);
        const fillOf = (r) => { if (color) { const v = T.metric(color, r.id); return v === null ? '#c8c4b4' : seqColor((v - lo) / (up - lo || 1)); } return r.size > g.a + g.b * r.age ? '#257de0' : '#b9b5a5'; };
        let s = `<svg class="chart" viewBox="0 0 760 494" width="100%" role="img" aria-label="${esc(tr('ותק מול גודל לפי אזור', 'Age against size by region'))}" style="max-width:100%">`;
        R.REGION_ORDER.forEach((reg, k) => {
          const ox = k % 2 === 0 ? 380 : 10, oy = 4 + Math.floor(k / 2) * (H + 14), rs = T.rows.filter((r) => r.slug === reg), gl = st.line === 'region' ? ols(rs.map((r) => r.age), rs.map((r) => r.size)) : g;
          s += `<text x="${ox + W - mR}" y="${oy + 14}" text-anchor="end" class="c-ax" style="font-size:13px">${esc(rname(reg))} · ${rs.length} ${tr('מושבות', 'colonies')}</text>`;
          [10, 100, 1000].forEach((v) => { s += `<line x1="${ox + mL}" x2="${ox + W - mR}" y1="${oy + Y(v)}" y2="${oy + Y(v)}" class="c-grid"/><text x="${ox + mL - 5}" y="${oy + Y(v) + 4}" text-anchor="end" class="c-val">${fmt(v)}</text>`; });
          [0, 10, 20, 30, 40, 50].forEach((v) => { s += `<text x="${ox + X(v)}" y="${oy + H - mB + 14}" text-anchor="middle" class="c-val">${v}</text>`; });
          if (gl && Number.isFinite(gl.a) && Number.isFinite(gl.b)) s += `<line x1="${ox + X(0)}" y1="${oy + Y(10 ** gl.a)}" x2="${ox + X(50)}" y2="${oy + Y(10 ** (gl.a + gl.b * 50))}" class="trend"/>`;   // an empty region has no line (2026-12-02)
          const pts = rs.map((r) => ({ x: ox + X(r.age), y: oy + Y(r.ps), r: 5, text: pname(r), want: r.ps >= 250 || Math.abs(r.size - (g.a + g.b * r.age)) > 0.5 || r.age === Math.max(...rs.map((q) => q.age)) }));
          const lab = placeLabels(pts, { x0: ox + mL, x1: ox + W - mR, y0: oy + mT, y1: oy + H - mB });
          rs.forEach((r, i) => { s += dot(r, pts[i].x, pts[i].y, 5, fillOf(r), `${pname(r)}: ${fmt(r.ps)} ${tr('נפשות', 'persons')}, ${tr('ותק', 'age')} ${Math.round(r.age)}`); });
          rs.forEach((r, i) => { const L = lab.get(i); if (L) s += `<text x="${pts[i].x + L.dx}" y="${pts[i].y + L.dy}" text-anchor="${L.an}" class="c-lab">${esc(pts[i].text)}</text>`; });
        });
        s += `<text x="380" y="484" text-anchor="middle" class="c-ax">${tr('ותק המושבה בעת הספירה (שנים). ציר אנכי: נפשות, סולם לוגריתמי', 'Colony age at the census (years). Vertical: persons, logarithmic scale')}</text></svg>`;
        const rhos = R.REGION_ORDER.map((reg) => { const rs = T.rows.filter((r) => r.slug === reg); return `${rname(reg)} ${fx2(A.spearman(rs.map((r) => r.age), rs.map((r) => r.size)))}`; });
        body.querySelector('.vout').innerHTML = s + (color ? colorLegend(mname(color), lo, up, A.METRICS[color].unit === '%' ? '%' : '') : `<div class="legend"><span><i style="background:#257de0"></i>${tr('גדולה מהצפוי לוותקה', 'larger than expected for its age')}</span><span><i style="background:#b9b5a5"></i>${tr('קטנה ממנו', 'smaller')}</span><span>${tr('קו מקווקו: ', 'dashed: ')}${st.line === 'region' ? tr('הקו של האזור', 'the region’s line') : tr('הקו הכללי של כל 47 המושבות', 'the line of all 47 colonies')}</span></div>`) + `<p class="small">${tr('מתאם ותק־גודל', 'Age–size correlation')} (${tr('דירוג', 'rank')}): ${tr('כל המושבות', 'all')} ${fx2(A.spearman(T.rows.map((r) => r.age), T.rows.map((r) => r.size)))}. ${rhos.join(' · ')}</p>`;
        ctx.relink();
      };
      draw();
      const off = wire(body, st, () => draw()), off2 = bindShared(body, ctx, draw, ['color']);
      return { dispose() { off(); off2(); }, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 2. partial correlation matrix of every measure
export function partialMatrixView(cfg) {
  return {
    ...cfg, kind: 'partialMatrix',
    async mount(body, ctx) {
      const T = await R.colonyTable();
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = () => {
        body.querySelector('.vctl').innerHTML = exclCtl(ctx);
        const ids = T.rows.map((r) => r.id).filter((id) => !(ctx.shared.excl && T.big5.includes(id))), res = [...R.analyse(T, ids).values()];
        const order = ['a', 'z', 'b', 'n'], title = { a: tr('מושפעים בעיקר מוותק', 'Mostly age'), z: tr('מושפעים בעיקר מגודל', 'Mostly size'), b: tr('מושפעים משניהם', 'Both'), n: tr('לא קשורים באופן ברור לאף אחד מהם (מתחת ל־0.3)', 'Not clearly related to either (below 0.3)') };
        const W = 680, rh = 21, gh = 30, xl = 16, xr = 452, X = (v) => xl + ((v + 0.65) / 1.3) * (xr - xl);
        const rows = order.flatMap((g) => res.filter((r) => r.grp === g).sort((p, q) => Math.max(Math.abs(q.pa || 0), Math.abs(q.pz || 0)) - Math.max(Math.abs(p.pa || 0), Math.abs(p.pz || 0))).map((r, i) => ({ ...r, first: i === 0 })));
        const H = rows.length * rh + order.length * gh + 60;
        let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(tr('מתאמים חלקיים של כל המדדים', 'Partial correlations of all measures'))}"><rect x="${X(-0.3)}" y="0" width="${X(0.3) - X(-0.3)}" height="${H - 42}" class="band"/>`;
        [-0.6, -0.3, 0, 0.3, 0.6].forEach((v) => { s += `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="${H - 42}" class="${v === 0 ? 'c-axis' : 'c-grid'}"/><text x="${X(v)}" y="${H - 26}" text-anchor="middle" class="c-val">${f2(v).replace('+0.00', '0')}</text>`; });
        s += `<text x="${X(0)}" y="${H - 8}" text-anchor="middle" class="c-ax">${tr('מתאם חלקי (דירוג)', 'Partial correlation (ranks)')}</text>`;
        let g = 0;
        rows.forEach((r, i) => {
          if (r.first) g++;
          const cy = i * rh + g * gh + 4 + rh / 2 - 4, sel = ctx.shared.color === r.m;
          if (r.first) s += `<text x="${W - 6}" y="${cy - rh / 2 - gh + 22}" text-anchor="end" class="c-ax" style="font-size:12.5px;font-weight:600">${esc(title[r.grp])} (${res.filter((q) => q.grp === r.grp).length})</text>`;
          s += `<g class="rs-row${sel ? ' on' : ''}" data-metric="${esc(r.m)}" tabindex="0" role="button" aria-label="${esc(mname(r.m))}"><rect x="0" y="${cy - rh / 2}" width="${W}" height="${rh}" class="rowbg"/><line x1="${X(r.pa)}" x2="${X(r.pz)}" y1="${cy}" y2="${cy}" class="c-axis"/><rect x="${X(r.pa) - 4.5}" y="${cy - 4.5}" width="9" height="9" style="fill:#257de0"><title>${esc(mname(r.m))}: ${tr('ותק', 'age')} ${f2(r.pa)}</title></rect><circle cx="${X(r.pz)}" cy="${cy}" r="5" style="fill:#f47230"><title>${esc(mname(r.m))}: ${tr('גודל', 'size')} ${f2(r.pz)}</title></circle><text x="${W - 6}" y="${cy + 4}" text-anchor="end" class="c-lab">${esc(mname(r.m))} <tspan class="c-val">(${r.n})</tspan></text></g>`;
        });
        body.querySelector('.vout').innerHTML = s + `</svg><div class="legend"><span><i style="background:#257de0;border-radius:2px"></i>${tr('ותק, בשליטה על גודל', 'age, controlling for size')}</span><span><i style="background:#f47230"></i>${tr('גודל, בשליטה על ותק', 'size, controlling for age')}</span><span>${tr('בסוגריים: מספר המושבות. לחיצה על שורה צובעת את גרף 1 לפי המדד', 'In brackets: colonies. Click a row to colour chart 1 by that measure')}</span></div>`;
        ctx.relink();
      };
      draw();
      const click = (e) => { const g = e.target.closest?.('[data-metric]'); if (g) ctx.setShared({ color: g.dataset.metric }); };
      body.addEventListener('click', click);
      const off = bindShared(body, ctx, draw);
      return { dispose() { body.removeEventListener?.('click', click); off(); }, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 3. the two summarising axes
export function twoAxesView(cfg) {
  return {
    ...cfg, kind: 'twoAxes',
    async mount(body, ctx) {
      const T = await R.colonyTable();
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = () => {
        body.querySelector('.vctl').innerHTML = exclCtl(ctx);
        const ids = T.rows.map((r) => r.id).filter((id) => !(ctx.shared.excl && T.big5.includes(id))), base = R.analyse(T, ids), ax = R.axes(T, ids, base);
        const pts = ax.cc.map((id, i) => ({ r: T.byId.get(id), x: ax.scores[i][0], y: ax.scores[i][1] }));
        const W = 760, H = 500, x0 = 40, x1 = 740, y0 = 70, y1 = 440, xs = pts.map((p) => p.x), ys = pts.map((p) => p.y), xm = Math.max(...xs.map(Math.abs)) * 1.1, ym = Math.max(...ys.map(Math.abs)) * 1.1;
        const X = (v) => x0 + ((v + xm) / (2 * xm)) * (x1 - x0), Y = (v) => y1 - ((v + ym) / (2 * ym)) * (y1 - y0), rad = (p) => 4 + Math.sqrt(p) * 0.24;
        const P = pts.map((p) => ({ x: X(p.x), y: Y(p.y), r: rad(p.r.ps), text: pname(p.r), want: p.r.ps >= 280 || Math.abs(p.x) > 3 || Math.abs(p.y) > 2.6 }));
        const lab = placeLabels(P, { x0, x1, y0, y1 });
        let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(tr('המושבות על שני צירים', 'Colonies on two axes'))}"><line x1="${X(0)}" x2="${X(0)}" y1="${y0}" y2="${y1}" class="c-axis"/><line x1="${x0}" x2="${x1}" y1="${Y(0)}" y2="${Y(0)}" class="c-axis"/><rect x="${x0}" y="${y0}" width="${x1 - x0}" height="${y1 - y0}" class="frame"/>`;
        s += `<text x="${x0}" y="${y1 + 18}" class="c-val">→ ${tr('צעירה וחדשה: פועלים, יליד רוסיה', 'young and new: laborers, born in Russia')}</text><text x="${x1}" y="${y1 + 18}" text-anchor="end" class="c-val">${tr('ותיקה ומבוססת: ילידי הארץ, בית אב גדול', 'old and settled: native-born, large households')} ←</text><text x="${X(0)}" y="${y1 + 36}" text-anchor="middle" class="c-ax">${tr('ציר 1', 'Axis 1')} (${Math.round(100 * ax.ev[0])}%): ${tr('בשלות ההתיישבות', 'maturity of the settlement')}</text><text x="${x1 - 6}" y="${y0 + 16}" text-anchor="end" class="c-val">${tr('תימנים, ספרדים, ערבית ↑', 'Yemenites, Sephardim, Arabic ↑')}</text><text x="${x1 - 6}" y="${y1 - 6}" text-anchor="end" class="c-val">${tr('אשכנזים ↓', 'Ashkenazim ↓')} (${tr('ציר 2', 'axis 2')}, ${Math.round(100 * ax.ev[1])}%)</text>`;
        pts.slice().sort((a, b) => b.r.ps - a.r.ps).forEach((p) => { s += dot(p.r, X(p.x), Y(p.y), rad(p.r.ps), RC[p.r.slug], `${pname(p.r)} (${rname(p.r.slug)}): ${fmt(p.r.ps)} ${tr('נפשות', 'persons')}`, 'fill-opacity="0.78"'); });
        pts.forEach((p, i) => { const L = lab.get(i); if (L) s += `<text x="${P[i].x + L.dx}" y="${P[i].y + L.dy}" text-anchor="${L.an}" class="c-lab">${esc(P[i].text)}</text>`; });
        R.REGION_ORDER.forEach((reg) => { const q = pts.filter((p) => p.r.slug === reg); if (q.length) s += `<circle cx="${X(sum(q.map((p) => p.x)) / q.length)}" cy="${Y(sum(q.map((p) => p.y)) / q.length)}" r="11" fill="none" style="stroke:${RC[reg]}" stroke-width="3"><title>${esc(tr('ממוצע ', 'Mean of ') + rname(reg))}</title></circle>`; });
        s += `</svg><div class="legend">${R.REGION_ORDER.map((reg) => `<span><i style="background:${RC[reg]}"></i>${esc(rname(reg))}</span>`).join('')}<span>${tr('טבעת: ממוצע האזור. גודל הנקודה: נפשות', 'Ring: region mean. Dot size: persons')}</span></div>`;
        const ld = (k) => ax.cov.map((m, j) => ({ m, v: ax.loadings[k][j] })).sort((a, b) => Math.abs(b.v) - Math.abs(a.v)).slice(0, 6).map((o) => `${esc(mname(o.m))} ${f2(o.v)}`).join(' · ');
        body.querySelector('.vout').innerHTML = s + `<p class="small"><b>${tr('ציר 1', 'Axis 1')}</b> (${tr('ותק', 'age')} ${f2(ax.rAge[0])}, ${tr('גודל', 'size')} ${f2(ax.rSize[0])}): ${ld(0)}<br><b>${tr('ציר 2', 'Axis 2')}</b> (${tr('ותק', 'age')} ${f2(ax.rAge[1])}, ${tr('גודל', 'size')} ${f2(ax.rSize[1])}): ${ld(1)}<br><b>${tr('ציר 3', 'Axis 3')}</b> (${Math.round(100 * ax.ev[2])}%): ${tr('לשון, לא יציב (ראו גרף היציבות)', 'language, not stable (see the stability chart)')}. ${ax.cc.length} ${tr('מושבות', 'colonies')}, ${ax.cov.length} ${tr('מדדים', 'measures')}.</p>`;
        ctx.relink();
      };
      draw();
      const off = bindShared(body, ctx, draw, ['excl']);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 4. stability
function forest(rows, o) {
  const W = 680, rh = o.rh || 30, xl = 16, xr = 452, X = (v) => xl + ((v - o.min) / (o.max - o.min)) * (xr - xl), H = rows.length * rh + 44;
  let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(o.label)}"><rect x="${X(-0.3)}" y="0" width="${X(0.3) - X(-0.3)}" height="${rows.length * rh}" class="band"/>`;
  [-0.6, -0.3, 0, 0.3, 0.6].forEach((v) => { if (v < o.min || v > o.max) return; s += `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="${rows.length * rh}" class="${v === 0 ? 'c-axis' : 'c-grid'}"/><text x="${X(v)}" y="${rows.length * rh + 16}" text-anchor="middle" class="c-val">${f2(v).replace('+0.00', '0')}</text>`; });
  rows.forEach((r, i) => {
    const cy = i * rh + rh / 2;
    if (r.range) s += `<rect x="${X(Math.min(r.range[0], r.range[1]))}" y="${cy - 7}" width="${Math.abs(X(r.range[1]) - X(r.range[0]))}" height="14" style="fill:#257de0;fill-opacity:.2"><title>${esc(tr('טווח כשמוציאים מושבה אחת בכל פעם', 'range when one colony is left out at a time'))}</title></rect>`;
    if (r.ci) s += `<line x1="${X(r.ci[0])}" x2="${X(r.ci[1])}" y1="${cy}" y2="${cy}" style="stroke:#257de0" stroke-width="2.5"/><line x1="${X(r.ci[0])}" x2="${X(r.ci[0])}" y1="${cy - 5}" y2="${cy + 5}" style="stroke:#257de0" stroke-width="2"/><line x1="${X(r.ci[1])}" x2="${X(r.ci[1])}" y1="${cy - 5}" y2="${cy + 5}" style="stroke:#257de0" stroke-width="2"/>`;
    if (r.a !== undefined) s += `<line x1="${X(r.a)}" x2="${X(r.b)}" y1="${cy}" y2="${cy}" class="c-axis"/><circle cx="${X(r.a)}" cy="${cy}" r="5" style="fill:#888780"><title>${esc(r.name)}: ${tr('כל המושבות', 'all colonies')} ${f2(r.a)}</title></circle>`;
    s += `<circle cx="${X(r.b)}" cy="${cy}" r="5" style="fill:#257de0"><title>${esc(r.name)}: ${f2(r.b)}</title></circle><text x="${W - 6}" y="${cy + 4}" text-anchor="end" class="c-lab">${esc(r.name)} <tspan class="c-val">${r.k ? '(' + r.k + ')' : ''}</tspan></text>`;
  });
  return s + '</svg>';
}
export function stabilityView(cfg) {
  return {
    ...cfg, kind: 'stability',
    async mount(body, ctx) {
      const T = await R.colonyTable();
      body.innerHTML = `<p class="loading">${tr('מחשב יציבות: הוצאת מושבות, דגימה חוזרת…', 'Computing stability: leaving colonies out, resampling…')}</p>`;
      await new Promise((r) => setTimeout(r, 30));
      const st = R.stability(T), kindName = (k) => (k === 'a' ? tr('ותק', 'age') : tr('גודל', 'size'));
      const A_ = st.strong.map((s) => { const l = R.leaveOneOut(T, s.m); return { name: mname(s.m), k: kindName(s.kind), a: s.all, b: s.ex, range: l ? [l.lo, l.hi] : null }; });
      const keys = ['recent', 'born_ru', 'laborers', 'native', 'hhsize', 'hebrew', 'yem'], B_ = keys.map((m) => { const b = R.bootstrap(T, m, 300); return b ? { name: mname(m), k: kindName(b.key === 'pa' || b.key === 'a' ? 'a' : 'z'), b: b.base, ci: [b.lo, b.hi] } : null; }).filter(Boolean);
      const bars = [[tr('מתאמים חלקיים לוותק (כל המדדים)', 'Partial correlations with age (all measures)'), st.vecAge], [tr('מתאמים חלקיים לגודל (כל המדדים)', 'Partial correlations with size (all measures)'), st.vecSize], [tr('ציר 1: בשלות ההתיישבות', 'Axis 1: maturity'), st.axSim[0]], [tr('ציר 2: הרכב עדתי', 'Axis 2: community mix'), st.axSim[1]], [tr('ציר 3: לשון', 'Axis 3: language'), st.axSim[2]]];
      const W = 680, rh = 34, xl = 16, xr = 452, X = (v) => xl + v * (xr - xl);
      let sb = `<svg class="chart" viewBox="0 0 ${W} ${bars.length * rh + 36}" width="100%" role="img" aria-label="${esc(tr('דמיון הצירים', 'Similarity of the axes'))}">`;
      [0, 0.25, 0.5, 0.75, 1].forEach((v) => { sb += `<line x1="${X(v)}" x2="${X(v)}" y1="0" y2="${bars.length * rh}" class="c-grid"/><text x="${X(v)}" y="${bars.length * rh + 16}" text-anchor="middle" class="c-val">${v}</text>`; });
      sb += `<line x1="${X(0.8)}" x2="${X(0.8)}" y1="0" y2="${bars.length * rh}" class="trend"/>`;
      bars.forEach((b, i) => { const cy = i * rh + rh / 2, w = X(b[1]) - xl; sb += `<rect x="${xl}" y="${cy - 9}" width="${w}" height="18" rx="3" style="fill:${b[1] >= 0.8 ? '#257de0' : '#ef9f27'}"><title>${esc(b[0])}: ${b[1].toFixed(2)}</title></rect><text x="${xl + w + 6}" y="${cy + 4}" class="c-lab">${b[1].toFixed(2)}</text><text x="${W - 6}" y="${cy + 4}" text-anchor="end" class="c-lab">${esc(b[0])}</text>`; });
      sb += '</svg>';
      body.innerHTML = `<h4 class="vh">${tr('א. הקשרים החזקים: כל המושבות מול בלי חמש הגדולות', 'A. The strong relations: all colonies against without the five largest')}</h4>${forest(A_, { min: -0.8, max: 0.8, label: tr('הקשרים החזקים', 'Strong relations') })}<div class="legend"><span><i style="background:#888780"></i>${tr('כל 47 המושבות', 'all 47 colonies')}</span><span><i style="background:#257de0"></i>${tr('בלי חמש הגדולות', 'without the five largest')}</span><span><i style="background:#257de050;border-radius:2px;width:20px"></i>${tr('טווח כשמוציאים מושבה אחת בכל פעם', 'range leaving one colony out at a time')}</span></div>
        <h4 class="vh">${tr('ב. כמה דומים הצירים והמתאמים בלי חמש הגדולות', 'B. How similar the axes and correlations remain without the five largest')}</h4>${sb}<p class="small">${tr('מתאם בין הווקטורים (שני הראשונים) או קוסינוס בין הטעינות (הצירים). קו מקווקו: 0.8. כחול יציב, כתום לא יציב.', 'Correlation between the vectors (first two) or cosine between the loadings (axes). Dashed: 0.8. Blue stable, orange not.')}</p>
        <h4 class="vh">${tr('ג. רווח בר־סמך של 95% (דגימה חוזרת)', 'C. 95% interval (resampling)')}</h4>${forest(B_, { min: -0.8, max: 0.8, label: tr('רווחי בר־סמך', 'Intervals') })}<p class="small">${tr('הנקודה: המתאם החלקי העיקרי. הקו: הרווח. כולם מחוץ לאפס אך רחבים.', 'Dot: the main partial correlation. Line: the interval. All exclude zero but are wide.')}</p>`;
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 5. Hebrew among parents and among sons
export function hebrewJumpView(cfg) {
  return {
    ...cfg, kind: 'hebrewJump',
    async mount(body, ctx) {
      const T = await R.colonyTable(), rows = R.hebrewJump(T);
      const x0 = 56, x1 = 480, y0 = 30, y1 = 430, W = 760, H = 480, X = (v) => x0 + (v / 100) * (x1 - x0), Y = (v) => y1 - (v / 100) * (y1 - y0), rad = (p) => 4 + Math.sqrt(p) * 0.22;
      const P = rows.map((r) => ({ x: X(r.par), y: Y(r.son), r: rad(r.ps), text: pname(r), want: r.ps >= 280 || Math.abs(r.son - r.par) > 55 || r.son - r.par < 5 })), lab = placeLabels(P, { x0, x1, y0, y1 });
      let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(tr('עברית בבית: הורים מול בנים', 'Hebrew at home: parents against sons'))}">`;
      [0, 25, 50, 75, 100].forEach((v) => { s += `<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" class="c-grid"/><line x1="${X(v)}" x2="${X(v)}" y1="${y0}" y2="${y1}" class="c-grid"/><text x="${x0 - 6}" y="${Y(v) + 4}" text-anchor="end" class="c-val">${v}%</text><text x="${X(v)}" y="${y1 + 16}" text-anchor="middle" class="c-val">${v}%</text>`; });
      s += `<line x1="${X(0)}" y1="${Y(0)}" x2="${X(100)}" y2="${Y(100)}" class="trend"/><text x="${X(11)}" y="${Y(13) - 6}" class="c-val" transform="rotate(-38 ${X(11)} ${Y(13) - 6})">${tr('על הקו: אותו אחוז אצל הורים ובנים', 'On the line: the same share for parents and sons')}</text><text x="${(x0 + x1) / 2}" y="${H - 14}" text-anchor="middle" class="c-ax">${tr('עברית אצל ההורים', 'Hebrew among parents')}</text><text transform="rotate(-90 14 ${(y0 + y1) / 2})" x="14" y="${(y0 + y1) / 2}" text-anchor="middle" class="c-ax">${tr('עברית אצל הבנים', 'Hebrew among sons')}</text>`;
      rows.slice().sort((a, b) => b.ps - a.ps).forEach((r) => { s += dot(r, X(r.par), Y(r.son), rad(r.ps), RC[r.slug], `${pname(r)} (${rname(r.slug)}): ${tr('הורים', 'parents')} ${Math.round(r.par)}%, ${tr('בנים', 'sons')} ${Math.round(r.son)}%`, 'fill-opacity="0.78"'); });
      rows.forEach((r, i) => { const L = lab.get(i); if (L) s += `<text x="${P[i].x + L.dx}" y="${P[i].y + L.dy}" text-anchor="${L.an}" class="c-lab">${esc(P[i].text)}</text>`; });
      s += R.REGION_ORDER.map((reg, k) => `<circle cx="540" cy="${60 + k * 22}" r="5" style="fill:${RC[reg]}"/><text x="552" y="${64 + k * 22}" class="c-lab">${esc(rname(reg))}</text>`).join('') + `<text x="540" y="168" class="c-val">${tr('גודל הנקודה: נפשות', 'Dot size: persons')}</text></svg>`;
      const med = (a) => R.median(a), jumps = R.REGION_ORDER.map((reg) => { const q = rows.filter((r) => r.slug === reg); return q.length ? `${rname(reg)} ${f2(med(q.map((r) => r.son - r.par))).replace('+0.00', '0').replace(/^(\+|−)0?\./, '$1.')}` : ''; });
      const jr = R.REGION_ORDER.map((reg) => { const q = rows.filter((r) => r.slug === reg); return q.length ? `${rname(reg)}: ${q.length > 0 ? (med(q.map((r) => r.son - r.par)) >= 0 ? '+' : '−') + Math.abs(Math.round(med(q.map((r) => r.son - r.par)))) : ''} (${q.length})` : ''; }).filter(Boolean).join(' · ');
      body.innerHTML = s + `<p class="small">${tr('חציון', 'Median')}: ${tr('הורים', 'parents')} ${Math.round(med(rows.map((r) => r.par)))}%, ${tr('בנים', 'sons')} ${Math.round(med(rows.map((r) => r.son)))}%; ${tr('בנים מעל ההורים ב־', 'sons above parents in ')}${rows.filter((r) => r.son > r.par).length} ${tr('מתוך', 'of')} ${rows.length}.<br>${tr('חציון הפער לפי אזור (נקודות, בסוגריים מספר מושבות)', 'Median gap by region (points, colonies in brackets)')}: ${jr}</p>`;
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 6. community by region, from the printed cross-tabs
export function communityRegionView(cfg) {
  return {
    ...cfg, kind: 'communityRegion',
    async mount(body, ctx) {
      const M = await R.communityRegion(), Rg = ['שומרון', 'גליל תחתון', 'גליל עליון', 'יהודה'], RgE = ['Samaria', 'Lower Galilee', 'Upper Galilee', 'Judea'];
      const CC = { a: [tr('אשכנזים', 'Ashkenazim'), '#257de0'], s: [tr('ספרדים', 'Sephardim'), '#f47230'], y: [tr('תימנים', 'Yemenites'), '#00b894'] };
      const W = 680, rh = 24, gh = 34, xl = 24, xr = 452, X = (v) => xl + (v / 100) * (xr - xl), bh = Rg.length * rh + gh, H = M.length * bh + 20;
      let s = `<svg class="chart" viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="${esc(tr('הצלבות עדה ואזור', 'Community by region'))}">`;
      M.forEach((m, mi) => {
        const by = mi * bh;
        s += `<text x="${W - 6}" y="${by + 16}" text-anchor="end" class="c-ax" style="font-size:13px;font-weight:600">${esc(tr(m.he, m.en))}</text>`;
        [0, 25, 50, 75, 100].forEach((v) => { s += `<line x1="${X(v)}" x2="${X(v)}" y1="${by + gh - 8}" y2="${by + gh + Rg.length * rh - 8}" class="c-grid"/><text x="${X(v)}" y="${by + gh + Rg.length * rh + 4}" text-anchor="middle" class="c-val" style="font-size:10px">${v}%</text>`; });
        Rg.forEach((rn, ri) => {
          const cy = by + gh + ri * rh + rh / 2 - 8, pts = m.pts.filter((p) => p.reg === ri);
          s += `<text x="${W - 6}" y="${cy + 4}" text-anchor="end" class="c-val" style="font-size:12px">${esc(tr(rn, RgE[ri]))}</text>`;
          if (pts.length > 1) s += `<line x1="${X(Math.min(...pts.map((p) => p.v)))}" x2="${X(Math.max(...pts.map((p) => p.v)))}" y1="${cy}" y2="${cy}" class="c-axis"/>`;
          pts.forEach((p) => { s += `<circle class="rs-dot" data-k="c:${p.c}" tabindex="0" cx="${X(p.v)}" cy="${cy}" r="6" style="fill:${p.n >= 100 ? CC[p.c][1] : 'none'};stroke:${CC[p.c][1]}" stroke-width="2"><title>${esc(CC[p.c][0])}, ${esc(tr(rn, RgE[ri]))}: ${p.v.toFixed(1)}% (${tr('בסיס', 'base')} ${fmt(p.n)})</title></circle>`; });
        });
      });
      body.innerHTML = `<div class="legend">${Object.entries(CC).map(([k, c]) => `<span data-k="c:${k}"><i style="background:${c[1]}"></i>${esc(c[0])}</span>`).join('')}<span>${tr('עיגול ריק: בסיס של 30 עד 99', 'Open circle: base 30 to 99')}</span></div>${s}</svg>`;
      ctx.relink();
      return { dispose() {}, hover() {}, setSelected() {} };
    },
  };
}

// ------------------------------------------------------------------ 7. who fits the story, who is an exception
export function storyFitView(cfg) {
  return {
    ...cfg, kind: 'storyFit',
    async mount(body, ctx) {
      const T = await R.colonyTable();
      body.innerHTML = '<div class="vctl"></div><div class="vout"></div>';
      const draw = async () => {
        body.querySelector('.vctl').innerHTML = exclCtl(ctx);
        const ids = T.rows.map((r) => r.id).filter((id) => !(ctx.shared.excl && T.big5.includes(id))), rows = await R.storyFit(T, ids);
        const HD = [tr('גודל לעומת הוותק', 'Size for its age'), tr('בשלות לעומת הוותק', 'Maturity for its age'), tr('הרכב עדתי לעומת הגודל', 'Community mix for its size'), tr('קפיצת העברית לעומת נקודת המוצא', 'Hebrew jump for its starting point')];
        const CN = { f: tr('מתאימה', 'fits'), m: tr('חריגה קלה', 'mild'), e: tr('חריגה', 'exception') };
        const cell = (v) => v === null ? '<div class="sf-c na">·</div>' : `<div class="sf-c" style="background:${Math.abs(v) < 1 ? 'transparent' : (v > 0 ? 'rgba(37,125,224,' : 'rgba(236,70,71,') + (0.15 + 0.7 * Math.min(1, Math.abs(v) / 2.6)).toFixed(2) + ')'}">${f2(v).replace(/^\+0\.00|^−0\.00/, '0.0').replace(/(\.\d)\d$/, '$1')}</div>`;
        let h = `<div class="sf-grid"><div></div>${HD.map((t) => `<div class="sf-h">${esc(t)}</div>`).join('')}<div class="sf-h">${tr('סיווג', 'class')}</div>`;
        R.REGION_ORDER.forEach((reg) => {
          const rs = rows.filter((r) => r.slug === reg).sort((a, b) => ['f', 'm', 'e'].indexOf(a.cls) - ['f', 'm', 'e'].indexOf(b.cls) || b.ps - a.ps), c = { f: 0, m: 0, e: 0 };
          rs.forEach((r) => c[r.cls]++);
          h += `<div class="sf-reg"><b>${esc(rname(reg))}</b> <span class="small">${rs.length} ${tr('מושבות', 'colonies')}: ${c.f} ${tr('מתאימות', 'fit')}, ${c.m} ${tr('חריגות קלות', 'mild')}, ${c.e} ${tr('חריגות', 'exceptions')}</span></div>`;
          rs.forEach((r) => { h += `<div class="sf-n" data-k="p:${r.id}" tabindex="0"><a href="#/place/${r.id}">${esc(pname(r))}</a> <small>${Math.round(r.age)} ${tr('שנה', 'y')}, ${fmt(r.ps)}</small></div>${r.z.map((v) => cell(v)).join('')}<div class="sf-k"><span class="sf-chip ${r.cls}">${CN[r.cls]}</span></div>`; });
        });
        body.querySelector('.vout').innerHTML = h + '</div>' + note('ארבעה מדדי סטייה, בסטיות תקן מהקו: גודל לפי ותק (גרף 1), בשלות לפי ותק (ציר 1 של גרף 3), הרכב עדתי לפי גודל (ציר 2), וקפיצת העברית בין ההורים לבנים לפי נקודת המוצא (גרף 5). מתאימה: אף סטייה מעל 1. חריגה: סטייה מעל 2, או מעל 1.5 יחד עם סטייה נוספת מעל 1. אחרת: חריגה קלה. הסף שלנו, לא קביעה.', 'Four deviations, in standard deviations from the line: size for age (chart 1), maturity for age (axis 1 of chart 3), community mix for size (axis 2), and the Hebrew jump between parents and sons for the starting point (chart 5). Fits: no deviation above 1. Exception: a deviation above 2, or above 1.5 together with another above 1. Otherwise mild. Our threshold, not a verdict.');
        ctx.relink();
      };
      await draw();
      const off = bindShared(body, ctx, draw, ['excl']);
      return { dispose: off, hover() {}, setSelected() {} };
    },
  };
}
