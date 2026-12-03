import fs from 'node:fs';
import assert from 'node:assert/strict';
import {init,DB,dimShard,distribution} from '../site/js/data.js?v=4.5';
import {choosePlaces,inBox} from '../site/js/scope.js?v=4.5';
import {collect,denominator} from '../site/js/lab.js?v=4.5';
import {setTranslations,setLang} from '../site/js/i18n.js?v=4.5';
import {render,QUESTIONS,CHAPTERS} from '../site/js/atlas.js?v=4.5';
globalThis.fetch=async p=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+p,import.meta.url),'utf8'))});
await init();setTranslations(DB.i18n);globalThis.document={documentElement:{lang:'he'}};
assert.equal(choosePlaces({}).length,69);   // 70 until 2026-12-02: PL042 'באר יעקב' was a duplicate of PL065 'באר שלום' (AR001), merged
assert.equal(choosePlaces({types:'city'}).length,16);
assert.equal(choosePlaces({types:'colony'}).length,53);   // 54 until 2026-12-02 (PL042 merged into PL065)
assert(choosePlaces({}).every(p=>p.t!=='neighborhood'));
assert.equal(choosePlaces({level:'hoods',parents:'PL058'}).length,74);
assert.equal(choosePlaces({level:'hoods',parents:'PL059'}).length,13);
assert.equal(choosePlaces({level:'hoods',parents:'PL058|PL059'}).length,87);
assert.equal(choosePlaces({ids:'PL058|PL088'}).length,1);
assert.equal(choosePlaces({level:'hoods',ids:'PL058|PL088'}).length,1);
assert.deepEqual(choosePlaces({ids:'PL049|PL001'}).map(p=>p.id),['PL001','PL049']);
const area=choosePlaces({regions:'haifa'});assert(area.some(p=>p.t==='city'));assert(area.some(p=>p.t==='colony'));
assert.equal(new Set(choosePlaces({regions:'haifa|galilee'}).map(p=>p.id)).size,choosePlaces({regions:'haifa|galilee'}).length);
const box=choosePlaces({boxes:JSON.stringify([[32.35,34.8,33.02,35.3]])});assert.deepEqual(area.map(p=>p.id),box.map(p=>p.id));
const r=await collect({types:'city|colony',dims:'A|G',pops:'general|workers',measures:'count|pct'});
assert(r.panels.length>4);assert(r.panels.every(p=>p.rows.every(r=>['city','colony'].includes(r.p.t))));
assert(r.panels.every(p=>new Set(p.rows.map(r=>r.column).filter(Boolean)).size<=1),'Do not mix units');
const h=await collect({level:'hoods',parents:'PL058',dims:'Q',pops:'general',measures:'count|pct'});assert(h.panels.length);assert(h.panels.every(p=>p.rows.every(r=>r.p.t==='neighborhood'&&r.p.par==='PL058')));
const a=await dimShard('A');const t=a.get('PL001','general');const d=distribution(t);const category=d.items.find(x=>Number.isFinite(x.value));
const known=await collect({ids:'PL001',dims:'A',pops:'general',measures:'count|pct',cols:d.col,cats:category.label});assert.equal(known.panels[0].rows[0].v,category.value);assert.equal(known.panels[1].rows[0].v,category.value/denominator(d)*100);
const no=await collect({types:'city',dims:'A',conditions:JSON.stringify([{d:'A',cat:'DOES NOT EXIST',min:0,max:100}])});assert.equal(no.places.length,0,'Missing condition is not zero');
assert.equal(denominator({printedTotal:null,computedTotal:3,items:[{value:3},{value:null}]}),null);
class El{innerHTML='';nodes=new Map();querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new El());return this.nodes.get(k)}addEventListener(){}insertAdjacentHTML(_,s){this.innerHTML+=s}}
for(const lang of ['he','en']){setLang(lang);const el=new El();await render(el,'society',{q:'6',ps:'PL001|PL038|PL049'});assert.equal((el.querySelector('#answer').innerHTML.match(/class="answer-figure"/g)||[]).length,3);}
console.log('PASS: type separation; neighborhood drill-down; multiple regions/parents/places; no duplicate places; map bounds; multiple dimensions/populations/measures; printed-value agreement; missing-data conditions; multi-place question charts');
