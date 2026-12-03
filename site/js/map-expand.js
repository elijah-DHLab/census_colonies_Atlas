// Add a live full-screen control to every research Leaflet map, including lazy maps.
export function addMapExpand(map){
 const host=map.getContainer();if(host.id==='permanent-home-map'||host.__expandControl)return;host.__expandControl=true;
 let open=false,oldOverflow='';const control=L.control({position:'topright'});let button;
 const label=()=>{const he=document.documentElement.lang==='he';button.textContent=open?(he?'× סגור מפה':'× Close map'):(he?'⛶ הגדלת מפה':'⛶ Expand map');button.setAttribute('aria-label',button.textContent);};
 const resize=()=>requestAnimationFrame(()=>map.invalidateSize({pan:false}));
 const close=()=>{if(!open)return;open=false;host.classList.remove('map-fullscreen');document.body.style.overflow=oldOverflow;if(document.fullscreenElement===host)document.exitFullscreen().catch(()=>{});label();resize();};
 const onFull=()=>{if(open&&!document.fullscreenElement)close();};const onKey=e=>{if(e.key==='Escape')close();};
 control.onAdd=()=>{const d=L.DomUtil.create('div','leaflet-bar map-expand-control');button=L.DomUtil.create('button','',d);button.type='button';label();L.DomEvent.disableClickPropagation(d);L.DomEvent.disableScrollPropagation(d);button.onclick=()=>{if(open){close();return;}open=true;oldOverflow=document.body.style.overflow;document.body.style.overflow='hidden';host.classList.add('map-fullscreen');label();if(host.requestFullscreen)host.requestFullscreen().catch(()=>{});resize();};return d;};control.addTo(map);
 document.addEventListener('fullscreenchange',onFull);document.addEventListener('keydown',onKey);window.addEventListener('hashchange',close);map.on('unload',()=>{close();document.removeEventListener('fullscreenchange',onFull);document.removeEventListener('keydown',onKey);window.removeEventListener('hashchange',close);});
}
