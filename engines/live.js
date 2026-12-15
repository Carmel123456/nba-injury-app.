'use strict';
async function snapshot(days,read,updated,clock=Date.now){
 const settled=await Promise.allSettled([...new Set(days)].map(async day=>{
  const games=await read(day),at=updated(day);
  if(!Array.isArray(games)||!Number.isFinite(at)||at>clock()||games.some(g=>!g?.id))throw Error('Missing source');
  return {games,at};
 }));
 const valid=settled.filter(r=>r.status==='fulfilled').map(r=>r.value);
 if(!valid.length)throw Error('No scoreboard coverage');
 const byId=new Map();
 for(const {games} of valid.sort((a,b)=>a.at-b.at)){
  for(const g of games)if(!byId.get(g.id)?.completed||g.completed)byId.set(g.id,g);
 }
 const observedAt=valid[0].at;
 return {games:[...byId.values()].filter(g=>g.state==='in'&&!g.completed),observedAt,
  coverage:valid.length===new Set(days).size?'provided_days_only':'partial',
  stale:clock()-observedAt>90000,source:'ESPN',schemaVersion:1,verification:'provider_only'};
}
module.exports={snapshot};
