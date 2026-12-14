'use strict';
const minimum=3;

// Only explicit DNPs count as absences. Missing roster entries are unknown.
function sample(summary,team,id,year){
  const h=summary.header,c=h?.competitions?.[0];
  if(String(h?.id)!==id||h.season?.type!==2||h.season.year!==year||!c?.status?.type?.completed)return;
  const sides=c.competitors;
  if(sides?.length!==2||!sides.every(t=>/^\d+$/.test(t.score)))return;
  const own=sides.find(t=>String(t.team?.id)===team);
  if(!own)return;
  const margin=Number(own.score)-Number(sides.find(t=>t!==own).score);
  if(!margin)return;
  const group=summary.boxscore?.players?.find(p=>String(p.team?.id)===team);
  const players=[];
  for(const block of group?.statistics||[]){
    const index=block.labels?.indexOf('MIN');
    if(!(index>=0))continue;
    for(const row of block.athletes||[]){
      const athlete=row.athlete;
      if(!/^\d+$/.test(athlete?.id)||!athlete.displayName)continue;
      const raw=row.stats?.[index];
      const played=row.didNotPlay===false&&Number(raw)>0&&Number(raw)<=80;
      const missed=row.didNotPlay===true&&(!row.stats?.length||Number(raw)===0);
      if(played||missed)players.push({id:String(athlete.id),name:athlete.displayName,played,minutes:played?Number(raw):0});
    }
  }
  if(players.length)return {id,margin,players};
}
function summarize(samples){
  const games=new Map(samples.filter(Boolean).map(g=>[g.id,g]));
  const all=new Map();
  for(const game of games.values()){
    for(const p of game.players){
      if(game.players.filter(x=>x.id===p.id).length!==1)continue;
      if(!all.has(p.id))all.set(p.id,{id:p.id,name:p.name,minutes:0,with:[],without:[]});
      const row=all.get(p.id);
      row[p.played?'with':'without'].push(game.margin);
      row.minutes+=p.minutes;
    }
  }
  const summary=list=>({n:list.length,winRate:Math.round(100*list.filter(x=>x>0).length/list.length),margin:Number((list.reduce((a,b)=>a+b,0)/list.length).toFixed(1))});
  const players=[...all.values()].filter(p=>p.with.length>=minimum&&p.without.length>=minimum)
    .sort((a,b)=>b.minutes/b.with.length-a.minutes/a.with.length)
    .map(p=>({id:p.id,name:p.name,with:summary(p.with),without:summary(p.without)}));
  return {minimum,games:games.size,players};
}
module.exports={sample,summarize};
