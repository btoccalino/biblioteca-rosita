"use strict";
(() => {
  const $ = s => document.querySelector(s);
  const icon=window.rositaIcon;
  const family=window.rositaFamily;
  document.querySelectorAll("[data-icon]").forEach(el=>el.innerHTML=icon(el.dataset.icon));
  const lengthNames={short:"Breve",medium:"Media",long:"Extensa",unknown:"Sin estimación"};
  const lengthRanges={short:"Hasta 150 pág.",medium:"151–350 pág.",long:"Más de 350 pág.",unknown:"Longitud sin estimar"};
  let lengthData={},descriptionData={},rositaData={};
  const esc = s => String(s ?? "").replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  const fold = s => String(s || "").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
  const collator = new Intl.Collator("es-AR", {numeric:true,sensitivity:"base"});
  const cmp = (a,b) => collator.compare(a,b);
  const hash = s => [...s].reduce((h,c)=>(Math.imul(h,31)+c.charCodeAt(0))>>>0, 17);
  const plural = (n,s,p=s+"s") => n===1?s:p;
  const libraries = {
    A:{name:"Biblioteca A",room:"Entre las dos habitaciones",sub:"Estantes empotrados en la pared",total:6},
    B:{name:"Biblioteca B",room:"Living, lado izquierdo",sub:"Izquierda · Mueble clásico, ediciones antiguas",total:5},
    C:{name:"Biblioteca C",room:"Living, lado derecho",sub:"Derecha · Allende, Bonelli, Galeano y Grisham",total:5}
  };
  const colors = [["#344f44","#f5e6c3"],["#803d35","#f5e7d0"],["#c7ae77","#342b1b"],["#48566b","#f0e7d1"],["#d3c3a2","#342c24"],["#765448","#fff0dc"],["#4d5940","#f3e6c8"],["#9c6444","#fff4db"],["#3e4544","#f5e6c3"]];
  const spineColors = ["#b6a37f","#9f5847","#75836b","#b7b18a","#d5cdb3","#435b70","#7d4543","#a88043","#685b4b"];
  const featured = ["la casa de los espiritus","todos los fuegos el fuego","el padrino","los siete maridos de evelyn hugo","el lobo estepario","juan salvador gaviota","las venas abiertas de america latina","la metamorfosis","el codigo da vinci","la zona muerta","el tiempo entre costuras","cuentos de amor de locura y de muerte","el diario de ana frank","el arte de amar","el fantasma de canterville","asesinato en el orient express","breve historia de la argentina","la lista de schindler","martin fierro","el ingenioso hidalgo don quijote de la mancha","la isla bajo el mar","violeta","la noche de los lapices","el informe pelicano"];
  const limit=24;
  let records=[], books=[], byId=new Map(), recById=new Map(), saved={}, selectedSector=null, located=null, page=1, view=window.matchMedia("(max-width: 600px)").matches?"list":"grid", loading=true, pageName="catalogo", locationFilter=null, quick="", toastTimer;
  try {saved=JSON.parse(localStorage.getItem("rosita-selection-v1")||"{}"); if(!saved||Array.isArray(saved)||typeof saved!=="object") saved={}; const pref=localStorage.getItem("rosita-view");if(pref==="list"||pref==="grid")view=pref;} catch {saved={};}
  const selectedCount=()=>Object.keys(saved).length;
  function persist(){try{localStorage.setItem("rosita-selection-v1",JSON.stringify(saved));}catch{} $("#cart-count").textContent=selectedCount();}
  function toast(message){const el=$("#toast");el.textContent=message;el.classList.add("visible");clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.classList.remove("visible"),2400)}
  function sectorAreas(s){const a=fold(s);const result=[];if(a.includes("izquierda")) result.push("izquierda");if(a.includes("centro"))result.push("centro");if(a.includes("derecha"))result.push("derecha");return result.length?result:["izquierda","centro","derecha"]}
  const matching=(r,lib,shelf,area)=>r.library===lib&&r.shelf===shelf&&sectorAreas(r.sector).includes(area);
  const hasLocation=r=>Object.hasOwn(libraries,r.library);
  function locationText(r){if(!hasLocation(r))return "Ubicación pendiente de confirmar";return libraryName(r.library)+" · "+libraries[r.library].room+" · Estante "+r.shelf+" · "+r.sector}
  function libraryName(l){return libraries[l]?.name||"Ubicación pendiente"}
  function compareLocation(a,b){return cmp(a.library,b.library)||a.shelf-b.shelf||cmp(a.id.slice(0,-3),b.id.slice(0,-3))||a.order-b.order||cmp(a.id,b.id)}
  function firstLocation(b){return b.locations.reduce((first,r)=>compareLocation(r,first)<0?r:first)}
  function groupRecords(){
    const groups=new Map();
    for(const r of records){
      const key=r.confidence==="Pendiente"?r.id:fold(r.title)+"|"+fold(r.author);
      if(!groups.has(key))groups.set(key,[]);
      groups.get(key).push(r);
    }
    books=[...groups.values()].map(locs=>{
      locs.sort((a,b)=>cmp(a.id,b.id));
      const r=locs[0],best=locs.find(x=>x.confidence==="Alta")||r;
      const extended=locs.map(x=>descriptionData[x.id]).find(Boolean); const desc=extended?.text||locs.find(x=>x.description)?.description||"";
      return {id:r.id,title:best.title,author:best.author,category:best.category,genre:best.genre,description:desc,descriptionType:extended?.type||"",confidence:best.confidence,locations:locs,search:fold([best.title,best.author,best.category,best.genre].join(" ")),feature:featured.indexOf(fold(best.title)),length:locs.map(r=>lengthData[r.id]).find(Boolean)||"unknown"};
    });
    byId=new Map(books.map(b=>[b.id,b]));recById=new Map(records.map(r=>[r.id,r]));
    for(const id of Object.keys(saved)){const book=byId.get(id);if(!book){delete saved[id];continue} if(!book.locations.some(r=>r.id===saved[id]?.location))saved[id]={location:firstLocation(book).id,done:false};}
    persist();
  }
  function cover(b){
    const h=hash(b.title+"|"+b.author),g=b.genre.toLowerCase();
    const motif=g.includes("romance")?"heart":g.includes("ciencia")?"science":g.includes("historia")||g.includes("economía")?"column":g.includes("aventura")||g.includes("fantasía")?"compass":g.includes("poesía")||g.includes("cuento")?"feather":g.includes("suspenso")?"search":"book";
    const palette=motif==="heart"?1:motif==="science"?3:motif==="column"?2:motif==="compass"?6:motif==="feather"?7:motif==="search"?8:h%colors.length;
    const [bg,fg]=colors[palette];
    // Decorative covers scale with their own face, not with viewport or root font size.
    const titleFit=b.title.length>85?8.8:b.title.length>65?10:b.title.length>45?11.5:b.title.length>30?13:b.title.length>20?14.5:16;
    const authorFit=b.author.length>35?5.4:b.author.length>23?6.2:7.2;
    return '<span class="jacket v'+(h%3)+'" style="--jacket:'+bg+';--jacket-text:'+fg+';--cover-title-fit:'+titleFit+';--cover-author-fit:'+authorFit+'" aria-hidden="true"><span class="jacket-emblem">'+icon(motif)+'</span><span class="jacket-title">'+esc(b.title)+'</span><span class="jacket-author">'+esc(b.author==="Sin identificar"?"":b.author)+'</span></span>'
  }
  function lengthLabel(b){return b.length==="unknown"?"":'<span class="length-label" title="Estimación de la obra: '+lengthRanges[b.length]+'">'+icon("clock")+lengthNames[b.length]+'</span>'}
  function addButton(b){const selected=Object.hasOwn(saved,b.id);return '<button type="button" data-action="toggle" data-id="'+esc(b.id)+'" class="add-btn'+(selected?" selected":"")+'" aria-pressed="'+selected+'" aria-label="'+esc((selected?"Quitar de Para pedir: ":"Guardar para pedir prestado: ")+b.title)+'">'+icon(selected?"check":"plus")+'<span>'+(selected?"En tu lista":"Quiero pedirlo")+'</span></button>'}
  function matchesFilters(b,omit="",override=""){
    const tokens=fold($("#search").value).split(/\s+/).filter(Boolean);
    const genre=omit==="genre"?override:$("#genre").value, lib=omit==="library"?override:$("#library").value,
      len=omit==="length"?override:$("#length").value, q=omit==="genre"?"":omit==="quick"?override:quick;
    const effectiveGenre=omit==="quick"?"":genre;
    return tokens.every(t=>b.search.includes(t))&&(!len||b.length===len)&&(!effectiveGenre||b.genre===effectiveGenre)&&(!lib||b.locations.some(r=>r.library===lib))&&(!q||q==="__pending"?(!q||b.confidence==="Pendiente"):q==="__confirmed"?b.confidence==="Alta":b.genre===q)&&(!locationFilter||b.locations.some(r=>matching(r,locationFilter.lib,locationFilter.shelf,locationFilter.area)));
  }
  const facetCount=(facet,value)=>books.filter(b=>matchesFilters(b,facet,value)).length;
  function renderFacets(){
    const options={
      genre:[["","Todos los géneros"],...[...new Set(books.map(b=>b.genre).filter(Boolean))].sort(cmp).map(g=>[g,g])],
      library:[["","Todas las bibliotecas"],["A","A · Entre habitaciones"],["B","B · Living, izquierda"],["C","C · Living, derecha"],["P","Ubicación pendiente"]],
      length:[["","Cualquier longitud"],["short","Breve · hasta 150 pág."],["medium","Media · 151–350 pág."],["long","Extensa · más de 350 pág."],["unknown","Sin estimación"]]
    };
    for(const [id,opts] of Object.entries(options)){
      const el=$("#"+id),selected=el.value;
      el.innerHTML=opts.map(([value,label])=>{const n=facetCount(id,value);return '<option value="'+esc(value)+'" '+(value===selected?'selected':'')+(value&&n===0&&value!==selected?' disabled':'')+'>'+esc(label)+(value?' ('+n+')':'')+'</option>'}).join("");
      el.value=selected;
    }
  }
  function searchBooks(){
    const sort=$("#sort").value;
    let result=books.filter(b=>matchesFilters(b));
    result.sort((a,b)=>{
      const pending=(a.confidence==="Pendiente")-(b.confidence==="Pendiente");
      if(sort==="title")return pending||cmp(a.title,b.title)||cmp(a.author,b.author);
      if(sort==="author")return pending||cmp(a.author,b.author)||cmp(a.title,b.title);
      if(sort==="length"){const rank={short:0,medium:1,long:2,unknown:3};return rank[a.length]-rank[b.length]||cmp(a.title,b.title)}
      if(sort==="location")return compareLocation(firstLocation(a),firstLocation(b));
      const ar=a.feature===-1?100:a.feature,br=b.feature===-1?100:b.feature;
      return pending||ar-br||cmp(a.title,b.title)||cmp(a.author,b.author);
    });
    return result;
  }
  function card(b){
    
    return '<article class="book"><button class="cover-button" type="button" data-action="detail" data-id="'+esc(b.id)+'" aria-label="Ver ficha: '+esc(b.title)+'">'+cover(b)+'</button><div class="book-info"><button type="button" class="book-title" data-action="detail" data-id="'+esc(b.id)+'">'+esc(b.title)+'</button><p class="author">'+esc(b.author)+'</p><div class="book-meta"><span>'+esc(b.genre)+'</span>'+lengthLabel(b)+(family?.badges(b)||"")+(b.confidence!=="Alta"?'<span class="uncertain">'+(b.confidence==="Pendiente"?"Sin identificar":"Por confirmar")+'</span>':"")+'</div></div><div class="book-actions">'+addButton(b)+'<button class="locate-btn" type="button" data-action="locate" data-id="'+esc(b.id)+'" title="Ubicar en la biblioteca" aria-label="Ubicar '+esc(b.title)+'">'+icon("pin")+'</button></div></article>';
  }
  function renderQuick(){
    const suggestions=["","Policial / suspenso","Clásico / ficción literaria","Novela histórica","Narrativa / cuentos","__pending"], labels=["Todos","Suspenso","Clásicos","Histórica","Cuentos","Por identificar"];
    $("#quick-filters").innerHTML=suggestions.map((s,i)=>{const n=facetCount("quick",s);return '<button type="button" data-action="quick" data-value="'+esc(s)+'" aria-pressed="'+(s===quick)+'"'+(s&&n===0&&s!==quick?' disabled':"")+'>'+labels[i]+(s?' <small>'+n+'</small>':"")+'</button>'}).join("");
    $("#grid-button").setAttribute("aria-pressed",view==="grid");$("#list-button").setAttribute("aria-pressed",view==="list");$("#books").classList.toggle("list-view",view==="list");
  }
  function renderCatalog(){
    if(loading)return;
    renderFacets();renderQuick();const count=["#genre","#library","#length"].filter(x=>$(x).value).length+($("#sort").value!=="recommended"?1:0);$("#filter-count").textContent=count?" ("+count+")":"";const result=searchBooks(),pages=Math.ceil(result.length/limit);page=Math.max(1,Math.min(page,pages||1));
    $("#result-count").textContent=result.length+" "+plural(result.length,"libro","libros");$("#availability-notice").hidden=!family?.enabled||family.availabilityState()==="ready";$("#availability-notice").textContent=family?.availabilityState()==="unavailable"?"No pudimos actualizar los préstamos. La disponibilidad puede haber cambiado.":"Consultando préstamos…";
    if(locationFilter){$("#active-location").hidden=false;$("#active-location").innerHTML=esc(libraryName(locationFilter.lib)+" · "+libraries[locationFilter.lib].room+" · Estante "+locationFilter.shelf+" · "+locationFilter.area)+' <button class="link-button" data-action="reset-location">Quitar filtro</button>'}else{$("#active-location").hidden=true}
    $("#books").setAttribute("aria-busy","false");
    $("#books").innerHTML=result.length?result.slice((page-1)*limit,page*limit).map(card).join(""):'<div class="notice"><h2>No encontramos libros</h2><p>Probá con otro título, autor o género.</p><button type="button" class="secondary-btn" style="margin:auto" data-action="reset">Limpiar filtros</button></div>';
    if(pages<=1){$("#pagination").innerHTML="";return}
    const nums=[...new Set([1,...Array.from({length:5},(_,i)=>page-2+i).filter(i=>i>0&&i<=pages),pages])].sort((a,b)=>a-b);
    const controls=nums.map((n,i)=>(i>0&&n>nums[i-1]+1?'<span aria-hidden="true">…</span>':"")+'<button type="button" data-action="page" data-value="'+n+'" '+(n===page?'aria-current="page"':"")+' aria-label="Página '+n+'">'+n+'</button>').join("");
    $("#pagination").innerHTML='<button data-action="page" data-value="'+(page-1)+'" '+(page===1?"disabled":"")+' aria-label="Página anterior">←</button>'+controls+'<button data-action="page" data-value="'+(page+1)+'" '+(page===pages?"disabled":"")+' aria-label="Página siguiente">→</button>';
  }
  function noteForBook(b){
    const note=(rositaData.notes||[]).find(n=>n.book_id===b.id&&typeof n.text==="string"),editorial=(rositaData.editorial_notes||[]).find(n=>n.book_id===b.id);
    if(note)return '<aside class="book-note handwritten-note"><span class="note-label">'+icon("flower")+'Una nota de Rosita</span><p>'+esc(note.text)+'</p></aside>';
    if(!editorial)return "";
    return '<aside class="book-note"><span class="note-label">'+icon("note")+'Una nota de la biblioteca</span><p>'+esc(editorial.text)+'</p></aside>';
  }
  function renderRosita(){
    if(loading)return;
    const recommendations=(rositaData.recommendations||[]).filter(n=>byId.has(n.book_id)), editorial=(rositaData.editorial||[]).filter(n=>byId.has(n.book_id));
    const item=(r,confirmed)=>{const b=byId.get(r.book_id);return '<article class="rosita-reading"><button type="button" class="rosita-cover" data-action="detail" data-id="'+esc(b.id)+'" aria-label="Ver ficha: '+esc(b.title)+'">'+cover(b)+'</button><div class="rosita-reading-copy"><button type="button" class="book-title" data-action="detail" data-id="'+esc(b.id)+'">'+esc(b.title)+'</button><p class="author">'+esc(b.author)+'</p><div class="book-meta">'+(family?.badges(b)||"")+'</div><p class="rosita-reason">'+esc(r.text||b.description)+'</p>'+(confirmed?'<small class="note-label">Recomendado por Rosita</small>':'')+'<div class="rosita-actions">'+addButton(b)+(family?.favoriteButton(b)||"")+'<button class="locate-btn" type="button" data-action="locate" data-id="'+esc(b.id)+'" aria-label="Localizar '+esc(b.title)+'">'+icon("pin")+'</button></div></div></article>'};
    $("#rosita-content").innerHTML='<section class="rosita-feature"><div class="rosita-note-paper"><img src="assets/mark.svg" alt="" aria-hidden="true"><div><h2>Recomendaciones de <em>Rosita</em></h2><p>'+(recommendations.length?'Los libros que Rosita quiere compartir.':'Este lugar está reservado para sus recomendaciones personales. Las vamos a sumar cuando ella las elija.')+'</p></div></div>'+(recommendations.length?'<div class="rosita-reading-list">'+recommendations.map(r=>item(r,true)).join("")+'</div>':'')+'</section><section class="rosita-editorial"><div class="section-heading"><h2>Mientras tanto, algunas lecturas</h2></div><p class="family-help">Selección editorial de la biblioteca, no recomendaciones atribuidas a Rosita.</p><div class="rosita-reading-list">'+editorial.map(r=>item(r,false)).join("")+'</div></section>'+((rositaData.notes||[]).some(n=>!n.book_id)?'<section class="rosita-editorial"><h2>Palabras de Rosita</h2>'+rositaData.notes.filter(n=>!n.book_id).map(n=>'<aside class="book-note handwritten-note"><p>'+esc(n.text)+'</p><small>Rosita</small></aside>').join("")+'</section>':'');
  }
  function openDetail(id){
    const b=byId.get(id);if(!b)return;
    const descr=b.description?(b.descriptionType==="orientative"?'<span class="description-label">Información orientativa</span>':"")+esc(b.description):'<span class="note">Descripción todavía pendiente.</span>';
    const locations=[...b.locations].sort(compareLocation).map(r=>!hasLocation(r)?'<div class="location-item"><div><strong>Ubicación pendiente de confirmar</strong><p>Ejemplar incorporado fuera de los estantes fotografiados.</p></div></div>':'<div class="location-item"><div><strong>'+esc(libraryName(r.library)+' · '+libraries[r.library].room+' · Estante '+r.shelf)+'</strong><p>'+esc(r.sector)+(r.copies&&r.copies>1?" · "+r.copies+" ejemplares registrados":"")+(r.confidence!=="Alta"?" · Identificación por confirmar":"")+'</p></div><button class="secondary-btn" data-action="locate-record" data-id="'+esc(r.id)+'">Ver mapa</button></div>').join("");
    $("#detail-content").innerHTML='<div class="detail-top"><div class="cover-button">'+cover(b)+'</div><div><p class="author">'+esc(b.author)+'</p><h2 id="detail-title">'+esc(b.title)+'</h2><div class="book-meta"><span>'+esc(b.genre)+'</span>'+(family?.badges(b)||"")+(b.confidence!=="Alta"?'<span class="uncertain">Identificación por confirmar</span>':"")+'</div><p class="detail-length">'+icon("clock")+' '+esc(lengthRanges[b.length])+(b.length!=="unknown"?' <small>· aprox.</small>':'')+'</p><div class="detail-desc">'+descr+'</div></div></div>'+noteForBook(b)+'<div class="detail-actions"><div class="seek-action">'+addButton(b)+'</div><button class="secondary-btn" data-action="locate" data-id="'+esc(b.id)+'">Ubicar</button></div>'+(family?.detail(b)||'')+'<details class="detail-locations"><summary>Ubicación de los ejemplares</summary>'+locations+'</details>';
    const dialog=$("#detail-dialog");if(!dialog.open)dialog.showModal();
    dialog.dataset.book=id;
  }
  function closeDetail(){if($("#detail-dialog").open)$("#detail-dialog").close()}
  function actionLocation(b,recordId){
    const known=(recordId?[recById.get(recordId)].filter(Boolean):[...b.locations].sort(compareLocation)).filter(hasLocation);
    if(!known.length){openDetail(b.id);toast("Todavía no conocemos el estante de este ejemplar.");return;}
    located=known;const r=located[0];
    selectedSector=r?{lib:r.library,shelf:r.shelf,area:sectorAreas(r.sector)[0]}:null;closeDetail();navigate("bibliotecas");renderLibraries();
  }
  function selectedRecords(){return Object.entries(saved).map(([id,v])=>({...v,book:byId.get(id),record:recById.get(v.location)})).filter(x=>x.book&&x.record)}
  function renderMap(target,highlightRecords,interactive=true){
    const areas=["izquierda","centro","derecha"];
    const cabinet=(lib)=>{
      const meta=libraries[lib],hitsHere=highlightRecords.filter(r=>r.library===lib);
      const shelves=Array.from({length:meta.total},(_,i)=>{
        const shelf=i+1;
        return '<div class="shelf-row"><span class="shelf-number" aria-hidden="true">'+shelf+'</span>'+areas.map(area=>{
          const rs=records.filter(r=>matching(r,lib,shelf,area)),hits=hitsHere.filter(r=>matching(r,lib,shelf,area));
          const selected=selectedSector&&selectedSector.lib===lib&&selectedSector.shelf===shelf&&selectedSector.area===area;
          const density=Math.min(14,rs.length),spines=Array.from({length:density},(_,idx)=>{const h=hash(rs[idx].id);return '<span class="spine spine-'+(h%3)+'" style="--h:'+(55+h%42)+'%;--w:'+(7+h%9)+';--color:'+spineColors[h%spineColors.length]+'" aria-hidden="true"></span>'}).join("");
          const label=libraryName(lib)+", "+meta.room+", estante "+shelf+", "+area+(rs.length?", "+rs.length+" registros":", sin registro")+(hits.length?", "+hits.length+" para pedir":"");
          return '<button type="button" class="shelf-sector'+(!rs.length?" empty":"")+(hits.length?" active":"")+(selected?" chosen":"")+'" data-action="'+(interactive?"sector":"selection-sector")+'" data-lib="'+lib+'" data-shelf="'+shelf+'" data-area="'+area+'" aria-label="'+esc(label)+'" aria-pressed="'+!!selected+'" title="'+esc(label)+'">'+spines+(hits.length?'<span class="marker">'+hits.length+'</span>':"")+'</button>';
        }).join("")+'</div>';
      }).join("");
      return '<article class="map-card" id="'+target.id+'-cabinet-'+lib+'"><div class="map-card-heading"><div><h3>'+meta.name+'</h3><p>'+meta.sub+'</p></div>'+(hitsHere.length?'<span class="cabinet-hit">'+hitsHere.length+' '+plural(hitsHere.length,"libro","libros")+'</span>':'')+'</div><div class="cabinet '+lib+'">'+shelves+'</div><div class="map-labels"><span>Izquierda</span><span>Centro</span><span>Derecha</span></div></article>';
    };
    const activeLibs=Object.keys(libraries).filter(lib=>highlightRecords.some(r=>r.library===lib));
    const jump=activeLibs.length?'<div class="map-jumps" aria-label="Ubicaciones resaltadas">'+activeLibs.map(lib=>'<button type="button" data-action="jump-cabinet" data-target="'+target.id+'-cabinet-'+lib+'">'+icon("pin")+'<span>'+libraryName(lib)+'<small>'+libraries[lib].room+'</small></span>'+icon("right")+'</button>').join("")+'</div>':"";
    const unknown=highlightRecords.filter(r=>!hasLocation(r)).length;
    target.innerHTML=(unknown?'<p class="selection-note">'+unknown+' '+plural(unknown,"ejemplar sin estante confirmado","ejemplares sin estante confirmado")+'.</p>':"")+jump+'<div class="room-layout"><section class="room room-a"><h2>'+icon("home")+' Entre las dos habitaciones</h2>'+cabinet("A")+'</section><section class="room room-living"><h2>'+icon("home")+' Living</h2><div class="living-grid">'+cabinet("B")+cabinet("C")+'</div></section></div><div class="map-legend"><span><i class="legend-dot"></i> Ubicación buscada</span><span><i class="legend-dot blank"></i> Sector sin catalogar</span><span>Mapa esquemático: señala el sector, no el lomo exacto.</span></div>';
  }
  function renderLibraries(){
    if(loading)return;
    renderMap($("#browser-map"),located||selectedRecords().map(x=>x.record));
    if(!selectedSector){$("#shelf-results").innerHTML='<p class="shelf-empty">Tocá cualquier sector de un estante para ver los títulos que se registraron allí.</p>';return}
    const {lib,shelf,area}=selectedSector,rows=records.filter(r=>matching(r,lib,shelf,area)).sort(compareLocation);
    const ids=new Set(rows.map(r=>r.id));const bs=books.filter(b=>b.locations.some(r=>ids.has(r.id))).sort((a,b)=>cmp(a.title,b.title));
    $("#shelf-results").innerHTML='<section class="shelf-results"><div class="shelf-header"><h2>'+esc(libraryName(lib)+' · '+libraries[lib].room+' · Estante '+shelf+' · '+area)+'</h2><button class="link-button" data-action="browse-sector">Ver en el catálogo</button></div>'+(located?'<p class="selection-note" style="margin:0 0 12px">Ubicación de la ficha buscada resaltada en amarillo. <button class="link-button" data-action="clear-locate">Volver a Para pedir</button></p>':"")+(bs.length?'<div class="location-list">'+bs.map(b=>'<div class="location-item"><div><button class="book-title" data-action="detail" data-id="'+esc(b.id)+'">'+esc(b.title)+'</button><p>'+esc(b.author)+' · '+esc(b.locations.filter(r=>ids.has(r.id)).map(r=>r.sector).join("; "))+'</p><div class="book-meta">'+(family?.badges(b)||"")+'</div></div>'+addButton(b)+'</div>').join("")+'</div>':'<p class="shelf-empty">Este sector todavía no tiene libros registrados. Puede contener libros que no se pudieron fotografiar o identificar.</p>')+'</section>';
  }
  function renderSelection(){
    if(loading)return;
    const picks=selectedRecords(),n=picks.length;
    if(!n){$("#selection-intro").textContent="Guardá los libros que te gustaría pedirle prestados a Rosita.";$("#selection-content").innerHTML='<div class="notice"><h2>¿Qué te gustaría leer?</h2><p>Sumá libros desde el catálogo para armar tu lista.</p>'+(family?.ready()?'<a href="#familia" class="secondary-btn" data-family-action="tab" data-tab="loans">Mis préstamos</a> ':"")+'<a href="#catalogo" class="primary-btn" style="display:inline-flex">Explorar catálogo</a></div>';return}
    const done=picks.filter(p=>p.done).length;
    $("#selection-intro").textContent=n+" "+plural(n,"libro","libros")+" para pedir · "+done+" "+plural(done,"encontrado","encontrados")+".";
    const groups={};
    picks.sort((a,b)=>compareLocation(a.record,b.record)).forEach(p=>{const l=p.record.library,s=p.record.shelf;(groups[l]??={});(groups[l][s]??=[]).push(p)});
    const html='<div class="selection-summary"><h2>Libros que querés pedir</h2><div class="summary-actions"><button class="secondary-btn" data-action="copy-list">'+icon("copy")+'Copiar lista</button><button class="secondary-btn" data-action="print">'+icon("print")+'Imprimir</button></div></div>'+(family?.batch(picks)||"")+'<div id="selection-map"></div><div class="selection-groups">'+Object.entries(groups).map(([lib,shelves])=>'<section class="pick-group"><h3>'+libraryName(lib)+' <span class="room-inline">'+(libraries[lib]?.room||"")+'</span></h3>'+Object.entries(shelves).map(([shelf,ps])=>(lib==='P'?'':'<h4>Estante '+shelf+'</h4>')+ps.map(({book,record,done})=>'<div class="pick-row"><input type="checkbox" data-action="found" data-id="'+esc(book.id)+'" aria-label="Marcar '+esc(book.title)+' como encontrado" '+(done?"checked":"")+'><div class="'+(done?"done":"")+'"><button class="book-title" data-action="detail" data-id="'+esc(book.id)+'">'+esc(book.title)+'</button><p>'+esc(book.author)+' · '+esc(record.sector)+(record.confidence!=="Alta"?" · Por confirmar":"")+'</p><div class="book-meta">'+(family?.badges(book)||"")+'</div>'+(book.locations.length>1?'<label class="author">Elegir ejemplar: <select data-action="choose-copy" data-id="'+esc(book.id)+'">'+book.locations.map(r=>'<option value="'+esc(r.id)+'" '+(record.id===r.id?"selected":"")+'>'+esc(locationText(r))+'</option>').join("")+'</select></label>':"")+'</div><button class="remove" data-action="toggle" data-id="'+esc(book.id)+'">Quitar</button></div>').join("")).join("")+'</section>').join("")+'</div><p class="selection-note">Esta lista se guarda en este navegador y no reserva ejemplares.</p>';
    $("#selection-content").innerHTML=html;renderMap($("#selection-map"),picks.map(p=>p.record),false);
  }
  function route(){
    pageName=location.hash.slice(1).split("?")[0];if(!["catalogo","rosita","bibliotecas","seleccion",...(family?.enabled?["familia"]:[])].includes(pageName))pageName="catalogo";
    for(const name of ["catalogo","rosita","bibliotecas","seleccion","familia"]){$("#page-"+name).hidden=pageName!==name;const a=document.querySelector('nav [data-page="'+name+'"]');if(pageName===name)a.setAttribute("aria-current","page");else a.removeAttribute("aria-current")}
    if(pageName==="catalogo") renderCatalog();if(pageName==="rosita")renderRosita();if(pageName==="bibliotecas")renderLibraries();if(pageName==="seleccion")renderSelection();if(pageName==="familia")family?.render();
  }
  function navigate(name){if(location.hash==="#"+name){route();window.scrollTo({top:0});}else location.hash=name}
  window.addEventListener("hashchange",()=>{route();window.scrollTo({top:0})});
  $(".wordmark").addEventListener("click",e=>{if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;e.preventDefault();navigate("catalogo")});
  function sync(){persist();if(pageName==="catalogo")renderCatalog();if(pageName==="rosita")renderRosita();if(pageName==="bibliotecas")renderLibraries();if(pageName==="seleccion")renderSelection();if(pageName==="familia")family?.render();if($("#detail-dialog").open)openDetail($("#detail-dialog").dataset.book)}
  function toggle(id){const b=byId.get(id);if(!b)return;if(Object.hasOwn(saved,id)){delete saved[id];toast("Quitado de tu lista")}else{let r=firstLocation(b);if(pageName==="bibliotecas"&&selectedSector)r=b.locations.find(x=>matching(x,selectedSector.lib,selectedSector.shelf,selectedSector.area))||r;saved[id]={location:r.id,done:false};toast("Guardado en Para pedir")}sync()}
  function reset(){locationFilter=null;quick="";$("#search").value="";$("#genre").value="";$("#library").value="";$("#length").value="";$("#sort").value="recommended";page=1;renderCatalog()}
  async function copyList(){const picks=selectedRecords().sort((a,b)=>compareLocation(a.record,b.record));const text="Para pedir · Biblioteca de Rosita\n\n"+picks.map(p=>(p.done?"✓ ":"• ")+p.book.title+" — "+p.book.author+"\n  "+locationText(p.record)).join("\n");try{await navigator.clipboard.writeText(text);toast("Lista copiada")}catch{const ta=document.createElement("textarea");ta.value=text;document.body.append(ta);ta.select();const ok=document.execCommand("copy");ta.remove();toast(ok?"Lista copiada":"No se pudo copiar. Usá Imprimir.")}}
  document.addEventListener("click",e=>{
    const btn=e.target.closest("[data-action]");if(!btn)return;
    const a=btn.dataset.action,id=btn.dataset.id,b=byId.get(id);
    if(a==="toggle")toggle(id);
    else if(a==="detail")openDetail(id);
    else if(a==="family-login"){closeDetail();navigate("familia")}
    else if(a==="locate"&&b)actionLocation(b);
    else if(a==="locate-record"){const r=recById.get(id);const b=books.find(x=>x.locations.some(l=>l.id===id));if(r&&b)actionLocation(b,id)}
    else if(a==="quick"){quick=btn.dataset.value;$("#genre").value="";page=1;renderCatalog()}
    else if(a==="page"){page=Number(btn.dataset.value);renderCatalog();$("#catalog-title").scrollIntoView({block:"start"})}
    else if(a==="reset")reset();
    else if(a==="reset-location"){locationFilter=null;page=1;renderCatalog()}
    else if(a==="sector"||a==="selection-sector"){selectedSector={lib:btn.dataset.lib,shelf:Number(btn.dataset.shelf),area:btn.dataset.area};if(a==="selection-sector"){located=selectedRecords().map(p=>p.record);navigate("bibliotecas")}renderLibraries();$("#shelf-results").scrollIntoView({block:"nearest"})}
    else if(a==="browse-sector"){locationFilter={...selectedSector};quick="";$("#search").value="";$("#genre").value="";$("#library").value="";$("#length").value="";page=1;navigate("catalogo");renderCatalog()}
    else if(a==="clear-locate"){located=null;renderLibraries()}
    else if(a==="jump-cabinet"){document.getElementById(btn.dataset.target)?.scrollIntoView({block:"start",behavior:"smooth"})}
    else if(a==="copy-list")copyList();
    else if(a==="print")window.print();
  });
  document.addEventListener("change",e=>{
    const el=e.target,a=el.dataset.action,id=el.dataset.id;if(a==="found"&&saved[id]){saved[id].done=el.checked;persist();renderSelection()}else if(a==="choose-copy"&&saved[id]&&byId.get(id)?.locations.some(r=>r.id===el.value)){saved[id].location=el.value;saved[id].done=false;persist();renderSelection()}
  });
  $("#filters").addEventListener("submit",e=>e.preventDefault());$("#search").addEventListener("input",()=>{page=1;renderCatalog()});for(const s of ["#genre","#library","#sort","#length"])$(s).addEventListener("change",()=>{if(s==="#genre")quick="";page=1;renderCatalog()});
  $("#filter-toggle").addEventListener("click",()=>{const button=$("#filter-toggle"),expanded=button.getAttribute("aria-expanded")==="true";button.setAttribute("aria-expanded",!expanded);$("#advanced-filters").classList.toggle("open",!expanded)});
  $("#grid-button").addEventListener("click",()=>{view="grid";try{localStorage.setItem("rosita-view",view)}catch{}renderCatalog()});$("#list-button").addEventListener("click",()=>{view="list";try{localStorage.setItem("rosita-view",view)}catch{}renderCatalog()});
  $("#close-detail").addEventListener("click",closeDetail);$("#detail-dialog").addEventListener("click",e=>{if(e.target===$("#detail-dialog"))closeDetail()});
  Promise.all([fetch("data/catalogo.json?v=7").then(r=>{if(!r.ok)throw Error("No se pudo descargar el catálogo");return r.json()}),fetch("data/longitudes.json?v=5").then(r=>r.ok?r.json():{}).catch(()=>({})),fetch("data/descripciones.json?v=4").then(r=>r.ok?r.json():{}).catch(()=>({})),fetch("data/rosita.json?v=3").then(r=>r.ok?r.json():{}).catch(()=>({}))]).then(([data,lengths,descriptions,rosita])=>{
    lengthData=lengths.bands||{};descriptionData=descriptions.entries||{};rositaData=rosita||{};
    records=data.records.filter(r=>r.id&&((r.library==="P"&&r.shelf===0)||(hasLocation(r)&&r.shelf>=1&&r.shelf<=libraries[r.library].total)));
    groupRecords();
    const genres=[...new Set(books.map(b=>b.genre).filter(Boolean))].sort(cmp);$("#genre").innerHTML='<option value="">Todos los géneros</option>'+genres.map(g=>'<option value="'+esc(g)+'">'+esc(g)+'</option>').join("");
    const identified=books.filter(b=>b.confidence!=="Pendiente").length;$("#intro-stats").textContent=identified+" títulos identificados · 3 bibliotecas";
    loading=false;family?.init({books,records,locationText,toast,cover,addButton,removeSelections:ids=>{for(const id of ids)delete saved[id];persist();},onAvailability:()=>{if(pageName==="catalogo")renderCatalog();if(pageName==="rosita")renderRosita();if(pageName==="bibliotecas")renderLibraries();if(pageName==="seleccion")renderSelection();if($("#detail-dialog").open&&!$("#detail-dialog").querySelector?.("form:focus-within"))openDetail($("#detail-dialog").dataset.book)},onChange:()=>{if(pageName==="catalogo")renderCatalog();if(pageName==="rosita")renderRosita();if(pageName==="seleccion")renderSelection();if(pageName==="bibliotecas")renderLibraries();if($("#detail-dialog").open)openDetail($("#detail-dialog").dataset.book)}});route();
  }).catch(err=>{$("#books").setAttribute("aria-busy","false");$("#books").innerHTML='<div class="notice"><h2>El catálogo no pudo cargarse</h2><p>Volvé a intentar en unos momentos.</p><button onclick="location.reload()" class="secondary-btn" style="margin:auto">Reintentar</button></div>';$("#intro-stats").textContent="Catálogo no disponible";console.error(err)});
  route();
})();
