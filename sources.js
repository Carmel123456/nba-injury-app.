'use strict';
const east = date => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const norm = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'').replace(/^losangelesclippers$/,'laclippers');
function validDay(day, today) {
  return typeof day==='string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    day >= (Number(today.slice(0,4))-(today.slice(5,7)<'09'?1:0))+'-09-01' &&
    Date.parse(day)<=Date.parse(today)+6*86400000 && new Date(day).toISOString().startsWith(day);
}
function parseReport(text,teams,day,details=new Map()){
 const rows=new Map();
 let team='',date='';
 for(let line of text.split('\n')){
  line=line.trim().replace(/\s+/g,' ');
  const stamp=line.match(/^(\d\d)\/(\d\d)\/(\d{4}) /);
  if(stamp){date=stamp[3]+'-'+stamp[1]+'-'+stamp[2];team='';}
  if(/\b[A-Z]{2,3}@[A-Z]{2,3}\b/.test(line))team='';
  const found=teams.find(t=>line.includes(t+' '));
  if(found){team=found;line=line.slice(line.indexOf(team)+team.length).trim();}
  if(!team||date!==day)continue;
  const match=line.match(/^([^,]+), (.+?) (Out|Doubtful|Questionable|Probable|Available)(?: |$)/);
  if(!match)continue;
  const name=match[2]+' '+match[1],key=norm(team)+'/'+norm(name);
  rows.set(key,rows.has(key)?null:match[3]);
  const reason=line.slice(match[0].length).trim();
  // Only report explicit categories. A medical diagnosis can wrap onto another line.
  const category=/^(G League|Personal Reasons|Rest|Not With Team|Injury\/Illness|Return to Competition Reconditioning|Suspension)\b/i.exec(reason)?.[1];
  details.set(key,{category,team:team.replace('Los Angeles Clippers','LA Clippers'),name});
 }
 return rows;
}
async function download(url,limit){
 for(let i=0;i<2;i++){
  const r=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error',headers:{'User-Agent':'NBA-ARENA/1.0'}});
  if(i===0&&[502,503,504].includes(r.status)&&!r.headers.has('retry-after')){
   await r.body?.cancel();
   await new Promise(resolve=>setTimeout(resolve,250));
   continue;
  }
  if(!r.ok){await r.body?.cancel();throw Error('http_'+r.status);}
  return require('./engines/data').boundedBody(r,limit);
 }
}
function easternTime(day,h,m,period){
 const minute=(+h%12+(period==='PM'?12:0))*60+Number(m);
 const wall=Date.parse(day+'T00:00Z')+minute*60000;
 const fmt=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
 for(const offset of [4,5]){
  const time=wall+offset*3600000;
  if(Number.isFinite(time)&&east(time)===day&&fmt.format(time)===String(Math.floor(minute/60)).padStart(2,'0')+':'+m)return time;
 }
 return NaN;
}
function reportLinks(html,now){
 const pattern=/https:\/\/ak-static\.cms\.nba\.com\/referee\/injury\/Injury-Report_(\d{4}-\d\d-\d\d)_(0?[1-9]|1[0-2])_([0-5]\d)(AM|PM)\.pdf/g;
 const urls=new Map();
 for(const [url,day,h,m,period] of html.replaceAll('\\/','/').matchAll(pattern)){
  const publishedAt=easternTime(day,h,m,period);
  if(publishedAt<=now)urls.set(url,{url,day,publishedAt});
 }
 return [...urls.values()].sort((a,b)=>b.publishedAt-a.publishedAt);
}
async function extractReport(data,entry,teams){
 if(data.toString('ascii',0,5)!=='%PDF-')throw Error('invalid_pdf');
 const {PDFParse}=require('pdf-parse');
 const parser=new PDFParse({data});
 try{
  const {text}=await parser.getText();
  const header=/Injury Report:\s*(\d\d)\/(\d\d)\/(\d{2})\s+(\d{1,2}):([0-5]\d)\s*(AM|PM)/.exec(text);
  if(!header||easternTime('20'+header[3]+'-'+header[1]+'-'+header[2],...header.slice(4))!==entry.publishedAt)throw Error('timestamp_mismatch');
  const details=new Map(),rows=parseReport(text,[...teams,'Los Angeles Clippers'],entry.day,details);
  if(!rows.size){
   const usDay=entry.day.slice(5,7)+'/'+entry.day.slice(8)+'/'+entry.day.slice(0,4);
   const today=text.split('\n');
   const next=today.findIndex(line=>/^\d{2}\/\d{2}\/\d{4} /.test(line.trim())&&!line.trim().startsWith(usDay));
   const section=today.slice(0,next<0?today.length:next).join('\n');
   if(!/NOT YET SUBMITTED/i.test(section)||/,[^\n]+ (?:Out|Doubtful|Questionable|Probable|Available)\b/i.test(section))throw Error('no_rows');
  }
  return {...entry,rows,details,state:rows.size?'ready':'pending'};
 }finally{await parser.destroy();}
}
let cached;
async function official(teams){
 const now=Date.now(),day=east(now);
 let stage='index';
 try{
  const page=await download('https://www.nba.com/players/injury-report',3000000);
  const links=reportLinks(page.toString(),now);
  const entry=links.find(x=>x.day===day);
  if(!entry)throw Error(links.length||/Injury-Report_\d{4}-|not yet (submitted|published)/i.test(page.toString())?'pending':'no_links');
  if(now-entry.publishedAt>7200000)return {...entry,state:'expired',checkedAt:now,rows:new Map()};
  if(cached?.publishedAt>=entry.publishedAt)return {...cached,checkedAt:now,cached:true};
  stage='pdf';
  const data=await download(entry.url,5000000);
  stage='parse';
  cached=await extractReport(data,entry,teams);
  return {...cached,checkedAt:now};
 }catch(err){
  const http=/^http_(\d{3})$/.exec(err.message);
  const state=['expired','pending','no_links','timestamp_mismatch','invalid_pdf','no_rows'].includes(err.message)?err.message:stage+'_error';
  const usable=cached?.day===day&&now-cached.publishedAt<=7200000;
  return {...(usable?cached:{rows:new Map()}),state,http:http?Number(http[1]):null,timeout:err.name==='TimeoutError',checkedAt:now,cached:usable};
 }
}
function combine(raw,report,players=[]){
 const seen=new Set(),names=new Map(),directory=new Map();
 const keyFor=(team,name)=>norm(team)+'/'+norm(name);
 for(const p of players){
  if(!p.team||!p.name||!/^\d+$/.test(p.id))continue;
  const k=keyFor(p.team,p.name);
  directory.set(k,directory.has(k)?null:p);
 }
 for(const t of raw.injuries){
  t.injuries=(t.injuries||[]).filter(i=>{
   const a=i.athlete||{},name=a.displayName||a.fullName;
   if(!name)return false;
   const k=keyFor(t.displayName,name),id=String(a.id||k);
   if(seen.has(id))return false;
   seen.add(id);
   names.set(k,names.has(k)?null:i);
   return true;
  });
 }
 let added=0,matched=0,skipped=0;
 for(const [key,status] of report?.rows||[]){
  const entry=names.get(key),p=directory.get(key);
  if(!status||entry===null||p===null){skipped++;continue;}
  if(entry){
   if((p&&entry.athlete.id&&String(p.id)!==String(entry.athlete.id))||Date.parse(entry.date)>report.publishedAt){skipped++;continue;}
   entry.reportReason=report.details?.get(key)?.category;entry.status=status;entry.report=report.url;entry.reportAt=report.publishedAt;matched++;
  }else if(status!=='Available'&&report.details?.has(key)){
   const {team,name}=report.details.get(key);
   if(p&&seen.has(String(p.id))){skipped++;continue;}
   let group=raw.injuries.find(t=>norm(t.displayName)===norm(team));
   if(!group){group={displayName:team,injuries:[]};raw.injuries.push(group);}
   // Never substitute an NBA identifier for an ESPN identifier.
   group.injuries.push({id:'official:'+key,athlete:{id:p?.id,displayName:name,position:{abbreviation:p?.position}},
    status,reportReason:report.details.get(key)?.category,report:report.url,reportAt:report.publishedAt,details:{},officialOnly:true});
   added++;
  }
 }
 if(report)report.counts={added,matched,skipped};
 return raw;
}
function leaders(d){
  const labels={PTS:'נקודות',AST:'אסיסטים',REB:'ריבאונדים',STL:'חטיפות',BLK:'חסימות',PER:'יעילות שחקן', 'FG%':'אחוז מהשדה','3P%':'אחוז לשלוש','FT%':'אחוז מהקו',MPG:'דקות'};
  const categories=[];
  for(const c of Array.isArray(d?.leaders?.categories)?d.leaders.categories:[]){
    if(!c||!Object.hasOwn(labels,c.abbreviation)||c.name==='points'||!Array.isArray(c.leaders))continue;
    const seen=new Set(),players=[];
    for(const x of c.leaders){
      if(!x?.athlete?.displayName||!Number.isFinite(x.value))continue;
      const id=String(x.athlete.id??'');
      if(!/^\d+$/.test(id)||seen.has(id))continue;
      seen.add(id);
      players.push({name:x.athlete.displayName,id,value:x.displayValue||x.value,raw:x.value});
    }
    if(players.length)categories.push({name:labels[c.abbreviation],key:c.abbreviation,players});
  }
  if(!categories.length)throw Error('No leaders');
  return {categories,source:'ESPN',season:d.requestedSeason?.displayName||d.currentSeason?.displayName,partial:categories.length<5};
}
module.exports={validDay,official,reportLinks,extractReport,parseReport,combine,leaders};

function quiet(p,clock){
  if(!p?.quiet)return false;
  return p.start<p.end ? clock>=p.start&&clock<p.end : clock>=p.start||clock<p.end;
}
function closeGame(game){
  const c=game.competitions?.[0],teams=c?.competitors;
  if(c?.status?.type?.state!=='in'||!(c.status.period>=4)||teams?.length!==2)return false;
  return teams.every(t=>t.team?.displayName&&/^\d+$/.test(t.score))&&Math.abs(teams[0].score-teams[1].score)<=5;
}
module.exports.quiet=quiet;
module.exports.closeGame=closeGame;
