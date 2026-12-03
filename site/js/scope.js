import {DB} from './data.js?v=4.5';
import {getLang,termText,placeKey} from './i18n.js?v=4.5';
import {esc} from './ui.js?v=4.5';
export const tr=(h,e)=>getLang()==='he'?h:e;
export const pname=p=>termText(placeKey(p.id),p.n);
export const split=s=>s?String(s).split('|').filter(Boolean):[];
export const REGION_BOXES=[
 {id:'haifa',h:'מרחב חיפה והכרמל',e:'Haifa & Carmel area',b:[32.35,34.8,33.02,35.3]},
 {id:'galilee',h:'מרחב הגליל',e:'Galilee area',b:[32.55,35.15,33.35,35.85]},
 {id:'samaria',h:'מרחב שומרון והשרון',e:'Samaria & Sharon area',b:[32.05,34.75,32.6,35.55]},
 {id:'jaffa',h:'מרחב יפו ומישור החוף',e:'Jaffa & coastal plain',b:[31.65,34.55,32.3,35.0]},
 {id:'jerusalem',h:'מרחב ירושלים ויהודה',e:'Jerusalem & Judean hills',b:[31.35,34.9,32.05,35.6]},
 {id:'south',h:'מרחב הדרום',e:'Southern area',b:[30.8,34.2,31.75,35.3]}
];
export const inBox=(p,b)=>!!p.ll&&p.ll[0]>=b[0]&&p.ll[1]>=b[1]&&p.ll[0]<=b[2]&&p.ll[1]<=b[3];
export function choosePlaces(q){
 const level=q.level==='hoods'?'hoods':'places',types=split(q.types??'city|colony');
 const parents=split(q.parents),regions=split(q.regions),ids=split(q.ids||q.p?.replaceAll(',','|')),groups=split(q.groups),years=split(q.years);
 let boxes=[];try{boxes=JSON.parse(q.boxes||'[]')}catch{}
 return DB.places.filter(p=>{
  if(level==='hoods'?p.t!=='neighborhood':!types.includes(p.t)||p.t==='neighborhood'||p.t==='aggregate')return false;
  if(level==='hoods'&&parents.length&&!parents.includes(p.par))return false;
  if(ids.length&&!ids.includes(p.id))return false;
  if(groups.length&&!groups.includes(p.g))return false;
  if(years.length&&!years.includes(String(p.ce?.[2]??'unknown')))return false;
  if(regions.length&&!REGION_BOXES.some(r=>regions.includes(r.id)&&inBox(p,r.b)))return false;
  if(boxes.length&&!boxes.some(b=>inBox(p,b)))return false;
  return true;
 });
}
export function checks(name,items,selected){return `<div class="multi-checks">${items.map(([v,l])=>`<label><input type="checkbox" name="${name}" value="${esc(v)}" ${selected.includes(v)?'checked':''}>${esc(l)}</label>`).join('')}</div>`;}
export const checked=(host,name)=>[...host.querySelectorAll(`input[name="${name}"]:checked`)].map(x=>x.value);
export function scopeUI(q){
 const hood=q.level==='hoods',parents=DB.places.filter(p=>p.ch?.length);
 const available=DB.places.filter(p=>hood?p.t==='neighborhood':['city','colony'].includes(p.t));
 return `<div class="scope-mode"><a class="btn ${!hood?'primary':''}" href="#/query?level=places">${tr('ערים ומושבות','Cities & colonies')}</a><a class="btn ${hood?'primary':''}" href="#/query?level=hoods&parents=PL058">${tr('מעבר לשכונות','Explore neighborhoods')}</a></div>
 <fieldset><legend>${tr('סוגי מקומות','Place types')}</legend>${hood?`<p>${tr('שכונות בלבד — נתוני ערי האם אינם מצורפים.','Neighborhoods only; parent-city totals are excluded.')}</p>${checks('parents',parents.map(p=>[p.id,pname(p)]),split(q.parents||'PL058'))}`:checks('types',[['city',tr('ערים','Cities')],['colony',tr('מושבות','Colonies')]],split(q.types??'city|colony'))}</fieldset>
 <details class="filter-box"><summary>${tr('מרחבים גאוגרפיים · בחירה מרובה','Geographical areas · multiple selection')}</summary>${checks('regions',REGION_BOXES.map(r=>[r.id,tr(r.h,r.e)]),split(q.regions))}<p class="small">${tr('מרחבי חיתוך מלבניים לפי קואורדינטות, לא גבולות היסטוריים. המרחבים חופפים; כל מקום נספר פעם אחת. בלי בחירה: כל הארץ.','Rectangular coordinate filters, not historical boundaries. Areas overlap; each place appears once. No selection: all places.')}</p><details><summary>${tr('גבולות המרחבים','Area bounds')}</summary>${REGION_BOXES.map(r=>`<p>${tr(r.h,r.e)}: <span dir="ltr">${r.b.join(', ')}</span></p>`).join('')}</details></details>
 <details class="filter-box"><summary>${tr('קבוצות הספר ומועדי הספירה','Book groups & census dates')}</summary>${checks('groups',[...new Set(available.map(p=>p.g))].map(x=>[x,x]),split(q.groups))}${checks('years',[...new Set(available.map(p=>String(p.ce?.[2]??'unknown')))].sort().map(x=>[x,x==='unknown'?tr('ללא מועד','Undated'):x]),split(q.years))}<p class="small">${tr('בתוך כל מסנן: או. בין מסננים: וגם.','Within a filter: OR. Between filters: AND.')}</p></details>
 <details class="filter-box"><summary>${tr('מקומות מסוימים · בחירה מרובה','Specific places · multiple selection')}</summary><input class="place-filter" type="search" placeholder="${tr('סינון רשימת המקומות','Filter place names')}" aria-label="${tr('חיפוש מקום','Find a place')}">${checks('ids',available.map(p=>[p.id,pname(p)]),split(q.ids||q.p?.replaceAll(',','|')))}<p class="small">${tr('ללא סימון: כל המקומות המתאימים למסננים.','None checked: all places matching the filters.')}</p></details>
 ${q.boxes?`<p class="small">${tr('פעיל חיתוך מלבני מן המפה','Rectangle filter from map is active')} <button type="button" id="clear-boxes">${tr('ניקוי','Clear')}</button></p>`:''}`;
}
export function readScope(host,q){return {...q,...Object.fromEntries(['types','parents','regions','groups','years','ids'].map(k=>[k,checked(host,k).join('|')]))};}
export function bindScopeSearch(host){host.querySelectorAll('.place-filter').forEach(input=>input.oninput=()=>{input.nextElementSibling.querySelectorAll('label').forEach(l=>l.hidden=!l.textContent.toLowerCase().includes(input.value.toLowerCase()));});}
