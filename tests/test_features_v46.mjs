// 4.6: nothing that an earlier version offered may disappear. tests/features_manifest.json is a snapshot (union of 4.1, 4.5 and 4.6):
// exported functions per module, routes, portals with their views, data files. New things may be added, nothing may be removed.
import fs from 'node:fs';
import assert from 'node:assert/strict';
const root = new URL('..', import.meta.url).pathname.replace(/\/$/, '');
const site = root + '/site', M = JSON.parse(fs.readFileSync(root + '/tests/features_manifest.json', 'utf8'));
// 1. exported functions
const exportsOf = (f) => { const s = fs.readFileSync(`${site}/js/${f}`, 'utf8'), names = new Set();
  for (const m of s.matchAll(/^export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z0-9_$]+)/gm)) names.add(m[1]);
  for (const m of s.matchAll(/^export\s*\{([^}]*)\}/gm)) m[1].split(',').forEach((n) => { n = n.trim().split(' as ').pop().trim(); if (n) names.add(n); });
  return names; };
const lost = [];
for (const [file, names] of Object.entries(M.exports)) {
  assert(fs.existsSync(`${site}/js/${file}`), 'module disappeared: ' + file);
  const have = exportsOf(file); for (const n of names) if (!have.has(n)) lost.push(`${file}:${n}`);
}
assert.deepEqual(lost, [], 'functions that disappeared: ' + lost.join(', '));
// 2. routes
const app = fs.readFileSync(`${site}/js/app.js`, 'utf8'), vi = app.indexOf('const VIEWS = {'), vj = app.indexOf('};', vi);
const routes = [...app.slice(vi, vj).matchAll(/^\s*([a-z]+):\s*\(\)\s*=>/gm)].map((m) => m[1]);
for (const r of M.routes) assert(routes.includes(r), 'route disappeared: ' + r);
// 3. portals and views (the same ids, the same view kinds)
globalThis.fetch = async (p) => ({ ok: true, json: async () => JSON.parse(fs.readFileSync(`${site}/${p}`, 'utf8')) });
globalThis.document = { documentElement: {} };
const ver = app.match(/VERSION = '([0-9.]+)'/)[1];
const { init, DB } = await import(`${site}/js/data.js?v=${ver}`); const { setTranslations, setLang } = await import(`${site}/js/i18n.js?v=${ver}`);
await init(); setTranslations(DB.i18n); setLang('he');
const P = await import(`${site}/js/portals.js?v=${ver}`);
const now = Object.fromEntries(P.PORTALS.map((p) => [p.id, { wing: p.wing || null, hidden: !!p.hidden, views: p.views.map((x) => x.id + ':' + x.kind) }]));
for (const p of M.portals) {
  assert(now[p.id], 'portal disappeared: ' + p.id);
  assert.equal(now[p.id].wing, p.wing, 'portal changed wing: ' + p.id);
  for (const v of p.views) assert(now[p.id].views.includes(v), `view disappeared: ${p.id}/${v}`);
}
// 4. the exiles stay in the draft atlas, the comparison pages stay hidden portals
assert(now['draft-exiles'] && now['draft-exiles'].wing === 'draft', 'the Jaffa exiles belong to the draft atlas');
for (const id of ['diff-inventory', 'diff-data', 'diff-exiles', 'diff-knowledge', 'diff-questions']) assert(now[id].hidden, id + ' is a comparison page');
// 5. data files
for (const [w, files] of Object.entries(M.data)) { if (w === 'diff_cells_dir') { assert(fs.existsSync(`${site}/data/diff/cells`), 'diff/cells disappeared'); continue; } for (const f of files) assert(fs.existsSync(`${site}/data/${w}/${f}`), `data file disappeared: ${w}/${f}`); }
assert(fs.readdirSync(`${site}/data/diff/cells`).length >= 30, 'the cell files of the comparison');
const mf = JSON.parse(fs.readFileSync(`${site}/data/diff/manifest.json`, 'utf8'));
assert(mf.questions === 20 && mf.exile_colonies === 14 && mf.cells >= 30, 'the comparison manifest counts');
console.log(`features: ${Object.values(M.exports).flat().length} functions, ${M.routes.length} routes, ${M.portals.length} portals, ${M.portals.reduce((a, p) => a + p.views.length, 0)} views, data files: none disappeared`);
