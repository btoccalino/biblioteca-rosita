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
 function recommend(books,{readings=[],favorites=[],genres=[],ratings=[],owned=[],unavailable=[]}={},limit=12){
   const ids=new Map(books.map(b=>[b.id,b])), authorScores=new Map(),genreScores=new Map(),lengthScores=new Map();
   const readIds=new Set(readings.map(r=>r.book_id)),favIds=new Set(favorites.map(f=>typeof f==="string"?f:f.book_id)),ownedIds=new Set(owned),unavailableIds=new Set(unavailable);
   const rated=new Map(ratings.filter(r=>Number.isInteger(r.stars)&&r.stars>=1&&r.stars<=5).map(r=>[r.book_id,r.stars]));
   // Explicit ratings supersede inferred affinity. No stochastic component or external service.
   // Reading a title is a weak signal, favoriting it is a much stronger one.
   const starWeight={1:-9,2:-5,3:0,4:6,5:10};
   for(const g of genres)add(genreScores,typeof g==="string"?g:g.genre,8);
   const signals=new Map();
   for(const r of readings)signals.set(r.book_id,r.state==="read"?1:0.5);
   for(const id of favIds)signals.set(id,6);
   for(const [id,stars] of rated)signals.set(id,starWeight[stars]);
   const likedAuthors=new Set(),likedGenres=new Set();
   // Stable order, even if a data source returns preferences in a different order.
   for(const [id,weight] of [...signals].sort(([a],[b])=>a.localeCompare(b,"es"))){
     const b=ids.get(id);if(!b)continue;
     if(weight!==0){
       add(genreScores,b.genre,weight);
       if(b.author&&!normalize(b.author).includes("identificar"))add(authorScores,normalize(b.author),weight*1.3);
       if(b.length&&b.length!=="unknown")add(lengthScores,b.length,weight*.3);
     }
     if(rated.get(id)>=4){likedAuthors.add(normalize(b.author));likedGenres.add(b.genre)}
   }
   const personalized=genres.length>0||[...signals.keys()].some(id=>ids.has(id));
   const candidates=books.filter(b=>b.confidence==="Alta"&&!readIds.has(b.id)&&!favIds.has(b.id)&&!rated.has(b.id)&&!ownedIds.has(b.id)&&!unavailableIds.has(b.id)&&b.category!=="Colección").map(b=>{
     const name=normalize(b.author),author=authorScores.get(name)||0,genre=genreScores.get(b.genre)||0;
     const relatedScores=[...genreScores].filter(([g])=>related(g,b.genre)).map(([,s])=>s);
     const adjacent=Math.max(0,...relatedScores)*.22+Math.min(0,...relatedScores)*.12;
     const length=lengthScores.get(b.length)||0,feature=b.feature>=0?Math.max(.1,3-b.feature*.08):0;
     const specific=author*1.6+genre+adjacent+length*.25;
     const reason=author>0?(likedAuthors.has(name)?"Valoraste bien a este autor":"Ya elegiste obras de este autor"):genre>0?(likedGenres.has(b.genre)?"Valoraste bien libros de este género":"Coincide con tus géneros y lecturas"):adjacent>0?"Un género cercano a tus intereses":"Para descubrir algo distinto";
     return {book:b,score:specific+feature+(b.description?0.25:0),reason};
   }).sort((a,b)=>b.score-a.score||a.book.title.localeCompare(b.book.title,"es")||String(a.book.id).localeCompare(String(b.book.id),"es"));
   const counts={},authors={},result=[];
   for(const c of candidates){if(personalized&&c.score<0)continue;const a=normalize(c.book.author),g=c.book.genre;if((counts[g]||0)>=4||(authors[a]||0)>=2)continue;result.push(c);counts[g]=(counts[g]||0)+1;authors[a]=(authors[a]||0)+1;if(result.length>=limit)break}
   return {personalized,items:result};
 }
 const api={recommend,related};if(typeof module!=="undefined"&&module.exports)module.exports=api;else root.rositaRecommendations=api;
})(typeof window!=="undefined"?window:globalThis);
