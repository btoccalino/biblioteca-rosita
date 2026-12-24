const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path");
const {recommend}=require("../assets/recommendations.js");
const catalog=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/catalogo.json"),"utf8")).records;
const descriptions=JSON.parse(fs.readFileSync(path.join(__dirname,"../data/descripciones.json"),"utf8")).entries;
assert.equal(Object.keys(descriptions).length,catalog.length);
for(const r of catalog){assert.ok(descriptions[r.id]?.text.length>80,r.id);assert.ok(["synopsis","orientative"].includes(descriptions[r.id].type));}
const fixture=[
{id:"a",title:"A",author:"Kafka",genre:"Clásico / ficción literaria",confidence:"Alta",feature:-1,length:"short"},
{id:"b",title:"B",author:"Kafka",genre:"Clásico / ficción literaria",confidence:"Alta",feature:-1,length:"short"},
{id:"c",title:"C",author:"Cortázar",genre:"Narrativa / cuentos",confidence:"Alta",feature:1,length:"short"},
{id:"d",title:"D",author:"Steel",genre:"Romance",confidence:"Alta",feature:0,length:"long"},
{id:"e",title:"E",author:"Kafka",genre:"Clásico / ficción literaria",confidence:"Alta",feature:-1,length:"short"}
];
const taste=recommend(fixture,{readings:[{book_id:"a",state:"read"}],favorites:["c"],genres:["Clásico / ficción literaria"],owned:["e"]},10);
assert.equal(taste.personalized,true);assert.equal(taste.items[0].book.id,"b");assert.ok(taste.items.every(x=>!["a","c","e"].includes(x.book.id)));assert.match(taste.items[0].reason,/autor/);
console.log("OK: las 602 fichas tienen información; recomendación por favoritos, lecturas, géneros y exclusión de ejemplares ya retirados.");
