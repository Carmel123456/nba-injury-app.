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
function fromBox(gameId,completed,s){
 const number=x=>!['string','number'].includes(typeof x)||!/^\d+(?:\.\d+)?$/.test(String(x).trim())||!Number.isFinite(Number(x))?null:Number(x);
 const row={id:gameId,completed,played:!!s};
 if(!s)return row;
 for(const key of fields)row[key]=number(s[key.toUpperCase()]);
 row.tov=number(s.TO??s.TOV);
 const match=/^(\d+):([0-5]\d)$/.exec(s.MIN);
 row.minutes=match?Number(match[1])+Number(match[2])/60:number(s.MIN);

 for(const [made,attempts] of [['fgm','fga'],['fg3m','fg3a'],['ftm','fta']]){
  if(row[made]!==null&&row[attempts]!==null&&row[made]>row[attempts])row[made]=row[attempts]=null;
 }
 for(const key of fields)if(key!=='minutes'&&!Number.isSafeInteger(row[key]))row[key]=null;
 row.played=fields.some(k=>row[k]!=null);
 return row;
}
function scoreChanges(plays){
 const seen=new Set();let previous=null,changes=0;
 for(const p of plays){
  if(!p?.id||seen.has(p.id)||![p.homeScore,p.awayScore].every(n=>Number.isInteger(n)&&n>=0))continue;
  seen.add(p.id);
  const lead=Math.sign(p.homeScore-p.awayScore);
  if(lead&&previous&&lead!==previous)changes++;
  if(lead)previous=lead;
 }
 return {leadChanges:seen.size?changes:null,observations:seen.size,coverage:'provided_plays_only'};
}
module.exports.fromBox=fromBox;
module.exports.scoreChanges=scoreChanges;
