// v3.5: the live research computations reproduce the numbers of the research document.
import fs from 'node:fs';
import assert from 'node:assert/strict';
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+path,import.meta.url),'utf8'))});
globalThis.document={documentElement:{}};
const {init,DB}=await import('../site/js/data.js?v=4.1');const {setTranslations,setLang}=await import('../site/js/i18n.js?v=4.1');
const db=await init();setTranslations(db.i18n);setLang('he');
const A=await import('../site/js/analytics.js?v=4.1');const R=await import('../site/js/research-data.js?v=4.1');
const near=(a,b,t,msg)=>assert(Math.abs(a-b)<=t,`${msg}: ${a} vs ${b}`);
// statistics against hand-checked values
assert.deepEqual(A.rankAvg([10,20,20,30]),[1,2.5,2.5,4]);
near(A.spearman([1,2,3,4,5,6,7],[2,4,6,8,10,12,14]),1,1e-9,'perfect rank correlation');
near(A.spearman([1,2,3,4,5,6],[6,5,4,3,2,1]),-1,1e-9,'reversed');
const e=A.eigenSym([[2,1],[1,2]]);near(e.values[0],3,1e-9,'eigen 1');near(e.values[1],1,1e-9,'eigen 2');
const rz=A.zResid([1,2,3,4,5.5,6],[1,2,3,4,5,6]);near(rz.reduce((a,b)=>a+b,0),0,1e-9,'residuals centre on zero');
// the colony table
const T=await R.colonyTable();assert.equal(T.rows.length,47,'47 colonies with an age and a size');assert.equal(T.big5.length,5);
near(A.spearman(T.rows.map(r=>r.age),T.rows.map(r=>r.size)),0.65,0.02,'age~size');
for(const [reg,n] of Object.entries({s:7,l:13,u:9,j:18}))assert.equal(T.rows.filter(r=>r.slug===reg).length,n,'colonies in '+reg);
// partial correlations: 37 measures; 11 age, 9 size, 3 both, 14 neither
const base=R.analyse(T,T.rows.map(r=>r.id));assert.equal(base.size,37);
const cnt={};[...base.values()].forEach(r=>cnt[r.grp]=(cnt[r.grp]||0)+1);assert.deepEqual(cnt,{a:11,z:9,b:3,n:14});
near(base.get('laborers').pa,-0.50,0.02,'laborers ~ age');near(base.get('yem').pz,0.48,0.02,'Yemenites ~ size');near(base.get('hhsize').pa,0.37,0.02,'household ~ age');
// stability
const st=R.stability(T);assert.equal(st.strong.length,10);assert(st.strong.every(s=>s.keep),'all ten strong relations survive');
near(st.vecAge,0.99,0.01,'age vector');near(st.vecSize,0.89,0.02,'size vector');near(st.axSim[0],0.98,0.02,'axis 1');near(st.axSim[1],0.91,0.03,'axis 2');assert(st.axSim[2]<0.6,'axis 3 unstable');
near(st.ev0[0],0.27,0.01,'axis 1 variance');near(st.ev0[1],0.18,0.01,'axis 2 variance');
const loo=R.leaveOneOut(T,'recent');assert(loo.hi<-0.45&&loo.same===1,'leave-one-out keeps the sign');
const bs=R.bootstrap(T,'recent');assert(bs.hi<0,'bootstrap interval excludes zero');
// axes: oriented, 19 measures, 44 colonies
const ax=R.axes(T,T.rows.map(r=>r.id),base);assert.equal(ax.cov.length,19);assert.equal(ax.cc.length,44);assert(ax.rAge[0]>0.6&&ax.rSize[1]>0.4,'axis 1 grows with age, axis 2 with size');
// Hebrew jump
const hj=R.hebrewJump(T);assert.equal(hj.length,30);near(R.median(hj.map(r=>r.par)),34,1.5,'parents');near(R.median(hj.map(r=>r.son)),79,1.5,'sons');assert.equal(hj.filter(r=>r.son>r.par).length,27);
// story fit: 13 / 22 / 12 and the twelve exceptions
const sf=await R.storyFit(T);const c={};sf.forEach(r=>c[r.cls]=(c[r.cls]||0)+1);assert.deepEqual(c,{f:13,m:22,e:12});
const EXC=['עתלית','שפיה','בת שלמה','כפר תבור','כנרת','פוריה','משמר הירדן','מחניים','עין זיתים','מקוה ישראל','פתח תקווה','רחובות'];
assert.deepEqual(sf.filter(r=>r.cls==='e').map(r=>r.name).sort(),EXC.slice().sort());
for(const reg of 's l u j'.split(' '))assert.equal(sf.filter(r=>r.slug===reg&&r.cls==='e').length,3,'three exceptions in '+reg);
// community x region from the printed cross-tabs
const cr=await R.communityRegion();assert.deepEqual(cr.map(m=>m.pts.length),[9,9,11,11]);
const lab=cr.find(m=>m.m==='laborers').pts.filter(p=>p.c==='y');assert(lab.every(p=>p.v>60),'Yemenites are laborers in every region');
console.log('research: statistics, 47 colonies, 37 measures, stability, axes, language jump, 13/22/12 story fit, community by region: all reproduce the document');
