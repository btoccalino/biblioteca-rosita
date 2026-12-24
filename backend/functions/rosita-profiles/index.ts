// The only public API is this validated handler. The database RPCs are service-role only.
import { createClient } from "npm:@supabase/supabase-js@2.58.0";

const url = Deno.env.get("SUPABASE_URL")!;
const serviceKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
const anonKey = Deno.env.get("SUPABASE_ANON_KEY")!;
const opts = { auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false } };
const admin = createClient(url, serviceKey, opts);
// Only origins that serve the library. Never reflect an arbitrary Origin.
const allowedOrigins = new Set([
  "https://loslibrosderosita.com.ar",
  "https://www.loslibrosderosita.com.ar",
  "https://btoccalino.github.io",
]);
const validUuid = (v: unknown) => typeof v === "string" && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
const isPin = (v: unknown): v is string => typeof v === "string" && /^\d{4}$/.test(v);
function acceptablePin(pin: string) {return !/^(\d)\1{3}$/.test(pin) && !["1234","4321","0123","2345","3456","4567","5678","6789","9876","8765","7654","6543","5432","3210","1212","1122","2580","2468","1357"].includes(pin);}
const rpc = async (name: string, args: Record<string, unknown>={}) => {
  const {data,error}=await admin.rpc(name,args);
  if(error)throw new Error("database");
  return data;
};
Deno.serve(async req=>{
 const origin=req.headers.get("origin");
 const allowed=origin!==null && allowedOrigins.has(origin);
 // Request-local headers avoid leaking one origin into concurrent requests.
 const cors: Record<string,string> = { "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info", "Access-Control-Allow-Methods": "POST, OPTIONS", "Cache-Control": "no-store", "Vary": "Origin" };
 if(allowed)cors["Access-Control-Allow-Origin"]=origin!;
 const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body), {status, headers: {...cors,"Content-Type":"application/json; charset=utf-8"}});
 const status = (code: string, http = 400) => respond({ok:false,code},http);
 if(origin!==null&&!allowed)return status("origin",403);
 if(req.method==="OPTIONS")return new Response(null,{status:204,headers:cors});
 if(req.method!=="POST")return status("method",405);
 function sessionResult(session: any, user: any) {
  if(!session || !user) return status("session",503);
  return respond({ok:true,access_token:session.access_token,refresh_token:session.refresh_token,expires_at:session.expires_at,user:{id:user.id}});
 }
 async function loginFor(id:string) {
  const {data: account,error: lookupError}=await admin.auth.admin.getUserById(id);
  if(lookupError||!account.user?.email)return status("session",503);
  const {data:link,error:linkError}=await admin.auth.admin.generateLink({type:"magiclink",email:account.user.email});
  if(linkError||!link.properties?.hashed_token)return status("session",503);
  // Generate the token on the server; no email is sent or exposed in the UI.
  const client=createClient(url,anonKey,opts);
  const {data,error}=await client.auth.verifyOtp({token_hash:link.properties.hashed_token,type:"email"});
  if(error||data.user?.id!==id)return status("session",503);
  return sessionResult(data.session,data.user);
 }
 try {
  if(Number(req.headers.get("content-length")||0)>4096)return status("invalid",413);
  const raw=await req.text();
  if(raw.length>4096)return status("invalid",413);
  const b=JSON.parse(raw);
  if(!b||typeof b!=="object")return status("invalid");
  if(b.action==="availability")return respond({ok:true,books:await rpc("rosita_public_availability")});
  if(b.action==="directory")return respond({ok:true,profiles:await rpc("rosita_profile_directory")});
  if(b.action==="login"){
   if(!validUuid(b.id)||!isPin(b.pin))return status("invalid");
   const verified=await rpc("rosita_verify_pin",{p_user:b.id,p_pin:b.pin});
   if(verified!=="ok")return status(verified,verified==="locked"?429:401);
   return await loginFor(b.id);
  }
  if(b.action==="enroll"){
   if(!isPin(b.pin)||!acceptablePin(b.pin))return status("weak");
   const token=req.headers.get("authorization")?.replace(/^Bearer /i,"");
   if(!token)return status("denied",401);
   const {data,error}=await admin.auth.getUser(token);
   if(error||!data.user)return status("denied",401);
   const result=await rpc("rosita_enroll_pin",{p_user:data.user.id,p_pin:b.pin});
   return result==="ok"?respond({ok:true}):status(result,result==="denied"?403:400);
  }
  if(b.action==="register"){
   if(typeof b.name!=="string"||!isPin(b.pin)||!acceptablePin(b.pin)||b.consent!==true)return status("invalid");
   const name=b.name.trim().replace(/\s+/g," ");
   if(name.length<2||name.length>35||!/^[\p{L}\p{M}\p{N} ._'’\-]+$/u.test(name))return status("invalid");
   const permit=await rpc("rosita_signup_admit",{p_name:name});
   if(permit!=="ok")return status(permit,permit==="quota"?429:409);
   const email=crypto.randomUUID()+"@profiles.rosita.example.com";
   const password=Array.from(crypto.getRandomValues(new Uint8Array(24)), n=>n.toString(16).padStart(2,"0")).join("")+"aA7!";
   const {data:newAccount,error}=await admin.auth.admin.createUser({email,password,email_confirm:true});
   if(error||!newAccount.user)return status("unavailable",503);
   let result;
   try{result=await rpc("rosita_register_profile",{p_user:newAccount.user.id,p_name:name,p_pin:b.pin});}
   catch(e){ // Never delete an account that may have committed its member record.
    return status("unavailable",503);
   }
   if(result!=="ok"){await admin.auth.admin.deleteUser(newAccount.user.id);return status(result,409);}
   const client=createClient(url,anonKey,opts);
   const {data:login,error:loginError}=await client.auth.signInWithPassword({email,password});
   if(loginError)return status("created",503);
   return sessionResult(login.session,login.user);
  }
  return status("invalid");
 } catch(_){return status("unavailable",503);}
});
