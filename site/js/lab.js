import {DB,dimShard,distribution,norm,load} from './data.js?v=4.5';
import {T} from './i18n.js?v=4.5';
import {esc,fmt,download,toCSV} from './ui.js?v=4.5';
import {go,STATE} from './app.js?v=4.5.2';
import {tr,split,choosePlaces,scopeUI,readScope,bindScopeSearch,checks,checked,pname} from './scope.js?v=4.5';
import {resultPanel,mountResultMap} from './visuals.js?v=4.5';
let cleaners=[];
export function cleanup(){cleaners.forEach(f=>f());cleaners=[];}
const dimName=d=>DB.meta.dims[d]?.[getLanguage()]||d;
const getLanguage=()=>document.documentElement.lang==='en'?'en':'he';
const dimLabel=d=>DB.meta.dims[d]?.[getLanguage()]||d;
export function denominator(d){return Number.isFinite(d.printedTotal)?d.printedTotal:d.items.length&&d.items.every(x=>Number.isFinite(x.value))?d.computedTotal:null;}
export async function collect(q){
 const places=choosePlaces(q),dims=split(q.dims??q.d??'A'),pops=split(q.pops??q.pop??'general'),cols=split(q.cols),cats=split(q.cats),measures=split(q.measures??'count');
 let conditions=[];try{conditions=JSON.parse(q.conditions||'[]')}catch{}
 const matches=new Map();
 for(const c of conditions){if(!c.d||!c.cat)continue;const sh=await dimShard(c.d);for(const p of places){const t=sh.get(p.id,c.pop||'general');let v=null;if(t&&(!c.col||distribution(t).columns.includes(c.col))){const d=distribution(t,{col:c.col||undefined}),den=denominator(d),item=d.items.find(x=>norm(x.label)===norm(c.cat));if(Number.isFinite(item?.value)&&den>0)v=item.value/den*100;}const passed=v!==null&&v>=Number(c.min||0)&&v<=Number(c.max||100);matches.set(p.id,(matches.get(p.id)??true)&&passed);}}
 const filtered=places.filter(p=>matches.get(p.id)!==false),panels=[],unavailable=[],categorySet=new Set(),columnSet=new Set();
 for(const d of dims){const sh=await dimShard(d);for(const pop of pops){
  const ts=filtered.map(p=>({p,t:sh.get(p.id,pop)}));if(!ts.some(x=>x.t))unavailable.push({d,pop});
  const availableCols=[...new Set(ts.filter(x=>x.t).flatMap(x=>distribution(x.t,{want:q.want}).columns))];availableCols.forEach(c=>columnSet.add(c));
  const selectedCols=cols.length?cols:[...new Set(ts.filter(x=>x.t).map(x=>distribution(x.t,{want:q.want}).col))];
  for(const col of selectedCols){
   const ds=ts.map(({p,t})=>({p,t,dist:t&&(!col||distribution(t).columns.includes(col))?distribution(t,{col:col||undefined}):null}));
   const labels=[...new Set(ds.flatMap(x=>x.dist?.items.map(y=>y.label)||[]))];labels.forEach(c=>categorySet.add(c));
   const selectedCats=cats.length?cats:labels.slice(0,3);
   for(const cat of selectedCats){if(!labels.includes(cat))continue;for(const measure of measures){
    const rows=ds.map(({p,t,dist})=>{const item=dist?.items.find(x=>norm(x.label)===norm(cat));const den=dist&&denominator(dist);let v=Number.isFinite(item?.value)?item.value:null;if(measure==='pct')v=v!==null&&den>0?v/den*100:null;return {p,v,pdf:t?.pdf||'',column:dist?.col||'',den};});
    panels.push({d,pop,col,cat,measure,unit:measure==='pct'?'%':'',rows});
   }}
  }
 }}
 return {places:filtered,before:places.length,panels,unavailable,columns:[...columnSet],categories:[...categorySet]};
}
export async function render(el,arg,params={}){
 cleanup();const q={...params,level:params.level==='hoods'?'hoods':'places'};if(q.level==='hoods'&&params.parents===undefined)q.parents='PL058';
 if(params.g&&!params.groups)q.groups=params.g;
 if(params.sc==='map'&&!params.ids)q.ids=STATE.selection.join('|');
 if(params.m&&!params.measures){q.measures=params.m==='pct'?'pct':'count';q.want=params.m==='households'?'households':'persons';}
 if(params.k&&!params.cols)q.cols=params.k;
 if(params.cd&&params.cc&&!params.conditions)q.conditions=JSON.stringify([{d:params.cd,cat:params.cc,min:params.cmin||0,max:100,pop:params.pop||'general'}]);
 if(params.sc==='places'&&params.p)q.ids=params.p.replaceAll(',','|');
 const dims=DB.meta.dim_files.filter(d=>!['R','S','U','V'].includes(d));
 el.innerHTML=`<div class="lab-heading"><p class="eyebrow">${tr('מעבדת המפקד','CENSUS LAB')}</p><h2>${tr('בחרו מרחב. השוו חברה.','Choose an area. Compare society.')}</h2><p>${tr('כל בחירה מחילה אותו חיתוך על המפה, הגרף והטבלה. ערים ומושבות מסומנות בצבעים שונים.','Each selection applies to the map, chart and table. Cities and colonies use different colors.')}</p></div><div class="lab-layout"><form id="lab-filters" class="lab-filters"><h3>${tr('בניית ההשוואה','Build a comparison')}</h3>${scopeUI(q)}<fieldset><legend>${tr('אוכלוסיות · מוצגות בנפרד','Populations · shown separately')}</legend>${checks('pops',['general','yemenites','workers'].map(p=>[p,T('pop_'+p)]),split(q.pops??q.pop??'general'))}<p class="small">${tr('קבוצות חופפות; אין לחבר את הסכומים.','Overlapping groups; totals must not be added.')}</p></fieldset><fieldset><legend>${tr('נושאי ניתוח','Analysis dimensions')}</legend>${checks('dims',dims.map(d=>[d,dimLabel(d)]),split(q.dims??q.d??'A'))}</fieldset><fieldset><legend>${tr('צורת המדידה','Measures')}</legend>${checks('measures',[['count',tr('מספר כמודפס','Printed count')],['pct',tr('אחוז מתוך המכנה','Percent of denominator')]],split(q.measures??'count'))}<p class="small">${tr('יחידת הספירה מופיעה בכותרת כל גרף.','The counting unit is shown above each chart.')}</p></fieldset><details class="filter-box"><summary>${tr('עמודות וקטגוריות · בחירה מרובה','Columns & categories · multiple selection')}</summary><div id="lab-columns"></div><div id="lab-categories"></div><p class="small">${tr('ללא בחירת קטגוריות מוצגות שלוש הראשונות בכל טבלה. בחרו כדי לקבוע במפורש מה מוצג.','Without a category selection, the first three in each table are shown. Select categories to specify the output.')}</p></details><details class="filter-box"><summary>${tr('תנאים נוספים על מקומות','Additional conditions on places')}</summary><p class="small">${tr('התנאים מצטלבים ברמת המקום, לא ברמת אותם אנשים. כל התנאים חייבים להתקיים.','Conditions intersect at place level, not individual level. All conditions must hold.')}</p><div id="condition-list"></div><button type="button" class="btn" id="add-condition">+ ${tr('תנאי','Condition')}</button></details><button type="submit" class="btn primary apply-filters">${tr('עדכון מפות וגרפים','Update maps & charts')}</button><a class="btn" href="#/query">${tr('איפוס','Reset')}</a><p class="small" id="lab-state" role="status"></p></form><section id="lab-results" aria-live="polite"><p>${tr('טוען את החיתוך…','Loading selection…')}</p></section></div>`;
 const form=el.querySelector('form'),out=el.querySelector('#lab-results');bindScopeSearch(form);
 let conditions=[];try{conditions=JSON.parse(q.conditions||'[]')}catch{}
 const conditionList=el.querySelector('#condition-list');
 function addCondition(c={}){const node=document.createElement('div');node.className='condition-row';node.innerHTML=`<label>${tr('נושא','Dimension')}<select name="condition-d">${dims.map(d=>`<option value="${d}" ${d===(c.d||'A')?'selected':''}>${esc(dimLabel(d))}</option>`).join('')}</select></label><label>${tr('אוכלוסייה','Population')}<select name="condition-pop">${['general','yemenites','workers'].map(p=>`<option value="${p}" ${p===(c.pop||'general')?'selected':''}>${esc(T('pop_'+p))}</option>`).join('')}</select></label><label>${tr('קטגוריה כמודפס','Printed category')}<input name="condition-cat" value="${esc(c.cat||'')}" required></label><label>${tr('עמודה כמודפס (רשות)','Printed column (optional)')}<input name="condition-col" value="${esc(c.col||'')}"></label><label>${tr('טווח אחוזים','Percentage range')}<input name="condition-min" type="number" min="0" max="100" value="${esc(c.min??0)}"><input name="condition-max" type="number" min="0" max="100" value="${esc(c.max??100)}"></label><button type="button" class="btn">${tr('הסרה','Remove')}</button>`;node.querySelector('button').onclick=()=>node.remove();conditionList.append(node);}
 conditions.forEach(addCondition);el.querySelector('#add-condition').onclick=()=>addCondition();el.querySelector('#clear-boxes')?.addEventListener('click',()=>{q.boxes='';el.querySelector('#clear-boxes').parentElement.remove();});
 form.onchange=()=>el.querySelector('#lab-state').textContent=tr('הבחירה השתנתה. לחצו על עדכון כדי להציג את התוצאות.','Selection changed. Apply to update results.');
 form.onsubmit=e=>{e.preventDefault();const next=readScope(form,q);for(const k of ['pops','dims','measures','cols','cats'])next[k]=checked(form,k).join('|');if(!next.dims||!next.pops||!next.measures||(q.level!=='hoods'&&!next.types)){el.querySelector('#lab-state').textContent=tr('בחרו לפחות סוג מקום אחד, נושא, אוכלוסייה וצורת מדידה.','Choose a place type, dimension, population and measure.');return;}next.conditions=JSON.stringify([...conditionList.children].map(n=>Object.fromEntries(['d','pop','cat','col','min','max'].map(k=>[k,n.querySelector(`[name=condition-${k}]`).value]))));go('query','',next);};
 const result=await collect(q);if(!el.isConnected)return;
 el.querySelector('#lab-columns').innerHTML=`<h4>${tr('עמודות המקור','Source columns')}</h4>${checks('cols',result.columns.map(c=>[c,c]),split(q.cols))}`;
 el.querySelector('#lab-categories').innerHTML=`<h4>${tr('קטגוריות המקור','Source categories')}</h4>${checks('cats',result.categories.map(c=>[c,c]),split(q.cats))}`;
 const title=p=>`${dimLabel(p.d)} · ${T('pop_'+p.pop)} · ${p.cat} · ${p.col||[...new Set(p.rows.map(r=>r.column).filter(Boolean))].join(' / ')} · ${p.measure==='pct'?'%':tr('מספר','Count')}`;
 out.innerHTML=`<div class="result-summary"><strong>${result.places.length} ${tr('מקומות','places')}</strong><span>${result.panels.length} ${tr('חתכים · מפה וגרף לכל חתך','cuts · map and chart for each')}</span><button class="btn" id="lab-export">CSV ↓</button><a class="btn" id="lab-map" href="#/map?${esc(new URLSearchParams({...q,metrics:'persons'}).toString())}">${tr('פתיחת תחום הבחירה באטלס','Open selected scope in atlas')}</a></div>${result.unavailable.length?`<p class="scope-note">${tr('אין טבלאות בתחום הנבחר עבור:','No tables in the selected scope for:')} ${result.unavailable.map(x=>esc(dimLabel(x.d)+' / '+T('pop_'+x.pop))).join('; ')}</p>`:''}<p class="method-note">${tr('ערים, מושבות ושכונות אינן מחוברות לסכום אחד. חסרים נשארים חסרים. מועדי הספירה עשויים להיות שונים.','Cities, colonies and neighborhoods are not combined into a single total. Missing data stay missing. Census dates may differ.')}</p>${!result.panels.length?`<p>${tr('אין נתונים מתאימים לחיתוך. נסו לשנות את המסננים.','No matching data. Try changing the filters.')}</p>`:result.panels.map((p,i)=>resultPanel(p.rows,title(p),p.unit,i)).join('')}`;
 out.querySelector('#lab-export').onclick=()=>download('census-lab-3.2.csv',toCSV([['place_id','name','type','dimension','population','column','category','measure','value','denominator','PDF'],...result.panels.flatMap(p=>p.rows.map(r=>[r.p.id,r.p.n,r.p.t,p.d,p.pop,r.column,p.cat,p.measure,r.v??'',r.den??'',r.pdf]))]));
 // Only create maps that enter the viewport; large multi-selections stay responsive.
 const observer=new IntersectionObserver(entries=>{for(const entry of entries){if(!entry.isIntersecting)continue;observer.unobserve(entry.target);const i=Number(entry.target.dataset.panel);mountResultMap(entry.target,result.panels[i].rows,result.panels[i].unit).then(clean=>{if(el.isConnected&&entry.target.isConnected)cleaners.push(clean);else clean();});}},{rootMargin:'250px'});out.querySelectorAll('.result-panel').forEach(p=>observer.observe(p));cleaners.push(()=>observer.disconnect());
}
