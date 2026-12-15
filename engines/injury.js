'use strict';
function timeline(limit=500){
 const last=new Map(),changes=[];
 function observe(raw,time){
  if(!Number.isFinite(new Date(time).getTime())||time==null)return;
  const at=new Date(time).toISOString();
  for(const team of raw?.injuries||[])for(const row of team.injuries||[]){
   const player=String(row?.athlete?.id||'');
   if(!/^\d+$/.test(player)||!row.status)continue;
   const previous=last.get(player),source=row.report||'ESPN';
   if(previous&&previous.observedAt>=at)continue;
   const published=row.reportAt||Date.parse(row.date);
   if(previous?.effectiveAt&&previous.team===team.displayName&&
      (published<Date.parse(previous.effectiveAt)||(!Number.isFinite(published)&&previous.verification==='report_match')))continue;
   const entry={id:'injury:'+player+':'+at,player,team:team.displayName,status:row.status,
    previous:previous?.status??null,source,observedAt:at,effectiveAt:Number.isFinite(published)?new Date(published).toISOString():null,
    verification:row.report?'report_match':'provider_only',schemaVersion:1};
   if(previous?.status!==entry.status||previous.team!==entry.team)changes.push(entry);
   last.delete(player);last.set(player,entry);
   if(last.size>limit)last.delete(last.keys().next().value);
  }
  if(changes.length>limit)changes.splice(0,changes.length-limit);
 }
 return {observe,history:id=>changes.filter(e=>e.player===id)};
}
module.exports={timeline};
