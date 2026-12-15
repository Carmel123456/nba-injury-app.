'use strict';
function schedule(games,zone,previous=new Map()){
 const fmt=new Intl.DateTimeFormat('en-CA',{timeZone:zone,year:'numeric',month:'2-digit',day:'2-digit'});
 const rows=new Map(),last=new Map(),seen=new Set();
 const ordered=games.filter(g=>g&&Array.isArray(g.teams)&&!g.tbd&&Number.isFinite(Date.parse(g.date))&&!/CANCEL|POSTPON/i.test(g.status))
  .sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
 for(const game of ordered){
  if(!game.id||seen.has(game.id))continue;
  seen.add(game.id);
  const day=fmt.format(new Date(game.date));
  const old=previous.get(game.id);
  const counted=new Set();
  for(const team of game.teams){
   if(!team?.id||counted.has(team.id))continue;
   counted.add(team.id);
   const row=rows.get(team.id)||{id:team.id,observed:0,backToBack:0,away:0,venueChanges:0,venuePairs:0,reschedules:0};
   row.observed++;
   if(team.side==='away')row.away++;
   if(old&&Date.parse(old)!==Date.parse(game.date))row.reschedules++;
   const prev=last.get(team.id);
   if(prev){
    const gap=(Date.parse(day)-Date.parse(prev.day))/86400000;
    if(gap===1)row.backToBack++;
    if(game.venue&&prev.venue){row.venuePairs++;if(game.venue!==prev.venue)row.venueChanges++;}
   }
   last.set(team.id,{day,venue:game.venue});
   rows.set(team.id,row);
  }
  previous.set(game.id,game.date);
 }
 return rows;
}
module.exports={schedule};
