"""Write tests/features_manifest.json: a snapshot of everything the site offers (exported functions per module, routes, portals and their views,
data files). tests/test_features_v46.mjs fails when anything in the snapshot disappears, so a later version cannot silently lose a function.
Regenerate (only ever to ADD) after a version that adds features:  python build/make_features_manifest.py"""
import json, os, re, subprocess, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
site = os.path.join(HERE, 'site')
def exports():
    out = {}
    for f in sorted(os.listdir(os.path.join(site, 'js'))):
        if not f.endswith('.js'): continue
        s = open(os.path.join(site, 'js', f), encoding='utf-8').read(); names = set()
        for m in re.finditer(r'^export\s+(?:async\s+)?(?:const|let|var|function\*?|class)\s+([A-Za-z0-9_$]+)', s, re.M): names.add(m.group(1))
        for m in re.finditer(r'^export\s*\{([^}]*)\}', s, re.M):
            for n in m.group(1).split(','):
                n = n.strip().split(' as ')[-1].strip()
                if n: names.add(n)
        out[f] = sorted(names)
    return out
def routes():
    s = open(os.path.join(site, 'js', 'app.js'), encoding='utf-8').read()
    i = s.index('const VIEWS = {'); j = s.index('};', i)
    return sorted(re.findall(r'^\s*([a-z]+):\s*\(\)\s*=>', s[i:j], re.M))
def portals():
    js = f"""import fs from 'node:fs';
globalThis.fetch=async p=>({{ok:true,json:async()=>JSON.parse(fs.readFileSync({json.dumps(site)}+'/'+p,'utf8'))}});globalThis.document={{documentElement:{{}}}};
const v=process.argv[2];const {{init,DB}}=await import({json.dumps(site)}+'/js/data.js?v='+v);const {{setTranslations,setLang}}=await import({json.dumps(site)}+'/js/i18n.js?v='+v);
await init();setTranslations(DB.i18n);setLang('he');const P=await import({json.dumps(site)}+'/js/portals.js?v='+v);
console.log(JSON.stringify(P.PORTALS.map(p=>({{id:p.id,wing:p.wing||null,hidden:!!p.hidden,views:p.views.map(x=>x.id+':'+x.kind)}}))));"""
    open(os.path.join(HERE, 'tests', '_p.mjs'), 'w', encoding='utf-8').write(js)
    ver = re.search(r"VERSION = '([0-9.]+)'", open(os.path.join(site, 'js', 'app.js'), encoding='utf-8').read()).group(1)
    r = subprocess.run(['node', os.path.join(HERE, 'tests', '_p.mjs'), ver], capture_output=True, text=True, encoding='utf-8')
    os.remove(os.path.join(HERE, 'tests', '_p.mjs'))
    if r.returncode: raise SystemExit(r.stderr[-1500:])
    return json.loads(r.stdout)
def data():
    out = {}
    for w in ('printed', 'draft', 'diff', 'workspace'):
        d = os.path.join(site, 'data', w)
        out[w] = sorted(f for f in os.listdir(d) if os.path.isfile(os.path.join(d, f))) if os.path.isdir(d) else []
    out['diff_cells_dir'] = os.path.isdir(os.path.join(site, 'data', 'diff', 'cells'))
    return out
m = {'version': re.search(r"VERSION = '([0-9.]+)'", open(os.path.join(site, 'js', 'app.js'), encoding='utf-8').read()).group(1), 'exports': exports(), 'routes': routes(), 'portals': portals(), 'data': data()}
json.dump(m, open(os.path.join(HERE, 'tests', 'features_manifest.json'), 'w', encoding='utf-8'), ensure_ascii=False, indent=1)
print('features:', sum(len(v) for v in m['exports'].values()), 'exported functions in', len(m['exports']), 'modules;', len(m['routes']), 'routes;', len(m['portals']), 'portals;', sum(len(p['views']) for p in m['portals']), 'views')
