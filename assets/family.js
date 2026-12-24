"use strict";
(() => {
 const cfg=window.ROSITA_FAMILY_CONFIG||{}, enabled=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url||"")&&/^sb_publishable_/.test(cfg.publishableKey||"");
 const $=s=>document.querySelector(s), icon=window.rositaIcon;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const sessionKey="rosita-family-session-v1";
 let ctx,session=null,member=null,members=[],loans=[],reading=[],copies=[],busy=false,refreshing=null,notice="",remember=false,initialized=false;
 const stateLabels={reading:"Leyendo",read:"Leído"};
 const ready=()=>!!member;
 const notify=(message)=>{notice=message;const el=$("#family-notice");if(el)el.textContent=message;ctx?.toast?.(message)};
 function storeSession(value){
   session=value;try{
    sessionStorage.removeItem(sessionKey);localStorage.removeItem(sessionKey);
    if(value)(remember?localStorage:sessionStorage).setItem(sessionKey,JSON.stringify(value));
   }catch{}
 }
 function reset(){storeSession(null);member=null;members=[];loans=[];reading=[];copies=[]}
 async function request(path,method="GET",body,token,extra={}){
   const headers={apikey:cfg.publishableKey,Accept:"application/json",...extra};
   if(body!==undefined)headers["Content-Type"]="application/json";
   if(token)headers.Authorization="Bearer "+token;
   const r=await fetch(cfg.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
   const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
   if(!r.ok){const err=new Error("No se pudo completar la solicitud.");err.status=r.status;err.code=data?.code;throw err}
   return data;
 }
 function normalizeSession(data){if(!data?.access_token||!data?.refresh_token||!data?.user?.id)throw Error("Sesión no válida");return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(data.expires_in||3600),user_id:data.user.id}}
 async function getToken(){
   if(!session)throw Error("Iniciá sesión.");
   if(session.expires_at>Date.now()/1000+60)return session.access_token;
   if(!refreshing)refreshing=(async()=>{try{const data=await request("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:session.refresh_token});storeSession(normalizeSession(data));return session.access_token}catch(e){reset();throw e}finally{refreshing=null}})();
   return refreshing;
 }
 async function db(table,params={},method="GET",body,prefer){
   const query=new URLSearchParams(params);const token=await getToken();
   return request("/rest/v1/"+table+(query.size?"?"+query.toString():""),method,body,token,prefer?{Prefer:prefer}:{});
 }
 async function load(){
   if(!session)return;
   const who=await db("rosita_members",{select:"id,display_name",id:"eq."+session.user_id});
   if(!Array.isArray(who)||!who.length){reset();throw Error("Tu cuenta todavía no está habilitada por el administrador familiar.")}
   member=who[0];
   [members,loans,reading,copies]=await Promise.all([
    db("rosita_members",{select:"id,display_name"}),
    db("rosita_loans",{select:"id,record_id,copy_no,borrower,borrowed_at,returned_at",order:"borrowed_at.desc",limit:1000}),
    db("rosita_reading",{select:"book_id,state"}),
    db("rosita_copies",{select:"book_id,record_id,copy_no",limit:1000})
   ]);
 }
 const getName=id=>members.find(m=>m.id===id)?.display_name||"Familiar";
 const recordById=id=>ctx?.records.find(r=>r.id===id);
 const bookById=id=>ctx?.books.find(b=>b.id===id);
 const copyBook=c=>copies.find(x=>x.record_id===c.record_id&&x.copy_no===c.copy_no)?.book_id;
 const activeFor=b=>loans.filter(l=>!l.returned_at&&copyBook(l)===b.id);
 const readState=b=>reading.find(r=>r.book_id===b.id)?.state;
 function locationText(recordId){const r=recordById(recordId);return r?ctx.locationText(r):"Ubicación pendiente"}
 function date(s){try{return new Date(s).toLocaleDateString("es-AR",{day:"numeric",month:"short",year:"numeric"})}catch{return ""}}
 function badges(b){if(!ready())return "";const active=activeFor(b),state=readState(b);return (state?'<span class="family-status read-status">'+icon(state==="read"?"check":"bookmark")+stateLabels[state]+'</span>':"")+(active.length?'<span class="family-status loan-status">'+icon("bag")+'Prestado'+(active.length>1?" ("+active.length+")":"")+'</span>':"")}
 function detail(b){
   if(!ready())return "";
   const active=activeFor(b),state=readState(b);
   const available=copies.filter(c=>c.book_id===b.id&&!active.some(l=>l.record_id===c.record_id&&l.copy_no===c.copy_no));
   const activeMarkup=active.map(l=>'<div class="family-loan-info"><div><strong>Lo tiene '+esc(getName(l.borrower))+'</strong><p>'+esc(locationText(l.record_id))+' · Desde '+esc(date(l.borrowed_at))+'</p></div>'+(l.borrower===member.id?'<button type="button" class="secondary-btn" data-family-action="return" data-loan="'+l.id+'">Devolver</button>':"")+'</div>').join("");
   const loanForm=available.length?'<form class="family-loan-form" data-family-form="loan"><input type="hidden" name="book_id" value="'+esc(b.id)+'"><label>Ejemplar<select name="copy">'+available.map(c=>'<option value="'+esc(c.record_id+":"+c.copy_no)+'">'+esc(locationText(c.record_id)+(copies.filter(x=>x.record_id===c.record_id).length>1?" · Ejemplar "+c.copy_no:""))+'</option>').join("")+'</select></label><button class="primary-btn" type="submit">'+icon("bag")+'Registrar que lo tengo</button></form>':(active.length?'<p class="family-help">No hay otro ejemplar individualizado sin préstamo registrado.</p>':'<p class="family-help">No se individualizó un ejemplar para registrar préstamos.</p>');
   return '<section class="family-detail"><h3>Mi lectura</h3><div class="reading-options">'+[["","Sin marcar"],["reading","Leyendo"],["read","Leído"]].map(([v,label])=>'<button type="button" class="secondary-btn" data-family-action="reading" data-book="'+esc(b.id)+'" data-state="'+v+'" aria-pressed="'+((state||"")===v)+'">'+icon(v==="read"?"check":v==="reading"?"bookmark":"book")+label+'</button>').join("")+'</div><h3>Préstamos familiares</h3>'+activeMarkup+loanForm+'<p class="family-help">Solo los familiares autorizados ven los préstamos. Tu historial de lectura es personal.</p></section>';
 }
 function loginMarkup(){return '<div class="family-auth"><h2>Ingresá a tu cuenta</h2><p>El catálogo es público; los préstamos y el historial se guardan en forma privada.</p><form data-family-form="login"><label>Correo electrónico<input name="email" type="email" autocomplete="username" required></label><label>Contraseña<input name="password" type="password" autocomplete="current-password" required></label><label class="checkbox-label"><input name="remember" type="checkbox"> Mantener sesión en este dispositivo</label><button class="primary-btn" type="submit">Ingresar</button></form><p class="family-help">Si todavía no tenés una cuenta, pedile al administrador familiar que te dé acceso.</p></div>'}
 function render(){
   if(!enabled||!ctx)return;
   const container=$("#family-content");if(!container)return;
   if(!ready()){container.innerHTML=session?'<p class="notice">Comprobando tu acceso…</p>':loginMarkup();return}
   const active=loans.filter(l=>!l.returned_at);
   const rows=active.map(l=>{const b=bookById(copyBook(l)),r=recordById(l.record_id);return '<div class="family-row"><div><button class="book-title" data-action="detail" data-id="'+esc(b?.id||"")+'">'+esc(b?.title||r?.title||"Ejemplar")+'</button><p>Lo tiene <strong>'+esc(getName(l.borrower))+'</strong> · '+esc(date(l.borrowed_at))+'</p><p>'+esc(locationText(l.record_id))+'</p></div>'+(l.borrower===member.id?'<button class="secondary-btn" data-family-action="return" data-loan="'+l.id+'">Devolver</button>':"")+'</div>'}).join("");
   const reads=reading.map(r=>({b:bookById(r.book_id),state:r.state})).filter(r=>r.b).sort((a,b)=>a.b.title.localeCompare(b.b.title,"es"));
   const readRows=reads.map(({b,state})=>'<div class="family-row"><div><button class="book-title" data-action="detail" data-id="'+esc(b.id)+'">'+esc(b.title)+'</button><p>'+esc(b.author)+' · '+stateLabels[state]+'</p></div><button class="link-button" data-family-action="reading" data-state="" data-book="'+esc(b.id)+'">Quitar marca</button></div>').join("");
   container.innerHTML='<div class="family-header"><div><h2>Hola, '+esc(member.display_name)+'</h2><p>Tu registro de lectura y los préstamos de la familia.</p></div><div class="family-buttons"><button class="secondary-btn" data-family-action="refresh">Actualizar</button><button class="secondary-btn" data-family-action="logout">Cerrar sesión</button></div></div><div class="family-stats"><div><strong>'+active.length+'</strong><span>Préstamos activos</span></div><div><strong>'+reads.filter(x=>x.state==="read").length+'</strong><span>Libros que leí</span></div><div><strong>'+reads.filter(x=>x.state==="reading").length+'</strong><span>Leyendo</span></div></div><section class="family-panel"><h2>Libros prestados</h2>'+(rows||'<p class="family-help">No hay préstamos activos registrados.</p>')+'</section><section class="family-panel"><h2>Mis lecturas</h2>'+(readRows||'<p class="family-help">Abrí la ficha de cualquier libro para marcarlo como leído o leyendo.</p>')+'<a href="#catalogo" class="primary-btn">Explorar catálogo</a></section><details class="account-options"><summary>Cambiar contraseña</summary><form data-family-form="password"><label>Nueva contraseña (mínimo 10 caracteres)<input name="password" type="password" autocomplete="new-password" minlength="10" required></label><button type="submit" class="secondary-btn">Actualizar contraseña</button></form></details>';
 }
 function sync(){render();ctx?.onChange?.()}
 async function run(action,form){
   if(busy)return;busy=true;const submit=form?.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
   try{await action();notice="";sync()}
   catch(e){if(e.status===401){reset();sync();notify("Tu sesión venció. Volvé a ingresar.")}else if(e.status===409||e.code==="23505"){await load().catch(()=>{});sync();notify("Ese ejemplar ya fue registrado como prestado. Elegí otro.")}else{notify(e.message==="Tu cuenta todavía no está habilitada por el administrador familiar."?e.message:"No pudimos guardar el cambio. Revisá la conexión o volvé a ingresar."); if(!session)sync()}}
   finally{busy=false;if(submit)submit.disabled=false}
 }
 document.addEventListener("submit",e=>{
   const form=e.target.closest("[data-family-form]");if(!form||!enabled)return;e.preventDefault();const data=new FormData(form),type=form.dataset.familyForm;
   if(type==="login")run(async()=>{remember=data.get("remember")==="on";const email=String(data.get("email")||"").trim(),password=String(data.get("password")||"");let result;try{result=await request("/auth/v1/token?grant_type=password","POST",{email,password})}catch(err){throw Error("No se pudo iniciar sesión.")}storeSession(normalizeSession(result));await load();form.reset()},form);
   if(type==="loan"&&ready())run(async()=>{const [record_id,copyNumber]=String(data.get("copy")).split(":");const copy_no=Number(copyNumber);if(!copies.some(c=>c.record_id===record_id&&c.copy_no===copy_no))throw Error("Ejemplar inválido");await db("rosita_loans",{},"POST",{record_id,copy_no,borrower:member.id},"return=minimal");await load();notify("Préstamo registrado")},form);
   if(type==="password"&&ready())run(async()=>{await request("/auth/v1/user","PUT",{password:String(data.get("password"))},await getToken());form.reset();notify("Contraseña actualizada")},form);
 });
 document.addEventListener("click",e=>{
   const btn=e.target.closest("[data-family-action]");if(!btn||!enabled)return;const act=btn.dataset.familyAction;
   if(act==="logout")run(async()=>{try{await request("/auth/v1/logout","POST",undefined,await getToken())}catch{}finally{reset()}});
   if(act==="refresh"&&ready())run(load);
   if(act==="reading"&&ready())run(async()=>{const id=btn.dataset.book,state=btn.dataset.state;if(!bookById(id))return;
     const params={user_id:"eq."+member.id,book_id:"eq."+id},existing=reading.some(r=>r.book_id===id);
     if(!state){await db("rosita_reading",params,"DELETE",undefined,"return=minimal")}
     else if(existing){await db("rosita_reading",params,"PATCH",{state,updated_at:new Date().toISOString()},"return=minimal")}
     else await db("rosita_reading",{},"POST",{user_id:member.id,book_id:id,state},"return=minimal");
     await load();notify("Lectura actualizada")
   });
   if(act==="return"&&ready())run(async()=>{const l=loans.find(x=>String(x.id)===btn.dataset.loan&&x.borrower===member.id&&!x.returned_at);if(!l)return;await db("rosita_loans",{id:"eq."+l.id,returned_at:"is.null"},"PATCH",{returned_at:new Date().toISOString()},"return=representation").then(rows=>{if(!rows?.length)throw Error("El préstamo cambió")});await load();notify("Devolución registrada")});
 });
 window.addEventListener("focus",()=>{if(ready()&&!busy)run(load)});
 async function init(context){ctx=context;if(!enabled||initialized)return;initialized=true;$("#family-nav").hidden=false;try{
  const persistent=localStorage.getItem(sessionKey);remember=!!persistent;session=JSON.parse(persistent||sessionStorage.getItem(sessionKey)||"null");
  if(session){await load();sync()}else render();
 }catch(e){reset();sync();notify("Iniciá sesión para acceder al registro familiar.")}}
 window.rositaFamily={enabled,init,render,detail,badges,ready};
})();
