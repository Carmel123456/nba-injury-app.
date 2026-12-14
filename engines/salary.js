'use strict';
function dollars(text){
 const match=/^\$(\d+|\d{1,3}(?:,\d{3})+)(\.\d+)?([MK]?)$/.exec(text);
 if(!match)return null;
 const value=Number(match[1].replaceAll(',','')+(match[2]||''))*({M:1e6,K:1e3}[match[3]]||1);
 return Number.isSafeInteger(Math.round(value))&&Math.abs(value-Math.round(value))<1e-6?Math.round(value):null;
}
function terms(sheet,observedAt){
 const {team,url,date,years,roster,totals}=sheet;
 return roster.map(player=>({...player,salaries:player.salaries.map((cell,i)=>{
  const amount=dollars(cell.value),cap=dollars(totals['Salary Cap']?.[i]);
  return {...cell,season:years[i],amount,capShare:cap&&amount!==null?amount/cap:null,
   guarantee:({NG:'none',PG:'partial'})[cell.tag]||null,
   option:({PO:'player',TO:'team'})[cell.tag]||null,
   provenance:{id:JSON.stringify([team,player.name,years[i]]),source:url,observedAt,effectiveAt:date,
    verification:amount===null?'missing':'estimate',schemaVersion:1}};
 })}));
}
module.exports={terms,dollars};
