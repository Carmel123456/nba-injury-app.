'use strict';
const {parse}=require('parse5');
const {createHash}=require('node:crypto');
const codes='ATL BOS BKN CHA CHI CLE DAL DEN DET GSW HOU IND LAC LAL MEM MIA MIL MIN NOP NYK OKC ORL PHI PHX POR SAC SAS TOR UTA WAS'.split(' ');
const names='Atlanta Hawks|Boston Celtics|Brooklyn Nets|Charlotte Hornets|Chicago Bulls|Cleveland Cavaliers|Dallas Mavericks|Denver Nuggets|Detroit Pistons|Golden State Warriors|Houston Rockets|Indiana Pacers|Los Angeles Clippers|Los Angeles Lakers|Memphis Grizzlies|Miami Heat|Milwaukee Bucks|Minnesota Timberwolves|New Orleans Pelicans|New York Knicks|Oklahoma City Thunder|Orlando Magic|Philadelphia 76ers|Phoenix Suns|Portland Trail Blazers|Sacramento Kings|San Antonio Spurs|Toronto Raptors|Utah Jazz|Washington Wizards'.split('|');
const codeOf=name=>codes[names.indexOf(name==='LA Clippers'?'Los Angeles Clippers':name)];
const canonical=name=>name==='Los Angeles Clippers'?'LA Clippers':name;
const paths=['draft','teams','summary','exceptions','transactions'];
const base='https://jjnba.com/';
const license='https://creativecommons.org/licenses/by/4.0/';
function rows(root,tag){
 const out=[];
 if(root.tagName===tag)out.push(root);
 for(const node of root.childNodes||[])out.push(...rows(node,tag));
 return out;
}
function text(root){return root.value||((root.childNodes||[]).map(text).join('').trim());}
function restrictions(html){
 const date=html.match(/name="dateModified" content="([\d-]+)"/)?.[1];
 const iso=s=>s.replace(/^(\d+)\/(\d+)\/(\d\d)$/,(_,m,d,y)=>'20'+y+'-'+m.padStart(2,'0')+'-'+d.padStart(2,'0'));
 const list=rows(parse(html),'tr').map(r=>rows(r,'td').map(text)).filter(r=>r.length);
 if(!list.length||!html.includes(license)||list.some(r=>r.length!==6||!codeOf(r[1])))throw Error('Invalid restrictions');
 return {date,list:list.map(([name,team,,until,,note])=>({name,team,until:until==='—'?null:iso(until),note:note==='—'?null:note,combineAfter:iso(note.split('until ')[1]||'')||null}))};
}
function validate(d){
 const okDate=s=>/^202[67]-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
 if(!okDate(d.date)||d.date!==d.exceptions.as_of||d.date!==d.restrictions.date||!d.restrictions.list.length||
   !Array.isArray(d.exceptions.tpes)||d.exceptions.tpes.some(e=>!names.includes(e.team)||!Number.isSafeInteger(e.amount)||e.amount<=0||!okDate(e.expires))||!d.transactions.length||d.transactions.some(t=>!t.player||!okDate(t.date)||t.date>d.date))throw Error('Inconsistent dates or feed');
 if(d.license!==license||d.source!==base||!Number.isFinite(Date.parse(d.observedAt)))throw Error('Untrusted edition');
 if(d.restrictions.list.some(r=>!d.teams[r.team]?.players.some(p=>p.name===r.name)||
    (r.until&&!okDate(r.until))||(r.combineAfter&&!okDate(r.combineAfter))))throw Error('Invalid restriction');
 for(const team of names){
  const picks=d.draft[team],roster=d.teams[team]?.players,s=d.summary[team];
  if(!picks?.length||!roster?.length||!s||s.cap?.[0]!==164961000||
     picks.some(p=>!Number.isInteger(p.year)||p.year<2027||p.year>2033||![1,2].includes(p.round)||!p.desc||typeof p.tradeable!=='string')||
     roster.some(p=>!p.name||!Array.isArray(p.fills)||!Array.isArray(p.ng)||p.fills.length!==5||p.ng.length!==5)||
     !['cap','active','dead','apron_total','apron1_room','apron2_room','tax_total','tax_room','holds'].every(k=>s[k]?.length===5&&s[k].every(Number.isFinite)))
   throw Error('Incomplete snapshot '+team);
  const active=roster.filter(p=>p.status==='Active');
  if(!active.every(p=>Number.isSafeInteger(p.s26)&&p.s26>0)||
    active.reduce((sum,p)=>sum+p.s26,0)!==s.active[0]||
    s.apron_total[0]+s.apron1_room[0]!==209015000||s.apron_total[0]+s.apron2_room[0]!==221686000||
    s.tax_room[0]+s.tax_total[0]!==200428000||
    new Set(picks.map(p=>[p.year,p.round,p.desc].join(':'))).size!==picks.length)
   throw Error('Totals or identity mismatch '+team);
 }
 return d;
}
async function download(){
 const d={source:base,license,observedAt:new Date().toISOString(),schemaVersion:2,hashes:{}};
 for(const key of [...paths,'restrictions']){
  const html=key==='restrictions';
  const r=await fetch(base+(html?'cba/trade-restrictions/':'data/'+key+'.json'),{redirect:'error',signal:AbortSignal.timeout(10000)});
  if(!r.ok||!html&&!r.headers.get('link')?.includes('<'+license+'>; rel="license"'))throw Error('Missing data or license '+key);
  const raw=(await require('./data').boundedBody(r,2000000)).toString();
  if(raw.length>2000000)throw Error('Oversize');
  d.hashes[key]=createHash('sha256').update(raw).digest('hex');
  d[key]=html?restrictions(raw):JSON.parse(raw);
 }
 d.date=d.exceptions.as_of;
 if(Date.now()-Date.parse(d.date)>7*86400000||Date.parse(d.date)>Date.now())throw Error('Stale publication');
 return validate(d);
}
module.exports={codes,names,canonical,codeOf,validate,download,restrictions};
if(require.main===module)download().then(d=>require('node:fs').writeFileSync('data/league.json',JSON.stringify(d)+'\n'));
