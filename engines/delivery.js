'use strict';
const {createHash}=require('node:crypto');
const fs=require('node:fs');
const hash=value=>createHash('sha256').update(JSON.stringify(value)).digest('base64url');
const target=s=>hash([s.endpoint,s.keys.p256dh,s.keys.auth]);
const ttl=kind=>kind==='close'?90000:kind==='daily'?3600000:900000;
function compact(events){
 return events.map(({p,t,from})=>({t,p:{id:p.id,team:p.team,name:p.name,status:p.status,back:p.back},
  from:{status:from?.status},revision:hash([p.date,p.reportAt,p.comment,from?.back,from?.comment])}));
}
function outbox({file,subscriptions,messages,send,disable,now=Date.now,enabled=()=>true}){
 let jobs=[],seen=[],running=null,dirty=false;
 const counts={accepted:0,transient:0,expired:0,rejected:0,storageErrors:0,lookupErrors:0,overflow:0};
 try{
  const state=JSON.parse(fs.readFileSync(file,'utf8'));
  if(state.version!==1||!Array.isArray(state.jobs)||!Array.isArray(state.seen))throw Error();
  jobs=state.jobs.filter(j=>j&&typeof j.id==='string'&&Number.isFinite(j.until)&&Array.isArray(j.events)&&j.events.every(e=>e?.p?.team&&e.p.id)&&
   (!j.bulletin||Array.isArray(j.bulletin.teams)&&j.bulletin.message?.tag)&&
   (j.pending===null||Array.isArray(j.pending)&&j.pending.every(k=>typeof k==='string'))&&
   Number.isFinite(j.next)&&Number.isInteger(j.attempts)&&j.expires>now()).slice(-100);
  seen=state.seen.filter(s=>s?.until>now()&&typeof s.id==='string').slice(-1000);
 }catch(e){if(e.code!=='ENOENT')counts.storageErrors++;}
 function save(){
  try{
   fs.writeFileSync(file+'.tmp',JSON.stringify({version:1,jobs,seen}),{mode:0o600});
   fs.renameSync(file+'.tmp',file);
   dirty=false;
  }catch{counts.storageErrors++;dirty=true;console.error('Delivery queue persistence unavailable');}
 }
 function finish(j){
  jobs=jobs.filter(x=>x!==j);
  seen.push({id:j.id,until:j.until});
  seen=seen.filter(s=>s.until>now()).slice(-1000);
  save();
 }
 function enqueue(ev,bulletin=null,revision=null){
  if(!enabled())return;
  const events=compact(ev);
  const id=hash(bulletin?.message.tag||[revision,events]);
  if(jobs.some(j=>j.id===id)||seen.some(s=>s.id===id&&s.until>now()))return drain();
  // A later report for a player supersedes any undelivered earlier state.
  if(events.length){
   const changed=new Set(events.map(e=>hash([e.p.team,e.p.id])));
   for(const job of jobs)if(!job.bulletin){
    job.events=job.events.filter(e=>!changed.has(hash([e.p.team,e.p.id])));
   }
   jobs=jobs.filter(j=>j.bulletin||j.events.length);
  }
  if(jobs.length>=100){
   jobs.shift();
   counts.overflow++;
   console.error('Delivery queue capacity exceeded');
  }
  const expires=now()+ttl(bulletin?.kind);
  jobs.push({id,events,bulletin,expires,until:bulletin?now()+86400000:expires,next:now(),attempts:0,pending:null});
  save();
  return drain();
 }
 async function attempt(j){
  if(j.expires<=now()){counts.expired++;finish(j);return;}
  j.attempts++;
  j.next=now()+Math.min(240000,30000*2**(j.attempts-1));
  let rows;
  try{rows=await subscriptions();if(!Array.isArray(rows))throw Error();}
  catch{counts.lookupErrors++;save();return;}
  // Snapshot only opaque identifiers. Always re-read keys, opt-outs and quiet hours.
  const prior=j.pending===null?null:new Set(j.pending);
  const tasks=new Map();
  for(const s of rows){
   const recipient=target(s);
   if(tasks.has(recipient))continue;
   const selected=messages(s,j.events,j.bulletin).map(m=>({m,key:hash([recipient,m.tag])}))
    .filter(x=>!prior||prior.has(x.key));
   if(selected.length)tasks.set(recipient,{s,selected});
  }
  const pending=new Set([...tasks.values()].flatMap(t=>t.selected.map(x=>x.key)));
  const checkpoint=()=>{j.pending=[...pending];save();};
  checkpoint();
  const queue=tasks.values();
  let changes=0;
  async function worker(){
   for(const {s,selected} of queue){
    for(const {m,key} of selected){
     if(!enabled()||j.expires<=now()||!jobs.includes(j))return;
     const current=j.bulletin?m:messages(s,j.events,null).find(x=>x.tag===m.tag);
     if(!current){pending.delete(key);continue;}
     try{
      await send(s,current,Math.ceil((j.expires-now())/1000));
      counts.accepted++;
     }catch(e){
      const code=Number(e?.statusCode);
      if(code===404||code===410){
       for(const x of selected)pending.delete(x.key);
       counts.rejected++;
       try{await disable(s);}catch{counts.lookupErrors++;}
       break;
      }
      if(!code||code===408||code===429||code>=500){
       counts.transient++;
       const retry=e?.headers?.['retry-after'];
       const delay=Number.isFinite(Number(retry))?Number(retry):(Date.parse(retry)-now())/1000;
       if(Number.isFinite(delay)&&delay>0)j.next=Math.max(j.next,now()+delay*1000);
       continue;
      }
      counts.rejected++;
     }
     pending.delete(key);
     if(tasks.size<=20||++changes%20===0)checkpoint();
    }
   }
  }
  await Promise.all(Array.from({length:Math.min(4,tasks.size)},worker));
  if(!pending.size)finish(j);else checkpoint();
 }
 function drain(){
  if(!enabled())return;
  if(running)return running;
  running=Promise.resolve().then(async()=>{
   if(dirty)save();
   for(;;){
    const job=jobs.find(j=>j.next<=now()||j.expires<=now());
    if(!job||!enabled())break;
    const {transient,rejected,lookupErrors,expired}=counts;
    await attempt(job);
    if(transient!==counts.transient||rejected!==counts.rejected||lookupErrors!==counts.lookupErrors||expired!==counts.expired){
     console.warn('Delivery summary', {
      transient:counts.transient-transient,rejected:counts.rejected-rejected,
      lookupErrors:counts.lookupErrors-lookupErrors,expired:counts.expired-expired,pendingBatches:jobs.length
     });
    }
   }
  }).finally(()=>{running=null;});
  return running;
 }
 return {enqueue,drain,status:()=>({...counts,pendingBatches:jobs.length,unsaved:dirty})};
}
module.exports={outbox};
