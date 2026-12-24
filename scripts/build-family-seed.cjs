const fs=require('node:fs'),path=require('node:path');
const {records}=JSON.parse(fs.readFileSync(path.join(__dirname,'../data/catalogo.json'),'utf8'));
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().trim();
const col=new Intl.Collator('es-AR',{numeric:true,sensitivity:'base'});
const groups=new Map();
for(const r of records){
 const k=r.confidence==='Pendiente'?r.id:fold(r.title)+'|'+fold(r.author);
 if(!groups.has(k))groups.set(k,[]);groups.get(k).push(r);
}
const quote=s=>"'"+String(s).replaceAll("'","''")+"'";
const list=[...groups.values()].map(a=>a.sort((x,y)=>col.compare(x.id,y.id)));
const books=list.map(a=>'('+quote(a[0].id)+')');
const copies=list.flatMap(a=>a.filter(r=>r.confidence!=='Pendiente'&&Number.isInteger(r.copies)&&r.copies>0&&!/colección|fascículos|enciclopedia/i.test(r.title)).flatMap(r=>Array.from({length:r.copies},(_,i)=>'('+quote(r.id)+','+(i+1)+','+quote(a[0].id)+')')));
fs.writeFileSync(path.join(__dirname,'../backend/seed_catalog.sql'),'-- Public catalog IDs only. No family data.\nbegin;\ninsert into public.rosita_books(id) values\n'+books.join(',\n')+'\non conflict (id) do nothing;\ninsert into public.rosita_copies(record_id,copy_no,book_id) values\n'+copies.join(',\n')+'\non conflict (record_id,copy_no) do nothing;\ncommit;\n');
console.log(books.length+' book IDs; '+copies.length+' individual copies.');
