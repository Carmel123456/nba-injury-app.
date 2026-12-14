'use strict';
const TEAMS=new Set('ATL BOS BKN CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS'.split(' '));
function validPickKey(key){
 if(typeof key!=='string')return false;
 const m=/^(\d{4}):([12]):([A-Z]{3})$/.exec(key);
 return !!m&&Number(m[1])>=2027&&Number(m[1])<=2100&&TEAMS.has(m[3]);
}
function underlying(a){
 return a.terms.underlying_picks;
}
function validateAsset(a){
 if(!a||typeof a.id!=='string'||!a.id||!TEAMS.has(a.original_team)||!TEAMS.has(a.holder_team))return false;
 if(!Number.isInteger(a.draft_year)||a.draft_year<2027||a.draft_year>2100||![1,2].includes(a.round)||!['pick','swap','conditional'].includes(a.kind))return false;
 if(a.status!=='verified'||!Number.isFinite(Date.parse(a.verified_at))||!Number.isFinite(Date.parse(a.source_date)))return false;
 if(Date.parse(a.source_date)>Date.parse(a.verified_at)||Date.parse(a.verified_at)>Date.now())return false;
 try{const u=new URL(a.source_url);if(u.protocol!=='https:'||u.username||u.password)return false;}catch{return false;}
 if(!a.terms||typeof a.terms!=='object'||Array.isArray(a.terms))return false;
 const keys=underlying(a);
 if(!Array.isArray(keys)||!keys.length||!keys.every(validPickKey)||new Set(keys).size!==keys.length)return false;
 if(a.kind==='pick'&&(keys.length!==1||keys[0]!==a.draft_year+':'+a.round+':'+a.original_team))return false;
 if(a.kind==='swap'&&(keys.length<2||keys.some(k=>!k.startsWith(a.draft_year+':'+a.round+':'))))return false;
 if(a.kind!=='pick'&&(typeof a.terms.conditions!=='string'||!a.terms.conditions.trim()))return false;
 return true;
}
function inventory(rows,team){
 if(!TEAMS.has(team))throw new Error('Unknown team');
 const counts=new Map();
 for(const a of rows)if(a?.id)counts.set(a.id,(counts.get(a.id)||0)+1);
 return rows.filter(a=>validateAsset(a)&&counts.get(a.id)===1&&a.holder_team===team).sort((a,b)=>a.draft_year-b.draft_year||a.round-b.round);
}
function assessTransfers(rows,transfers){
 const seen=new Set(),errors=[],review=[],claims=new Map();
 for(const t of transfers){
  if(!t||!TEAMS.has(t.from)||!TEAMS.has(t.to)||t.from===t.to){errors.push('Invalid teams');continue;}
  if(seen.has(t.id)){errors.push('Duplicate asset');continue;}seen.add(t.id);
  const a=inventory(rows,t.from).find(x=>x.id===t.id);
  if(!a){errors.push('Unverified ownership: '+t.id);continue;}
  for(const key of underlying(a)){
   const prior=claims.get(key);
   if(prior&&prior!==a.id)errors.push('Overlapping underlying pick: '+key+' ('+prior+', '+a.id+')');
   claims.set(key,a.id);
   for(const other of rows){
    if(other?.id!==a.id&&validateAsset(other)&&underlying(other).includes(key))review.push('Related outstanding right: '+other.id+' / '+key);
   }
  }
  if(a.terms.transferable!==true)review.push('Transferability requires review: '+a.id);
  if(a.round===1||a.kind!=='pick')review.push('Stepien / conditional rights review: '+a.id);
 }
 return {status:errors.length?'rejected':'review_required',errors:[...new Set(errors)],review:[...new Set(review)],fullCbaValidated:false};
}
module.exports={validateAsset,inventory,assessTransfers};

// Evaluate structured clauses only. Never infer rights from free-form text.
function resolveRight(asset,positions){
 const review={status:'review_required'};
 if(!validateAsset(asset))return review;
 const keys=underlying(asset);
 if(asset.kind==='pick')return {status:'specified',key:keys[0]};
 const slot=k=>Number.isInteger(positions[k])&&positions[k]>=1&&positions[k]<=30?positions[k]:null;
 if(asset.kind==='conditional'){
  const {protectTop,primary,rollover}=asset.terms;
  if(keys.length!==2||!keys.includes(primary)||!keys.includes(rollover)||primary===rollover||
    !Number.isInteger(protectTop)||protectTop<1||protectTop>30||!slot(primary))return review;
  return {status:'scenario',key:slot(primary)<=protectTop?rollover:primary};
 }
 const {priority}=asset.terms;
 if(!Number.isInteger(priority)||priority<1||priority>keys.length||
  keys.some(k=>!slot(k))||new Set(keys.map(slot)).size!==keys.length)return review;
 return {status:'scenario',key:[...keys].sort((a,b)=>slot(a)-slot(b))[priority-1]};
}
module.exports.resolveRight=resolveRight;
