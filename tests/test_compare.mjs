// v3.4: selected places keep their colours, and can be compared (pies, bars, table) or added up.
import fs from 'node:fs';
import assert from 'node:assert/strict';
class El{constructor(){this.innerHTML='';this.hidden=false}addEventListener(){}}
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+path,import.meta.url),'utf8'))});
globalThis.document={documentElement:{}};
const {init,DB}=await import('../site/js/data.js?v=4.5');const {setTranslations,setLang}=await import('../site/js/i18n.js?v=4.5');
const db=await init();setTranslations(db.i18n);
const K=await import('../site/js/compare.js?v=4.5');
const byName=n=>DB.places.find(p=>p.n===n);
const P=[byName('זכרון יעקב'),byName('חיפה'),byName('טבריה')];
// colours: distinct, stable, freed when unselected and reused
const book=K.colorBook();const sel=new Set(['p:PL001','p:PL049','p:PL050']);book.sync(sel);
const cs=[...sel].map(k=>book.of(k));assert.equal(new Set(cs).size,3,'three distinct colours');
const second=book.of('p:PL049');sel.delete('p:PL001');book.sync(sel);assert.equal(book.of('p:PL049'),second,'colours are stable');assert.equal(book.of('p:PL001'),null);
sel.add('p:PL062');book.sync(sel);assert.equal(book.of('p:PL062'),cs[0],'a freed colour is reused');
for(let i=0;i<10;i++)sel.add('p:X'+i);book.sync(sel);assert([...sel].every(k=>book.of(k)),'more selections than colours still get one');
const col=k=>({['p:'+P[0].id]:'#d95f02',['p:'+P[1].id]:'#1b9e77',['p:'+P[2].id]:'#7570b3'}[k]);
const BAD=/NaN|undefined|Infinity|\[object/;
for(const lang of['he','en']){setLang(lang);
 for(const mode of['compare','sum'])for(const view of['pie','bars','table'])for(const dim of K.DIMS.map(d=>d.id)){
  Object.assign(K.CMP,{mode,view,dim});const h=new El();await K.renderCompare(h,P,col);
  assert(h.innerHTML.length>300,`${lang} ${mode}/${view}/${dim} empty`);assert(!BAD.test(h.innerHTML),`${lang} ${mode}/${view}/${dim}: ${h.innerHTML.match(BAD)}`);
  if(mode==='compare'&&view==='pie')assert.equal((h.innerHTML.match(/class="donut-card"/g)||[]).length,3,'a pie per place');
  if(mode==='compare'&&view==='pie')assert(h.innerHTML.includes('--sc:#d95f02')&&h.innerHTML.includes('--sc:#1b9e77'),'pies carry the place colours');
  if(mode==='compare'&&view==='bars')assert(h.innerHTML.includes('--c:#d95f02')||h.innerHTML.includes('#d95f02'),'bars use the place colours');
  if(mode==='sum')assert(h.innerHTML.includes('class="sumcard"'),'combined view');
 }}
// the combined totals are the sums of the places
setLang('he');Object.assign(K.CMP,{mode:'sum',view:'pie',dim:'A'});const h=new El();await K.renderCompare(h,P,col);
const persons=P.reduce((a,p)=>a+p.ps,0),hh=P.reduce((a,p)=>a+p.hh,0);
assert(h.innerHTML.includes(persons.toLocaleString('en-US')),`combined persons ${persons}`);assert(h.innerHTML.includes(hh.toLocaleString('en-US')),`combined households ${hh}`);
assert(h.innerHTML.includes((persons/hh).toFixed(2)),'combined persons per household = sum / sum, not a mean of ratios');
// a city and its neighbourhoods warn against double counting; fewer than two places draw nothing
const jer=byName('ירושלים'),hood=DB.places.find(p=>p.par==='PL058');const w=new El();await K.renderCompare(w,[jer,hood],col);assert(/פעמיים/.test(w.innerHTML),'double-count warning');
const one=new El();await K.renderCompare(one,[jer],col);assert.equal(one.innerHTML,'');
console.log('compare: colours stable and distinct, 3 modes x views x 6 topics x 2 languages, sums are sums');
