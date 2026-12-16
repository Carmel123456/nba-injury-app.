'use strict';
// Versioned screen using the simulator's 2026/27 assumptions. Exceptions need review.
function matchSalary({year,out,inc,apron,cap,count,room=cap-apron}){
 const review={state:'unknown',limit:null,fullCbaValidated:false};
 if(year!==2027||![out,inc,apron,cap,count].every(x=>Number.isSafeInteger(x)&&x>=0)||!cap||!apron)return review;
 const first=209015000,second=221686000;
 // NBPA CBA Art VII §6(j)(1)(iv)-(v), §6(j)(3). No tax-line haircut.
 if(!Number.isSafeInteger(room))return review;
 const indexed=Math.floor(7500000*cap/136021000);
 const expanded=Math.max(Math.min(2*out+250000,out+indexed),Math.floor(1.25*out+250000));
 const roomLimit=room>0?out+room+250000:0;
 const limit=apron>=first?out:Math.min(out+first-apron,Math.max(roomLimit,out?expanded:0));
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
 const speculative=moves.some(p=>!p.asset&&p.from===team&&+p.round===1);
 const retained=inventory.filter(a=>a.round===1&&!moves.some(p=>p.asset===a.id||
  (p.key&&a.terms.underlying_picks?.includes(p.key))));
 const acquired=moves.filter(p=>p.to===team&&p.round==='1'&&p.asset&&p.certain);
 const years=Array.from({length:7},(_,i)=>start+i);
 const gaps=[],uncertain=[];
 for(let i=0;i<6;i++){
  const pair=years.slice(i,i+2);
  const covered=!speculative&&(acquired.some(p=>pair.includes(+p.year))||retained.some(a=>
   (pair.includes(a.draft_year)&&a.terms.certainFirst)||
   (a.terms.guaranteedYears?.length&&a.terms.guaranteedYears.every(y=>pair.includes(y)))));
  if(covered)continue;
  const potential=speculative||retained.some(a=>pair.includes(a.draft_year)||(a.terms.protectedThroughNext&&pair.includes(a.draft_year+1))||a.terms.guaranteedYears?.some(y=>pair.includes(y)))||
   moves.some(m=>m.to===team&&m.round==='1'&&pair.includes(+m.year));
  (complete&&!potential?gaps:uncertain).push(pair);
 }
 return {gaps,uncertain,state:gaps.length?'risk':uncertain.length?'unknown':'no_adjacent_gap'};
}
// Match indivisible incoming contracts without combining outgoing salaries.
// Cap search effort. Exhaustion is not proof of an illegal trade.
function separate(outgoing,incoming){
 if(![...outgoing,...incoming].every(n=>Number.isSafeInteger(n)&&n>0)||incoming.length>10||outgoing.length>10)return null;
 const demand=[...incoming].sort((a,b)=>b-a);
 let budget=5000;
 function place(i,capacity){
  if(i===demand.length)return true;
  if(--budget<0)return null;
  const seen=new Set();
  for(const [j,n] of capacity.entries()){
   if(n<demand[i]||seen.has(n))continue;
   seen.add(n);
   const next=capacity.slice();next[j]-=demand[i];
   const result=place(i+1,next);
   if(result!==false)return result;
  }
  return false;
 }
 return place(0,outgoing);
}
function evaluate({sheet,out,inc,leaving,incoming,asOf,year}){
 const blocked=[],review=[];
 if(!sheet?.rules||!/^\d{4}-\d{2}-\d{2}$/.test(asOf)||!Number.isFinite(Date.parse(asOf))||new Date(asOf).toISOString().slice(0,10)!==asOf||sheet.stale||year!==2027||![out,inc].every(Number.isSafeInteger))
  return {state:'unknown',limit:null,blocked,review:['missing'],fullCbaValidated:false};
 const {apron,first,second,tax,taxTotal,cap,hardCap,standard,room}=sheet.rules;
 const after=apron-out+inc;
 const base=matchSalary({year,out,inc,apron,cap,room,count:leaving.length});
 if(base.limit==null||cap!==164961000||tax!==200428000||first!==209015000||second!==221686000||![taxTotal,room,standard].every(Number.isSafeInteger))
  return {...base,state:'unknown',limit:null,review:['missing'],blocked};
 for(const [list,total] of [[leaving,out],[incoming,inc]]){
  if(list.some(p=>!Number.isSafeInteger(p?.salary))||list.reduce((s,p)=>s+p.salary,0)!==total)review.push('missing');
 }
 const limit=base.limit;
 if(room>0&&inc>out&&inc<=out+room+250000)review.push('room');
 if(after<=first&&inc>out+250000&&inc>out+Math.max(room,0)+250000)review.push('expanded');
 if(hardCap==='1st Apron'&&after>first||hardCap==='2nd Apron'&&after>second)blocked.push('hardCap');
 if(after>first&&inc>out)blocked.push('first');
 if(Math.max(apron,after)>=second&&leaving.length>1&&incoming.length){
  if(separate(leaving.map(p=>p?.salary),incoming.map(p=>p?.salary))===false)blocked.push('aggregation');
  else review.push('aggregation');
 }
 const count=standard-leaving.length+incoming.length;
 if(count>15||count<14)review.push('roster');
 for(const p of leaving){
  if(!p){review.push('missing');continue;}
  if(p.status==='Two-Way'||p.salary===0)review.push('missing');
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
  const exception=incoming.length===1&&(sheet.exceptions||[]).some(e=>!e.expired&&e.expires>=asOf&&e.amount>=inc);
  if(exception)review.push('exception');else blocked.push('salary');
 }
 return {limit,count,after,blocked:[...new Set(blocked)],review:[...new Set(review)],
  state:blocked.length?'fail':review.length?'unknown':'pass',fullCbaValidated:false};
}
Object.assign(typeof module!=='undefined'?module.exports:window.arenaTrade,{firstRoundReview,evaluate,separate});
// Evaluate only unambiguous simple ranks. Compound/nested clauses remain for review.
function outcome(asset,positions){
 const {conditions,underlying_picks:keys}=asset.terms;
 const slots=keys.map(k=>positions[k]);
 if(asset.terms.protectedThroughNext){
  const threshold=asset.terms.protectTop;
  if(!Number.isInteger(threshold)||threshold<1||threshold>30||keys.length!==2)return null;
  for(const [i,n] of slots.entries()){
   if(!Number.isInteger(n)||n<1||n>30)return null;
   if(n>threshold)return keys[i];
  }
  return 'protected';
 }
 const band=/^[A-Z]{3} \((?:protected (\d+)-(\d+)|(\d+)-(\d+) protected)\)$/i.exec(conditions);
 if(band&&asset.round===2&&keys.length===1){
  const low=+(band[1]||band[3]),high=+(band[2]||band[4]);
  if(low<31||high>60||low>high||!Number.isInteger(slots[0])||slots[0]<1||slots[0]>30)return null;
  return slots[0]+30>=low&&slots[0]+30<=high?'protected':keys[0];
 }
 if(!keys.length||slots.some(n=>!Number.isInteger(n)||n<1||n>30)||new Set(slots).size!==slots.length)return null;
 if(asset.kind==='pick')return keys.length===1?keys[0]:null;
 const range=/^Own \(if (\d+)-(\d+)\)$/i.exec(conditions);
 if(range&&asset.round===2&&keys.length===1&&+range[1]>=31&&+range[2]<=60&&+range[1]<=+range[2])
  return slots[0]+30>=+range[1]&&slots[0]+30<=+range[2]?keys[0]:'protected';
 const nested=/^(Second favorable|Favorable) of Own\/([A-Z]{3}) \(Top-(\d+) Protected\)((?:\/[A-Z]{3})+)$/i.exec(conditions);
 if(nested&&asset.round===1&&keys.length===2+nested[4].split('/').length-1&&keys[1].endsWith(':'+nested[2])){
  const available=keys.filter((k,i)=>i!==1||slots[i]>+nested[3]);
  return available.sort((a,b)=>positions[a]-positions[b])[/second/i.test(nested[1])?1:0]||null;
 }
 const top=/^[A-Z]{3} \(Top[- ](\d+) protected\)$/i.exec(conditions);
 if(asset.round===1&&top&&keys.length===1)return slots[0]>Number(top[1])?keys[0]:'protected';
 const rank=/^(Favorable|Least favorable|Lesser|Second favorable) of (?:Own|[A-Z]{3})(?:\/(?:Own|[A-Z]{3}))+$/i.exec(conditions);
 if(!rank||keys.length<2||conditions.split("/").length!==keys.length)return null;
 const index=/least|lesser/i.test(rank[1])?slots.length-1:/second/i.test(rank[1])?1:0;
 return [...keys].sort((a,b)=>positions[a]-positions[b])[index];
}
Object.assign(typeof module!=='undefined'?module.exports:window.arenaTrade,{outcome});
