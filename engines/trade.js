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
