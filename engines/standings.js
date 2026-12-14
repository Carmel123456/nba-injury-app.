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
