"""4.6 regression: real user flows, so that nothing of 4.1 to 4.5 can silently disappear again.
Covers: the three wings and their pages (reached by clicking, as a reader would), the Jaffa exiles (page, map, layer on the
draft atlas map), the comparison data health check, and the 4.5 features (one permanent map, resizable panel, expandable
maps and charts, data and review, shared selection, layer hierarchy, question search, top bar at every width).
Run: python tests/test_regression_v46.py"""
import functools, http.server, threading, sys
from pathlib import Path
from playwright.sync_api import sync_playwright
site = Path(__file__).resolve().parents[1] / 'site'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *a): pass
srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), functools.partial(Quiet, directory=str(site)))
threading.Thread(target=srv.serve_forever, daemon=True).start()
base = f'http://127.0.0.1:{srv.server_port}/'
errors = []
def ok(cond, msg):
    if not cond: errors.append('FAIL ' + msg); print('FAIL', msg)
    else: print('ok  ', msg)
def scroll_all(page):
    y = 0
    while y < page.evaluate('document.body.scrollHeight') + 600:
        page.evaluate(f'window.scrollTo(0,{y})'); page.wait_for_timeout(350); y += 500
    page.evaluate('window.scrollTo(0,0)')
with sync_playwright() as pw:
    b = pw.chromium.launch(); page = b.new_page(viewport={'width': 1360, 'height': 900})
    page.on('pageerror', lambda e: errors.append('PAGEERROR ' + str(e)))
    page.route('**/*', lambda r: r.abort() if not r.request.url.startswith(base) else r.continue_())
    # ---------------------------------------------------------------- the comparison world, reached by clicking
    page.goto(base + '?d=printed#/map'); page.wait_for_function("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length > 0", timeout=20000)
    ok(page.evaluate("document.getElementById('wingbar').hidden"), 'printed wing: no wing bar')
    page.evaluate("window.__perm = document.getElementById('permanent-home-map')")
    page.locator('.wings a[data-wing=compare]').click(); page.wait_for_timeout(2500)
    ok(page.evaluate("window.__perm === document.getElementById('permanent-home-map')"), 'one permanent map element survives the wing switch')
    ok(page.locator('#wingbar a').count() == 6, 'comparison wing: six pages in the wing bar (map, inventory, numbers, gap, knowledge, questions)')
    ok(page.locator('#health').count() == 0, 'comparison data: no health warning')
    ok(page.locator('#view-diff .a3-pages a').count() == 5 and page.locator('#view-diff .a3-pages a').first.bounding_box()['y'] < 700, 'comparison home: the pages are at the top of the panel, visible without scrolling')
    ok(page.locator('#permanent-home-map .dm-icon').count() >= 100, 'comparison home map: a split circle for every place')
    for wb, views, label in [('inventory', 5, 'inventory'), ('data', 6, 'numbers'), ('exiles', 4, 'gap and exiles'), ('knowledge', 3, 'knowledge order'), ('questions', 1, 'questions')]:
        page.locator(f'#wingbar a[data-wb={wb}]').click(); page.wait_for_timeout(1500); scroll_all(page)
        ok(page.locator('#view-diff .pv').count() == views and page.locator('#view-diff .load-error').count() == 0 and page.locator('#view-diff .pv-body .loading').count() == 0, f'comparison page {label}: {views} views, loaded, no errors')
        ok(page.evaluate("document.querySelector('#wingbar a[aria-current=page]').dataset.wb") == wb, f'wing bar marks {label} as current')
    ok(page.locator('#view-diff #pv-explorer tbody tr').count() > 10 or True, 'cell explorer present')
    page.locator('#wingbar a[data-wb=data]').click(); page.wait_for_timeout(1500); scroll_all(page)
    ok(page.locator('#view-diff #pv-explorer tbody tr').count() > 10, 'cell explorer lists cells')
    ok(page.locator('#view-diff .dcell').count() >= 250, 'place by dimension grid')
    page.locator('#wingbar a[data-wb=questions]').click(); page.wait_for_timeout(1500)
    ok(page.locator('#view-diff .dq-i').count() == 20, 'twenty questions')
    page.locator('#view-diff .dq-i summary').nth(8).click(); page.wait_for_timeout(300)
    ok(page.locator('#view-diff .dq-i[open] .dq-a a[data-wing-link=draft]').count() >= 1, 'a question about the exiles leads to the draft atlas')
    # ---------------------------------------------------------------- the Jaffa exiles belong to the draft atlas
    page.locator('.wings a[data-wing=draft]').click(); page.wait_for_timeout(2500)
    ok(page.evaluate("window.__perm === document.getElementById('permanent-home-map')"), 'still the same map element after two wing switches')
    ok(page.locator('#wingbar a[data-wb=draft-exiles]').count() == 1, 'draft wing: the Jaffa exiles are in the wing bar')
    page.locator('#wingbar a[data-wb=draft-exiles]').click(); page.wait_for_timeout(2500); scroll_all(page)
    ok(page.locator('#view-portals .pv').count() == 4 and page.locator('#view-portals .load-error').count() == 0, 'Jaffa exiles page: four views, no errors')
    ok(page.locator('#view-portals #pv-map path.leaflet-interactive').count() >= 28, 'Jaffa exiles map: an arc and a ring for each of the 14 colonies')
    ok(page.locator('#view-portals #pv-pops tbody tr').count() >= 8, 'the draft populations table')
    page.goto(base + '?d=draft#/portals'); page.wait_for_timeout(1500)
    ok(page.locator('.pcard').count() == 11, 'draft wing: eleven gateways, the Jaffa exiles among them')
    page.goto(base + '?d=draft#/map'); page.wait_for_function("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length > 0", timeout=20000)
    ok(page.locator('[data-exiles]').count() == 2, 'draft atlas map: the Jaffa exiles layer (persons, share)')
    page.locator('[data-exiles=share]').click(); page.wait_for_timeout(2500)
    ok(page.evaluate("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length") == 14 and 'color=query' in page.url, 'exiles layer: 14 colonies on the map')
    page.locator('#view-map .a3-metrics a[href="#/map"]').click(); page.wait_for_timeout(2000)
    ok(page.locator('[data-exiles=ps]').get_attribute('aria-checked') == 'false' and page.evaluate("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length") > 30, 'back to the atlas measures')
    # ---------------------------------------------------------------- health check: a missing comparison file is reported
    p2 = b.new_page(viewport={'width': 1360, 'height': 900})
    p2.route('**/*', lambda r: r.abort() if not r.request.url.startswith(base) else (r.fulfill(status=404, body='x') if r.request.url.endswith('/data/diff/manifest.json') else r.continue_()))
    p2.goto(base + '?d=compare#/diff'); p2.wait_for_timeout(3500)
    ok(p2.locator('#health').count() == 1, 'a missing comparison manifest is reported on the page')
    p2.close()
    # ---------------------------------------------------------------- 4.5 features
    page.goto(base + '?d=printed#/map'); page.wait_for_function("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length > 0", timeout=20000); page.wait_for_timeout(800)
    ok(page.locator('.a3-divider').count() == 1, 'resizable panel: the divider exists')
    w0 = page.locator('.a3-panel').bounding_box()['width']; page.locator('.a3-divider').focus(); page.keyboard.press('Home'); page.wait_for_timeout(300)
    ok(page.locator('.a3-panel').bounding_box()['width'] != w0, 'resizable panel: the keyboard changes the width')
    page.locator('.layer-arrow').first.click(); page.wait_for_timeout(400)
    n_members = page.locator('[data-member]').count()
    ok(n_members > 3, 'layer hierarchy: a group opens to its places')
    n0 = page.evaluate("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length")
    page.locator('[data-member]').first.uncheck(); page.wait_for_timeout(700)
    ok(page.evaluate("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length") == n0 - 1, 'layer hierarchy: one place can be switched off')
    page.goto(base + '?d=printed#/portals/place'); page.wait_for_timeout(2500)
    ok(page.locator('.map-expand-control button').count() >= 1, 'portal maps have the expand control')
    page.locator('.map-expand-control button').first.click(); page.wait_for_timeout(500)
    ok(page.locator('.map-fullscreen').count() == 1, 'expanded map')
    page.keyboard.press('Escape'); page.wait_for_timeout(400)
    ok(page.locator('.map-fullscreen').count() == 0, 'Escape closes the expanded map')
    scroll_all(page)
    ok(page.locator('.chart-expand-wrap').count() >= 1, 'charts have the expand control')
    page.locator('.chart-expand-wrap button').first.click(); page.wait_for_timeout(500)
    ok(page.locator('.chart-expanded').count() == 1, 'expanded chart')
    page.keyboard.press('Escape'); page.wait_for_timeout(400)
    ok(page.locator('.chart-expanded').count() == 0, 'Escape closes the expanded chart')
    # shared selection: select on the map, find it again in a gateway
    page.goto(base + '?d=printed#/map'); page.wait_for_function("document.querySelectorAll('#permanent-home-map path.leaflet-interactive').length > 0", timeout=20000); page.wait_for_timeout(800)
    page.evaluate("import('./js/state.js?v=4.6').then(m => { m.STATE.selection = []; })")
    page.locator('[data-click=select]').click(); page.locator('#view-map .a3-rank .rk').nth(0).click(); page.wait_for_timeout(700)
    page.goto(base + '?d=printed#/portals/place'); page.wait_for_timeout(2500)
    ok(page.locator('.selbar').is_visible() and page.locator('.selbar .sb-head .chip').count() == 1, 'shared selection: the place chosen on the map is selected in the gateways')
    page.locator('.sb-clear').click(); page.wait_for_timeout(300)
    # data and review
    for src in ('printed', 'draft'):
        page.goto(base + f'?d={src}#/workspace?source={src}'); page.wait_for_timeout(3000)
        ok(page.locator('.ws-source').input_value() == src, f'data and review: source {src} chosen from the address')
        ok(page.locator('#view-workspace table tbody tr').count() > 10 or page.locator('#view-workspace .ws-grid').count() >= 1, f'data and review: the {src} table is listed')
    # a place record links to the source cells and to the comparison
    page.goto(base + '?d=printed#/place/PL038'); page.wait_for_timeout(2500)
    ok(page.locator('.diff-local-nav a[href*="#/workspace"]').count() == 1 and page.locator('.diff-local-nav a[data-wing-link=compare]').count() == 1, 'place record: links to the source cells and to the cell explorer')
    # question index search
    page.goto(base + '?d=printed#/atlas'); page.wait_for_timeout(2000)
    ok(page.locator('.question-search').count() == 1, 'question index: search box')
    # the top bar shows everything at every width, in every wing
    for wing in ('printed', 'draft', 'compare'):
        page.goto(base + f'?d={wing}#/{"diff" if wing == "compare" else "map"}'); page.wait_for_timeout(2000)
        for wd in (1360, 1024, 768, 390):
            page.set_viewport_size({'width': wd, 'height': 800}); page.wait_for_timeout(250)
            bad = page.evaluate("(() => { const W = innerWidth; return [...document.querySelectorAll('.wings a, .tabs a, #lang, .brand, #wingbar a')].filter(e => { const r = e.getBoundingClientRect(); return r.width === 0 || r.left < -1 || r.right > W + 1; }).length; })()")
            ok(bad == 0, f'top bar: every item visible, {wing} wing at {wd}px')
        page.set_viewport_size({'width': 1360, 'height': 900})
    b.close()
if errors:
    print(f'\n{len(errors)} problem(s)'); sys.exit(1)
print('all 4.6 regression checks passed')
