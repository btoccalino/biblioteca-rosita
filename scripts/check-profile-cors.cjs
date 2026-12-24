const assert = require("node:assert/strict");
const fs = require("node:fs");
const path = require("node:path");
const vm = require("node:vm");
const {stripTypeScriptTypes} = require("node:module");
const source=fs.readFileSync(path.join(__dirname,"../backend/functions/rosita-profiles/index.ts"),"utf8").replace(/^import .*;\n/m,"");
let handler, calls=[];
const fakeClient = {rpc:async(name)=>{calls.push(name);return {data:[],error:null}}};
vm.runInNewContext(stripTypeScriptTypes(source), {Deno:{env:{get:()=>"stub"},serve:fn=>{handler=fn}},createClient:()=>fakeClient,Response,Request,Set});
(async()=>{
 const allowed=["https://loslibrosderosita.com.ar","https://www.loslibrosderosita.com.ar","https://btoccalino.github.io"];
 const invoke=(origin,method,body)=>handler(new Request("https://example.test/",{method,headers:origin?{Origin:origin}:{},...(body?{body:JSON.stringify(body)}:{})}));
 for(const origin of allowed){
  const pre=await invoke(origin,"OPTIONS");
  assert.equal(pre.status,204);assert.equal(pre.headers.get("Access-Control-Allow-Origin"),origin);
  assert.match(pre.headers.get("Vary"),/Origin/i);
  const r=await invoke(origin,"POST",{action:"directory"});
  assert.equal(r.status,200);assert.equal(r.headers.get("Access-Control-Allow-Origin"),origin);assert.equal((await r.json()).ok,true);
  const av=await invoke(origin,"POST",{action:"availability"});
  assert.equal(av.status,200);assert.equal(av.headers.get("Access-Control-Allow-Origin"),origin);
  const err=await invoke(origin,"POST",{action:"login"});assert.equal(err.status,400);assert.equal(err.headers.get("Access-Control-Allow-Origin"),origin);
 }
 const before=calls.length;
 for(const origin of ["http://loslibrosderosita.com.ar","https://loslibrosderosita.com.ar.example.test","null"]){
  for(const method of ["OPTIONS","POST"]){
   const res=await invoke(origin,method,method==="POST"?{action:"directory"}:undefined);
   assert.equal(res.status,403);assert.equal(res.headers.has("Access-Control-Allow-Origin"),false);
  }
 }
 assert.equal(calls.length,before);
 const responses=await Promise.all(allowed.map(origin=>invoke(origin,"POST",{action:"directory"})));
 for(let i=0;i<allowed.length;i++)assert.equal(responses[i].headers.get("Access-Control-Allow-Origin"),allowed[i]);
 console.log("OK: allowed HTTPS origins, preflight, directory, availability, error responses and denied foreign origins; concurrent requests isolated.");
})().catch(e=>{console.error(e);process.exit(1)});
