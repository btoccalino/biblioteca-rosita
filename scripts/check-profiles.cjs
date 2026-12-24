const assert=require("node:assert/strict"),fs=require("node:fs"),path=require("node:path"),vm=require("node:vm");
const read=p=>fs.readFileSync(path.join(__dirname,"..",p),"utf8");
const icons=read("assets/icons.js"),warnings=[];
const ctx={window:{},console:{warn:x=>warnings.push(x)}}; vm.runInNewContext(icons,ctx);
const sources=["index.html","assets/app.js","assets/family.js"].map(read).join("\n");
const names=new Set([...sources.matchAll(/(?:icon\(["']|data-icon=["'])([A-Za-z0-9-]+)/g)].map(m=>m[1]));
for(const n of ["book","heart","science","column","compass","feather","search","check","plus","flower","note","checklist","switch","user","bookmark","bag"])names.add(n);
for (const n of names){const svg=ctx.window.rositaIcon(n);assert.match(svg,/viewBox="0 0 24 24"/);assert.match(svg,/aria-hidden="true"/);assert.match(svg,/<\/(svg)>$/);}
assert.deepEqual(warnings,[]);
const data=JSON.parse(read("data/rosita.json")),records=JSON.parse(read("data/catalogo.json")).records;
for(const x of [...data.editorial,...data.editorial_notes,...data.sample_notes])assert.ok(records.some(r=>r.id===x.book_id));
assert.equal(data.recommendations.length,0,"No invented Rosita recommendations");
assert.equal(data.notes.length,0,"No invented Rosita quotes");
assert.equal(data.sample_notes.length,1);assert.match(read("assets/app.js"),/Texto de muestra, no escrito por Rosita/);
const migration=read("backend/profile-access.sql");assert.match(migration,/for update/);assert.match(migration,/interval '24 hours'/);assert.match(migration,/revoke all on function public\.rosita_profile_directory/);
console.log("OK: all "+names.size+" referenced icon names resolve; editorial data, attribution and profile security checks.");
