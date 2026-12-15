'use strict';
// Versioned screen using the simulator's 2026/27 assumptions. Exceptions need review.
function matchSalary({year,out,inc,apron,cap,count}){
 const review={state:'unknown',limit:null,fullCbaValidated:false};
 if(year!==2027||![out,inc,apron,cap,count].every(x=>Number.isSafeInteger(x)&&x>=0)||!cap||!apron)return review;
 const first=209015000,second=221686000;
 const band=out<=7500000?2*out+250000:out<=29000000?out+7500000:Math.floor(1.25*out+250000);
 const limit=apron>=first?out:Math.max(out+Math.max(0,cap-apron),Math.min(band,out+first-apron));
 const aggregation=apron>=second&&count>1&&inc>0;
 return {...review,limit,aggregation,state:inc>limit?'fail':aggregation?'unknown':'pass'};
}
// false = known no retained first, true = at least one. Missing evidence stays unknown.
function stepien(scenarios){
 if(!scenarios.length)return 'unknown';
 let unknown=false;
 for(const years of scenarios){
  if(!Array.isArray(years)||years.length!==7){unknown=true;continue;}
  for(let i=0;i<7;i++){
   if(typeof years[i]!=='boolean')unknown=true;
   if(i&&years[i]===false&&years[i-1]===false)return 'risk';
  }
 }
 return unknown?'unknown':'no_adjacent_gap';
}
if(typeof module!=='undefined')module.exports={matchSalary,stepien};
else window.arenaTrade={matchSalary,stepien};

// Pairwise proof across the seven future drafts. Alternative dispositions
// stay correlated within one branch rather than counting both rollover years.
function firstRoundReview(inventory,moves,team,start,complete=false){
 const retained=inventory.filter(a=>a.round===1&&!moves.some(p=>p.asset===a.id||
  (p.key&&a.terms.underlying_picks?.includes(p.key))));
 const acquired=moves.filter(p=>p.to===team&&p.round==='1'&&p.asset&&p.certain);
 const years=Array.from({length:7},(_,i)=>start+i);
 const gaps=[],uncertain=[];
 for(let i=0;i<6;i++){
  const pair=years.slice(i,i+2);
  const covered=acquired.some(p=>pair.includes(+p.year))||retained.some(a=>
   (pair.includes(a.draft_year)&&a.terms.certainFirst)||
   (a.terms.guaranteedYears?.length&&a.terms.guaranteedYears.every(y=>pair.includes(y))));
  if(covered)continue;
  const potential=retained.some(a=>pair.includes(a.draft_year))||
   moves.some(m=>m.to===team&&m.round==='1'&&pair.includes(+m.year));
  (complete&&!potential?gaps:uncertain).push(pair);
 }
 return {gaps,uncertain,state:gaps.length?'risk':uncertain.length?'unknown':'no_adjacent_gap'};
}
function evaluate({sheet,out,inc,leaving,incoming,asOf,year}){
 const blocked=[],review=[];
 if(!sheet||sheet.stale||year!==2027||![out,inc].every(Number.isSafeInteger))
  return {state:'unknown',limit:null,blocked,review:['missing'],fullCbaValidated:false};
 const {apron,first,second,tax,taxTotal,cap,hardCap,standard,room}=sheet.rules;
 const after=apron-out+inc;
 const base=matchSalary({year,out,inc,apron,cap,count:leaving.length});
 if(base.limit==null||![first,second,tax,taxTotal,room,standard].every(Number.isFinite))
  return {...base,state:'unknown',review:['missing'],blocked};
 let limit=base.limit;
 if(apron<first&&taxTotal-out+inc>tax)limit=Math.min(limit,Math.max(out+Math.max(0,room),Math.floor(1.25*out+250000)));
 if(hardCap==='1st Apron'&&after>first||hardCap==='2nd Apron'&&after>second)blocked.push('hardCap');
 if(after>first&&inc>out)blocked.push('first');
 if(Math.max(apron,after)>=second&&leaving.length>1&&incoming.length){
  if(incoming.some(p=>p?.salary>Math.max(...leaving.map(q=>q?.salary||0))))blocked.push('aggregation');
  else review.push('aggregation');
 }
 const count=standard-leaving.length+incoming.length;
 if(count>15||count<14)review.push('roster');
 for(const p of leaving){
  if(!p){review.push('missing');continue;}
  if(p.until&&p.until>asOf)blocked.push('date');
  if(p.combineAfter&&p.combineAfter>asOf&&leaving.length>1)review.push('combined');
  if(p.veto||p.ntc)review.push('consent');
  if(p.kicker)review.push('bonus');
  if(p.poison)review.push('poison');
  if(p.nonGuaranteed)review.push('guarantee');
 }
 for(const p of incoming){
  if(!p)review.push('missing');
  if(p?.kicker)review.push('bonus');
  if(p?.poison)review.push('poison');
 }
 if(inc>limit){
  const exception=incoming.length===1&&sheet.exceptions.some(e=>e.expires>=asOf&&e.amount>=inc);
  if(exception)review.push('exception');else blocked.push('salary');
 }
 return {limit,count,after,blocked:[...new Set(blocked)],review:[...new Set(review)],
  state:blocked.length?'fail':review.length?'unknown':'pass',fullCbaValidated:false};
}
Object.assign(typeof module!=='undefined'?module.exports:window.arenaTrade,{firstRoundReview,evaluate});
// Evaluate only unambiguous simple ranks. Compound/nested clauses remain for review.
function outcome(asset,positions){
 const {conditions,underlying_picks:keys}=asset.terms;
 const slots=keys.map(k=>positions[k]);
 if(!keys.length||slots.some(n=>!Number.isInteger(n)||n<1||n>30)||new Set(slots).size!==slots.length)return null;
 if(asset.kind==='pick')return keys[0];
 const top=/^[A-Z]{3} \(Top[- ](\d+) protected\)$/i.exec(conditions);
 if(asset.round===1&&top&&keys.length===1)return slots[0]>Number(top[1])?keys[0]:'protected';
 const rank=/^(Favorable|Least favorable|Second favorable) of (?:Own|[A-Z]{3})(?:\/(?:Own|[A-Z]{3}))+$/i.exec(conditions);
 if(!rank||keys.length<2)return null;
 const index=/least/i.test(rank[1])?slots.length-1:/second/i.test(rank[1])?1:0;
 return [...keys].sort((a,b)=>positions[a]-positions[b])[index];
}
Object.assign(typeof module!=='undefined'?module.exports:window.arenaTrade,{outcome});
