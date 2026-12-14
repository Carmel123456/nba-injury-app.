'use strict';
const fields=['pts','reb','ast','stl','blk','tov','fgm','fga','fg3m','fg3a','ftm','fta','minutes'];
function aggregate(games){
 const totals=Object.fromEntries(fields.map(k=>[k,0])),counts=Object.fromEntries(fields.map(k=>[k,0])),seen=new Set();let played=0;
 for(const g of games){
 if(!g||g.completed!==true||g.played!==true||typeof g.id!=='string'||!g.id||seen.has(g.id))continue;
 seen.add(g.id);played++;
 for(const k of fields)if(typeof g[k]==='number'&&Number.isFinite(g[k])&&g[k]>=0){totals[k]+=g[k];counts[k]++;}
 }
 const complete=k=>played>0&&counts[k]===played;
 const pct=(m,a)=>complete(m)&&complete(a)&&totals[a]>0&&totals[m]<=totals[a]?100*totals[m]/totals[a]:null;
 return {played,totals:Object.fromEntries(fields.map(k=>[k,complete(k)?totals[k]:null])),averages:Object.fromEntries(fields.map(k=>[k,complete(k)?totals[k]/played:null])),fgPct:pct('fgm','fga'),threePct:pct('fg3m','fg3a'),ftPct:pct('ftm','fta'),coverage:played&&fields.every(complete)?'complete':'partial'};
}
module.exports={aggregate};
