const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const ROOT=path.join(__dirname,"..");
const records=JSON.parse(fs.readFileSync(path.join(ROOT,"data/catalogo.json"),"utf8")).records;
const lengths=JSON.parse(fs.readFileSync(path.join(ROOT,"data/longitudes.json"),"utf8")).bands;
const ids=new Set(records.map(r=>r.id));
for(const [id,band] of Object.entries(lengths)){assert.ok(ids.has(id));assert.ok(["short","medium","long"].includes(band))}
function makeEnv(mobile,privateEnabled=false){
 const nodes=new Map(),data=new Map(),events={},winEvents={};
 class Node {
  constructor(id){this.id=id;this.value=id==="#sort"?"recommended":"";this.attrs={};this.dataset={};this.open=false;this.innerHTML="";this.textContent="";this.handlers={};this.classes=new Set();this.classList={add:s=>this.classes.add(s),remove:s=>this.classes.delete(s),toggle:(s,on)=>on?this.classes.add(s):this.classes.delete(s)}}
  addEventListener(name,fn){this.handlers[name]=fn}
  setAttribute(k,v){this.attrs[k]=String(v)} getAttribute(k){return this.attrs[k]??null} removeAttribute(k){delete this.attrs[k]}
  showModal(){this.open=true} close(){this.open=false} scrollIntoView(){}
 }
 const $=id=>{if(!nodes.has(id))nodes.set(id,new Node(id.replace(/^#/,"")));return nodes.get(id)};
 const location={hash:""};
 const storage={getItem:k=>data.get(k)||null,setItem:(k,v)=>data.set(k,String(v)),removeItem:k=>data.delete(k)};
 const document={querySelector:$,querySelectorAll:()=>[],addEventListener:(k,v)=>{(events[k]??=[]).push(v)},getElementById:id=>$("#"+id)};
 const scrolls=[];
 const window={matchMedia:()=>({matches:mobile}),addEventListener:(k,v)=>{(winEvents[k]??=[]).push(v)},scrollTo:opts=>scrolls.push(opts)};
 const ctx=vm.createContext({window,document,localStorage:storage,sessionStorage:storage,location,console,Intl,setTimeout:()=>0,clearTimeout:()=>{},fetch:async url=>({ok:true,text:async()=>JSON.stringify({ok:true,profiles:[{id:"11111111-1111-4111-8111-111111111111",name:"Prueba",has_pin:true}]}),json:async()=>url.includes("longitudes")?{bands:lengths}:url.includes("rosita.json")?JSON.parse(fs.readFileSync(path.join(ROOT,"data/rosita.json"),"utf8")):{records}})});
 for(const f of ["assets/icons.js","assets/family-config.js","assets/recommendations.js","assets/family.js","assets/app.js"]){if(f==="assets/family-config.js"&&!privateEnabled)continue;vm.runInContext(fs.readFileSync(path.join(ROOT,f),"utf8"),ctx,{filename:f});}
 const click=(action,props={})=>{const target={dataset:{action,...props},closest:selector=>selector==="[data-action]"?target:null};(events.click||[]).forEach(fn=>fn({target}))};
 const route=hash=>{location.hash=hash;(winEvents.hashchange||[]).forEach(fn=>fn())};
 const change=(id,val)=>{$(id).value=val;$(id).handlers.change?.()};
 const input=(id,val)=>{$(id).value=val;$(id).handlers.input?.()};
 const clickLogo=()=>{let prevented=false;$(".wordmark").handlers.click({button:0,preventDefault:()=>{prevented=true}});return prevented};
 return {$,change,input,click,route,window,storage,clickLogo,location,scrolls};
}
(async()=>{
 for(const mobile of [false,true]){
 const e=makeEnv(mobile),$=e.$;await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.match($("#result-count").textContent,/618 libros/);assert.equal($("#books").classes.has("list-view"),mobile);
 e.route("#catalogo");const scrollCount=e.scrolls.length;assert.equal(e.clickLogo(),true);assert.equal(e.scrolls.length,scrollCount+1);assert.equal(e.scrolls.at(-1).top,0);
 e.route("#bibliotecas");assert.equal(e.clickLogo(),true);assert.equal(e.location.hash,"catalogo");e.route("#catalogo");assert.equal($("#page-catalogo").hidden,false);assert.equal(e.scrolls.at(-1).top,0);
 e.input("#search","metamorfosis");assert.equal($("#result-count").textContent,"1 libro");assert.match($("#books").innerHTML,/Breve/);
 e.change("#length","long");assert.equal($("#result-count").textContent,"0 libros");
 e.change("#length","short");assert.equal($("#result-count").textContent,"1 libro");
 e.click("detail",{id:"A06-02-01"});assert.match($("#detail-content").innerHTML,/Entre las dos habitaciones/);assert.match($("#detail-content").innerHTML,/Hasta 150 pág/);
 e.click("toggle",{id:"A06-02-01"});assert.equal($("#cart-count").textContent,1);
 e.route("#seleccion");assert.match($("#selection-content").innerHTML,/Entre las dos habitaciones/);assert.match($("#selection-map").innerHTML,/shelf-sector active/);
 assert.match($("#selection-map").innerHTML,/Living/);assert.match($("#selection-map").innerHTML,/Ubicaciones resaltadas/);
 e.click("toggle",{id:"A06-02-01"});assert.equal($("#cart-count").textContent,0);
 e.route("#bibliotecas");assert.match($("#browser-map").innerHTML,/room-living/);
 // Living cabinets are labelled by physical left/right, not the historical ID prefix.
 const map=$("#browser-map").innerHTML;
 assert.ok(map.indexOf('id="browser-map-cabinet-B"')<map.indexOf('id="browser-map-cabinet-C"'));
 assert.match(map,/Izquierda · Mueble clásico, ediciones antiguas/);
 assert.match(map,/Derecha · Allende, Bonelli, Galeano y Grisham/);
 assert.equal(records.find(r=>r.id==="C01-01-01").library,"B");
 assert.equal(records.find(r=>r.id==="B01-01-01").library,"C");
 e.route("#catalogo");e.input("#search","informe de brodie");assert.equal($("#result-count").textContent,"1 libro");
 e.click("detail",{id:"P-025"});assert.match($("#detail-content").innerHTML,/Ubicación pendiente de confirmar/);
 e.click("locate",{id:"P-025"});assert.equal($("#detail-dialog").open,true);
 e.click("toggle",{id:"P-025"});e.route("#seleccion");assert.match($("#selection-content").innerHTML,/Ubicación pendiente/);assert.match($("#selection-map").innerHTML,/1 ejemplar sin estante confirmado/);
 e.click("toggle",{id:"P-025"});e.route("#catalogo");e.change("#length","");e.input("#search","asesinato en el orient express");assert.equal($("#result-count").textContent,"1 libro");
 e.click("detail",{id:"C01-02-09"});assert.match($("#detail-content").innerHTML,/Biblioteca B/);assert.match($("#detail-content").innerHTML,/Ubicación pendiente de confirmar/);
 e.route("#catalogo");e.input("#search","cuentos de la selva");assert.equal($("#result-count").textContent,"1 libro");
 e.click("detail",{id:"P-009"});assert.equal(($("#detail-content").innerHTML.match(/Ubicación pendiente de confirmar/g)||[]).length,2);
 e.input("#search","los veinte poemas");assert.equal($("#result-count").textContent,"1 libro");
 e.click("detail",{id:"P-027"});assert.match($("#detail-content").innerHTML,/Identificación por confirmar/);
 e.route("#bibliotecas");
 e.click("locate-record",{id:"C01-01-01"});assert.match($("#shelf-results").innerHTML,/Biblioteca B · Living, lado izquierdo/);
 e.click("locate-record",{id:"B01-01-01"});assert.match($("#shelf-results").innerHTML,/Biblioteca C · Living, lado derecho/);
 assert.equal(e.window.rositaFamily.enabled,false); e.route("#familia");assert.equal($("#page-familia").hidden,true);
 }
 const active=makeEnv(true,true);await new Promise(r=>setImmediate(r));await new Promise(r=>setImmediate(r));
 assert.equal(active.window.rositaFamily.enabled,true);active.route("#familia");assert.equal(active.$("#page-familia").hidden,false);assert.match(active.$("#family-content").innerHTML,/¿Quién está leyendo\?/);assert.match(active.$("#family-content").innerHTML,/Prueba/);assert.match(active.$("#family-content").innerHTML,/Nuevo perfil/);assert.match(active.$("#family-content").innerHTML,/favoritos, valoraciones y listas son privados/);active.route("#rosita");assert.match(active.$("#rosita-content").innerHTML,/Recomendaciones de/);assert.match(active.$("#rosita-content").innerHTML,/Selección editorial/);
 console.log("OK: catálogo, filtros, ficha, selección, mapas, módulo privado desactivado y acceso familiar configurado.");
})().catch(e=>{console.error(e);process.exit(1)})
