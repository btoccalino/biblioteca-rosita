"use strict";
(function(root){
 const normalize=s=>String(s||"").normalize("NFD").replace(/[\u0300-\u036f]/g,"").toLowerCase().trim();
 const kin=[
  ["Clásico / ficción literaria","Ficción literaria","Narrativa / cuentos","Poesía","Teatro"],
  ["Policial / suspenso","Aventura / expedición","Novela histórica"],
  ["Historia / biografía","Historia / política argentina","Ciencias sociales / política","Memorias / biografía","Novela histórica"],
  ["Filosofía / pensamiento","Psicología / comportamiento","Reflexión / autoayuda"],
  ["Ciencia / tecnología / naturaleza","Ciencia ficción","Economía / mercados / finanzas","Empresa / gestión"],
  ["Infantil / juvenil","Fantasía","Aventura / expedición","Ciencia ficción"],
  ["Romance","Novela histórica","Ficción literaria"]
 ];
 const related=(g,h)=>g!==h&&kin.some(k=>k.includes(g)&&k.includes(h));
 const add=(map,key,score)=>{if(key)map.set(key,(map.get(key)||0)+score)};
 function recommend(books,{readings=[],favorites=[],genres=[],owned=[],unavailable=[]}={},limit=12){
   const ids=new Map(books.map(b=>[b.id,b])), authorScores=new Map(),genreScores=new Map(), lengthScores=new Map();
   const readIds=new Set(readings.map(r=>r.book_id)),favIds=new Set(favorites.map(f=>typeof f==="string"?f:f.book_id)),ownedIds=new Set(owned),unavailableIds=new Set(unavailable);
   // Explicit genre and favorite choices outweigh a book merely marked read.
   for(const g of genres)add(genreScores,typeof g==="string"?g:g.genre,8);
   for(const [id,weight] of [...readings.map(r=>[r.book_id,r.state==="read"?2:1]),...[...favIds].map(id=>[id,6])]){
     const b=ids.get(id);if(!b)continue;add(genreScores,b.genre,weight);if(b.author&&!normalize(b.author).includes("identificar"))add(authorScores,normalize(b.author),weight*1.3);if(b.length!=="unknown")add(lengthScores,b.length,weight*.4);
   }
   const personalized=genreScores.size>0||authorScores.size>0;
   const candidates=books.filter(b=>b.confidence==="Alta"&&!readIds.has(b.id)&&!favIds.has(b.id)&&!ownedIds.has(b.id)&&!unavailableIds.has(b.id)&&b.category!=="Colección").map(b=>{
     const author=authorScores.get(normalize(b.author))||0, genre=genreScores.get(b.genre)||0;
     const adjacent=Math.max(0,...[...genreScores].filter(([g])=>related(g,b.genre)).map(([,s])=>s*.22));
     const length=lengthScores.get(b.length)||0,feature=b.feature>=0?Math.max(.1,3-b.feature*.08):0;
     const specific=author*1.6+genre+adjacent+length*.25;
     const reason=author>0?"Ya elegiste obras de este autor":genre>0?"Coincide con tus géneros y lecturas":adjacent>0?"Un género cercano a tus intereses": "Para descubrir algo distinto";
     return {book:b,score:specific+feature+(b.description?0.25:0),reason};
   }).sort((a,b)=>b.score-a.score||a.book.title.localeCompare(b.book.title,"es"));
   const counts={},authors={},result=[];
   // Keep series and prolific authors from taking over the entire recommendation shelf.
   for(const c of candidates){if(personalized&&c.score<=0)continue;const a=normalize(c.book.author),g=c.book.genre;if((counts[g]||0)>=4||(authors[a]||0)>=2)continue;result.push(c);counts[g]=(counts[g]||0)+1;authors[a]=(authors[a]||0)+1;if(result.length>=limit)break}
   return {personalized,items:result};
 }
 const api={recommend,related};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.rositaRecommendations=api;
})(typeof window!=="undefined"?window:globalThis);
