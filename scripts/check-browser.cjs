// Local UI integration test with synthetic private API responses, no real family records.
const {chromium}=require("playwright"),assert=require("node:assert/strict"),{spawn}=require("node:child_process"),fs=require("node:fs"),path=require("node:path");
const root=path.resolve(__dirname,".."),records=JSON.parse(fs.readFileSync(path.join(root,"data/catalogo.json"),"utf8")).records;
const cfg=fs.readFileSync(path.join(root,"assets/family-config.js"),"utf8").match(/https:\/\/[a-z0-9-]+\.supabase\.co/)[0];
const user="00000000-0000-4000-8000-000000000001",bookIds=["A06-02-01","A05-01-10","C02-03-11"];
const db={rosita_members:[{id:user,display_name:"Prueba"}],rosita_loans:[],rosita_reading:[],rosita_copies:bookIds.map(id=>({book_id:id,record_id:id,copy_no:1})),rosita_favorites:[],rosita_genres:[],rosita_lists:[],rosita_list_items:[],rosita_ratings:[]};
let loanPosts=0;
(async()=>{
 const server=spawn("python",["-m","http.server","8765","--bind","127.0.0.1"],{cwd:root,stdio:"ignore"});
 let browser;
 try {browser=await chromium.launch({...(process.env.CHROMIUM_PATH?{executablePath:process.env.CHROMIUM_PATH}:{}),headless:true,args:["--no-sandbox"]});
 const p=await browser.newPage({viewport:{width:390,height:844}});const errors=[];p.on("pageerror",e=>errors.push(e.message));
  await p.addInitScript(({user})=>sessionStorage.setItem("rosita-family-session-v1",JSON.stringify({user_id:user,access_token:"test-token",refresh_token:"test-refresh",expires_at:Date.now()/1000+7200})),{user});
  await p.route(cfg+"/**",async route=>{
   const req=route.request(),url=new URL(req.url()),table=url.pathname.split("/").pop(),method=req.method();
   const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"*","Access-Control-Allow-Methods":"GET,POST,PATCH,DELETE,OPTIONS"};
   if(method==="OPTIONS")return route.fulfill({status:204,headers});
   if(table==="rosita-profiles")return route.fulfill({status:200,json:{ok:true,profiles:[{id:user,name:"Prueba",has_pin:true}]},headers});
   let rows=db[table];if(!rows)return route.fulfill({status:404,json:{},headers});
   const match=r=>[...url.searchParams].filter(([k,v])=>v.startsWith("eq.")||v==="is.null").every(([k,v])=>v==="is.null"?r[k]==null:String(r[k])===v.slice(3));
   if(method==="GET")return route.fulfill({status:200,json:rows.filter(match).slice(Number(url.searchParams.get("offset")||0),Number(url.searchParams.get("offset")||0)+Number(url.searchParams.get("limit")||1000)),headers});
   if(method==="POST"){
    const data=req.postDataJSON(),insert=Array.isArray(data)?data:[data];
    if(table==="rosita_loans"){loanPosts++;insert.forEach((l,i)=>Object.assign(l,{id:rows.length+i+1,borrowed_at:new Date().toISOString(),returned_at:null}))}
    if(table==="rosita_lists")insert.forEach(l=>Object.assign(l,{id:"00000000-0000-4000-8000-000000000100"}));
    rows.push(...insert);return route.fulfill({status:201,json:insert,headers});
   }
   if(method==="PATCH"){const matching=rows.filter(match);matching.forEach(r=>Object.assign(r,req.postDataJSON()));return route.fulfill({status:200,json:matching,headers})}
   if(method==="DELETE"){db[table]=rows.filter(r=>!match(r));return route.fulfill({status:204,headers})}
   return route.fulfill({status:400,headers,json:{}});
  });
  await p.goto("http://127.0.0.1:8765/#catalogo");await p.waitForFunction(()=>window.rositaFamily?.ready()); 
  for(const [search,id] of [["metamorfosis",bookIds[0]],["todos los fuegos el fuego",bookIds[1]]]){
    await p.locator("#search").fill(search);await p.locator('[data-action="toggle"][data-id="'+id+'"]').first().click();
  }
  assert.equal(loanPosts,0,"Saving is not borrowing");
  await p.locator('nav a[href="#seleccion"]').click();await p.locator(".batch-panel summary").click();
  assert.equal(await p.locator('[data-family-form="batch"] input[name="take"]:checked').count(),2);
  await p.getByRole("button",{name:"Confirmar préstamos seleccionados"}).click();
  await p.waitForFunction(()=>document.querySelector("#cart-count").textContent==="0");
  assert.equal(loanPosts,1);assert.equal(db.rosita_loans.length,2);assert.ok(db.rosita_loans.every(l=>l.borrower===user));
  await p.locator('nav a[href="#familia"]').click();await p.getByRole("button",{name:"Préstamos (2)"}).click();
  await p.getByRole("button",{name:"Devolver"}).first().click();await p.waitForFunction(()=>document.querySelector(".personal-nav").textContent.includes("Préstamos (1)"));
  await p.locator('nav a[href="#catalogo"]').click();await p.locator("#search").fill("los siete maridos de evelyn hugo");await p.locator('[data-action="detail"][data-id="'+bookIds[2]+'"]').first().click();
  assert.equal(await p.locator(".rating-stars button").count(),5);
  await p.locator('[data-family-action="rate"][data-stars="5"]').click();
  await p.waitForFunction(()=>document.querySelector('[data-family-action="rate"][data-stars="5"][aria-pressed="true"]'));
  assert.equal(db.rosita_ratings[0].stars,5);
  await p.locator('[data-family-action="rate"][data-stars="2"]').click();
  await p.waitForFunction(()=>document.querySelector('[data-family-action="rate"][data-stars="2"][aria-pressed="true"]'));
  assert.equal(db.rosita_ratings[0].stars,2);
  await p.locator('[data-family-action="rate"][data-stars="0"]').click();
  await p.waitForFunction(()=>!document.querySelector('[data-family-action="rate"][data-stars="0"]'));
  assert.equal(db.rosita_ratings.length,0);
  await p.locator('[data-family-action="rate"][data-stars="5"]').click();
  await p.waitForFunction(()=>document.querySelector('[data-family-action="rate"][data-stars="5"][aria-pressed="true"]'));
  await p.getByRole("button",{name:"Leído",exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-family-action="reading"][data-state="read"]').getAttribute("aria-pressed")==="true");
  await p.getByRole("button",{name:"Marcar favorito",exact:true}).click();await p.waitForFunction(()=>document.querySelector('[data-family-action="favorite"][data-book="C02-03-11"][aria-pressed="true"]'));
  await p.locator('form[data-family-form="add-list"] select').selectOption("__genre");await p.locator('form[data-family-form="add-list"] button[type="submit"]').click();await p.waitForFunction(()=>document.querySelector('form[data-family-form="add-list"] option[disabled]'));
  assert.equal(db.rosita_lists.length,1);assert.equal(db.rosita_list_items.length,1);assert.equal(db.rosita_favorites.length,1);assert.equal(db.rosita_reading.length,1);
  await p.locator("#close-detail").click();await p.locator('nav a[href="#familia"]').click();await p.getByRole("button",{name:"Mis listas",exact:true}).click();await p.getByRole("button",{name:records.find(r=>r.id===bookIds[2]).genre+" (1)",exact:true}).click();
  assert.match(await p.locator(".collection-list").innerText(),/Evelyn Hugo/);
  await p.getByRole("button",{name:"Para vos",exact:true}).click();await p.locator(".taste-grid button").first().click();
  await p.waitForFunction(()=>document.querySelector('.taste-grid button[aria-pressed="true"]'));
  assert.equal(db.rosita_genres.length,1);
  for(const [width,font] of [[390,100],[320,100],[768,200],[1024,200],[390,200]]){
   await p.setViewportSize({width,height:900});await p.evaluate(font=>document.documentElement.style.fontSize=font+"%",font);
   for(const tab of ["Para vos","Mis listas","Préstamos (1)","Cuenta"]){await p.getByRole("button",{name:tab,exact:true}).click();const overshoot=await p.evaluate(()=>document.documentElement.scrollWidth-innerWidth);assert.ok(overshoot<=2,`Overflow ${width}px ${font}% ${tab}: ${overshoot}`)}
  }
  assert.deepEqual(errors,[]);
  console.log("OK: mobile checkout with one atomic request; return; favorite; read; genre list; taste; no horizontal overflow at mobile/iPad 200%; no JS errors.");
 }finally{if(browser)await browser.close();server.kill();}
})().catch(e=>{console.error(e);process.exit(1)});
