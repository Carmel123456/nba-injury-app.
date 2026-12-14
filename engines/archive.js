'use strict';
const {createHash}=require('node:crypto');
function archive({budget=512*1024,ttl=86400000,clock=Date.now}={}){
 if(!Number.isSafeInteger(budget)||budget<1||!Number.isSafeInteger(ttl)||ttl<1)throw Error('Bad retention');
 const records=new Map();
 let bytes=0,evicted=0;
 function remove(id){
  bytes-=records.get(id).size;records.delete(id);evicted++;
 }
 function prune(){
  for(const [id,r] of records){
   if(clock()-r.time<ttl)break;
   remove(id);
  }
 }
 function write(fact){
  if(!fact?.id||!fact.source||!Number.isFinite(Date.parse(fact.observedAt))||!fact.verification||!fact.schemaVersion)throw Error('Missing provenance');
  prune();
  const payload=JSON.stringify(fact),size=Buffer.byteLength(payload);
  if(size>budget)return false;
  const digest=createHash('sha256').update(payload).digest('hex');
  if(records.has(digest))return false;
  while(bytes+size>budget)remove(records.keys().next().value);
  records.set(digest,{payload,size,time:clock()});bytes+=size;
  return true;
 }
 return {write,read(){prune();return [...records.values()].map(r=>JSON.parse(r.payload));},
  usage(){prune();return {bytes,budget,ttl,evicted,count:records.size};}};
}
module.exports={archive};
