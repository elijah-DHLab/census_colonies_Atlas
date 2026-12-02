"""List the terms of the current data that have no English translation yet.

Usage: python build/missing_translations.py > new_terms.csv
Prints CSV (key, he, en, uncertain, translated_by) with an empty `en`. Fill `en` and append the rows to
config/translations_en.csv, then run build/update.py. Untranslated terms simply show in Hebrew in English mode.
"""
import csv, os, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
sys.path.insert(0, os.path.join(HERE, 'build'))
from build_data import read_csv  # noqa: E402

D = os.path.join(HERE, 'data')
have = {r['key'] for r in read_csv(os.path.join(D, 'translations.csv'))}
want = {}
for r in read_csv(os.path.join(D, 'entities.csv')):
    want['entity:' + r['entity_id']] = r['canonical_he']
for r in read_csv(os.path.join(D, 'places.csv')):
    want['place:' + r['place_id']] = r['name_printed']
    want['group:' + r['group_printed']] = r['group_printed']
for r in read_csv(os.path.join(D, 'observations.csv')):
    for k in ('column_name', 'split', 'section'):
        if r[k]:
            want['label:' + r[k]] = r[k]
    if not r['category_id'] and r['category_printed']:
        want['label:' + r['category_printed']] = r['category_printed']
    if r['scope_level'] == 'unit' and r['place_printed']:
        want['label:' + r['place_printed']] = r['place_printed']
    want['title:' + r['table_title']] = r['table_title']
w = csv.writer(sys.stdout)
w.writerow(['key', 'he', 'en', 'uncertain', 'translated_by'])
n = 0
for k, he in sorted(want.items()):
    if k not in have and he:
        w.writerow([k, he, '', '', '']); n += 1
print(f'{n} terms without translation', file=sys.stderr)
