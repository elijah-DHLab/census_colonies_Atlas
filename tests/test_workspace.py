"""Acceptance for unified navigation and local data review."""
import functools,http.server,threading,shutil,json
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(__file__).resolve().parents[1]/'site'
class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self,*a): pass
srv=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(Quiet,directory=str(site)))
threading.Thread(target=srv.serve_forever,daemon=True).start();base=f'http://127.0.0.1:{srv.server_port}/'
with sync_playwright() as pw:
    b=pw.chromium.launch(executable_path=shutil.which('chromium') or None,args=['--no-sandbox']);p=b.new_page();errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('**/*',lambda r:r.continue_() if r.request.url.startswith(base) else r.abort())
    p.goto(base+'#/workspace');p.locator('.ws-grid tbody tr').first.wait_for();assert p.locator('.ws-grid tbody tr').count()==50
    p.locator('[data-table=entities]').click();p.locator('.ws-info').get_by_text('ישויות ומונחים',exact=True).wait_for();p.locator('.ws-search').fill('CM001');assert p.locator('.ws-grid tbody tr').count()==1
    p.locator('[data-edit]').first.click();p.locator('.ws-field').select_option('2');p.locator('.ws-value').fill('בדיקה');p.locator('.ws-reason').fill('test');p.locator('.ws-save').click();assert p.locator('.ws-changed').count()==1
    with p.expect_download() as dl:p.locator('.ws-patches').click()
    patch=json.loads(Path(dl.value.path()).read_text());assert patch['patches'][0]['new']=='בדיקה'
    p.locator('.wings [data-wing=draft]').click();p.wait_for_function("document.body.dataset.wing==='draft' && document.querySelector('.ws-source')?.value==='draft'");p.locator('.ws-grid tbody tr').first.wait_for();assert p.locator('.ws-changed').count()==0
    p.goto(base+'?d=printed#/place/PL001');p.locator('a[href^="#/workspace?table=observations"]').wait_for();p.locator('a[href^="#/workspace?table=observations"]').click();p.wait_for_function("document.querySelector('.ws-search')?.value==='PL001'");p.locator('.ws-grid tbody tr').first.wait_for()
    p.locator('.wings [data-wing=compare]').click();p.wait_for_function("document.body.dataset.wing==='compare'");assert p.locator('#view-workspace').is_visible()
    p.locator('.tabs [data-tab=map]').click();p.locator('#view-diff .a3-map').wait_for();assert p.locator('.diff-local-nav').first.is_visible()
    assert not errors,errors
    print('Workspace browser acceptance passed');b.close()
srv.shutdown()
