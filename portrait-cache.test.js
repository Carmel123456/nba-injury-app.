'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const source=fs.readFileSync(__dirname+'/app.js','utf8');
const block=source.slice(source.indexOf('// The roster provider\'s current portrait endpoint.'),source.indexOf("app.get('/trade-rules.js'"));
const png=Buffer.from('89504e470d0a1a0a','hex');
function harness(){
 let now=1000,active=0,max=0,fetches=0,handler;
 const wait=[];
 const context=vm.createContext({Buffer,AbortSignal,Date:{now:()=>now},
  getRoute:(_path,fn)=>handler=fn,boundedBody:async r=>r.data,
  fetch:async()=>{fetches++;active++;max=Math.max(max,active);
   return new Promise(resolve=>wait.push(ok=>{active--;resolve({ok,headers:{get:()=> 'image/png'},data:png});}));}
 });
 const api=vm.runInContext(block+'\n;({portraits,portraitPending,portraitQueue})',context);
 const request=id=>{let status=200;return Promise.resolve(handler({params:{id:String(id)}},{sendStatus(n){status=n;},type(){return this;},set(){return this;},send(){}})).then(()=>status);};
 const tick=()=>new Promise(resolve=>setImmediate(resolve));
 return {api,request,wait,tick,stats:()=>({active,max,fetches}),advance:n=>now+=n};
}
test('portrait downloads coalesce across queued and active requests; at most five fetches',async()=>{
 const h=harness();
 const jobs=Array.from({length:12},(_,i)=>h.request(i+1));
 const duplicate=h.request(12);
 await h.tick();
 assert.equal(h.stats().active,5);assert.equal(h.api.portraitPending.size,12);
 while(h.api.portraitPending.size){for(const release of h.wait.splice(0))release(true);await h.tick();}
 assert.equal(h.stats().max,5);assert.equal(h.stats().fetches,12);
 assert.deepEqual(await Promise.all([...jobs,duplicate]),Array(13).fill(200));
 assert.equal(await h.request(12),200);assert.equal(h.stats().fetches,12);
});
test('failed portrait cached only until fixed retry deadline, then fetched again',async()=>{
 const h=harness();const first=h.request(1);await h.tick();h.wait.shift()(false);assert.equal(await first,404);
 h.advance(299999);assert.equal(await h.request(1),404);assert.equal(h.stats().fetches,1);
 h.advance(1);const retry=h.request(1);await h.tick();h.wait.shift()(true);assert.equal(await retry,200);assert.equal(h.stats().fetches,2);
});
test('portrait work queue is bounded and settled cache never exceeds 96 entries',async()=>{
 const h=harness();const jobs=Array.from({length:85},(_,i)=>h.request(i+1));await h.tick();
 assert.equal(await h.request(86),429);
 while(h.api.portraitPending.size){for(const release of h.wait.splice(0))release(true);await h.tick();}
 await Promise.all(jobs);
 for(let i=86;i<106;i++){const result=h.request(i);await h.tick();h.wait.shift()(true);assert.equal(await result,200);}
 assert.equal(h.api.portraits.size,96);
 assert.equal(h.api.portraitPending.size,0);
});
