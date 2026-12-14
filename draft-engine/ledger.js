'use strict';
const TEAMS=new Set('ATL BOS BKN CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS'.split(' '));
function validateAsset(a){
 if(!a||typeof a.id!=='string'||!a.id||!TEAMS.has(a.original_team)||!TEAMS.has(a.holder_team))return false;
 if(!Number.isInteger(a.draft_year)||a.draft_year<2027||a.draft_year>2100||![1,2].includes(a.round)||!['pick','swap','conditional'].includes(a.kind))return false;
 if(a.status!=='verified'||!Number.isFinite(Date.parse(a.verified_at))||!Number.isFinite(Date.parse(a.source_date)))return false;
 try{if(new URL(a.source_url).protocol!=='https:')return false;}catch{return false;}
 return !!a.terms&&typeof a.terms==='object'&&!Array.isArray(a.terms);
}
function inventory(rows,team){
 if(!TEAMS.has(team))throw new Error('Unknown team');
 const counts=new Map();
 for(const a of rows)if(a?.id)counts.set(a.id,(counts.get(a.id)||0)+1);
 return rows.filter(a=>validateAsset(a)&&counts.get(a.id)===1&&a.holder_team===team).sort((a,b)=>a.draft_year-b.draft_year||a.round-b.round);
}
function assessTransfers(rows,transfers){
 const seen=new Set(),errors=[],review=[];
 for(const t of transfers){
  if(!t||!TEAMS.has(t.from)||!TEAMS.has(t.to)||t.from===t.to){errors.push('Invalid teams');continue;}
  if(seen.has(t.id)){errors.push('Duplicate asset');continue;}seen.add(t.id);
  const a=inventory(rows,t.from).find(x=>x.id===t.id);
  if(!a){errors.push('Unverified ownership: '+t.id);continue;}
  if(a.terms.transferable!==true)review.push('Transferability requires review: '+a.id);
  if(a.round===1||a.kind!=='pick')review.push('Stepien / conditional rights review: '+a.id);
 }
 return {status:errors.length?'rejected':'review_required',errors,review,fullCbaValidated:false};
}
module.exports={validateAsset,inventory,assessTransfers};
