"""Static checks of the site folder (no browser needed).

Usage: python tests/test_site.py   (after build/export_site.py)
- weight budget (first load <= 500 KB gzip, any data shard <= 150 KB gzip, whole site <= 40 MB)
- no image file except the logo
- no external request except OpenStreetMap tiles and the Wikidata links (plain <a> links, not requests)
- the verification page is noindex and not linked from the public pages / robots.txt
- every page carries the credit; all paths are relative (works under a GitHub Pages sub-path)
- the site does not reference anything outside site/
"""
import os, re, sys

HERE = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SITE = os.path.join(HERE, 'site')
sys.path.insert(0, os.path.join(HERE, 'build'))
import export_site  # noqa: E402

REVIEW = 'verify-q7m3.html'


def files(ext=None):
    for root, _, fs in os.walk(SITE):
        for f in fs:
            if ext is None or f.endswith(ext):
                yield os.path.join(root, f)


def test_budget_and_images():
    assert export_site.budget(SITE), 'weight budget exceeded or an image other than the logo is present'


def test_no_external_requests():
    allowed = ('https://palopenmaps.org/tiles/', 'https://tiles.arcgis.com/tiles/8lB32dT1LAPsoSlg/', 'https://palopenmaps.org/en/maps', 'https://tile.openstreetmap.org/', 'https://www.openstreetmap.org/copyright', 'https://www.wikidata.org/wiki/',
               'https://leafletjs.com', 'http://www.w3.org/2000/svg', 'https://openstreetmap.org', 'http://openstreetmap.org')
    bad = []
    for p in list(files('.html')) + list(files('.js')) + list(files('.css')):
        if os.sep + 'vendor' + os.sep in p:
            continue
        for u in re.findall(r'https?://[^\s"\'`)<>]+', open(p, encoding='utf-8').read()):
            if not u.startswith(allowed):
                bad.append((os.path.relpath(p, SITE), u))
    assert not bad, bad


def test_review_page_hidden():
    html = open(os.path.join(SITE, REVIEW), encoding='utf-8').read()
    assert 'noindex' in html
    for p in list(files('.html')) + list(files('.js')) + [os.path.join(SITE, 'robots.txt')]:
        if p.endswith(REVIEW) or p.endswith('review.js'):
            continue
        assert REVIEW not in open(p, encoding='utf-8').read(), f'{p} links the verification page'


def test_credit_and_relative_paths():
    for p in files('.html'):
        s = open(p, encoding='utf-8').read()
        assert 'logo_elijah_lab.svg' in s and 'data-i18n="credit"' in s, p
        assert not re.search(r'(src|href)="/(?!/)', s), f'absolute path in {p}'
    js = ''.join(open(p, encoding='utf-8').read() for p in files('.js') if 'vendor' not in p)
    assert "./data/${DATA_DIR}/" in js and 'fetch(\'/' not in js


def test_self_contained():
    """Every local src/href in the HTML exists inside site/."""
    for p in files('.html'):
        s = open(p, encoding='utf-8').read()
        for ref in re.findall(r'(?:src|href)="([^"#:]+)"', s):
            assert os.path.exists(os.path.join(os.path.dirname(p), ref.split('?')[0].split('#')[0])), f'{os.path.basename(p)} -> {ref} missing'


if __name__ == '__main__':
    for k, f in sorted(globals().items()):
        if k.startswith('test_'):
            f(); print('ok', k)
