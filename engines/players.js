'use strict';
const {identity}=require('./data');
const {aggregate}=require('./stats');
function rosterHistory(){
 const periods=new Map(),games=new Map();
 function observe({time,players}){
  const seen=new Map();
  for(const p of players)seen.set(String(p.id),(seen.get(String(p.id))||0)+1);
  return players.map(p=>{
   if(!/^\d+$/.test(p.id)||!/^\d+$/.test(p.teamId)||seen.get(String(p.id))!==1||!Number.isFinite(time))return {...p,identityConflict:true};
   const id=identity('espn','player',String(p.id));
   const list=periods.get(id)||[],last=list.at(-1);
   if(last&&time<=last.lastSeen&&last.teamId!==p.teamId)return {...p,identityConflict:true};
   if(!last||time>last.lastSeen){
    if(last?.teamId===p.teamId)last.lastSeen=time;
    else list.push({teamId:p.teamId,firstSeen:time,lastSeen:time});
   }
   periods.set(id,list.slice(-12));
   if(periods.size>1200)periods.delete(periods.keys().next().value);
   return {...p,internalId:id,membership:{...list.at(-1)}};
  });
 }
 function record(player,row){
  if(!row.completed||!row.played||!/^\d+$/.test(player))return;
  const key=identity('espn','player',String(player)),all=games.get(key)||new Map();
  all.set(row.id,row);if(all.size>100)all.delete(all.keys().next().value);
  games.set(key,all);if(games.size>800)games.delete(games.keys().next().value);
 }
 function summary(id){
  const key=identity('espn','player',String(id));
  return {id:key,periods:structuredClone(periods.get(key)||[]),stats:aggregate([...(games.get(key)?.values()||[])]),scope:'observed_games_only'};
 }
 return {observe,record,summary};
}
module.exports={rosterHistory};
