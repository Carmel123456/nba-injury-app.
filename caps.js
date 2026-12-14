'use strict';
const {parse}=require('parse5');
function attr(node,key){
  return node?.attrs?.find(a=>a.name===key)?.value||'';
}
function nodes(root,tag,cls){
  const out=[];
  const todo=[root];
  while(todo.length){
    const n=todo.pop();
    if(!n)continue;
    if((!tag||n.nodeName===tag)&&(!cls||attr(n,'class').split(/\s+/).includes(cls)))out.push(n);
    if(n.childNodes)for(let i=n.childNodes.length-1;i>=0;i--)todo.push(n.childNodes[i]);
  }
  return out;
}
const text=n=>nodes(n,'#text').map(x=>x.value).join('').trim();
function sheet(html,team,now=new Date()){
  const root=parse(String(html));
  const date=attr(nodes(root,'meta').find(n=>attr(n,'name')==='dateModified'),'content');
  const age=now-Date.parse(date);
  if(!/^\d{4}-\d\d-\d\d$/.test(date)||!(age>=0&&age<7*86400000))throw Error('Stale sheet');
  const table=nodes(root,'table','roster-table')[0];
  const years=nodes(table,'th').slice(3,8).map(text);
  if(years.length!==5||!years.every(y=>/^20\d\d-\d\d$/.test(y))||
    !text(nodes(root,'h1')[0]).startsWith(team+' '+years[0]+' '))throw Error('Wrong team or year');
  const roster=[];
  for(const row of nodes(table,'tr')){
    const cells=nodes(row,'td');
    const name=text(nodes(cells[1],null,'player-name')[0]);
    if(!name||cells.length<8)continue;
    const salaries=cells.slice(3,8).map(x=>{
      const value=text(x),tag=attr(x,'data-tag');
      if(/^(UFA|RFA)\b/.test(value))return {value:value.slice(0,3),tag:''};
      if(value==='Two-Way'||/^\$[\d,.]+[MK]?$/.test(value))return {value,tag};
      return {value:'—',tag:''};
    });
    roster.push({name,salaries});
  }
  if(!roster.length)throw Error('Empty roster');
  const totals={};
  const summary=nodes(nodes(root,'table','summary-table')[0],'tr');
  if(nodes(summary[0],'th').slice(1).map(text).join()===years.join()){
    for(const row of summary){
      const cells=nodes(row,'td'),name=text(cells[0]);
      if(!['Salary Cap','Active Salary','Dead Money','Luxury Tax Total','Apron Total','1st Apron Space','2nd Apron Space'].includes(name))continue;
      totals[name]=years.map((y,n)=>{
        const value=text(cells[n+1]);
        return /^[+-]?\$[\d,]+$/.test(value)?value:'—';
      });
    }
  }
  return {date,years,roster,totals};
}
const cache=new Map();
async function get(team){
  const old=cache.get(team);
  if(old?.expires>Date.now())return old.task;
  const url='https://jjnba.com/team/'+team.toLowerCase().replaceAll(' ','-')+'/';
  const task=(async()=>{
    const response=await fetch(url,{signal:AbortSignal.timeout(10000),redirect:'error'});
    if(!response.ok)throw Error('Cap source unavailable');
    const html=await response.text();
    if(html.length>1000000)throw Error('Unexpected content');
    const result={...sheet(html,team),team,url};
    result.roster=require('./engines/salary').terms(result,new Date().toISOString());
    return result;
  })();
  cache.set(team,{task,expires:Date.now()+3600000});
  try{return await task;}catch(e){cache.get(team).expires=Date.now()+60000;throw e;}
}
module.exports={sheet,get};

// The league list publishes exact dollar figures, unlike rounded team sheets.
function ranking(html,now=new Date()){
  const root=parse(html);
  const date=attr(nodes(root,'meta').find(n=>attr(n,'name')==='dateModified'),'content');
  const age=now-Date.parse(date);
  if(!(age>=0&&age<7*86400000))throw Error('Stale ranking');
  const year=now.getUTCFullYear()-Number(now.getUTCMonth()<8);
  const season=year+'-'+String(year+1).slice(-2);
  const table=nodes(root,'table').find(t=>nodes(t,'th').some(h=>text(h)===season+' Salary'));
  const seen=new Set(),players=[];
  for(const tr of nodes(table,'tr')){
    const cells=nodes(tr,'td');
    const name=text(nodes(cells[1],null,'player-name')[0]);
    const team=text(cells[2]).replace('Los Angeles Clippers','LA Clippers');
    const value=text(cells[3]),pct=text(cells[4]);
    if(!name||!team||!/^\$[\d,]+$/.test(value))continue;
    const salary=Number(value.slice(1).replaceAll(',',''));
    const key=team+'/'+name;
    if(!Number.isSafeInteger(salary)||salary<=0||seen.has(key))continue;
    seen.add(key);
    players.push({name,team,salary,pct:/^\d+(\.\d+)?%$/.test(pct)?parseFloat(pct):null});
  }
  if(!players.length)throw Error('Salary ranking missing');
  return {date,season,observedAt:now.toISOString(),players:players.sort((a,b)=>b.salary-a.salary)};
}
let ranks;
async function league(){
  if(!ranks||ranks.until<Date.now()){
    const task=fetch('https://jjnba.com/contracts/',{signal:AbortSignal.timeout(12000),redirect:'error'}).then(async r=>{
      if(!r.ok)throw Error();
      return ranking(await r.text());
    });
    ranks={task,until:Date.now()+3600000};
    task.catch(()=>{ranks.until=Date.now()+60000;});
  }
  return ranks.task;
}
module.exports.ranking=ranking;
module.exports.league=league;
