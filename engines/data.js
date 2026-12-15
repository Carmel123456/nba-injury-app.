'use strict';
function observation({id,source,observedAt,effectiveAt,value}){
 if(typeof id!=='string'||!id.trim()||typeof source!=='string'||!source.trim()||!Number.isFinite(Date.parse(observedAt))||!Number.isFinite(Date.parse(effectiveAt)))throw Error('Invalid observation');
 return {id,source,observedAt,effectiveAt,value,schemaVersion:1,verification:'unverified'};
}
function sourceCache({max=128,ttl=30000,stale=300000,clock=Date.now}={}){
 if(!Number.isInteger(max)||max<1||ttl<0||stale<ttl)throw Error('Invalid cache configuration');
 const entries=new Map(),pending=new Map();
 return {async get(key,load){
 const old=entries.get(key),now=clock();
 if(old&&now-old.time<ttl)return {value:old.value,state:'fresh',observedAt:old.time};
 if(pending.has(key))return pending.get(key);
 if(pending.size>=max)throw Error('Source concurrency limit');
 const task=Promise.resolve().then(load).then(value=>{
 if(value==null)throw Error('Missing source value');
 const time=clock();entries.delete(key);entries.set(key,{value,time});
 while(entries.size>max)entries.delete(entries.keys().next().value);
 return {value,state:'fresh',observedAt:time};
 }).catch(error=>{if(old&&clock()-old.time<=stale)return {value:old.value,state:'stale',observedAt:old.time};throw error;}).finally(()=>pending.delete(key));
 pending.set(key,task);return task;
 }};
}
module.exports={observation,sourceCache};

// Only idempotent reads may enter this adapter. Never retry a rejected credential.
function reader({entries=new Map(),limit=500,byteBudget=32000000,parallel=12,clock=Date.now,
 sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms))}={}){
 const pending=new Map();
 if(!Number.isSafeInteger(byteBudget)||byteBudget<1||!Number.isSafeInteger(limit)||limit<1)throw Error('Invalid read cache budget');
 const health={hits:0,joined:0,retries:0,failures:0,reads:0};
 async function read(key,url,ttl){
  const old=entries.get(key);
  if(old&&clock()-old.time<ttl){health.hits++;return old.data;}
  if(pending.has(key)){health.joined++;return pending.get(key);}
  if(pending.size>=parallel)throw Error('Read limit');
  const task=(async()=>{
   const signal=AbortSignal.timeout(15000);
   for(let i=0;i<2;i++){
    health.reads++;
    const response=await fetch(url,{signal});
    if(i===0&&[502,503,504].includes(response.status)&&!response.headers.has('retry-after')){
     health.retries++;await response.body?.cancel();await sleep(250);continue;
    }
    if(!response.ok){await response.body?.cancel();throw Error('Source HTTP '+response.status);}
    const bytes=await boundedBody(response,8000000);
    const data=JSON.parse(bytes);
    if(data==null)throw Error('Missing source value');
    entries.delete(key);
    entries.set(key,{data,time:clock(),size:bytes.length});
    let used=0;
    for(const entry of entries.values())used+=entry.size||0;
    while(entries.size>limit||used>byteBudget){
     const oldest=entries.keys().next().value;
     used-=entries.get(oldest).size||0;
     entries.delete(oldest);
    }
    return data;
   }
  })();
  pending.set(key,task);
  try{return await task;}catch(e){health.failures++;throw e;}finally{pending.delete(key);}
 }
 return {read,metrics:()=>({...health,pending:pending.size,entries:entries.size})};
}
function identity(provider,type,id){
 if(![provider,type,id].every(x=>typeof x==='string'&&/^[\w.-]{1,128}$/.test(x)))throw Error('Invalid identity');
 return [provider,type,id].join(':');
}
module.exports.reader=reader;
module.exports.identity=identity;

// Enforce the decoded size too, even when the upstream response is compressed.
async function boundedBody(response,limit){
 if(Number(response.headers.get('content-length'))>limit){
  await response.body?.cancel();
  throw Error('Source response too large');
 }
 const chunks=[];
 let size=0;
 for await(const chunk of response.body||[]){
  size+=chunk.byteLength;
  if(size>limit)throw Error('Source response too large');
  chunks.push(chunk);
 }
 return Buffer.concat(chunks,size);
}
module.exports.boundedBody=boundedBody;
