'use strict';
// Pure calculations shared by the browser and Node tests. No provider calls.
//
// Pre-game win chances: a deliberately simple, transparent estimate, not a betting line.
//   rating  = season point differential per game, shrunk toward zero while the sample is small
//             rating = diff * games / (games + shrinkGames)
//   margin  = homeRating - awayRating + homeAdvantage
//   P(home) = Phi(margin / sigma)            (normal model of a single game's final margin)
// It uses nothing else: no injuries, lineups, rest days or travel. The constants below are
// documented assumptions, not values fitted to data. Change METHOD.id when any of them change.
const OddsModel=(()=>{
 const METHOD=Object.freeze({id:'margin-normal-v1',sigma:12,homeAdvantage:2.5,shrinkGames:20,maxMargin:20});
 const list=v=>Array.isArray(v)?v.filter(x=>x&&typeof x==='object'):[];
 const num=v=>{
  if(typeof v==='string'&&!/^[+-]?(?:\d+\.?\d*|\.\d+)$/.test(v.trim()))return null;
  if(typeof v!=='string'&&typeof v!=='number')return null;
  if(typeof v==='string'&&v.trim()==='')return null;
  const n=Number(v);
  return Number.isFinite(n)?n:null;
 };
 // Complementary error function, fractional error below 1.2e-7 (Numerical Recipes erfcc).
 function erfc(x){
  const z=Math.abs(x),t=1/(1+.5*z);
  const r=t*Math.exp(-z*z-1.26551223+t*(1.00002368+t*(.37409196+t*(.09678418+t*(-.18628806+t*(.27886807+t*(-1.13520398+t*(1.48851587+t*(-.82215223+t*.17087277)))))))));
  return x>=0?r:2-r;
 }
 const normalCdf=x=>.5*erfc(-x/Math.SQRT2);
 const stat=(entry,name)=>{
  const s=list(entry?.stats).find(x=>x.name===name);
  return s?num(s.value??s.displayValue):null;
 };
 const plausible=m=>m!==null&&Math.abs(m)<=METHOD.maxMargin;
 // One standings entry -> rating, or null when the record or the margin cannot be trusted.
 function strength(entry){
  const id=String(entry?.team?.id??''),name=entry?.team?.displayName;
  if(!/^\d+$/.test(id)||typeof name!=='string'||!name)return null;
  const wins=stat(entry,'wins'),losses=stat(entry,'losses');
  if(!Number.isInteger(wins)||!Number.isInteger(losses)||wins<0||losses<0||wins+losses<1)return null;
  let diff=stat(entry,'differential');
  if(!plausible(diff)){
   const f=stat(entry,'avgPointsFor'),a=stat(entry,'avgPointsAgainst');
   diff=f!==null&&a!==null?f-a:null;
  }
  if(!plausible(diff))return null;
  const games=wins+losses;
  return {id,name,games,diff,rating:diff*games/(games+METHOD.shrinkGames)};
 }
 // Two ratings -> whole percentages that always add up to 100 and never reach 0 or 100.
 function estimate(home,away){
  if(!home||!away||home.id===away.id)return null;
  const margin=home.rating-away.rating+METHOD.homeAdvantage;
  const pHome=Math.min(99,Math.max(1,Math.round(100*normalCdf(margin/METHOD.sigma))));
  return {margin:Math.round(margin*10)/10,home:{id:home.id,name:home.name,pct:pHome},away:{id:away.id,name:away.name,pct:100-pHome}};
 }
 // Server side: schedule games + standings entries -> upcoming regular-season games with chances.
 function pairGames(games,entries){
  const ratings=new Map();
  for(const e of list(entries)){const s=strength(e);if(s)ratings.set(s.id,s);}
  const seen=new Set(),out=[];
  let skipped=0;
  for(const g of list(games)){
   if(g.regular!==true||g.state!=='pre'||g.completed===true||!/^\d+$/.test(String(g.id))||seen.has(String(g.id)))continue;
   if(!Number.isFinite(Date.parse(g.date)))continue;
   const teams=list(g.teams),home=teams.find(t=>t.side==='home'),away=teams.find(t=>t.side==='away');
   if(teams.length!==2||!home||!away)continue;
   seen.add(String(g.id));
   const result=estimate(ratings.get(String(home.id)),ratings.get(String(away.id)));
   if(!result){skipped++;continue;}
   out.push({id:String(g.id),date:g.date,state:'pre',...result});
  }
  out.sort((a,b)=>Date.parse(a.date)-Date.parse(b.date)||a.id.localeCompare(b.id));
  return {games:out,skipped};
 }
 const validSide=s=>s&&typeof s.name==='string'&&s.name&&Number.isInteger(s.pct)&&s.pct>=1&&s.pct<=99;
 // Client side: payload from the server -> Map(team name -> that team's next game). Re-checks everything.
 function forTeams(payload,canon=x=>x){
  const map=new Map();
  const ordered=list(payload?.games).filter(g=>validSide(g.home)&&validSide(g.away)&&g.home.pct+g.away.pct===100&&Number.isFinite(Date.parse(g.date)))
   .sort((a,b)=>Date.parse(a.date)-Date.parse(b.date));
  for(const g of ordered){
   for(const [mine,theirs,home] of [[g.home,g.away,true],[g.away,g.home,false]]){
    const key=canon(mine.name);
    if(!map.has(key))map.set(key,{id:String(g.id),date:g.date,home,own:{name:key,pct:mine.pct},opp:{name:canon(theirs.name),pct:theirs.pct}});
   }
  }
  return map;
 }
 const defaultEsc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
 function dayTime(date,lang){
  const d=new Date(date);
  if(!Number.isFinite(d.getTime()))return '—';
  return new Intl.DateTimeFormat(lang==='he'?'he-IL':'en-GB',{timeZone:'Asia/Jerusalem',weekday:'short',day:'numeric',month:'numeric',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(d);
 }
 // HTML for one player's card. Empty when there is no upcoming game or it has already started.
 function card(info,{lang='he',esc=defaultEsc,teamName=x=>x,now=Date.now()}={}){
  if(!info||!validSide(info.own)||!validSide(info.opp)||info.own.pct+info.opp.pct!==100)return '';
  if(!Number.isFinite(Date.parse(info.date))||Date.parse(info.date)<=now)return '';
  const he=lang==='he';
  const title=he?'המשחק הבא · סיכויי ניצחון משוערים':'Next game · estimated win chances';
  const own=esc(teamName(info.own.name)),opp=esc(teamName(info.opp.name));
  const caveat=he?'הערכה פשוטה לפי הפרש הנקודות העונתי ויתרון הבית. אינה כוללת פציעות והרכבים.':'Simple estimate from season point differential and home court. Does not account for injuries or lineups.';
  const venue=info.home?(he?'בבית':'Home'):(he?'בחוץ':'Away');
  return '<section class="odds" aria-label="'+esc(title)+'">'+
   '<div class="muted">'+esc(title)+'</div>'+
   '<div class="odds-line"><span><bdi>'+own+'</bdi> <b>'+info.own.pct+'%</b></span><span><bdi>'+opp+'</bdi> <b>'+info.opp.pct+'%</b></span></div>'+
   '<div class="odds-bar" role="img" aria-label="'+own+' '+info.own.pct+'%, '+opp+' '+info.opp.pct+'%"><i style="width:'+info.own.pct+'%"></i></div>'+
   '<small class="muted">'+esc(venue)+' · '+esc(dayTime(info.date,lang))+'</small>'+
   '<small class="muted">'+esc(caveat)+'</small></section>';
 }
 return {METHOD,list,num,normalCdf,strength,estimate,pairGames,forTeams,dayTime,card};
})();
if(typeof module!=='undefined')module.exports=OddsModel;
