const assert=require("node:assert/strict"),fs=require("node:fs"),vm=require("node:vm"),path=require("node:path");
const code=fs.readFileSync(path.join(__dirname,"../assets/hero.js"),"utf8");
function run({reduce=false,hash=""}={}){
 let seq=0,queue=new Map(),words=[],events={},docEvents={},motionEvents={},click;
 const cls=new Set(),word={set textContent(s){words.push(s);this.value=s},get textContent(){return this.value},value:"descubrir."};
 const phrase={classList:{add:x=>cls.add(x),remove:x=>cls.delete(x)}};
 const stop={hidden:true,addEventListener:(k,fn)=>click=fn};
 const motion={matches:reduce,addEventListener:(k,fn)=>motionEvents[k]=fn};
 const location={hash};
 const document={hidden:false,querySelector:s=>({"#hero-word":word,".hero-phrase":phrase,"#hero-stop":stop}[s]),addEventListener:(k,fn)=>docEvents[k]=fn};
 const window={matchMedia:()=>motion,addEventListener:(k,fn)=>events[k]=fn};
 vm.runInNewContext(code,{document,location,window,setTimeout:(fn,ms)=>{queue.set(++seq,{fn,ms});return seq},clearTimeout:id=>queue.delete(id)});
 const step=()=>{const entry=queue.entries().next().value;if(!entry)return false;queue.delete(entry[0]);entry[1].fn();return true};
 function drain(){let n=0;while(step())assert.ok(++n<300,"Animation must complete")}
 return {word,words,cls,stop,motion,location,queue,step,drain,events,docEvents,motionEvents,click};
}
const a=run();assert.equal(a.stop.hidden,false);assert.equal(a.word.value,"");a.drain();
for(const w of ["descubrir.","imaginar.","emocionarse.","compartir."])assert.ok(a.words.includes(w),w);
assert.equal(a.word.value,"descubrir.");assert.equal(a.stop.hidden,true);assert.equal(a.queue.size,0);assert.equal(a.cls.size,0);
a.events.hashchange();assert.equal(a.queue.size,0,"no restart");
const reduced=run({reduce:true});assert.equal(reduced.word.value,"descubrir.");assert.equal(reduced.queue.size,0);
const other=run({hash:"#rosita"});assert.equal(other.queue.size,0);other.location.hash="#catalogo";other.events.hashchange();other.step();assert.equal(other.word.value,"d");other.location.hash="#rosita";other.events.hashchange();assert.equal(other.queue.size,0);assert.equal(other.word.value,"descubrir.");
const skipped=run();skipped.step();skipped.click();assert.equal(skipped.word.value,"descubrir.");assert.equal(skipped.queue.size,0);assert.equal(skipped.stop.hidden,true);
const changing=run();changing.step();changing.motion.matches=true;changing.motionEvents.change();assert.equal(changing.word.value,"descubrir.");assert.equal(changing.queue.size,0);
console.log("OK: la animación completa un solo ciclo; se detiene por elección, navegación o movimiento reducido.");
