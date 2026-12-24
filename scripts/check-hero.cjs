const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../assets/hero.js"),"utf8");
function run({reduce=false,hash=""}={}){
 let seq=0,queue=new Map(),words=[],events={},docEvents={},motionEvents={};
 const cls=new Set(),word={set textContent(s){words.push(s);this.value=s},get textContent(){return this.value},value:"descubrir."};
 const phrase={classList:{add:x=>cls.add(x),remove:x=>cls.delete(x)}};
 const motion={matches:reduce,addEventListener:(k,fn)=>motionEvents[k]=fn};
 const location={hash};
 const document={hidden:false,querySelector:s=>({"#hero-word":word,".hero-phrase":phrase}[s]),addEventListener:(k,fn)=>docEvents[k]=fn};
 const window={matchMedia:()=>motion,addEventListener:(k,fn)=>events[k]=fn};
 vm.runInNewContext(code,{document,location,window,setTimeout:(fn,ms)=>{queue.set(++seq,{fn,ms});return seq},clearTimeout:id=>queue.delete(id)});
 const step=()=>{const entry=queue.entries().next().value;if(!entry)return false;queue.delete(entry[0]);entry[1].fn();return true};
 return {word,words,cls,motion,location,document,queue,step,events,docEvents,motionEvents};
}
const a=run();assert.equal(a.word.value,"");for(let i=0;i<500;i++)assert.ok(a.step(),"Cycle must continue");
for(const w of ["descubrir.","imaginar.","emocionarse.","compartir."])assert.ok(a.words.filter(x=>x===w).length>=4,w);
assert.equal(a.queue.size,1);a.events.hashchange();assert.equal(a.queue.size,1,"no duplicate timers");
const reduced=run({reduce:true});assert.equal(reduced.word.value,"descubrir.");assert.equal(reduced.queue.size,0);
const other=run({hash:"#rosita"});assert.equal(other.queue.size,0);other.location.hash="#catalogo";other.events.hashchange();other.step();assert.equal(other.word.value,"d");other.location.hash="#rosita";other.events.hashchange();assert.equal(other.queue.size,0);assert.equal(other.word.value,"descubrir.");other.location.hash="#catalogo";other.events.hashchange();assert.equal(other.queue.size,1);
const changing=run();changing.step();changing.motion.matches=true;changing.motionEvents.change();assert.equal(changing.word.value,"descubrir.");assert.equal(changing.queue.size,0);changing.motion.matches=false;changing.motionEvents.change();assert.equal(changing.queue.size,1);
changing.document.hidden=true;changing.docEvents.visibilitychange();assert.equal(changing.queue.size,0);changing.document.hidden=false;changing.docEvents.visibilitychange();assert.equal(changing.queue.size,1);
assert.doesNotMatch(fs.readFileSync(path.join(__dirname,"../index.html"),"utf8"),/Detener animación|hero-stop/);
console.log("OK: ciclo continuo, sin botón; navegación, pestaña oculta y movimiento reducido sin timers duplicados.");
