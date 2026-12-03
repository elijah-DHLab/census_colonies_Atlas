// v3.3: the present-day map is the default; switching is gentle; an unreachable tile service falls back to the schematic background.
import assert from 'node:assert/strict';
class El{innerHTML='';hidden=false;textContent='';title='';checked=false;attrs={};querySelector(){return new El()}querySelectorAll(){return[]}addEventListener(){}setAttribute(k,v){this.attrs[k]=v}getAttribute(k){return this.attrs[k]||''}}
class Layer{constructor(url,o){this.url=url;this.o=o;this.h={};}on(e,f){(this.h[e]??=[]).push(f);return this}addTo(m){m.layers.add(this);return this}setOpacity(o){this.o.opacity=o}fire(e){(this.h[e]||[]).forEach(f=>f())}}
class FakeMap{getPane(){return {style:{}}}createPane(){}layers=new Set();controls=[];removeLayer(l){this.layers.delete(l)}removeControl(c){this.controls=this.controls.filter(x=>x!==c)}}
globalThis.L={tileLayer:(u,o)=>new Layer(u,o),DomUtil:{create:()=>new El()},DomEvent:{disableClickPropagation(){},disableScrollPropagation(){}},
 Control:{extend:proto=>class{constructor(){}addTo(map){this.box=proto.onAdd.call(this,map);map.controls.push(this);return this}}}};
globalThis.document={documentElement:{}};
const bm=await import('../site/js/basemaps.js?v=4.5');
assert.equal(bm.DEFAULT_BASEMAP,'modern');assert.equal(bm.currentBasemap(),'modern');
assert.equal(bm.BASEMAPS[0].url,'https://tile.openstreetmap.org/{z}/{x}/{y}.png');
// default: exactly one tile layer, OpenStreetMap, fully opaque; and the layers control is present
let map=new FakeMap();let off=bm.attachBases(map);
assert.equal(map.layers.size,1);assert.match([...map.layers][0].url,/openstreetmap/);assert.equal([...map.layers][0].o.opacity,1);assert.equal(map.controls.length,1);
// gentle switch to a historical map: it is laid OVER the present-day map
bm.chooseBasemap('pom1880',false);assert.equal(map.layers.size,2);const urls=[...map.layers].map(l=>l.url);assert(urls[0].includes('openstreetmap')&&urls[1].includes('palopenmaps'));assert(urls[1].includes('pal63k-1880'));
bm.chooseBasemap('pom1940',false);assert.equal(map.layers.size,2);assert([...map.layers][1].url.includes('pal20k-1940s'));
// schematic: no tiles at all
bm.chooseBasemap('local',false);assert.equal(map.layers.size,0);
// back to the default
bm.chooseBasemap('modern',false);assert.equal(map.layers.size,1);
// two maps stay in step
let map2=new FakeMap();let off2=bm.attachBases(map2);bm.chooseBasemap('pom1940',false);assert.equal(map.layers.size,2);assert.equal(map2.layers.size,2);
bm.chooseBasemap('modern',false);
// an unreachable tile service: 3 errors and no tile ever loaded -> schematic fallback on every map, controls remain
const osm=[...map.layers][0];osm.fire('tileerror');osm.fire('tileerror');assert.equal(bm.currentBasemap(),'modern');osm.fire('tileerror');
assert.equal(bm.currentBasemap(),'local');assert.equal(map.layers.size,0);assert.equal(map2.layers.size,0);assert.equal(map.controls.length,1);
// a service that works but misses a few tiles does NOT trigger the fallback
bm.chooseBasemap('modern',false);const ok=[...map.layers][0];ok.fire('tileload');for(let i=0;i<10;i++)ok.fire('tileerror');assert.equal(bm.currentBasemap(),'modern');
// unknown ids are ignored
bm.chooseBasemap('nonsense',false);assert.equal(bm.currentBasemap(),'modern');
// disposal removes layers and the control
off();off2();assert.equal(map.layers.size,0);assert.equal(map.controls.length,0);
console.log('basemaps: default OSM, gentle switch, offline fallback, shared state: ok');
