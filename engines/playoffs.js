'use strict';
const {codeOf}=require('./snapshot');
const divisions=['BOS BKN NYK PHI TOR','CHI CLE DET IND MIL','ATL CHA MIA ORL WAS',
 'DEN MIN OKC POR UTA','GSW LAC LAL PHX SAC','DAL HOU MEM NOP SAS'];
function seed(games,complete=false){
 const clubs=new Map(),pending=[],ids=new Set();
 for(const [i,d] of divisions.entries())for(const code of d.split(' ')){
  clubs.set(code,{code,division:i,conference:i<3?'East':'West',games:[],wins:0,remaining:0,diff:0});
 }
 let rejected=0;
 for(const g of games){
  if(g?.type!==2||/CANCEL/i.test(g.status))continue;
  if(!Array.isArray(g.teams)||g.teams.length!==2||g.teams.some(t=>!t)){rejected++;continue;}
  const [home,away]=['home','away'].map(s=>g.teams?.find(t=>t.side===s));
  const h=clubs.get(codeOf(home?.name)),a=clubs.get(codeOf(away?.name));
  if(!h||!a||h===a||!g.id||ids.has(g.id)){rejected++;continue;}
  ids.add(g.id);
  if(!g.completed){
   h.remaining++;a.remaining++;
   pending.push({id:g.id,home:h.code,away:a.code,date:g.date});continue;
  }
  const scores=[home.score,away.score];
  if(scores.some(n=>!Number.isSafeInteger(Number(n))||!/^\d+$/.test(String(n)))||+scores[0]===+scores[1]){rejected++;continue;}
  const margin=+scores[0]-scores[1];
  for(const [club,opponent,delta] of [[h,a,margin],[a,h,-margin]]){
   club.games.push({opponent,won:delta>0});club.diff+=delta;if(delta>0)club.wins++;
  }
 }
 const rows=[...clubs.values()];
 const pct=(c,where=()=>true)=>{
  const subset=c.games.filter(g=>where(g.opponent));
  return subset.length?subset.filter(g=>g.won).length/subset.length:null;
 };
 for(const c of rows)c.pct=pct(c);
 const byRecord=(a,b)=>(b.pct??-1)-(a.pct??-1);
 for(const conf of ['West','East']){
  const group=rows.filter(c=>c.conference===conf).sort(byRecord);
  const floor=group[9].pct;
  for(const c of group)c.eligible=floor==null?null:c.pct>=floor;
 }
 // Restart at criterion one for each remaining subgroup. Never use a name to settle a seed.
 function resolve(group,divisionOnly=false){
  if(group.length===1)return [group];
  const same=group.every(c=>c.division===group[0].division),two=group.length===2;
  const direct=['headToHead',c=>pct(c,o=>group.includes(o))];
  const winner=['divisionWinner',c=>c.winner];
  const tests=divisionOnly?[direct]:two?[direct,winner]:[winner,direct];
  if(same)tests.push(['division',c=>pct(c,o=>o.division===c.division)]);
  tests.push(['conference',c=>pct(c,o=>o.conference===c.conference)]);
  const qualifier=(c,sameSide)=>{
   const inside=o=>(o.conference===c.conference)===sameSide;
   if(rows.some(o=>inside(o)&&o.eligible===null))return null;
   return pct(c,o=>inside(o)&&o.eligible);
  };
  tests.push(['eligibleSame',c=>qualifier(c,true)]);
  if(two)tests.push(['eligibleOther',c=>qualifier(c,false)]);
  tests.push(['pointDifferential',c=>c.diff]);
  for(const [rule,score] of tests){
   const values=group.map(score);
   if(values.some(x=>x==null))return [group];
   const levels=[...new Set(values)].sort((a,b)=>b-a);
   if(levels.length<2)continue;
   if(!divisionOnly)for(const c of group)c.rules.push(rule);
   return levels.flatMap(v=>resolve(group.filter((_,i)=>values[i]===v),divisionOnly));
  }
  return [group];
 }
 for(let i=0;i<6;i++){
  const group=rows.filter(c=>c.division===i).sort(byRecord);
  const top=group.filter(c=>c.pct===group[0].pct);
  const leaders=resolve(top,true)[0];
  for(const c of group)c.winner=leaders.includes(c)?leaders.length===1?1:null:0;
 }
 const full=complete&&!rejected&&rows.every(c=>c.games.length+c.remaining===82);
 const standings=[];
 for(const conf of ['East','West']){
  const group=rows.filter(c=>c.conference===conf).sort(byRecord);
  for(const c of group)c.rules=[];
  let rank=1;
  for(const value of new Set(group.map(c=>c.pct))){
   const tied=group.filter(c=>c.pct===value);
   for(const bucket of value==null?[tied]:resolve(tied)){
    for(const c of bucket){
     const known=value!==null&&bucket.length===1;
     const best=full?1+group.filter(o=>o.wins>c.wins+c.remaining).length:null;
     const worst=full?15-group.filter(o=>o.wins+o.remaining<c.wins).length:null;
     const locked=full&&!pending.length&&known;
     standings.push({code:c.code,conference:conf,seed:known?rank:null,criteria:c.rules,
      wins:value===null?null:c.wins,losses:value===null?null:c.games.length-c.wins,remaining:c.remaining,
      best:locked?rank:best,worst:locked?rank:worst,
      path:!known?null:rank<=6?'playoffs':rank<=10?'playIn':'outside'});
    }
    rank+=bucket.length;
   }
  }
 }
 return {standings,pending,rejected,full};
}
function playIn(standings,conference,winners=[]){
 const team=n=>standings.find(c=>c.seed===n&&c.conference===conference)?.code;
 const [a,b,c,d]=[7,8,9,10].map(team);
 if(!a||!b||!c||!d)return null;
 const [first,second,third]=winners;
 if(first&&![a,b].includes(first)||second&&![c,d].includes(second))throw Error('Invalid play-in result');
 const final=first&&second?[first===a?b:a,second]:null;
 if(third&&!final?.includes(third))throw Error('Invalid deciding game');
 return {upper:[a,b],lower:[c,d],final,seventh:first||null,eighth:third||null};
}
module.exports={seed,playIn};
