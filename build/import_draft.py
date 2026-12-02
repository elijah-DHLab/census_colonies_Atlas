"""Bring the draft atlas into the unified atlas (the draft pipeline stays in its own folder and is never modified).

Usage: python build/import_draft.py ../census_draft_atlas
Copies the draft's generated site data to site/data/draft/ and its database and tables to datasets/draft/data/.
Then run: python build/compare_atlases.py
"""
import os, shutil, sys
HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))


def main(src):
    src = os.path.abspath(src)
    pairs = [(os.path.join(src, 'site', 'data'), os.path.join(HERE, 'site', 'data', 'draft')), (os.path.join(src, 'data'), os.path.join(HERE, 'datasets', 'draft', 'data'))]
    for a, b in pairs:
        if not os.path.isdir(a): raise SystemExit(f'not found: {a}')
        if os.path.isdir(b): shutil.rmtree(b)
        shutil.copytree(a, b, ignore=shutil.ignore_patterns('coast.geojson', '__pycache__'))
        print('copied', a, '->', b)


if __name__ == '__main__':
    main(sys.argv[1] if len(sys.argv) > 1 else '../census_draft_atlas')
