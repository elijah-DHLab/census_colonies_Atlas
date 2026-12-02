"""Compare the draft atlas with the printed atlas v3.6 (read-only; path in config/paths.json "compare_with").

Usage: python build/compare_with_v36.py      (run after build/update.py)
Writes docs/compare_v36_places.csv: for every place that has a size in either atlas (site/data/places.json of both):
households and persons in the draft and in print, the difference, the Jaffa exiles living in the place according to the
draft (dimension R of population jaffa_exiles), and a status:
  same                 equal
  exiles               the difference equals the Jaffa exiles counted in the draft (the print excluded them)
  merged_in_print      Tel Aviv: the print merged the draft's "Tel Aviv neighbourhoods" (380) into Tel Aviv
  draft_only / print_only   the place has a size in one atlas only (the draft covers Judea and Jaffa)
  diff                 anything else (see census_draft/output/compare_* for the cell-level comparisons)
Also prints the number of observations, tables and places by population in both databases.
"""
import csv, json, os, sqlite3, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def cfg(key):
    p = json.load(open(os.path.join(HERE, 'config', 'paths.json'), encoding='utf-8'))[key]
    return p if os.path.isabs(p) else os.path.normpath(os.path.join(HERE, p))


def main():
    other = cfg('compare_with')
    P_d = {p['id']: p for p in json.load(open(os.path.join(HERE, 'site', 'data', 'places.json'), encoding='utf-8'))}
    P_p = {p['id']: p for p in json.load(open(os.path.join(other, 'site', 'data', 'places.json'), encoding='utf-8'))}
    dcon = sqlite3.connect(os.path.join(HERE, 'data', 'census.sqlite'))
    pcon = sqlite3.connect(os.path.join(other, 'data', 'census.sqlite'))
    ex = {}
    for cid, v, b in dcon.execute("""SELECT category_id, value_num, booklet FROM observations WHERE population_scope='jaffa_exiles'
                                    AND dimension='R' AND column_name IN ('נפשות') AND category_id != ''"""):
        if b == 'טיוטה-מושבות': ex[cid] = int(v)
    exh = {cid: int(v) for cid, v, b in dcon.execute("""SELECT category_id, value_num, booklet FROM observations WHERE population_scope='jaffa_exiles'
                                    AND dimension='R' AND column_name='בתי_אב' AND category_id != ''""") if b == 'טיוטה-מושבות'}
    rows = []
    for pid in sorted(set(P_d) | set(P_p)):
        d, p = P_d.get(pid, {}), P_p.get(pid, {})
        dh, dp, ph, pp = d.get('hh'), d.get('ps'), p.get('hh'), p.get('ps')
        if dp is None and pp is None: continue
        name = (p or d).get('n', '')
        if dp is None: st = 'print_only'
        elif pp is None: st = 'draft_only'
        elif (dh, dp) == (ph, pp): st = 'same'
        elif pid in ex and dp - pp == ex[pid] and (dh is None or ph is None or dh - ph == exh.get(pid)): st = 'exiles'
        elif pid == 'PL078' and pp - dp == 380: st = 'merged_in_print'
        else: st = 'diff'
        rows.append(dict(place_id=pid, name_atlas=name, type=(p or d).get('t', ''), group=(p or d).get('g', ''),
                         households_draft=dh, persons_draft=dp, households_print=ph, persons_print=pp,
                         diff_persons='' if dp is None or pp is None else dp - pp, jaffa_exiles_in_draft=ex.get(pid, ''), status=st))
    out = os.path.join(HERE, 'docs', 'compare_v36_places.csv')
    with open(out, 'w', newline='', encoding='utf-8-sig') as fh:
        w = csv.DictWriter(fh, fieldnames=list(rows[0])); w.writeheader(); w.writerows(rows)
    from collections import Counter
    print('places:', dict(Counter(r['status'] for r in rows)), '->', out)
    for r in rows:
        if r['status'] == 'diff': print('  diff', r['place_id'], r['name_atlas'], r['persons_draft'], r['persons_print'], r['households_draft'], r['households_print'])
    for name, con in (('draft', dcon), ('print v3.6', pcon)):
        n = con.execute('select count(*) from observations').fetchone()[0]
        pops = con.execute('select population_scope, count(*) from observations group by 1 order by 2 desc').fetchall()
        print(f'{name}: {n} observations; by population: {pops}')


if __name__ == '__main__':
    sys.stdout.reconfigure(encoding='utf-8'); main()
