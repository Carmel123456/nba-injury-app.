'use strict';
function standings(teams,games){
 const rows=new Map(teams.map(id=>[id,{id,wins:0,losses:0}])),seen=new Set();
 let rejected=0;
 for(const g of games){
 if(!g||g.completed!==true)continue;
 if(typeof g.id!=='string'||!g.id||seen.has(g.id)||!rows.has(g.home)||!rows.has(g.away)||g.home===g.away||!Number.isInteger(g.homeScore)||!Number.isInteger(g.awayScore)||g.homeScore<0||g.awayScore<0||g.homeScore===g.awayScore){rejected++;continue;}
 seen.add(g.id);
 const home=rows.get(g.home),away=rows.get(g.away);
 if(g.homeScore>g.awayScore){home.wins++;away.losses++;}else{away.wins++;home.losses++;}
 }
 const result=[...rows.values()].map(r=>({...r,pct:r.wins+r.losses?r.wins/(r.wins+r.losses):null}));
 result.sort((a,b)=>(b.pct??-1)-(a.pct??-1)||a.id.localeCompare(b.id));
 for(const r of result)r.tieUnresolved=r.pct!==null&&result.some(o=>o.id!==r.id&&o.pct===r.pct);
 return {rows:result,rejected,coverage:'provided_games_only',officialTieBreaks:false};
}
module.exports={standings};
function table(games){
 const ids=new Set(),results=[],seen=new Set(),remaining=new Map(),names=new Map();
 let skipped=0;
 const score=v=>Number.isSafeInteger(Number(v))&&/^\d+$/.test(String(v))?Number(v):null;
 for(const g of games){
  if(g?.type!==2||/CANCEL/i.test(g.status))continue;
  if(!g.id||seen.has(g.id)||!Array.isArray(g.teams)||g.teams.length!==2||g.teams.some(t=>!t)){skipped++;continue;}
  const h=g.teams.find(t=>t.side==='home'),a=g.teams.find(t=>t.side==='away');
  if(!h?.id||!a?.id||a.id===h.id){skipped++;continue;}
  seen.add(g.id);
  for(const t of [h,a]){
   ids.add(t.id);names.set(t.id,t.name);
   if(!g.completed&&!/CANCEL/i.test(g.status))remaining.set(t.id,(remaining.get(t.id)||0)+1);
  }
  results.push({id:g.id,home:h.id,away:a.id,completed:g.completed,homeScore:score(h.score),awayScore:score(a.score)});
 }
 const result=standings([...ids],results);
 result.rejected+=skipped;
 for(const r of result.rows){
  r.name=names.get(r.id);r.remaining=remaining.get(r.id)||0;r.maxWins=r.wins+r.remaining;
  const linked=result.rows.filter(x=>x.pct!==null&&x.pct===r.pct);
  r.headToHead=null;
  if(result.rejected||linked.length!==2)continue;
  const pair=linked.map(x=>x.id);
  const meetings=results.filter(g=>pair.includes(g.home)&&pair.includes(g.away));
  const direct=standings(pair,meetings);
  if(!direct.rejected&&meetings.length&&meetings.every(g=>g.completed)){
   const record=direct.rows.find(x=>x.id===r.id);
   r.headToHead=record.pct;r.tieUnresolved=record.tieUnresolved;
  }
 }
 result.rows.sort((a,b)=>(b.pct??-1)-(a.pct??-1)||(b.headToHead??0)-(a.headToHead??0));
 return result;
}
module.exports.table=table;
