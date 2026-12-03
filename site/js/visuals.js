import { addMapExpand } from './map-expand.js?v=4.5';
import {esc,fmt} from './ui.js?v=4.5';
import {tr,pname} from './scope.js?v=4.5';
import {addCoast,attachBases,baseControls} from './basemaps.js?v=4.5.2';
export const TYPE_COLORS={city:'#a54d35',colony:'#2d6871',neighborhood:'#75658b'};
export const typeName=t=>t==='city'?tr('עיר','City'):t==='colony'?tr('מושבה','Colony'):tr('שכונה','Neighborhood');
export function valueBars(rows,unit=''){
 const max=Math.max(1,...rows.map(r=>Number.isFinite(r.v)?Math.abs(r.v):0));
 return `<div class="result-bars">${rows.map(r=>`<div class="result-bar" data-place="${r.p.id}" data-type="${r.p.t}"><a href="#/place/${r.p.id}">${esc(pname(r.p))}<small>${typeName(r.p.t)}</small></a><span class="result-track"><i style="width:${Number.isFinite(r.v)?Math.abs(r.v)/max*100:0}%;background:${TYPE_COLORS[r.p.t]}"></i></span><b>${Number.isFinite(r.v)?fmt(r.v,unit==='%'?1:0)+unit:'—'}</b></div>`).join('')}</div>`;
}
export function resultPanel(rows,title,unit='',index=0){
 const valid=rows.filter(r=>Number.isFinite(r.v));
 return `<article class="result-panel" data-panel="${index}"><header><h3>${esc(title)}</h3><p class="small">${valid.length}/${rows.length} ${tr('מקומות עם ערך','places with a value')} · ${[...new Set(rows.map(r=>r.p.t))].map(t=>`<span style="color:${TYPE_COLORS[t]}">● ${typeName(t)}</span>`).join(' · ')}</p></header><div class="linked-views"><section><div class="result-map" id="result-map-${index}" aria-label="${tr('מפת התוצאות','Result map')}"></div>${baseControls()}<p class="small">${tr('גודל העיגול מייצג את הערך; צבעו את סוג המקום. עיגול מקווקו: קואורדינטה מקורבת. אפור: ערך חסר.','Circle size represents value; color represents place type. Dashed circles: approximate coordinates. Gray: missing value.')}</p><details><summary>${tr('מקומות בתחום הנבחר ללא קואורדינטה','Selected places without coordinates')} (${rows.filter(r=>!r.p.ll).length})</summary><p>${rows.filter(r=>!r.p.ll).map(r=>`<a href="#/place/${r.p.id}">${esc(pname(r.p))}</a>`).join(' · ')||'—'}</p></details></section><section><h4>${tr('אותו חיתוך בגרף','The same selection in a chart')}</h4>${valueBars(rows,unit)}</section></div><details class="evidence"><summary>${tr('נתונים ומקורות','Data & sources')}</summary><div class="scroll"><table class="data"><thead><tr><th>${tr('מקום','Place')}</th><th>${tr('סוג','Type')}</th><th>${tr('ערך','Value')}</th><th>PDF</th></tr></thead><tbody>${rows.map(r=>`<tr><th>${esc(pname(r.p))}</th><td>${typeName(r.p.t)}</td><td>${Number.isFinite(r.v)?fmt(r.v,2)+unit:'—'}</td><td>${esc(r.pdf||'—')}</td></tr>`).join('')}</tbody></table></div></details></article>`;
}
export async function mountResultMap(host,rows,unit='',onPoint=null){
 const node=host.querySelector('.result-map');if(!node||typeof L==='undefined')return ()=>{};
 const map=L.map(node,{preferCanvas:false,scrollWheelZoom:true,wheelPxPerZoomLevel:100,zoomSnap:0.5,zoomDelta:0.5,dragging:true}).setView([32.1,35.1],8);node.__map=map;addMapExpand(map);await addCoast(map);
 const clean=attachBases(map,host);const max=Math.max(1,...rows.map(r=>Number.isFinite(r.v)?Math.abs(r.v):0));const coords=[];
 for(const r of rows){if(!r.p.ll)continue;coords.push(r.p.ll);const marker=L.circleMarker(r.p.ll,{radius:Number.isFinite(r.v)?4+15*Math.sqrt(Math.abs(r.v)/max):4,fillColor:Number.isFinite(r.v)?TYPE_COLORS[r.p.t]:'#999',color:'#fff',weight:1,fillOpacity:.8,dashArray:r.p.cm==='proxy'?'3 3':null}).addTo(map);marker.bindTooltip(`${esc(pname(r.p))} · ${Number.isFinite(r.v)?fmt(r.v,1)+unit:'—'}`);marker.bindPopup(`<a href="#/place/${r.p.id}">${esc(pname(r.p))}</a> · ${Number.isFinite(r.v)?fmt(r.v,1)+unit:'—'}`);marker.on('mouseover',()=>host.querySelector(`[data-place="${r.p.id}"]`)?.classList.add('highlight'));marker.on('mouseout',()=>host.querySelector(`[data-place="${r.p.id}"]`)?.classList.remove('highlight'));if(onPoint)marker.on('click',()=>onPoint(r.p));}
 if(coords.length)map.fitBounds(coords,{padding:[24,24],maxZoom:12});requestAnimationFrame(()=>map.invalidateSize());
 return ()=>{clean();map.remove();};
}
