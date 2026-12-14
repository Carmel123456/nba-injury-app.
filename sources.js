'use strict';
const east = date => new Intl.DateTimeFormat('en-CA',{timeZone:'America/New_York',year:'numeric',month:'2-digit',day:'2-digit'}).format(date);
const norm = s => s.normalize('NFD').toLowerCase().replace(/[^a-z]/g,'').replace(/^losangelesclippers$/,'laclippers');
function validDay(day, today) {
  return typeof day==='string' && /^\d{4}-\d\d-\d\d$/.test(day) &&
    day >= (Number(today.slice(0,4))-(today.slice(5,7)<'09'?1:0))+'-09-01' &&
    Date.parse(day)<=Date.parse(today)+6*86400000 && new Date(day).toISOString().startsWith(day);
}
function parseReport(text, teams, day) {
  const rows=new Map();
  let team='', date='';
  for(let line of text.split('\n')){
    const stamp=line.match(/^(\d\d)\/(\d\d)\/(\d{4}) /);
    if(stamp) date=stamp[3]+'-'+stamp[1]+'-'+stamp[2];
    if(/\b[A-Z]{2,3}@[A-Z]{2,3}\b/.test(line)) team='';
    const found=teams.find(t=>line.includes(t+' '));
    if(found){team=found;line=line.slice(line.indexOf(team)+team.length).trim();}
    if(!team||date!==day)continue;
    const m=line.match(/^([^,]+), (.+?) (Out|Doubtful|Questionable|Probable|Available)(?: |$)/);
    if(!m)continue;
    const key=norm(team)+'/'+norm(m[2]+m[1]);
    rows.set(key,rows.has(key)?null:m[3]);
  }
  return rows;
}
async function download(url,limit){
  const r=await fetch(url,{signal:AbortSignal.timeout(8000),redirect:'error'});
  if(!r.ok)throw Error('NBA '+r.status);
  let size=0;const chunks=[];
  for await(const chunk of r.body){
    if((size+=chunk.length)>limit)throw Error('Oversized report');
    chunks.push(chunk);
  }
  return Buffer.concat(chunks);
}
let cached, retryAt=0;
async function official(teams){
  const day=east(new Date());
  if(Date.now()<retryAt)return cached?.day===day?cached:null;
  retryAt=Date.now()+60000;
  const page=await download('https://www.nba.com/players/injury-report',3000000);
  const links=page.toString().match(/https:\/\/ak-static\.cms\.nba\.com\/referee\/injury\/Injury-Report_\d{4}-\d\d-\d\d_\d\d_\d\d[AP]M\.pdf/g)||[];
  const stamp=new Intl.DateTimeFormat('en-GB',{timeZone:'America/New_York',hour:'2-digit',minute:'2-digit'}).format(new Date()).split(':').map(Number);
  const minutes=url=>{const [,h,m,p]=url.match(/_(\d\d)_(\d\d)([AP])M/);return (h%12+(p==='P'?12:0))*60+Number(m);};
  const now=stamp[0]*60+stamp[1];
  const url=links.filter(x=>x.includes('_'+day+'_')&&minutes(x)<=now&&now-minutes(x)<120).sort((a,b)=>minutes(b)-minutes(a))[0];
  if(!url)return cached=null;
  if(cached?.url===url)return cached;
  const data=await download(url,5000000);
  if(!data.toString('ascii',0,5).startsWith('%PDF-'))throw Error('Invalid PDF');
  const {PDFParse}=require('pdf-parse');
  const parser=new PDFParse({data});
  try{
    const {text}=await parser.getText();
    const [y,m,d]=day.split('-');
    if(!text.startsWith('Injury Report: '+m+'/'+d+'/'+y.slice(2)))throw Error('Wrong date');
    const rows=parseReport(text,[...teams,'Los Angeles Clippers'],day);
    if(!rows.size)throw Error('No parsed official injury rows');
    return cached={rows,url,day,checkedAt:Date.now()};
  }finally{await parser.destroy();}
}
function combine(raw,report){
  const seen=new Set();
  for(const t of raw.injuries){
    t.injuries=(t.injuries||[]).filter(i=>{
      const a=i.athlete||{},name=a.displayName||a.fullName;
      if(!name)return false;
      const key=norm(t.displayName)+'/'+norm(name);
      const id=a.id||key;
      if(seen.has(id))return false;
      seen.add(id);
      const status=report?.rows.get(key);
      if(status){i.status=status;i.report=report.url;}
      return true;
    });
  }
  return raw;
}
function leaders(d){
  const labels={PTS:'נקודות',AST:'אסיסטים',REB:'ריבאונדים',STL:'חטיפות',BLK:'חסימות',PER:'יעילות שחקן', 'FG%':'אחוז מהשדה','3P%':'אחוז לשלוש','FT%':'אחוז מהקו',MPG:'דקות'};
  const categories=[];
  for(const c of d.leaders.categories){
    if(!labels[c.abbreviation]||c.name==='points')continue;
    const players=c.leaders.filter(x=>x.athlete?.displayName&&Number.isFinite(x.value)).map(x=>({name:x.athlete.displayName,id:String(x.athlete.id),value:x.displayValue||x.value}));
    if(players.length)categories.push({name:labels[c.abbreviation],players});
  }
  if(!categories.length)throw Error('No leaders');
  return {categories,source:'ESPN',season:d.requestedSeason?.displayName||d.currentSeason?.displayName,partial:categories.length<5};
}
module.exports={validDay,official,parseReport,combine,leaders};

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
