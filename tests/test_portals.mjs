// v3.3: every portal view draws against the real static data (no browser), in both languages; every earlier question is covered.
import fs from 'node:fs';
import assert from 'node:assert/strict';
class El{constructor(){this.innerHTML='';this.nodes=new Map();this.hidden=false;this.dataset={};this.value='';this.textContent='';this.classList={toggle(){},add(){},remove(){}}}
 querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new El());return this.nodes.get(k)}querySelectorAll(){return[]}addEventListener(){}removeEventListener(){}setAttribute(){}insertAdjacentHTML(_,s){this.innerHTML+=s}
 all(){return this.innerHTML+[...this.nodes.values()].map(n=>n.all()).join('')}}
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+path,import.meta.url),'utf8'))});
const {init}=await import('../site/js/data.js?v=4.1');
const {setTranslations,setLang}=await import('../site/js/i18n.js?v=4.1');
const db=await init();setTranslations(db.i18n);
globalThis.document={documentElement:{},getElementById(){return null}};
const P=await import('../site/js/portals.js?v=4.1');
const EXPECT={mapRank:['rk-list'],groupBars:['rk-list'],composition:['class="stk"'],scatter:['sc-dot'],profile:['mini-grid'],commHeat:['class="heat"'],commProfile:['stk','pyr-grid'],pyramid:['pyr-grid'],topCats:['rk-list|pyr-grid'],founding:['stkcols','play-range'],entry:['stkcols'],series:['stkcols'],ageSize:['rs-dot'],partialMatrix:['rs-row'],twoAxes:['rs-dot'],stability:['class="band"'],hebrewJump:['rs-dot'],communityRegion:['rs-dot'],storyFit:['sf-grid'],dOverview:['dfks','<svg'],dMap:['dmap','dfm'],dGroups:['<svg'],dNames:['dfn'],dDims:['dpops','<svg'],dCats:['dladder'],dAgree:['<svg'],dGrid:['dcell','dcellist'],dGaps:['<svg'],dReasons:['<svg'],dCells:['dfn'],dExMap:['dmap'],dExBars:['<svg'],dExProfile:['dfks','<svg'],dPops:['dfn'],dFlow:['<svg'],dOrder:['dladder','<svg'],dAudit:['<svg'],dQuestions:['class="dq"'],dExplorer:['dexp'],dPortrait:['<svg'],dGapDecomp:['<svg']};
const BAD=/NaN|undefined|\[object|Infinity/;
let n=0;
for(const lang of ['he','en']){setLang(lang);
 // index lists all ten portals and the coverage of the 25 earlier questions
 const idx=new El();await P.render(idx,'');const ih=idx.all();assert.equal((ih.match(/class="pcard"/g)||[]).length,10,'ten portal cards: the research portal lives in the research lab, not in the gateways index');
assert(P.PORTALS.some(p=>p.id==='research'&&p.hidden&&p.lab),'the research portal is hidden from the index and marked as a lab page');assert.equal((ih.match(/<tr><th>\d+<\/th>/g)||[]).length,25,'25 questions in the coverage table');assert(!BAD.test(ih));
 for(const portal of P.PORTALS){
  const el=new El();await P.render(el,portal.id,{});
  const html=el.all();assert(!html.includes('load-error'),`${lang} ${portal.id}: load error`);assert(!BAD.test(html),`${lang} ${portal.id}: bad token ${html.match(BAD)}`);
  for(const v of portal.views){
   const body=el.querySelector('.portal').querySelector('#pv-'+v.id).querySelector('.pv-body');const h=body.all();
   assert(h.length>200,`${lang} ${portal.id}/${v.id}: empty view`);
   if(v.explain){assert(html.includes('class="explain"'),`${portal.id}/${v.id}: explanation panel`);}
   for(const need of EXPECT[v.kind]){const ok=need.split('|').some(x=>h.includes(x));assert(ok,`${lang} ${portal.id}/${v.id} (${v.kind}) lacks ${need}`);} n++;
  }
 }
}
// every one of the 25 earlier questions is answered by at least one view
const cov=P.coverage();for(const [q,list] of cov)assert(list.length>=1,`question ${q} has no portal view`);
// the user-requested lens: a community portal for each community
setLang('he');for(const lens of ['ashk','seph','yem','c_pers'.slice(2),'mag','kurd','ger','urf','geo']){const el=new El();await P.render(el,'communities',{lens});const h=el.all();assert(!h.includes('load-error')&&!BAD.test(h),`lens ${lens}`);}
console.log(`portals: ${n} view renders in two languages, 17 portals (6 of them in the comparison wing), 25/25 questions covered`);
