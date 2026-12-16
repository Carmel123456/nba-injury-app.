'use strict';
// Pure calculations shared by the browser and Node tests. No provider calls.
const CourtModel=(()=>{
 const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
 const num=v=>{
   if(typeof v==='string'&&!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v.trim()))return null;
   return ['number','string'].includes(typeof v)&&Number.isFinite(Number(v))?Number(v):null;
 };
 const score=v=>Number.isSafeInteger(num(v))&&num(v)>=0?Number(v):null;
 function unique(rows,key){
  const seen=new Set();
  return list(rows).filter(x=>{
   const id=String(x[key]??'');
   if(!id||seen.has(id))return false;
   seen.add(id);return true;
  });
 }
 function timeline(rows){
  const valid=unique(rows,'id').filter(p=>score(p.homeScore)!=null&&score(p.awayScore)!=null);
  if(valid.every(p=>num(p.sequenceNumber)!=null))valid.sort((a,b)=>Number(a.sequenceNumber)-Number(b.sequenceNumber));
  let last=0,changes=0,ties=0,high=0,low=0,prev=null;
  const points=[];
  for(const p of valid){
   const home=score(p.homeScore),away=score(p.awayScore),margin=home-away;
   const period=score(p.period?.number);
   if(prev&&prev.home===home&&prev.away===away&&prev.period===period)continue;
   if(last&&last*margin<0)changes++;
   if(!margin&&prev?.margin)ties++;
   if(margin)last=margin;
   high=Math.max(high,margin);low=Math.min(low,margin);
   prev={period,clock:p.clock?.displayValue,home,away,margin};
   points.push(prev);
  }
  return {points,changes,ties,high,low:-low||0};
 }
 function shots(rows){
  return unique(rows,'id').filter(p=>p.shootingPlay===true&&[2,3].includes(num(p.pointsAttempted))&&typeof p.scoringPlay==='boolean').map(p=>{
   const x=num(p.coordinate?.x),y=num(p.coordinate?.y);
   return {player:String(p.participants?.[0]?.athlete?.id||''),team:String(p.team?.id||''),
    heave:p.type?.text==='Heave Jump Shot',period:score(p.period?.number),clock:p.clock?.displayValue,made:p.scoringPlay,value:num(p.pointsAttempted),
    mapped:x!=null&&y!=null&&x>=0&&x<=50&&y>=-5.25&&y<=88.75,x,y};
  });
 }
 // Reconcile only explicit heaves where both attempts and makes match team totals.
 function reconcile(plays,groups){
  const all=shots(plays),exclude=new Set();
  let mismatch=false;
  for(const group of list(groups)){
   const id=String(group.team?.id||''),totals=group.groups?.[0]?.totals;
   const attempts=score(totals?.FGA),made=score(totals?.FGM);
   if(!id||attempts==null||made==null)continue;
   const rows=all.filter(s=>s.team===id);
   if(rows.filter(s=>s.made).length!==made){mismatch=true;continue;}
   if(rows.length===attempts)continue;
   const heaves=rows.filter(s=>s.heave&&!s.made);
   if(rows.length-heaves.length!==attempts){mismatch=true;continue;}
   for(const s of heaves)exclude.add(s);
  }
  return {attempts:all.filter(s=>!exclude.has(s)),excluded:exclude.size,mismatch};
 }
 function form(games,id,now){
  const results=[],upcoming=[],live=[];
  for(const g of unique(games,'id')){
   if(!Array.isArray(g.teams)||g.teams.length!==2||!g.teams.every(t=>t?.id))continue;
   const own=g.teams.find(t=>String(t.id)===String(id)),other=g.teams.find(t=>String(t.id)!==String(id));
   if(!own||!other||!Number.isFinite(Date.parse(g.date))||/POSTPONED|CANCEL|SUSPEND/.test(g.status))continue;
   const item={...g,own,other};
   if(g.completed===true){
    const a=score(own.score),b=score(other.score);
    if(a!=null&&b!=null&&a!==b)results.push({...item,win:a>b,margin:a-b});
   }else if(g.state==='in')live.push(item);
   else if(g.state==='pre'&&Date.parse(g.date)>=now)upcoming.push(item);
  }
  results.sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
  upcoming.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  const recent=results.slice(0,5);
  return {results,recent,upcoming:upcoming.slice(0,5),live,wins:recent.filter(x=>x.win).length,
   margin:recent.length?recent.reduce((s,x)=>s+x.margin,0)/recent.length:null};
 }
 function logRows(log){
  const rows=[];
  for(const block of list(log?.statistics)){
   if(!Array.isArray(block.labels))continue;
   for(const e of list(block.events)){
    const meta=log.events?.[e.eventId],date=meta?.gameDate;
    if(!/^\d+$/.test(e.eventId)||!Number.isFinite(Date.parse(date))||!Array.isArray(e.stats)||block.labels.length!==e.stats.length)continue;
    const values=Object.fromEntries(block.labels.map((k,i)=>[k,e.stats[i]]));
    if(!['PTS','AST','REB'].some(k=>num(values[k])!=null))continue;
    rows.push({id:String(e.eventId),date,values,opponent:meta.opponent?.abbreviation||meta.opponentCode});
   }
  }
  return unique(rows,'id').sort((a,b)=>Date.parse(b.date)-Date.parse(a.date));
 }
 function mean(rows,k){
  const values=rows.map(x=>num(x.values[k]));
  return values.length&&values.every(v=>v!=null)?values.reduce((s,v)=>s+v,0)/values.length:null;
 }
 function ranked(rows,key){
  const results=rows.map(r=>({...r,n:num(r.values[key])})).sort((a,b)=>(b.n??-Infinity)-(a.n??-Infinity));
  let rank=null;
  results.forEach((r,i)=>{if(!i||r.n!==results[i-1].n)rank=i+1;r.rank=r.n==null?null:rank;});
  return results;
 }
 return {list,num,score,unique,shots,reconcile,timeline,form,logRows,mean,ranked};
})();
if(typeof module!=='undefined')module.exports=CourtModel;
