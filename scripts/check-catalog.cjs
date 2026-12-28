const fs=require('node:fs');const path=require('node:path');const assert=require('node:assert/strict');
const data=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/catalogo.json'),'utf8'));
const fields=['id','title','author','library','shelf','sector','category','genre','description','confidence','copies','order'].sort();
const ids=new Set();
for(const r of data.records){
 assert.deepEqual(Object.keys(r).sort(),fields,'Unexpected fields');
 assert.ok(typeof r.title==='string'&&r.title.length>0);
 assert.ok(!ids.has(r.id),'Duplicate ID: '+r.id);ids.add(r.id);
 assert.ok(['A','B','C','P'].includes(r.library));
 assert.ok(Number.isInteger(r.shelf)&&(r.library==='P'?r.shelf===0:r.shelf>=1&&r.shelf<=(r.library==='A'?6:5)));
 assert.ok(['Alta','Probable','Pendiente'].includes(r.confidence));
 assert.ok(typeof r.description==='string');
 assert.ok(!/https?:\/\/(?:docs\.google\.com|drive\.google\.com)|IMG_[A-Za-z0-9]/i.test(JSON.stringify(r)), 'Private source reference');
}
console.log(data.records.length+' registros válidos; sin columnas privadas; '+data.records.filter(r=>r.description).length+' registros con descripción.');
