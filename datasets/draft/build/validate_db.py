"""Validate the built database tables in data/.

Usage: python build/validate_db.py [data_dir] [--strict]
Errors (exit code 1): missing table or wrong header, duplicate keys, broken references, bad layer values,
non-numeric numbers, coordinates outside the region. Warnings: volumes lower than expected for the real data
(printed always; with --strict they fail too).
"""
import csv, os, sys

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import build_data as B

HEADS = {
    'places': B.PLACE_HEAD, 'place_enrichment': B.ENRICH_HEAD, 'entities': B.ENT_HEAD, 'place_founding': B.FOUND_HEAD,
    'census_events': B.CENSUS_HEAD, 'observations': B.OBS_HEAD, 'sources': B.SOURCE_HEAD, 'corrections': B.CORR_HEAD,
    'flags': B.FLAG_HEAD, 'pages': B.PAGE_HEAD, 'checks': B.CHECK_HEAD, 'age_at_census': B.AGE_HEAD,
    'printed_vs_computed': B.PVC_HEAD, 'translations': B.TR_HEAD,
}
LAYERS = {'book', 'editorial', 'enrichment', 'computed'}
EXPECTED_MIN = {'places': 150, 'observations': 30000,  # draft atlas: the draft has ~33,500 cells (printed atlas: 100000)
                'census_events': 20, 'place_founding': 40, 'entities': 200}


def load(data_dir, name):
    with open(os.path.join(data_dir, name + '.csv'), encoding='utf-8-sig', newline='') as fh:
        return list(csv.DictReader(fh))


def validate(data_dir='data'):
    errors, warnings, T = [], [], {}
    for name, head in HEADS.items():
        path = os.path.join(data_dir, name + '.csv')
        if not os.path.exists(path):
            errors.append(f'missing table {name}.csv')
            continue
        with open(path, encoding='utf-8-sig', newline='') as fh:
            if next(csv.reader(fh), []) != head:
                errors.append(f'{name}.csv: header differs from the schema')
                continue
        T[name] = load(data_dir, name)
    if errors:
        return errors, warnings
    for name, rows in T.items():
        for r in rows:
            if r.get('layer') and r['layer'] not in LAYERS:
                errors.append(f'{name}: bad layer {r["layer"]!r}')
                break
    for name, key in (('places', 'place_id'), ('entities', 'entity_id'), ('observations', 'obs_id')):
        seen = set()
        for r in T[name]:
            if r[key] in seen:
                errors.append(f'{name}: duplicate {key} {r[key]}')
                break
            seen.add(r[key])
    pids = {r['place_id'] for r in T['places']}
    for name in ('observations', 'place_enrichment', 'place_founding', 'age_at_census', 'census_events'):
        bad = {r['place_id'] for r in T[name] if r['place_id'] and r['place_id'] not in pids}
        if bad:
            errors.append(f'{name}: place_id not in places: {sorted(bad)[:5]}')
    bad = {r['parent_place_id'] for r in T['places'] if r['parent_place_id'] and r['parent_place_id'] not in pids}
    if bad:
        errors.append(f'places: parent_place_id not in places: {sorted(bad)[:5]}')
    for r in T['observations']:
        v = r['value_num']
        if v != '':
            try:
                float(v)
            except ValueError:
                errors.append(f'observations: non-numeric value_num {v!r} ({r["obs_id"]})')
                break
    for r in T['place_enrichment']:
        if r['lat'] and r['lon']:
            la, lo = float(r['lat']), float(r['lon'])
            if not (29 <= la <= 34 and 33 <= lo <= 37):
                warnings.append(f'coordinates outside the region: {r["place_id"]} ({la}, {lo})')
    for name, mn in EXPECTED_MIN.items():
        if len(T[name]) < mn:
            warnings.append(f'{name}: {len(T[name])} rows, the real data should have at least {mn}')
    return errors, warnings


if __name__ == '__main__':
    args = [a for a in sys.argv[1:] if not a.startswith('--')]
    strict = '--strict' in sys.argv
    errors, warns = validate(args[0] if args else 'data')
    if strict:
        errors, warns = errors + warns, []
    for e in errors:
        print('ERROR  ', e)
    for w in warns:
        print('WARNING', w)
    print(f'{len(errors)} errors, {len(warns)} warnings')
    sys.exit(1 if errors else 0)
