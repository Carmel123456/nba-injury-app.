'use strict';
const {names,canonical,codeOf,validate,download}=require('./snapshot');
const {rights}=require('../draft-engine/reported');
const years=['2026-27','2027-28','2028-29','2029-30','2030-31'];
const cash=n=>Number.isFinite(n)?(n<0?'-':'')+'$'+Math.abs(n).toLocaleString('en-US'):'—';
const tags={'#FFFF00':'PO','#A2CA34':'TO','#92D050':'TO','#D99694':'MO','#358297':'EST','#388195':'EST'};
function build(raw){
 const d=validate(raw),all=rights(d),clubs=new Map(),players=[];
 const meta={date:d.date,observedAt:d.observedAt,source:d.source,license:d.license,schemaVersion:2};
 for(const name of names){
  const team=canonical(name),code=codeOf(name),t=d.teams[name],s=d.summary[name];
  const roster=t.players.map(p=>{
   const r=d.restrictions.list.find(x=>x.team===name&&x.name===p.name);
   const salaries=years.map((season,i)=>{
    const amount=p['s'+(26+i)],numeric=Number.isSafeInteger(amount);
    return {season,value:numeric?cash(amount):amount||(p.status==='Two-Way'&&!i?'Two-Way':'—'),
     amount:numeric?amount:null,tag:tags[p.fills[i]]||(p.ng[i]?'NG':''),nonGuaranteed:p.ng[i]===true,
     capShare:numeric?amount/s.cap[i]:null};
   });
   const salary=salaries[0].amount;
   if(salary>0)players.push({name:p.name,team,salary,pct:+(100*salary/s.cap[0]).toFixed(1)});
   return {id:'nba:'+p.nba_id,name:p.name,position:p.pos,salaries,salary,status:p.status,notes:p.notes,
    kicker:p.tr?.kicker,live:p.tr?.live,days:p.tr?.days,other:p.tr?.other,veto:p.tr?.veto,ntc:p.tr?.ntc,until:r?.until||p.tr?.until,combineAfter:r?.combineAfter,poison:r?.note==='Poison Pill',
    nonGuaranteed:p.ng[0]===true,restriction:r?.note};
  });
  const rules={cap:s.cap[0],room:t.cap_space,apron:s.apron_total[0],first:s.apron_total[0]+s.apron1_room[0],
   second:s.apron_total[0]+s.apron2_room[0],tax:s.tax_total[0]+s.tax_room[0],taxTotal:s.tax_total[0],
   hardCap:t.hard_cap,standard:roster.filter(x=>x.status==='Active').length};
  const totals=Object.fromEntries(Object.entries({'Salary Cap':'cap','Active Salary':'active','Dead Money':'dead','Cap Holds':'holds',
   'Luxury Tax Total':'tax_total','Tax Space':'tax_room','Apron Total':'apron_total','1st Apron Space':'apron1_room','2nd Apron Space':'apron2_room'}).map(([k,v])=>[k,s[v].map(cash)]));
  const exceptions=d.exceptions.tpes.filter(e=>e.team===name&&!e.expired);
  const transactions=d.transactions.filter(x=>x.team===name||x.other_team===name).map(x=>({
   date:x.date,type:x.type,player:x.player,line:x.team===name?x.line:x.line_other
  }));
  clubs.set(team,{...meta,team,code,years,url:d.source+'team/'+name.toLowerCase().replaceAll(' ','-')+'/',roster,rules,totals,exceptions,transactions,assets:all.filter(a=>a.holder_team===code)});
 }
 const ranked={...meta,season:years[0],players:players.sort((a,b)=>b.salary-a.salary)};
 const projections={...meta,missing:[],rows:[...clubs.values()].map(({team,date,roster})=>({team,date,years,roster:roster.map(p=>({name:p.name,salaries:p.salaries.map(({value,tag})=>({value,tag}))}))}))};
 const profiles=new Map(),counts=new Map();
 for(const c of clubs.values())for(const p of c.roster)counts.set(p.name,(counts.get(p.name)||0)+1);
 const directory={...meta,provider:'JJNBA',teams:[],players:[],partial:false};
 for(const club of clubs.values()){
  directory.teams.push({id:club.code,name:club.team});
  for(const player of club.roster){
   const {id,name,position}=player;
   if(profiles.has(id)||!/^nba:\d+$/.test(id))throw Error('Ambiguous roster identity');
   directory.players.push({id,name,position,team:club.team,teamId:club.code});
   profiles.set(id,{...meta,team:club.team,player,rank:player.salary>0?1+ranked.players.filter(p=>p.salary>player.salary).length:null,transactions:counts.get(name)===1?d.transactions.filter(x=>x.player===name):[]});
  }
 }
 return {meta,moves:{...meta,transactions:d.transactions.filter(t=>t.line).sort((a,b)=>b.date.localeCompare(a.date))},clubs,ranked,projections,profiles,directory};
}
function repository(raw,load=download,clock=Date.now,save=null){
 let current=build(raw),pending,next=0,failed=false,cacheFailed=false;
 function refresh(){
  if(pending)return pending;
  if(clock()<next)return Promise.resolve(false);
  pending=Promise.resolve().then(load).then(async d=>{
   if(d.date<current.meta.date||Date.parse(d.observedAt)<Date.parse(current.meta.observedAt))throw Error('Regression');
   const candidate=build(d);
   if(candidate.ranked.players.length<current.ranked.players.length*.9)throw Error('Incomplete league');
   if(save){
    try{await save(d);cacheFailed=false;}catch{cacheFailed=true;}
   }
   current=candidate;failed=false;next=clock()+6*3600000;return true;
  }).catch(()=>{failed=true;next=clock()+1800000;return false;}).finally(()=>{pending=null;});
  return pending;
 }
 function info(){
  return {stale:clock()-Date.parse(current.meta.date)>7*86400000,refreshFailed:failed,cacheFailed};
 }
 function club(team){const value=current.clubs.get(canonical(team));return value?{...value,...info()}:null;}
 return {club,refresh,moves:()=>({...current.moves,...info()}),profile:id=>current.profiles.has(id)?{...current.profiles.get(id),...info()}:null,directory:()=>({...current.directory,...info()}),ranked:()=>({...current.ranked,...info()}),projections:()=>({...current.projections,...info()}),
  byCode:code=>club(names.find(n=>codeOf(n)===code)),status:()=>({...current.meta,...info(),next})};
}
function cachedRepository(dir,raw,load=download){
 const fs=require('node:fs'),file=require('node:path').join(dir,'league-cache.json');
 const save=async d=>{
  const tmp=file+'.'+process.pid+'.tmp';
  await fs.promises.writeFile(tmp,JSON.stringify(d),{mode:0o600});
  await fs.promises.rename(tmp,file);
 };
 try{
  const saved=JSON.parse(fs.readFileSync(file,'utf8'));
  if(saved.date>=raw.date&&Date.parse(saved.observedAt)<=Date.now()&&Date.parse(saved.observedAt)>=Date.parse(raw.observedAt))
   return repository(saved,load,Date.now,save);
 }catch{/* A corrupt or unavailable cache cannot prevent startup. */}
 return repository(raw,load,Date.now,save);
}
module.exports={repository,build,cachedRepository};
