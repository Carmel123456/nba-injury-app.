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
