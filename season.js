'use strict';
function normalize(event,type){
  const c=event?.competitions?.[0],status=c?.status||{};
  if(!/^\d+$/.test(event?.id)||!c||Number(event.seasonType?.type)!==type)return null;
  const date=Number.isFinite(Date.parse(event.date))?event.date:null;
  const tbd=!date||c.timeValid===false||event.timeValid===false||/TBD|TBA/.test(status.type?.detail||'');
  const teams=(Array.isArray(c.competitors)?c.competitors:[]).filter(Boolean).map(t=>({
    id:String(t.team?.id||''),name:t.team?.displayName||'TBD',side:t.homeAway,
    score:t.score?.displayValue??t.score?.value??(['string','number'].includes(typeof t.score)?t.score:null)
  }));
  return {id:String(event.id),venue:c.venue?.id||null,type,date,tbd,state:status.type?.state||'pre',status:status.type?.name||'',
    completed:status.type?.completed===true,period:status.period,clock:status.displayClock,teams};
}
async function limited(items,limit,run){
  const queue=items.slice();
  await Promise.all(Array.from({length:limit},async()=>{
    while(queue.length)await run(queue.shift());
  }));
}
const parts=new Map();
async function season(year,type,base){
  const key=year+'/'+type;
  const old=parts.get(key);
  if(old?.until>Date.now())return old.task;
  const task=(async()=>{
    const byId=new Map(),missing=[];
    let skipped=0;
    await limited(Array.from({length:30},(_,i)=>i+1),3,async id=>{
      try{
        const r=await fetch(base+'teams/'+id+'/schedule?season='+year+'&seasontype='+type,{signal:AbortSignal.timeout(9000)});
        if(!r.ok)throw Error();
        const d=JSON.parse(await require('./engines/data').boundedBody(r,4000000));
        if(Number(d.team?.id)!==id||!Array.isArray(d.events)||(!d.events.length&&type===2))throw Error();
        if(d.events.length&&(d.requestedSeason?.year!==year||d.requestedSeason.type!==type))throw Error();
        for(const e of d.events){
          const g=normalize(e,type);
          if(!g){skipped++;continue;}
          const prev=byId.get(g.id);
          if(!prev||g.completed||(!prev.completed&&g.state==='in'))byId.set(g.id,g);
        }
      }catch{missing.push(id);}
    });
    if(missing.length===30){
      if(old?.last&&Date.now()-old.last.updatedAt<6*3600000)return {...old.last,missing,stale:true};
      throw Error('No schedules');
    }
    return {year,type,missing,skipped,updatedAt:Date.now(),games:[...byId.values()].sort((a,b)=>(a.date||'Z').localeCompare(b.date||'Z'))};
  })();
  const item={task,last:old?.last,until:Date.now()+1800000};
  parts.set(key,item);
  task.then(d=>{
    if(!d.stale)item.last=d;
    if(d.missing.length)item.until=Math.min(Date.now()+300000,d.updatedAt+6*3600000);
  },()=>{item.until=Date.now()+60000;});
  return task;
}
module.exports={normalize,limited,season};
