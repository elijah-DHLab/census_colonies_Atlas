// The map lives in a permanent sibling of the routed views, never detached.
import { addCoast, attachBases } from './basemaps.js?v=4.5.2';
let shared;
let savedWidth;try{savedWidth=Number(localStorage.getItem('atlas.sidebar.width'))||null;}catch{}
function installDivider(panel,map){
 const main=document.getElementById('main'), shell=panel.closest('.atlas3');
 if(!shell)return;
 const rtl=()=>document.documentElement.dir==='rtl';
 const handle=document.createElement('div');handle.className='a3-divider';handle.tabIndex=0;handle.setAttribute('role','separator');handle.setAttribute('aria-orientation','vertical');handle.setAttribute('aria-label',rtl()?'שינוי רוחב הסרגל הצידי':'Resize sidebar');shell.append(handle);
 const limits=()=>[300,Math.max(300,Math.min(760,main.clientWidth-340))];
 const update=(v,save=false)=>{const [min,max]=limits();const w=Math.round(Math.max(min,Math.min(max,v)));main.style.setProperty('--sidebar-width',w+'px');handle.setAttribute('aria-valuemin',min);handle.setAttribute('aria-valuemax',max);handle.setAttribute('aria-valuenow',w);if(save){savedWidth=w;try{localStorage.setItem('atlas.sidebar.width',String(w));}catch{}}};
 update(savedWidth||Math.min(470,Math.max(400,main.clientWidth*.36)));
 main.classList.toggle('sidebar-hidden',shell.classList.contains('panel-closed'));
 let dragging=false,startX=0,startW=0;
 handle.addEventListener('pointerdown',e=>{if(e.button!==0)return;dragging=true;startX=e.clientX;startW=panel.getBoundingClientRect().width;handle.setPointerCapture(e.pointerId);e.preventDefault();});
 handle.addEventListener('pointermove',e=>{if(dragging)update(startW+(e.clientX-startX)*(rtl()?-1:1),true);});
 const stop=()=>{dragging=false;};handle.addEventListener('pointerup',stop);handle.addEventListener('pointercancel',stop);handle.addEventListener('lostpointercapture',stop);
 handle.addEventListener('keydown',e=>{if(!['ArrowLeft','ArrowRight','Home','End'].includes(e.key))return;e.preventDefault();const [min,max]=limits();update(e.key==='Home'?min:e.key==='End'?max:panel.getBoundingClientRect().width+(e.key==='ArrowRight'?1:-1)*(rtl()?-1:1)*20,true);});
 handle.addEventListener('dblclick',()=>update(440,true));
 shell.querySelector('.a3-toggle')?.addEventListener('click',()=>requestAnimationFrame(()=>main.classList.toggle('sidebar-hidden',shell.classList.contains('panel-closed'))));
}
export function setHomeActive(active){document.body.classList.toggle('home-map-active',active); if(shared) shared.host.hidden=!active;}
export function acquireHomeMap(placeholder, side) {
  const fresh=!shared;
  if(fresh){
    const host=document.createElement('div');host.id='permanent-home-map';host.className='a3-map';host.setAttribute('role','application');document.getElementById('main').prepend(host);
    const map=L.map(host,{scrollWheelZoom:true,wheelPxPerZoomLevel:100,zoomSnap:.5,zoomDelta:.5,dragging:true,zoomControl:false}).setView([32.1,35.1],8);
    const zoom=L.control.zoom({position:'top'+side}).addTo(map);addCoast(map);attachBases(map,{position:'top'+side});shared={map,host,zoom};host.__map=map; if(typeof ResizeObserver!=='undefined')new ResizeObserver(()=>{if(!host.hidden)map.invalidateSize({pan:false,debounceMoveend:true});}).observe(host);
  }
  const {map,host,zoom}=shared;const panel=placeholder.closest('.atlas3')?.querySelector('.a3-panel');if(panel)installDivider(panel,map);placeholder.remove();host.hidden=false;host.setAttribute('aria-label',placeholder.getAttribute('aria-label')||'Map');if(zoom.getPosition()!=='top'+side)zoom.setPosition('top'+side);
  requestAnimationFrame(()=>map.invalidateSize({pan:false}));
  return {map,host,fresh,release(){map.closePopup();}};
}
