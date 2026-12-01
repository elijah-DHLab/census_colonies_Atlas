// Test the new research screens against the real static data, without a browser.
import fs from 'node:fs';
import assert from 'node:assert/strict';
import {init} from '../site/js/data.js?v=3.4';
import {setTranslations,setLang} from '../site/js/i18n.js?v=3.4';
import {render,QUESTIONS,CHAPTERS} from '../site/js/atlas.js?v=3.4';
globalThis.fetch=async path=>({ok:true,json:async()=>JSON.parse(fs.readFileSync(new URL('../site/'+path,import.meta.url),'utf8'))});
const db=await init();setTranslations(db.i18n);
class Element{innerHTML='';nodes=new Map();querySelector(k){if(!this.nodes.has(k))this.nodes.set(k,new Element());return this.nodes.get(k)}addEventListener(){}insertAdjacentHTML(_,s){this.innerHTML+=s;}}
globalThis.document={documentElement:{}};
assert.equal(QUESTIONS.length,25);assert.equal(CHAPTERS.length,5);
for(const lang of ['he','en']){setLang(lang);for(const q of QUESTIONS){const el=new Element();await render(el,CHAPTERS[Math.floor((q.id-1)/5)].id,{q:String(q.id)});const a=el.querySelector('#answer').innerHTML;assert(a.includes('bar-row')||a.includes('pyramid-row'),`${lang} ${q.id} missing chart`);assert(a.includes('bar-fill')||a.includes('pyramid-track'),`${lang} ${q.id} missing data`);assert(!a.includes('NaN'),`${lang} ${q.id} NaN`);assert(!a.includes('undefined'),`${lang} ${q.id} undefined`);if(q.id===25)assert.equal((a.match(/class="bar-row"/g)||[]).length,6);console.log(lang,q.id,(a.match(/class="bar-row"/g)||[]).length);}}
console.log('50 question renders passed');

for (const lang of ['he','en']) {
 setLang(lang);const el=new Element();await render(el,'');
 const links=[...el.innerHTML.matchAll(/href="#\/atlas\/([^"?]+)\?q=(\d+)"/g)];
 assert.equal(links.length,25);assert.equal(new Set(links.map(x=>x[2])).size,25);
 for(const m of links){const out=new Element();await render(out,m[1],{q:m[2]});assert(out.querySelector('#answer').innerHTML.includes('answer-figure'));}
}
console.log('Question index: all 25 links resolve in both languages');
