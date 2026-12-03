"""Export all local knowledge tables and a reproducible structural audit for the browser."""
import csv, gzip, json, hashlib, sqlite3, math
from pathlib import Path
ROOT=Path(__file__).resolve().parents[1]
OUT=ROOT/'site/data/workspace'

def main():
    OUT.mkdir(parents=True,exist_ok=True)
    manifest={}
    for source,folder in [('printed',ROOT/'data'),('draft',ROOT/'datasets/draft/data')]:
        dest=OUT/source; dest.mkdir(exist_ok=True)
        con=sqlite3.connect(folder/'census.sqlite')
        tables=[]
        def ids(name,key):
            with (folder/(name+'.csv')).open(encoding='utf-8-sig',newline='') as f: return {r[key] for r in csv.DictReader(f)}
        pids=ids('places','place_id'); eids=ids('entities','entity_id')|pids
        for path in sorted(folder.glob('*.csv')):
            name=path.stem
            with path.open(encoding='utf-8-sig',newline='') as f:
                reader=csv.reader(f); head=next(reader); rows=list(reader)
            digest=hashlib.sha256(path.read_bytes()).hexdigest()
            try:
                schema=list(con.execute(f'pragma table_info("{name}")')); sqlhead=[r[1] for r in schema]
                count=con.execute(f'select count(*) from "{name}"').fetchone()[0]
            except sqlite3.Error: sqlhead=[]; count=None
            mismatches=None
            if sqlhead==head and count==len(rows):
                numeric={i for i,r in enumerate(schema) if r[2].upper()=='REAL'}
                def same(a,b,i):
                    if i not in numeric: return a==b
                    try: return (b is None and a.strip()=='') or (b is not None and float(a)==float(b))
                    except (ValueError,TypeError): return False
                mismatches=sum(not all(same(a,b,i) for i,(a,b) in enumerate(zip(row,sqlrow))) for row,sqlrow in zip(rows,con.execute(f'select * from "{name}" order by rowid')))
            issues=[]
            for key in ('obs_id','entity_id','place_id'):
                if (name,key) not in [('observations','obs_id'),('entities','entity_id'),('places','place_id')]: continue
                i=head.index(key); seen=set()
                for j,r in enumerate(rows):
                    if not r[i] or r[i] in seen: issues.append(j)
                    seen.add(r[i])
            review=head.index('needs_review') if 'needs_review' in head else None
            flagged=sum(r[review]=='1' for r in rows) if review is not None else 0
            refs=[]; invalid=[]; markers=[]; gaps=[]
            for i,r in enumerate(rows):
                d=dict(zip(head,r))
                if any(d.get(k) and d[k] not in pids for k in ('place_id','parent_place_id','census_place_id')) or any(d.get(k) and d[k] not in eids for k in ('category_id','row_entity_id')): refs.append(i)
                if name=='observations':
                    v=d.get('value_num',''); raw=d.get('value_printed','')
                    if v:
                        try:
                            if not math.isfinite(float(v)): invalid.append(i)
                        except ValueError: invalid.append(i)
                    if raw.startswith('<') or raw=='[?]': markers.append(i)
                if name=='printed_vs_computed' and d.get('difference') and float(d['difference'])!=0: gaps.append(i)
            review_rows=sorted(set(issues+refs+invalid+markers+gaps+[i for i,r in enumerate(rows) if review is not None and r[review]=='1']))
            # Gzip explicitly, not HTTP content encoding; no full-table download until selected.
            with gzip.GzipFile(filename=str(dest/(name+'.json.gz')),mode='wb',mtime=0) as f:
                f.write(json.dumps(rows,ensure_ascii=False,separators=(',',':')).encode())
            tables.append(dict(name=name,columns=head,rows=len(rows),sha256=digest,sqlite_rows=count,sqlite_schema=sqlhead==head,duplicate_or_empty_keys=len(issues),review=flagged,sqlite_mismatched_rows=mismatches,unresolved_references=len(refs),invalid_numbers=len(invalid),source_markers=len(markers),sum_gaps=len(gaps),review_rows=review_rows))
        con.close(); manifest[source]=tables
    (OUT/'manifest.json').write_text(json.dumps(manifest,ensure_ascii=False,separators=(',',':')),encoding='utf-8')
if __name__=='__main__': main()
