"""Apply reviewed workspace corrections to a NEW copy of the atlas; never edit the input project.

Usage: python build/apply_workspace_patch.py census-corrections.json --out ../atlas_corrected
A correction must match the exact original table hash and old cell value. The output is a
candidate edition for review, not an update to the external transcription pipeline.
"""
import argparse,csv,hashlib,importlib.util,json,shutil,subprocess,sys,tempfile,math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
SOURCES={'printed':Path('data'),'draft':Path('datasets/draft/data')}
TABLES={'age_at_census','census_events','checks','corrections','entities','flags','observations','pages','place_enrichment','place_founding','places','printed_vs_computed','sources','translations'}
DERIVED={'age_at_census','printed_vs_computed'}
PRIMARY={'observations':{'obs_id'},'entities':{'entity_id'},'places':{'place_id'}}

def read(path):
    with path.open(encoding='utf-8-sig',newline='') as f:
        rd=csv.reader(f);return next(rd),list(rd)
def write(path,head,rows):
    with path.open('w',encoding='utf-8-sig',newline='') as f:
        w=csv.writer(f);w.writerow(head);w.writerows(rows)
def module(path,name):
    spec=importlib.util.spec_from_file_location(name,path);m=importlib.util.module_from_spec(spec);spec.loader.exec_module(m);return m
def run(root,*args): subprocess.run([sys.executable,*map(str,args)],cwd=root,check=True)

def apply(patchfile,out):
    out=out.resolve()
    if out.exists() or out==ROOT or ROOT in out.parents: raise ValueError('Choose a new output folder outside the original atlas.')
    if patchfile.suffix.lower()=='.csv':
        with patchfile.open(encoding='utf-8-sig',newline='') as f:
            obj={'format':1,'patches':[dict(r,row=int(r['row'])) for r in csv.DictReader(f)]}
    else: obj=json.loads(patchfile.read_text(encoding='utf-8-sig'))
    if obj.get('format')!=1 or not isinstance(obj.get('patches'),list) or not obj['patches']: raise ValueError('Expected a nonempty workspace correction file (format 1).')
    edited={};seen=set();changed={s:set() for s in SOURCES};fields={s:set() for s in SOURCES}
    for p in obj['patches']:
        s,t,f,i=p['source'],p['table'],p['field'],p['row']
        if s not in SOURCES or t not in TABLES or t in DERIVED or f in PRIMARY.get(t,set()): raise ValueError(f'{s}/{t}/{f}: derived tables and primary identifiers cannot be directly changed; correct their source data.')
        if not isinstance(i,int) or isinstance(i,bool) or i<0 or not isinstance(p['new'],str) or not str(p.get('reason','')).strip(): raise ValueError('Malformed correction or missing reason.')
        k=(s,t);cell=(s,t,i,f)
        if cell in seen: raise ValueError(f'Duplicate correction: {cell}')
        seen.add(cell)
        path=ROOT/SOURCES[s]/(t+'.csv')
        if k not in edited: edited[k]=(hashlib.sha256(path.read_bytes()).hexdigest(),*read(path))
        digest,head,rows=edited[k]
        if digest!=p['sha256'] or f not in head or i>=len(rows) or rows[i][head.index(f)]!=p['old']: raise ValueError(f'Stale correction: {cell}; reopen the current data and recheck it.')
        rows[i][head.index(f)]=p['new'];changed[s].add(t);fields[s].add((t,f))
    # Stage beside the requested output; on failure remove the candidate and keep the original intact.
    out.parent.mkdir(parents=True,exist_ok=True)
    with tempfile.TemporaryDirectory(prefix='atlas-stage-',dir=out.parent) as tmp:
        root=Path(tmp)/'atlas';shutil.copytree(ROOT,root,ignore=shutil.ignore_patterns('.git','__pycache__','.venv'))
        for (s,t),(digest,head,rows) in edited.items(): write(root/SOURCES[s]/(t+'.csv'),head,rows)
        for s,ts in changed.items():
            if not ts:continue
            rel=SOURCES[s];folder=root/rel;build=root/('build' if s=='printed' else 'datasets/draft/build')
            B=module(build/'build_data.py','workspace_build_'+s)
            if 'observations' in ts:
                h,obs=read(folder/'observations.csv')
                # Existing comparison checks are source-pipeline annotations; recompute only derived sums.
                for row in obs:
                    v=row[h.index('value_num')]
                    if v and not math.isfinite(float(v)):raise ValueError('Non-finite observation value')
                write(folder/'printed_vs_computed.csv',B.PVC_HEAD,B.build_printed_vs_computed(obs))
                metadata={'unit','booklet','pdf_page','printed_page','dimension','table_title','source_family'}
                if any(t=='observations' and f in metadata for t,f in fields[s]):
                    if 'sources' in ts:raise ValueError('Correct observation source metadata or sources table separately to avoid conflicting edits.')
                    write(folder/'sources.csv',B.SOURCE_HEAD,B.build_sources(obs))
            if ts & {'place_founding','census_events','places'}:
                write(folder/'age_at_census.csv',B.AGE_HEAD,B.build_age_at_census(read(folder/'place_founding.csv')[1],read(folder/'census_events.csv')[1],read(folder/'places.csv')[1]))
            run(root,build/'validate_db.py',folder)
            B.build_sqlite(str(folder),{p.stem:read(p) for p in folder.glob('*.csv')})
        if changed['printed']: run(root,'build/export_site.py')
        if changed['draft']:
            draftroot=root/'datasets/draft';assets=draftroot/'assets'
            if not assets.exists():shutil.copytree(root/'assets',assets)
            site=Path(tmp)/'draft-site';run(root,draftroot/'build/export_site.py','--data',draftroot/'data','--site',site)
            dest=root/'site/data/draft';shutil.rmtree(dest);shutil.copytree(site/'data',dest,ignore=shutil.ignore_patterns('coast.geojson'))
        run(root,'build/compare_atlases.py');run(root,'build/export_workspace.py');run(root,'tests/test_site.py')
        manifest=json.loads((root/'site/data/workspace/manifest.json').read_text())
        for source,tables in manifest.items():
            for t in tables:
                if not t['sqlite_schema'] or t['rows']!=t['sqlite_rows'] or t['sqlite_mismatched_rows'] or t['duplicate_or_empty_keys'] or t['unresolved_references'] or t['invalid_numbers']: raise ValueError(f'Structural data audit failed: {source}/{t["name"]}')
        log=root/'review/workspace_applied.jsonl'
        with log.open('a',encoding='utf-8') as f:
            for p in obj['patches']: f.write(json.dumps(p,ensure_ascii=False)+'\n')
        shutil.move(str(root),str(out))
    print('Candidate atlas:',out)
    print('Review the changed data and original-source checks before publication. External transcription pipeline was NOT modified.')

if __name__=='__main__':
    a=argparse.ArgumentParser(description=__doc__);a.add_argument('patch',type=Path);a.add_argument('--out',type=Path,required=True);args=a.parse_args()
    apply(args.patch,args.out)
