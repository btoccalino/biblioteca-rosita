"use strict";
(() => {
 const cfg=window.ROSITA_FAMILY_CONFIG||{}, enabled=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(cfg.url||"")&&/^sb_publishable_/.test(cfg.publishableKey||"");
 const $=s=>document.querySelector(s), icon=window.rositaIcon;
 const esc=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
 const sessionKey="rosita-family-session-v1";
 let ctx,session=null,member=null,members=[],loans=[],reading=[],copies=[],favorites=[],genres=[],lists=[],items=[],ratings=[],ratingsReady=false,personalReady=false,busy=false,refreshing=null,remember=false,initialized=false,tab="discover",listId="",libraryGenre="",libraryFilter="all";
 const stateLabels={reading:"Leyendo",read:"Leído"};
 let publicLoans=new Map(),availabilityState="loading",availabilityBusy=false,loanRevision=0;
 async function refreshAvailability(){
   if(!enabled||availabilityBusy||busy)return;
   availabilityBusy=true;const before=JSON.stringify([...publicLoans]),oldState=availabilityState,who=member?.id,revision=loanRevision;
   let namedChanged=false;
   try{const data=await profileApi("availability");if(!Array.isArray(data?.books))throw Error("Invalid data");publicLoans=new Map(data.books.map(b=>[b.book_id,{total:Number(b.total),lent:Number(b.lent)}]));availabilityState="ready"}catch{availabilityState="unavailable"}
   try{
     // Use the already authorized family tables. The public API stays anonymous.
     if(who&&member?.id===who&&!busy){
       const [nextMembers,nextActive,nextCopies]=await Promise.all([all("rosita_members",{select:"id,display_name",order:"id"}),all("rosita_loans",{select:"id,record_id,copy_no,borrower,borrowed_at,returned_at",returned_at:"is.null",order:"id.desc"}),all("rosita_copies",{select:"record_id,copy_no,book_id",order:"record_id,copy_no"})]);
       if(member?.id===who&&!busy&&loanRevision===revision){
         namedChanged=JSON.stringify([members,loans.filter(l=>!l.returned_at),copies])!==JSON.stringify([nextMembers,nextActive,nextCopies]);
         members=nextMembers;copies=nextCopies;loans=loans.filter(l=>l.returned_at).concat(nextActive);
       }
     }
   }catch{ /* Retain last authorized state when the network is unavailable. */ }
   finally{availabilityBusy=false;if(namedChanged||before!==JSON.stringify([...publicLoans])||oldState!==availabilityState){if(namedChanged&&tab==="loans"&&!$("#page-familia")?.hidden)render();ctx?.onAvailability?.()}}
 }
 const publicStatus=b=>publicLoans.get(b.id);
 const availability=b=>{const p=publicStatus(b);return p&&p.lent>=p.total?"lent":p&&p.lent>0?"partial":availabilityState==="ready"?"available":"unknown"};
 function loanBadge(label){return '<span class="family-status loan-status">'+icon("bag")+'<span>'+esc(label)+'</span></span>'}
 function publicBadge(b){const status=availability(b);return status==="lent"||status==="partial"?loanBadge(status==="lent"?"Prestado":"Hay ejemplares prestados"):""}
 function namedLoanBadge(b){
   const active=activeFor(b);if(!active.length)return copies.some(c=>c.book_id===b.id)?"":publicBadge(b);
   const allLent=availableFor(b).length===0,labels=[...new Set(active.map(l=>l.borrower===member.id?"vos":getName(l.borrower)))];
   if(labels.length===1&&labels[0]==="vos")return loanBadge(allLent?"Lo tenés vos":"Tenés un ejemplar");
   const names=new Intl.ListFormat("es-AR",{style:"long",type:"conjunction"}).format(labels);
   return loanBadge((allLent?"Prestado a ":"Ejemplar"+(active.length>1?"es prestados a ":" prestado a "))+names);
 }
 let profiles=null,profileMode="choose",selectedProfile=null,profileError="",profilesLoading=false;
 const profileMessages={wrong:"Ese PIN no es correcto. Volvé a intentarlo.",locked:"Por seguridad, este perfil quedó bloqueado durante 24 horas. Si necesitás ayuda, contactá a Benja.",weak:"Elegí cuatro números que no sean repetidos ni una secuencia fácil de adivinar.",taken:"Ya hay un perfil con ese nombre. Usá el que aparece en la lista o elegí otro.",quota:"Por hoy se alcanzó el límite de perfiles nuevos. Volvé a intentar mañana.",created:"Tu perfil fue creado. Elegí tu nombre e ingresá con tu PIN.",denied:"No pudimos verificar tu cuenta. Volvé a ingresar.",unavailable:"No pudimos conectar. Probá nuevamente en un momento.",session:"No pudimos iniciar la sesión. Probá nuevamente en un momento.",invalid:"Revisá el nombre y elegí un PIN de cuatro números no fáciles de adivinar."};
 async function profileApi(action,body={},token){return request("/functions/v1/rosita-profiles","POST",{action,...body},token)}
 async function fetchProfiles(){if(profilesLoading)return;profilesLoading=true;try{const data=await profileApi("directory");profiles=Array.isArray(data?.profiles)?data.profiles:[];profileError=""}catch{profileError="No pudimos cargar los perfiles. Probá nuevamente.";profiles=null}finally{profilesLoading=false;render()}}
 function currentProfile(){return profiles?.find(p=>p.id===member?.id)}
 function pinField(label="Tu PIN",name="pin"){return '<label class="pin-label">'+esc(label)+'<input class="pin-input" name="'+name+'" type="password" inputmode="numeric" pattern="[0-9]{4}" minlength="4" maxlength="4" autocomplete="off" required aria-describedby="pin-help"></label>'}
 function newPinFields(){return pinField("Elegí tu PIN")+pinField("Repetí tu PIN","confirm_pin")+'<p id="pin-help" class="family-help">Cuatro números. Evitá fechas fáciles de adivinar y secuencias como 1234.</p>'}
 const initials=name=>String(name||"").trim().split(/\s+/).slice(0,2).map(w=>Array.from(w)[0]?.toLocaleUpperCase("es")||"").join("");
 function profileBack(){return '<button type="button" class="profile-back link-button" data-family-action="profiles-back">'+icon("left")+'Volver a los perfiles</button>'}
 function profileAvatar(p){return '<span class="profile-avatar" aria-hidden="true">'+esc(initials(p.name))+'</span>'}
 function profileCard(p){return '<button type="button" class="profile-card" data-family-action="choose-profile" data-profile="'+esc(p.id)+'">'+profileAvatar(p)+'<strong>'+esc(p.name)+'</strong>'+(p.has_pin?'':'<small>Activar PIN</small>')+'</button>'}
 function profileNotice(){return profileError?'<p class="profile-error" role="alert">'+esc(profileError)+'</p>':""}
 async function profileRun(action,form){if(busy)return;busy=true;profileError="";const submit=form?.querySelector('button[type="submit"]');if(submit)submit.disabled=true;try{const msg=await action();sync();if(msg)notify(msg)}catch(e){profileError=e.message==="Los PIN no coinciden."?e.message:profileMessages[e.code]||"No pudimos completar la acción. Probá nuevamente.";if(e.code==="created"){profileMode="choose";await fetchProfiles()}render();if(ready())notify(profileError)}finally{busy=false;if(submit)submit.disabled=false}}
 function verifySame(data){const pin=String(data.get("pin")||"");if(pin!==String(data.get("confirm_pin")||""))throw Error("Los PIN no coinciden.");return pin}
 function showProfiles(mode,profile=null){profileMode=mode;selectedProfile=profile;profileError="";render()}
 function enrollForm(){return '<form data-family-form="enroll" class="pin-form">'+newPinFields()+'<button type="submit" class="primary-btn">'+icon("check")+'Guardar mi PIN</button></form>'}

 const ready=()=>!!member;
 function notify(message){const el=$("#family-notice");if(el)el.textContent=message;ctx?.toast?.(message)}
 function storeSession(value){session=value;try{sessionStorage.removeItem(sessionKey);localStorage.removeItem(sessionKey);if(value)(remember?localStorage:sessionStorage).setItem(sessionKey,JSON.stringify(value))}catch{}}
 function reset(){loanRevision++;storeSession(null);member=null;members=[];loans=[];reading=[];copies=[];favorites=[];genres=[];lists=[];items=[];ratings=[];ratingsReady=false;personalReady=false;tab="discover";listId="";libraryGenre="";libraryFilter="all";profileMode="choose";selectedProfile=null;profileError=""}
 async function request(path,method="GET",body,token,extra={}){
   const headers={apikey:cfg.publishableKey,Accept:"application/json",...extra};if(body!==undefined)headers["Content-Type"]="application/json";if(token)headers.Authorization="Bearer "+token;
   const r=await fetch(cfg.url+path,{method,headers,body:body===undefined?undefined:JSON.stringify(body),cache:"no-store"});
   const raw=await r.text();let data=null;try{data=raw?JSON.parse(raw):null}catch{}
   if(!r.ok){const err=new Error("No se pudo completar la solicitud.");err.status=r.status;err.code=data?.code;throw err}return data;
 }
 function normalizeSession(data){if(!data?.access_token||!data?.refresh_token||!data?.user?.id)throw Error("Sesión no válida");return {access_token:data.access_token,refresh_token:data.refresh_token,expires_at:data.expires_at||Math.floor(Date.now()/1000)+(data.expires_in||3600),user_id:data.user.id}}
 async function getToken(){
   if(!session)throw Error("Iniciá sesión.");if(session.expires_at>Date.now()/1000+60)return session.access_token;
   if(!refreshing)refreshing=(async()=>{try{const data=await request("/auth/v1/token?grant_type=refresh_token","POST",{refresh_token:session.refresh_token});storeSession(normalizeSession(data));return session.access_token}catch(e){reset();throw e}finally{refreshing=null}})();return refreshing;
 }
 async function db(table,params={},method="GET",body,prefer){const query=new URLSearchParams(params);return request("/rest/v1/"+table+(query.size?"?"+query.toString():""),method,body,await getToken(),prefer?{Prefer:prefer}:{})}
 async function all(table,params){let result=[],offset=0;for(;;){const part=await db(table,{...params,limit:500,offset});if(!Array.isArray(part))throw Error("Respuesta inválida");result.push(...part);if(part.length<500)return result;offset+=part.length}}
 async function load(){
   if(!session)return;const who=await db("rosita_members",{select:"id,display_name",id:"eq."+session.user_id});
   if(!Array.isArray(who)||!who.length){reset();throw Error("Tu cuenta todavía no está habilitada por el administrador familiar.")}
   const data=await Promise.all([all("rosita_members",{select:"id,display_name",order:"id"}),all("rosita_loans",{select:"id,record_id,copy_no,borrower,borrowed_at,returned_at",order:"id.desc"}),all("rosita_reading",{select:"book_id,state",order:"book_id"}),all("rosita_copies",{select:"book_id,record_id,copy_no",order:"record_id,copy_no"})]);
   [members,loans,reading,copies]=data;member=who[0];loanRevision++;
   try{[favorites,genres,lists,items]=await Promise.all([all("rosita_favorites",{select:"book_id",order:"book_id"}),all("rosita_genres",{select:"genre",order:"genre"}),all("rosita_lists",{select:"id,name",order:"name,id"}),all("rosita_list_items",{select:"list_id,book_id",order:"list_id,book_id"})]);personalReady=true;}catch(e){personalReady=false;favorites=[];genres=[];lists=[];items=[];notify("No pudimos cargar las listas personales. Los préstamos y lecturas siguen disponibles.")}
   try{ratings=await all("rosita_ratings",{select:"book_id,stars",order:"book_id"});ratingsReady=true;}catch{ratings=[];ratingsReady=false;notify("No pudimos cargar tus valoraciones.")}
 }
 const getName=id=>members.find(m=>m.id===id)?.display_name||"Familiar", recordById=id=>ctx?.records.find(r=>r.id===id), bookById=id=>ctx?.books.find(b=>b.id===id);
 const copyBook=c=>copies.find(x=>x.record_id===c.record_id&&x.copy_no===c.copy_no)?.book_id;
 const activeFor=b=>loans.filter(l=>!l.returned_at&&copyBook(l)===b.id);
 const owned=b=>activeFor(b).some(l=>l.borrower===member?.id);
 const availableFor=b=>copies.filter(c=>c.book_id===b.id&&!loans.some(l=>!l.returned_at&&l.record_id===c.record_id&&l.copy_no===c.copy_no));
 const readState=b=>reading.find(r=>r.book_id===b.id)?.state, isFavorite=b=>favorites.some(f=>f.book_id===b.id);
 const ratingFor=b=>ratings.find(r=>r.book_id===b.id)?.stars||0;
 const optionValue=c=>c.record_id+":"+c.copy_no;
 function locationText(recordId){const r=recordById(recordId);return r?ctx.locationText(r):"Ubicación pendiente"}
 function copyText(c){return locationText(c.record_id)+(copies.filter(x=>x.record_id===c.record_id).length>1?" · Ejemplar "+c.copy_no:"")}
 function date(s){try{return new Date(s).toLocaleDateString("es-AR",{day:"numeric",month:"short",year:"numeric"})}catch{return ""}}
 function badges(b){if(!ready())return publicBadge(b);const state=readState(b);return (state?'<span class="family-status read-status">'+icon(state==="read"?"check":"bookmark")+stateLabels[state]+'</span>':"")+(ratingFor(b)?'<span class="family-status rating-status" aria-label="Tu valoración: '+ratingFor(b)+' de 5 estrellas">'+icon("star")+ratingFor(b)+'/5</span>':"")+(isFavorite(b)?'<span class="family-status fav-status" aria-label="Favorito">'+icon("heart")+'Favorito</span>':"")+namedLoanBadge(b)}
 function favoriteButton(b){if(!ready()||!personalReady)return "";const f=isFavorite(b);return '<button type="button" class="favorite-btn'+(f?' is-favorite':'')+'" data-family-action="favorite" data-book="'+esc(b.id)+'" aria-pressed="'+f+'" aria-label="'+esc((f?'Quitar de favoritos: ':'Añadir a favoritos: ')+b.title)+'" title="'+(f?'Quitar de favoritos':'Marcar favorito')+'">'+icon("heart")+'</button>'}
 const ratingLabels=["No me gustó","Me decepcionó","Estuvo bien","Me gustó mucho","Me encantó"];
 function ratingControl(b){
   if(!ratingsReady)return "";
   const value=ratingFor(b);
   return '<div class="rating-panel"><h4>¿Qué te pareció?</h4><div class="rating-stars" role="group" aria-label="Tu valoración de '+esc(b.title)+'">'+[1,2,3,4,5].map(n=>'<button type="button" class="rating-star'+(n<=value?' filled':'')+'" data-family-action="rate" data-book="'+esc(b.id)+'" data-stars="'+n+'" aria-label="'+n+(n===1?' estrella':' estrellas')+' · '+ratingLabels[n-1]+'" aria-pressed="'+(n===value)+'">'+icon("star")+'</button>').join("")+'</div><div class="rating-caption"><span>'+ (value?esc(ratingLabels[value-1])+' · '+value+'/5':'Sin valorar')+'</span>'+(value?'<button type="button" class="link-button" data-family-action="rate" data-book="'+esc(b.id)+'" data-stars="0">Quitar valoración</button>':'')+'</div></div>';
 }
 function detail(b){
   if(!enabled)return "";if(!ready())return '<div class="detail-account-note"><a href="#familia" data-action="family-login">Ingresá a tu biblioteca</a> para '+(availability(b)==="lent"||availability(b)==="partial"?"ver quién tiene el ejemplar, ":"")+'valorar este libro o registrar un préstamo.</div>';
   const active=activeFor(b),state=readState(b),avail=availableFor(b);
   const activeMarkup=active.map(l=>'<div class="family-loan-info"><div><strong>'+(l.borrower===member.id?"Lo tenés vos":"Lo tiene "+esc(getName(l.borrower)))+'</strong><p>'+esc(copyText(l))+' · Registrado el '+esc(date(l.borrowed_at))+'</p></div>'+(l.borrower===member.id?'<button type="button" class="secondary-btn" data-family-action="return" data-loan="'+l.id+'">Devolver</button>':"")+'</div>').join("");
   const loanForm=avail.length?'<form class="family-loan-form" data-family-form="loan"><input type="hidden" name="book_id" value="'+esc(b.id)+'"><label>Ejemplar<select name="copy">'+avail.map(c=>'<option value="'+esc(optionValue(c))+'">'+esc(copyText(c))+'</option>').join("")+'</select></label><button class="primary-btn" type="submit">'+icon("bag")+'Registrar préstamo</button></form>':(active.length?'<p class="family-help">No hay otro ejemplar disponible.</p>':'<p class="family-help">El catálogo no individualiza este ejemplar; no se puede prestar todavía.</p>');
   const listChoices=lists.map(l=>'<option value="'+esc(l.id)+'" '+(items.some(i=>i.list_id===l.id&&i.book_id===b.id)?'disabled':'')+'>'+esc(l.name)+(items.some(i=>i.list_id===l.id&&i.book_id===b.id)?' (ya guardado)':'')+'</option>').join("");
   const personal=personalReady?'<div class="reading-options"><button type="button" class="secondary-btn" aria-pressed="'+isFavorite(b)+'" data-family-action="favorite" data-book="'+esc(b.id)+'">'+icon("heart")+(isFavorite(b)?"Favorito":"Marcar favorito")+'</button></div><form class="personal-form" data-family-form="add-list"><input type="hidden" name="book" value="'+esc(b.id)+'"><label>Guardar en una lista<select name="list" required><option value="">Elegí una lista</option>'+listChoices+'<option value="__genre">Lista de '+esc(b.genre)+'</option><option value="__new">Crear una lista nueva</option></select></label><label class="new-list-name" hidden>Nombre de la lista<input name="name" maxlength="80" placeholder="Ej. Clásicos pendientes"></label><button class="secondary-btn" type="submit">Guardar</button></form>':"";
   const loanSection='<section class="family-detail loan-detail"><h3>'+icon("bag")+' Préstamo</h3>'+activeMarkup+loanForm+'</section>';
   return '<section class="family-detail"><h3>'+icon("bookmark")+' Mi lectura</h3><div class="reading-options">'+[["","Sin marcar"],["reading","Leyendo"],["read","Leído"]].map(([v,label])=>'<button type="button" class="secondary-btn" data-family-action="reading" data-book="'+esc(b.id)+'" data-state="'+v+'" aria-pressed="'+((state||"")===v)+'">'+icon(v==="read"?"check":v==="reading"?"bookmark":"book")+label+'</button>').join("")+'</div>'+ratingControl(b)+personal+'</section>'+loanSection;
 }
 function batch(picks){
   if(!enabled||!picks.length)return "";
   if(!ready())return '<section class="batch-panel"><h3>¿Te vas a llevar estos libros?</h3><p>Iniciá sesión para registrar los libros que te preste Rosita.</p><a class="primary-btn" href="#familia">Ingresar y registrar préstamos</a></section>';
   const eligible=picks.filter(p=>!owned(p.book)&&availableFor(p.book).length),blocked=picks.length-eligible.length;
   if(!eligible.length)return '<section class="batch-panel"><h3>No hay ejemplares disponibles para registrar</h3><p>Puede que ya los tengas prestados o que estén en manos de otra persona.</p><a href="#familia">Ver mis préstamos</a></section>';
   // Prefer the exact catalog location selected; all choices remain explicit.
   return '<details class="batch-panel"><summary>'+icon("bag")+' Registrar préstamos ('+eligible.length+' disponibles)</summary><p>Marcá únicamente los libros que te llevás. Al confirmarlos, salen de Para pedir y aparecen en Tus préstamos.</p>'+(blocked?'<p class="family-help">'+blocked+' de tu lista no están disponibles o ya los tenés. No se incluirán.</p>':'')+'<form data-family-form="batch" class="batch-form">'+eligible.map(p=>'<div class="batch-row"><label class="checkbox-label"><input type="checkbox" name="take" value="'+esc(p.book.id)+'" '+(eligible.some(x=>x.done)?(p.done?'checked':''):'checked')+'><span><strong>'+esc(p.book.title)+'</strong><small>'+esc(p.book.author)+'</small></span></label><label class="batch-copy">Ejemplar <select name="copy-'+esc(p.book.id)+'">'+availableFor(p.book).slice().sort((a,b)=>(b.record_id===p.record.id)-(a.record_id===p.record.id)).map(c=>'<option value="'+esc(optionValue(c))+'">'+esc(copyText(c))+'</option>').join("")+'</select></label></div>').join("")+'<button class="primary-btn" type="submit">'+icon("check")+'Confirmar préstamos seleccionados</button></form></details>';
 }
 function loginMarkup(){
  const intro='<p class="family-help">Tus lecturas, favoritos, valoraciones y listas son privados. El nombre del perfil es visible y los préstamos activos se comparten con quienes creen una cuenta.</p>';
  if(profileMode==="pin"&&selectedProfile)return '<div class="profile-entry">'+profileBack()+'<div class="profile-heading">'+profileAvatar(selectedProfile)+'<h2>Hola, '+esc(selectedProfile.name)+'</h2><p>Ingresá tu PIN para entrar a tu biblioteca.</p></div>'+profileNotice()+'<form data-family-form="pin-login" class="pin-form">'+pinField()+'<p id="pin-help" class="family-help">Son cuatro números.</p><label class="checkbox-label"><input name="remember" type="checkbox"> Recordarme en este dispositivo</label><button class="primary-btn" type="submit">Entrar '+icon("right")+'</button></form><small class="family-help">Si olvidaste tu PIN, pedile ayuda a Benja.</small></div>';
  if(profileMode==="legacy")return '<div class="profile-entry">'+profileBack()+'<h2>Activá tu PIN'+(selectedProfile?", "+esc(selectedProfile.name):"")+'</h2><p>Ingresá una última vez con tu acceso anterior. Conservaremos todos tus préstamos, lecturas y favoritos.</p>'+profileNotice()+'<form data-family-form="legacy-login" class="pin-form"><label>Correo electrónico<input name="email" type="email" autocomplete="username" required></label><label>Contraseña anterior<input name="password" type="password" autocomplete="current-password" required></label><button class="primary-btn" type="submit">Continuar</button></form></div>';
  if(profileMode==="register")return '<div class="profile-entry">'+profileBack()+'<h2>Tu propio rincón.</h2><p>Elegí cómo querés aparecer en la biblioteca y creá tu PIN.</p>'+profileNotice()+'<form data-family-form="profile-register" class="pin-form"><label>Nombre o apodo<input name="name" maxlength="35" minlength="2" autocomplete="nickname" required placeholder="Ej. Ana"></label>'+newPinFields()+'<label class="checkbox-label profile-consent"><input name="consent" type="checkbox" required><span>Entiendo que mi nombre o apodo será visible para cualquiera y que los préstamos activos son compartidos entre perfiles.</span></label><button class="primary-btn" type="submit">Crear mi perfil '+icon("right")+'</button></form></div>';
  return '<section class="profile-chooser"><div class="profile-heading"><h2>¿Quién está leyendo?</h2><p>Elegí tu nombre para entrar.</p></div>'+profileNotice()+(profiles===null?'<p class="family-help">'+(profilesLoading?'Cargando perfiles…':'No están disponibles los perfiles por ahora.')+'</p>'+(profilesLoading?'':'<button type="button" data-family-action="reload-profiles" class="secondary-btn">Actualizar</button>'):'<div class="profile-grid">'+profiles.map(profileCard).join("")+'<button type="button" class="profile-card new-profile" data-family-action="new-profile"><span class="profile-avatar">'+icon("plus")+'</span><strong>Nuevo perfil</strong></button></div>')+'<p class="profile-footnote">'+intro.replace(/<\/?p[^>]*>/g,"")+'</p></section>';
 }
 const mini=(b,extra="",actions="")=>'<article class="mini-book"><button type="button" class="mini-cover" data-action="detail" data-id="'+esc(b.id)+'" aria-label="Ver '+esc(b.title)+'">'+ctx.cover(b)+'</button><div class="mini-copy"><button class="book-title" data-action="detail" data-id="'+esc(b.id)+'">'+esc(b.title)+'</button><p>'+esc(b.author)+'</p><div class="book-meta"><span>'+esc(b.genre)+'</span>'+badges(b)+'</div>'+extra+'</div><div class="mini-actions">'+favoriteButton(b)+actions+'</div></article>';
 function discover(){
   const unavailable=ctx.books.filter(b=>!availableFor(b).length).map(b=>b.id);
   const result=window.rositaRecommendations.recommend(ctx.books,{readings:reading,favorites,ratings,genres:genres.map(g=>g.genre),owned:ctx.books.filter(owned).map(b=>b.id),unavailable},12);
   const allGenres=[...new Set(ctx.books.filter(b=>b.confidence==="Alta").map(b=>b.genre))].sort((a,b)=>a.localeCompare(b,"es"));
   return '<section class="personal-section"><div class="section-heading"><h2>'+ (result.personalized?'Elegidos para vos':'Próximas lecturas')+'</h2><span>'+result.items.length+' sugerencias</span></div><p class="family-help">'+(result.personalized?'Según tus estrellas, tus favoritos y tus géneros.':'Valorá los libros que ya leíste para recibir sugerencias a tu gusto.')+'</p><div class="recommendation-grid">'+(result.items.length?result.items.map(({book:b,reason})=>mini(b,'<p class="recommend-reason">'+esc(reason)+'</p>',ctx.addButton(b))).join(""):'<p class="family-help">Todavía no encontramos nuevas lecturas para tus gustos. Probá explorar otro género.</p>')+'</div></section>'+(personalReady?'<section class="personal-section" id="taste-section"><h2>Mis géneros favoritos</h2><p class="family-help">Seleccioná uno o más. Podés cambiarlos cuando quieras.</p><div class="taste-grid">'+allGenres.map(g=>'<button class="secondary-btn" type="button" data-family-action="genre" data-genre="'+esc(g)+'" aria-pressed="'+genres.some(x=>x.genre===g)+'">'+esc(g)+'</button>').join("")+'</div></section>':'');
 }
 function library(){
   const selected=lists.find(l=>l.id===listId);if(listId&&!selected)listId="";
   const source=selected?items.filter(i=>i.list_id===selected.id).map(i=>bookById(i.book_id)):libraryFilter==="favorites"?favorites.map(f=>bookById(f.book_id)):libraryFilter==="rated"?ratings.map(r=>bookById(r.book_id)):libraryFilter==="reading"||libraryFilter==="read"?reading.filter(r=>r.state===libraryFilter).map(r=>bookById(r.book_id)):[...new Set([...reading.map(r=>r.book_id),...favorites.map(f=>f.book_id),...ratings.map(r=>r.book_id)])].map(bookById);
   const valid=source.filter(Boolean), results=valid.filter(b=>!libraryGenre||b.genre===libraryGenre).sort((a,b)=>a.title.localeCompare(b.title,"es"));
   const listChoices=personalReady?'<div class="list-strip"><button type="button" class="secondary-btn" data-family-action="list" data-list="" aria-pressed="'+!listId+'">Todas mis lecturas</button>'+lists.map(l=>'<button type="button" class="secondary-btn" data-family-action="list" data-list="'+esc(l.id)+'" aria-pressed="'+(l.id===listId)+'">'+esc(l.name)+' ('+items.filter(i=>i.list_id===l.id).length+')</button>').join("")+'</div><form class="personal-form" data-family-form="create-list"><label>Nueva lista<input name="name" required maxlength="80" placeholder="Ej. Historia o Cuentos cortos"></label><button class="secondary-btn" type="submit">'+icon("plus")+'Crear lista</button></form>':"";
   return '<section class="personal-section"><h2>Mis listas y lecturas</h2>'+listChoices+'<div class="collection-controls">'+(!selected?'<label>Estado<select data-family-control="filter"><option value="all">Todos</option><option value="favorites" '+(libraryFilter==="favorites"?'selected':'')+'>Favoritos</option><option value="rated" '+(libraryFilter==="rated"?'selected':'')+'>Valorados</option><option value="reading" '+(libraryFilter==="reading"?'selected':'')+'>Leyendo</option><option value="read" '+(libraryFilter==="read"?'selected':'')+'>Leídos</option></select></label>':'')+'<label>Género<select data-family-control="libraryGenre"><option value="">Todos los géneros</option>'+[...new Set(valid.map(b=>b.genre))].sort().map(g=>'<option value="'+esc(g)+'" '+(libraryGenre===g?'selected':'')+'>'+esc(g)+'</option>').join("")+'</select></label>'+(selected?'<button type="button" class="secondary-btn danger-text" data-family-action="delete-list" data-list="'+esc(selected.id)+'">Eliminar lista</button>':'')+'</div><p class="family-help">'+(selected?'Guardá libros desde cualquier ficha con «Guardar en una lista».':'Tus lecturas, valoraciones y favoritos.')+'</p><div class="collection-list">'+(results.length?results.map(b=>mini(b,"",selected?'<button type="button" class="link-button" data-family-action="remove-item" data-list="'+esc(selected.id)+'" data-book="'+esc(b.id)+'">Quitar de la lista</button>':ctx.addButton(b))).join(""):'<p class="family-help">Todavía no hay libros en esta vista.</p>')+'</div><a href="#catalogo" class="primary-btn">Buscar libros</a></section>';
 }
 function loanRow(l){const b=bookById(copyBook(l)),r=recordById(l.record_id);return '<div class="family-row"><div><button class="book-title" data-action="detail" data-id="'+esc(b?.id||"")+'">'+esc(b?.title||r?.title||"Ejemplar")+'</button><p>'+(l.borrower===member.id?"Lo tenés vos":"Lo tiene <strong>"+esc(getName(l.borrower))+"</strong>")+' · Registrado el '+esc(date(l.borrowed_at))+'</p><p>'+esc(copyText(l))+'</p></div>'+(l.borrower===member.id?'<button class="secondary-btn" data-family-action="return" data-loan="'+l.id+'">Devolver</button>':"")+'</div>'}
 function loansPage(){const active=loans.filter(l=>!l.returned_at),mine=active.filter(l=>l.borrower===member.id),others=active.filter(l=>l.borrower!==member.id);return '<section class="personal-section"><h2>Tus préstamos ('+mine.length+')</h2><p class="family-help">Estos son los ejemplares que registraste como retirados.</p>'+(mine.length?mine.map(loanRow).join(""):'<p class="family-help">No tenés libros prestados.</p>')+'<a href="#seleccion" class="primary-btn">Ir a Para pedir</a></section><section class="personal-section"><h2>Otros préstamos familiares ('+others.length+')</h2>'+(others.length?others.map(loanRow).join(""):'<p class="family-help">No hay otros préstamos activos registrados.</p>')+'</section>'}
 function render(){
   if(!enabled||!ctx)return;const container=$("#family-content");if(!container)return;
   if(!ready()){container.innerHTML=session?'<p class="notice">Comprobando tu acceso…</p>':loginMarkup();return}
   const mine=loans.filter(l=>!l.returned_at&&l.borrower===member.id);
   container.innerHTML='<div class="family-header"><div><h2>Hola, '+esc(member.display_name)+'</h2><p>Tu rincón en la biblioteca de Rosita.</p></div><button class="secondary-btn" data-family-action="logout">'+icon("switch")+'Cambiar de perfil</button></div><nav class="personal-nav" aria-label="Mi biblioteca">'+[["discover","Para vos","compass"],["library","Mis listas","bookmark"],["loans","Préstamos ("+mine.length+")","bag"],["account","Cuenta","user"]].map(([t,label,i])=>'<button type="button" data-family-action="tab" data-tab="'+t+'" aria-pressed="'+(tab===t)+'">'+icon(i)+esc(label)+'</button>').join("")+'</nav>'+((tab!=="account"&&profiles&&currentProfile()&&!currentProfile().has_pin)?'<section class="pin-upgrade"><h3>Entrá con tu nombre y PIN</h3><p>Creá tu PIN para no volver a usar el correo.</p>'+enrollForm()+'</section>':'')+'<div class="personal-body">'+(tab==="discover"?discover():tab==="library"?library():tab==="loans"?loansPage():'<section class="personal-section"><h2>Cuenta</h2><p>Tu historial de lectura, valoraciones, favoritos y listas solo son visibles para vos.</p><button type="button" class="secondary-btn" data-family-action="refresh">Actualizar datos</button><details class="account-options" '+(currentProfile()?.has_pin?'':'open')+'><summary>'+(currentProfile()?.has_pin?'Cambiar PIN':'Crear PIN')+'</summary>'+enrollForm()+'</details><p class="family-help">Si olvidás tu PIN, contactá a Benja. No tenemos recuperación automática por correo para perfiles nuevos.</p></section>')+'</div>';
 }
 function sync(){render();ctx?.onChange?.()}
 async function run(action,form){
   if(busy)return;busy=true;const submit=form?.querySelector('button[type="submit"]');if(submit)submit.disabled=true;
   try{const msg=await action();sync();if(msg)notify(msg)}
   catch(e){if(e.status===401){reset();sync();notify("Tu sesión venció. Volvé a ingresar.")}else if(e.status===409||e.code==="23505"){await load().catch(()=>{});sync();notify("No se guardó el cambio: un ejemplar o elemento ya fue registrado. Revisá la información actualizada.")}else{notify(e.message==="Tu cuenta todavía no está habilitada por el administrador familiar."||e.message==="Elegí al menos un libro."||e.message==="Elegí una lista o ingresá un nombre."?e.message:"No pudimos completar la acción. Revisá la conexión o volvé a ingresar."); if(!session)sync()}}
   finally{busy=false;if(submit)submit.disabled=false;refreshAvailability()}
 }
 const ownParams=()=>({user_id:"eq."+member.id});
 async function createList(name){name=String(name||"").trim();if(!name||name.length>80)throw Error("Elegí una lista o ingresá un nombre.");const existing=lists.find(l=>l.name.toLocaleLowerCase("es")===name.toLocaleLowerCase("es"));if(existing)return existing.id;const rows=await db("rosita_lists",{select:"id,name"},"POST",{user_id:member.id,name},"return=representation");return rows[0].id}
 function chosenCopy(id,value){const b=bookById(id),c=b&&availableFor(b).find(c=>optionValue(c)===value);if(!c)throw Error("Ejemplar inválido");return {record_id:c.record_id,copy_no:c.copy_no,borrower:member.id}}
 async function register(picks){if(!picks.length)throw Error("Elegí al menos un libro.");const rows=await db("rosita_loans",{select:"id,record_id,copy_no,borrower,borrowed_at,returned_at"},"POST",picks.map(p=>chosenCopy(p.id,p.copy)),"return=representation");if(Array.isArray(rows))loans.push(...rows);ctx.removeSelections(picks.map(p=>p.id));await load().catch(()=>{});tab="loans";return picks.length===1?"Préstamo registrado":picks.length+" préstamos registrados"}
 document.addEventListener("change",e=>{
   const el=e.target;
   if(el.name==="list"&&el.closest("[data-family-form=add-list]")){const field=el.closest("form").querySelector(".new-list-name");field.hidden=el.value!=="__new";field.querySelector("input").required=el.value==="__new"}
   const control=el.dataset?.familyControl;if(control==="filter"){libraryFilter=el.value;libraryGenre="";render()}else if(control==="libraryGenre"){libraryGenre=el.value;render()}
 });
 document.addEventListener("submit",e=>{
   const form=e.target.closest("[data-family-form]");if(!form||!enabled)return;e.preventDefault();const data=new FormData(form),type=form.dataset.familyForm;
   if(type==="pin-login")profileRun(async()=>{remember=data.get("remember")==="on";const result=await profileApi("login",{id:selectedProfile?.id,pin:String(data.get("pin")||"")});storeSession(normalizeSession(result));await load();await fetchProfiles();return "¡Hola, "+member.display_name+"!"},form);
   if(type==="profile-register")profileRun(async()=>{const pin=verifySame(data);remember=false;const result=await profileApi("register",{name:String(data.get("name")||""),pin,consent:data.get("consent")==="on"});storeSession(normalizeSession(result));await load();await fetchProfiles();return "Tu perfil está listo"},form);
   if(type==="legacy-login")profileRun(async()=>{remember=false;const result=await request("/auth/v1/token?grant_type=password","POST",{email:String(data.get("email")||"").trim(),password:String(data.get("password")||"")});if(selectedProfile&&result.user?.id!==selectedProfile.id){const err=Error("Cuenta incorrecta");err.code="denied";throw err}storeSession(normalizeSession(result));await load();await fetchProfiles();tab="account";return "Tu cuenta anterior sigue intacta. Creá tu PIN."},form);
   if(type==="enroll"&&ready())profileRun(async()=>{const pin=verifySame(data);await profileApi("enroll",{pin},await getToken());await fetchProfiles();return "PIN guardado. Ya podés entrar con tu nombre."},form);
   if(!ready())return;
   if(type==="loan")run(()=>register([{id:String(data.get("book_id")),copy:String(data.get("copy"))}]),form);
   if(type==="batch")run(async()=>{const picks=data.getAll("take").map(id=>({id:String(id),copy:String(data.get("copy-"+id))}));return register(picks)},form);
   if(type==="create-list"&&personalReady)run(async()=>{listId=await createList(data.get("name"));libraryGenre="";await load();return "Lista creada"},form);
   if(type==="add-list"&&personalReady)run(async()=>{const b=bookById(String(data.get("book")));if(!b)return;let id=String(data.get("list")||"");if(id==="__genre")id=await createList(b.genre);else if(id==="__new")id=await createList(data.get("name"));else if(!lists.some(l=>l.id===id))throw Error("Elegí una lista o ingresá un nombre.");if(!items.some(i=>i.list_id===id&&i.book_id===b.id))await db("rosita_list_items",{},"POST",{user_id:member.id,list_id:id,book_id:b.id},"return=minimal");await load();return "Libro guardado en tu lista"},form);
 });
 document.addEventListener("click",e=>{
   const btn=e.target.closest("[data-family-action]");if(!btn||!enabled)return;const act=btn.dataset.familyAction;
   if(act==="logout")run(async()=>{try{await request("/auth/v1/logout","POST",undefined,await getToken())}catch{}finally{reset()}await fetchProfiles();return "Elegí tu perfil"});
   if(act==="choose-profile"&&!ready()){const p=profiles?.find(x=>x.id===btn.dataset.profile);if(p)showProfiles(p.has_pin?"pin":"legacy",p);return}
   if(act==="profiles-back"&&!ready()){showProfiles("choose");fetchProfiles();return}
   if(act==="new-profile"&&!ready()){showProfiles("register");return}
   if(act==="reload-profiles"&&!ready()){fetchProfiles();return}
   if(!ready())return;
   if(act==="tab"){tab=btn.dataset.tab;render();return}
   if(act==="list"){listId=btn.dataset.list;libraryGenre="";libraryFilter="all";render();return}
   if(act==="refresh")run(async()=>{await load();return "Datos actualizados"});
   if(act==="rate"&&ratingsReady)run(async()=>{
     const b=bookById(btn.dataset.book),stars=Number(btn.dataset.stars);
     if(!b||!Number.isInteger(stars)||stars<0||stars>5)return;
     const previous=ratingFor(b),params={...ownParams(),book_id:"eq."+b.id};
     if(stars===0){if(previous)await db("rosita_ratings",params,"DELETE",undefined,"return=minimal")}
     else if(previous)await db("rosita_ratings",params,"PATCH",{stars,updated_at:new Date().toISOString()},"return=representation").then(rows=>{if(!rows?.length)throw Error("No se guardó la valoración")});
     else await db("rosita_ratings",{},"POST",{user_id:member.id,book_id:b.id,stars},"return=minimal");
     await load();
     return stars===0?"Valoración quitada":"Valoración guardada: "+stars+"/5";
   });
   if(act==="favorite"&&personalReady)run(async()=>{const b=bookById(btn.dataset.book);if(!b)return;const f=isFavorite(b);if(f)await db("rosita_favorites",{...ownParams(),book_id:"eq."+b.id},"DELETE",undefined,"return=minimal");else await db("rosita_favorites",{},"POST",{user_id:member.id,book_id:b.id},"return=minimal");await load();return f?"Quitado de favoritos":"Añadido a favoritos"});
   if(act==="genre"&&personalReady)run(async()=>{const g=btn.dataset.genre;if(!ctx.books.some(b=>b.genre===g))return;if(genres.some(x=>x.genre===g))await db("rosita_genres",{...ownParams(),genre:"eq."+g},"DELETE",undefined,"return=minimal");else await db("rosita_genres",{},"POST",{user_id:member.id,genre:g},"return=minimal");await load();return "Preferencias actualizadas"});
   if(act==="remove-item"&&personalReady)run(async()=>{await db("rosita_list_items",{...ownParams(),list_id:"eq."+btn.dataset.list,book_id:"eq."+btn.dataset.book},"DELETE",undefined,"return=minimal");await load();return "Libro quitado de tu lista"});
   if(act==="delete-list"&&personalReady){const l=lists.find(l=>l.id===btn.dataset.list);if(l&&window.confirm('¿Eliminar la lista "'+l.name+'"? Tus favoritos, lecturas y préstamos no cambian.'))run(async()=>{await db("rosita_lists",{...ownParams(),id:"eq."+l.id},"DELETE",undefined,"return=minimal");listId="";await load();return "Lista eliminada"})}
   if(act==="reading")run(async()=>{const id=btn.dataset.book,state=btn.dataset.state;if(!bookById(id))return;const params={...ownParams(),book_id:"eq."+id},existing=reading.some(r=>r.book_id===id);if(!state)await db("rosita_reading",params,"DELETE",undefined,"return=minimal");else if(existing)await db("rosita_reading",params,"PATCH",{state,updated_at:new Date().toISOString()},"return=minimal");else await db("rosita_reading",{},"POST",{user_id:member.id,book_id:id,state},"return=minimal");await load();return "Lectura actualizada"});
   if(act==="return")run(async()=>{const l=loans.find(x=>String(x.id)===btn.dataset.loan&&x.borrower===member.id&&!x.returned_at);if(!l)return;await db("rosita_loans",{id:"eq."+l.id,returned_at:"is.null"},"PATCH",{returned_at:new Date().toISOString()},"return=representation").then(rows=>{if(!rows?.length)throw Error("El préstamo cambió")});await load();return "Devolución registrada"});
 });
 async function init(context){ctx=context;if(!enabled||initialized)return;initialized=true;$("#family-nav").hidden=false;try{const persistent=localStorage.getItem(sessionKey);remember=!!persistent;session=JSON.parse(persistent||sessionStorage.getItem(sessionKey)||"null");if(session){await load();sync()}else render()}catch{reset();sync();notify("Elegí tu perfil para ingresar.")}await Promise.all([fetchProfiles(),refreshAvailability()]);if(typeof setInterval==="function")setInterval(()=>{if(!document.hidden)refreshAvailability()},30000);window.addEventListener("focus",refreshAvailability);document.addEventListener("visibilitychange",()=>{if(!document.hidden)refreshAvailability()})}
 window.rositaFamily={enabled,init,render,detail,badges,ready,favoriteButton,batch,availability,availabilityState:()=>availabilityState,refreshAvailability};
})();
