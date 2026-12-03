import functools,http.server,threading,mimetypes
from urllib.parse import urlparse,unquote
from pathlib import Path
from playwright.sync_api import sync_playwright
site=Path(__file__).resolve().parents[1]/'site'
s=http.server.ThreadingHTTPServer(('127.0.0.1',0),functools.partial(http.server.SimpleHTTPRequestHandler,directory=str(site)));threading.Thread(target=s.serve_forever,daemon=True).start();base='https://atlas-test.example/'
def serve(r):
 if not r.request.url.startswith(base):return r.abort()
 path=site / (unquote(urlparse(r.request.url).path).lstrip('/') or 'index.html')
 if not path.is_file():return r.fulfill(status=404,body='not found')
 return r.fulfill(path=str(path),content_type=mimetypes.guess_type(str(path))[0] or 'application/octet-stream')
with sync_playwright() as pw:
 b=pw.chromium.launch(executable_path='/usr/bin/chromium',args=['--no-sandbox']);p=b.new_page(viewport={'width':1360,'height':900});errors=[];p.on('pageerror',lambda e:errors.append(str(e)));p.route('**/*',serve);p.goto(base+'#/map');p.locator('#permanent-home-map .leaflet-interactive').first.wait_for(timeout=15000);p.locator('#view-map .layer-arrow').nth(3).click();m=p.locator('#view-map [data-member]').first;m.wait_for();m.uncheck();assert not p.locator('#view-map [data-member]').first.is_checked();p.evaluate('window.originalMap=document.querySelector("#permanent-home-map");window.originalLeaflet=originalMap.__map;window.originalLeaflet.setZoom(9);window.removed=false;new MutationObserver(rs=>{for(const r of rs)for(const n of r.removedNodes)if(n===originalMap)window.removed=true}).observe(document.querySelector("#main"),{childList:true})');
 for wing in ['draft','compare','printed']:
  p.locator('.wings a[data-wing='+wing+']').click()
  p.wait_for_function('(w)=>document.body.dataset.wing===w && document.querySelector(".view:not([hidden]) .layer-arrow")',arg=wing);p.wait_for_timeout(500);assert p.evaluate('originalMap===document.querySelector("#permanent-home-map") && originalLeaflet===originalMap.__map && !removed && !originalMap.hidden && originalLeaflet.getZoom()===9');print('PASS persistent',wing,flush=True)
  a=p.locator('.view:not([hidden]) .layer-arrow').first;
  if a.get_attribute('aria-expanded')!='true':a.click()
  p.locator('.view:not([hidden]) [data-member]').first.wait_for();print('PASS hierarchy',wing,flush=True)
 p.goto(base+'#/portals');p.locator('.pcard').first.click();p.locator('.map-expand-control button').first.wait_for(timeout=20000);p.locator('.map-expand-control button').first.click();p.locator('.map-fullscreen').wait_for();assert p.locator('.map-fullscreen').bounding_box()['width']>=1300;p.keyboard.press('Escape');p.wait_for_timeout(300);assert p.locator('.map-fullscreen').count()==0;print('PASS research map fullscreen',flush=True);assert not errors,errors;b.close()
