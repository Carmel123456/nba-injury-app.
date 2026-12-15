'use strict';
const {table}=require('./standings');
const {schedule}=require('./schedule');
const {archive}=require('./archive');
const {observation}=require('./data');
function insights(){
 const store=archive(),dates=new Map();
 let last,previous;
 function season(data){
  if(previous===data&&last?.updatedAt===data.updatedAt&&last?.year===data.year)return last;
  if(last?.year!==data.year)dates.clear();
  const results=table(data.games);
  const rest=schedule(data.games,'America/New_York',dates);
  const observedAt=new Date(data.updatedAt).toISOString();
  const teams=results.rows.map(row=>{
   const r=rest.get(row.id);
   const uncertain=data.missing.length||data.skipped||results.rejected;
   return {...row,maxWins:uncertain?null:row.maxWins,tieUnresolved:!!(row.tieUnresolved||(uncertain&&row.headToHead!==null)),rest:r||null,venueChanges:r?.venuePairs?r.venueChanges:null,
    id:row.id,recordId:'season:'+data.year+':team:'+row.id};
  });
  const completed=data.games.filter(g=>g?.completed&&Number.isFinite(Date.parse(g.date)));
  const effectiveAt=completed.map(g=>g.date).sort().at(-1)||null;
  previous=data;
  last={year:data.year,updatedAt:data.updatedAt,observedAt,effectiveAt,schemaVersion:1,source:'ESPN',
   verification:'derived',coverage:data.missing.length||data.skipped||results.rejected||teams.length!==30?'partial':'provided_games_only',
   teams,rejected:results.rejected,zone:'America/New_York',officialTieBreaks:false};
  if(effectiveAt)store.write({...observation({id:'season:'+data.year,observedAt,effectiveAt,source:'ESPN',value:teams}),verification:'derived'});
  return last;
 }
 return {season,usage:store.usage,history:id=>store.read().map(r=>({at:r.observedAt,record:r.value.find(x=>x.id===id)})).filter(x=>x.record)};
}
function concentration(players){
 const groups=new Map();
 for(const player of players){
  if(!Number.isSafeInteger(player.salary)||player.salary<=0||!player.team)continue;
  if(!groups.has(player.team))groups.set(player.team,new Map());
  groups.get(player.team).set(player.name,player.salary);
 }
 return [...groups].map(([team,items])=>{
  const values=[...items.values()].sort((a,b)=>b-a);
  const total=values.reduce((a,b)=>a+b,0);
  return {id:'jjnba:team:'+team,team,count:values.length,total,topThree:values.length>=3?values.slice(0,3).reduce((a,b)=>a+b)/total:null};
 }).sort((a,b)=>(b.topThree??-1)-(a.topThree??-1));
}
module.exports={insights,concentration};
