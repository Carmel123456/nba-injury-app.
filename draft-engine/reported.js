'use strict';
const {createHash}=require('node:crypto');
const {codes,names,codeOf}=require('../engines/snapshot');
function rights(snapshot){
 const all=[],claims=new Map();
 for(const team of names){
  const holder=codeOf(team);
  for(const p of snapshot.draft[team]){
   const refs=[...new Set((p.desc.match(/Own|[A-Z]{3}/g)||[]).map(x=>x==='Own'?holder:x==='PHO'?'PHX':x).filter(c=>codes.includes(c)))];
   const keys=refs.map(c=>[p.year,p.round,c].join(':'));
   const through=/^(?:Own|[A-Z]{3}) \(Top[- ](\d+) Protected through (\d{4})\)$/i.exec(p.desc);
   const rollover=!!(through&&p.round===1&&refs.length===1&&+through[2]===p.year+1);
   if(rollover)keys.push([p.year+1,p.round,refs[0]].join(':'));
   const swap=/favorable|lesser|swap/i.test(p.desc);
   const frozen=/frozen/i.test(p.desc+p.tradeable);
   const straight=/^(Own|[A-Z]{3} \(Unprotected\))$/i.test(p.desc)&&keys.length===1;
   const protectedTop=/Top[- ](\d+) protected/i.exec(p.desc);
   const id='jj:'+createHash('sha256').update(JSON.stringify([holder,p.year,p.round,p.desc])).digest('hex').slice(0,24);
   const item={id,holder_team:holder,original_team:refs.length===1?refs[0]:null,draft_year:p.year,round:p.round,
    kind:swap?'swap':straight?'pick':'conditional',source_url:'https://jjnba.com/data/draft.json',source_date:snapshot.date,
    verification:'reported',schemaVersion:2,observedAt:snapshot.observedAt,effectiveAt:snapshot.date,
    terms:{protectedThroughNext:rollover,conditions:p.desc,underlying_picks:keys,reportedTransfer:p.tradeable,frozen,protectTop:protectedTop?Number(protectedTop[1]):null}};
   all.push(item);
   for(const k of keys)claims.set(k,(claims.get(k)||0)+1);
  }
 }
 for(const a of all){
  const t=a.terms;
  t.overlap=t.underlying_picks.some(k=>claims.get(k)>1);
  t.transferable=a.kind==='pick'&&!t.overlap&&!t.frozen&&t.reportedTransfer==='Yes';
  // A retained right to the worse of two firsts can still provide a first.
  t.certainFirst=a.round===1&&((a.kind==='pick'&&!t.overlap)||/^Own \(Frozen\)$/i.test(t.conditions)||
   (/^(?:Favorable|Least favorable|Lesser|Second favorable) of (?:Own|[A-Z]{3})(?:\/(?:Own|[A-Z]{3}))+$/i.test(t.conditions)&&t.underlying_picks.length>=2));
 }
 return all;
}
module.exports={rights,outcome:require('../engines/trade').outcome};
