const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const root=path.resolve(__dirname,".."),read=f=>fs.readFileSync(path.join(root,f),"utf8");
const user="u1",other="u2",third="u3";
const b={id:"b",title:"Libro de prueba",author:"Autor",genre:"Novela",locations:[]};
const members=[{id:user,display_name:"Benja"},{id:other,display_name:"Ana & Pedro"},{id:third,display_name:"<Prueba>"}];
const copies=[{book_id:b.id,record_id:"r1",copy_no:1},{book_id:b.id,record_id:"r2",copy_no:1}];
let loans=[{id:1,record_id:"r1",copy_no:1,borrower:other,returned_at:null}];
const env=async auth=>{
  const nodes=new Map(),storage={getItem:()=>null,removeItem(){},setItem(){}},calls=[];
  const session=auth?{...storage,getItem:()=>JSON.stringify({user_id:user,access_token:"fake",refresh_token:"fake",expires_at:Date.now()/1000+3600})}:storage;
  const document={querySelector:s=>{if(!nodes.has(s))nodes.set(s,{innerHTML:"",hidden:true});return nodes.get(s)},addEventListener(){}};
  const window={addEventListener(){},rositaRecommend:()=>({items:[],personalized:false})};
  const fetch=async(url,opts)=>{
    const u=new URL(url),table=u.pathname.split("/").pop(),body=opts.body?JSON.parse(opts.body):null;calls.push({table,body,auth:opts.headers.Authorization});
    let rows=[];
    if(table==="rosita-profiles")rows=body.action==="availability"?{books:loans.length?[{book_id:b.id,total:2,lent:loans.length}]:[]}:{profiles:[]};
    if(table==="rosita_members")rows=u.searchParams.has("id")?members.filter(m=>m.id===user):members;
    if(table==="rosita_loans")rows=loans;
    if(table==="rosita_copies")rows=copies;
    return {ok:true,text:async()=>JSON.stringify(rows)};
  };
  const context=vm.createContext({window,document,sessionStorage:session,localStorage:storage,fetch,URLSearchParams,Intl,console});
  for(const f of ["assets/icons.js","assets/family-config.js","assets/recommendations.js","assets/family.js"])vm.runInContext(read(f),context);
  const api=window.rositaFamily;await api.init({books:[b],records:[],cover:()=>"",addButton:()=>"",locationText:()=>"",toast(){},onChange(){},onAvailability(){}});
  return {api,calls};
};
(async()=>{
 const guest=await env(false);assert.match(guest.api.badges(b),/Hay ejemplares prestados/);assert.doesNotMatch(guest.api.badges(b),/Ana|Pedro/);assert.ok(guest.calls.every(c=>c.table==="rosita-profiles"&&!c.auth));
 const family=await env(true);assert.match(family.api.badges(b),/Ejemplar prestado a Ana &amp; Pedro/);
 loans.push({id:2,record_id:"r2",copy_no:1,borrower:third,returned_at:null});await family.api.refreshAvailability();
 assert.match(family.api.badges(b),/Prestado a Ana &amp; Pedro y &lt;Prueba&gt;/);
 loans=[{id:3,record_id:"r1",copy_no:1,borrower:user,returned_at:null}];await family.api.refreshAvailability();
 assert.match(family.api.badges(b),/Tenés un ejemplar/);
 loans=[];await family.api.refreshAvailability();assert.doesNotMatch(family.api.badges(b),/loan-status/);
 console.log("OK: anonymous availability, authenticated borrower names, multiple copies, HTML escaping, refresh and return.");
})().catch(e=>{console.error(e);process.exit(1)})
