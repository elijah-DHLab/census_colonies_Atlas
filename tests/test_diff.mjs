// v4.0: the comparison data are internally consistent and say what the questions say.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const J = (n) => JSON.parse(fs.readFileSync(new URL('../site/data/diff/' + n, import.meta.url), 'utf8'));
const [ov, ag, ex, kn, dims, places, Q] = ['overview', 'agree', 'exiles', 'knowledge', 'dims', 'places', 'questions'].map((n) => J(n + '.json'));
const BAD = /NaN|undefined|\[object|Infinity|null/;
// questions: twenty, bilingual, each linked to an existing page, no broken tokens
assert.equal(Q.length, 20);
const pages = ['overview', 'inventory', 'data', 'exiles', 'knowledge', 'draft-exiles'];
Q.forEach((q, i) => { assert.equal(q.n, i + 1); for (const k of ['qh', 'qe', 'ah', 'ae']) { assert(q[k].length > (k[0] === 'q' ? 8 : 40), `q${q.n} ${k}`); assert(!BAD.test(q[k]), `q${q.n} ${k}: ${q[k].match(BAD)}`); } assert(pages.includes(q.go), `q${q.n} link`); });
// places: the two statuses that matter
const byId = Object.fromEntries(places.map((p) => [p.id, p]));
assert.equal(places.filter((p) => p.st === 'exiles').length, 14, 'fourteen colonies differ by the exiles');
for (const p of places.filter((p) => p.st === 'exiles')) assert.equal(p.d.ps - p.p.ps, p.ex.ps, `${p.n}: the gap is the exiles`);
assert.equal(byId.PL078.p.ps - byId.PL078.d.ps, 380, 'Tel Aviv: 380 merged in the print');
assert.equal(ov.places.both, places.filter((p) => p.p && p.d).length);
// exiles
assert.equal(ex.by_colony.length, 14);
assert.equal(ex.total_ps, ex.by_colony.reduce((a, c) => a + c.ps, 0));
assert(ex.by_colony.every((c) => c.dps === c.pps + c.ps), 'draft total = print residents + exiles, colony by colony');
assert.equal(ex.by_colony[0].n, 'פתח תקווה'); assert.equal(ex.by_colony[0].ps, 1617);
assert(ex.pops.some((p) => p.pop === 'jerusalem_wanderers' && !p.in_print));
// depth files: portraits, the gap by category and the cell files of every place both atlases have
const pt = J('portrait.json'), gd = J('gapdecomp.json');
const ks = pt.find((r) => r.n === 'כפר סבא'); assert(ks.farm[0] > 0.45 && ks.farm[1] < 0.1 && Math.abs(ks.farm[2] - ks.farm[0]) < 1e-9, 'Kfar Saba: exiles turn a farming colony into a mostly urban one; without them it equals the print');
assert(['A', 'J', 'D'].every((d) => gd[d].length > 3));
const ja = gd.A.find((r) => r.l === 'אשכנזים'); assert(ja.ex > 0.6 * ja.gap, 'the exiles explain most of the gap among Ashkenazim');
for (const p of places.filter((p) => p.p && p.d)) { const cells = JSON.parse(fs.readFileSync(new URL('../site/data/diff/cells/' + p.id + '.json', import.meta.url), 'utf8')); assert(cells.length > 20 && cells.every((r) => r.length === 8), 'cells of ' + p.n); }
// agreement
assert.equal(ag.comparable, ag.tot.equal + ag.tot.diff);
assert(ag.equal_pct > 75 && ag.equal_pct < 90, 'overall agreement ' + ag.equal_pct);
const ne = ag.no_exile; assert(ne.equal / (ne.equal + ne.diff) > 0.95, 'colonies without exiles agree');
assert(ag.diffs.length === 400 && ag.diffs.every((d) => d.pl && d.dim));
// dimensions and categories
for (const d of 'ABCDEFGHIJ') assert(dims.find((x) => x.k === d), 'dimension ' + d);
assert(dims.find((x) => x.k === 'R').he_p && dims.find((x) => x.k === 'R').he_d, 'R is used for two different tables');
// knowledge
assert(Object.keys(kn.orders).length === 10 && kn.orders.J.rho === 1);
assert(kn.counts.p.obs === ov.obs.p && kn.counts.d.obs === ov.obs.d);
console.log('diff: 20 questions, 14 colonies = exiles, draft = print + exiles, agreement and dimensions consistent');
