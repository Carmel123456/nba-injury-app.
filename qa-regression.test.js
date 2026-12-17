'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('./index.html'),'utf8');

// Execute the production helpers in an isolated VM: all HTTP responses are
// controlled promises, time is fixed, and no real provider traffic is possible.
function section(start,end){
 const begin=html.indexOf(start), finish=html.indexOf(end,begin);
 assert.ok(begin!==-1&&finish>begin,'production helper section moved; update QA harness');
 return html.slice(begin,finish);
}
function cacheHarness(){
 let time=0;
 const http=[];
 const context=vm.createContext({
  Date:{now:()=>time},
  AbortController,AbortSignal,DOMException,
  fetch(url,{signal}){
   let resolve,reject;
   const promise=new Promise((yes,no)=>{resolve=yes;reject=no});
   http.push({url,signal,respond(data,status=200){resolve({ok:status>=200&&status<300,status,json:async()=>data});},reject});
   return promise;
  }
 });
 const api=vm.runInContext(section('const responses=new Map(),requests=new Map();','function skeleton()')+'\n;({arenaGet,abandon,responses,requests})',context);
 return {...api,http,advance(ms){time+=ms;}};
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));

test('navigation and home share one pending API read; closing one consumer does not cancel the other',async()=>{
 const h=cacheHarness(),path='arena/standings';
 const home=h.arenaGet(path,'home'),screen=h.arenaGet(path,'screen');
 assert.equal(home,screen);
 assert.equal(h.http.length,1);
 h.abandon('screen');
 assert.equal(h.http[0].signal.aborted,false);
 h.http[0].respond({data:'standing'});
 assert.deepEqual(await home,{data:'standing'});
 assert.deepEqual(await screen,{data:'standing'});
 assert.equal(h.requests.size,0);
 await h.arenaGet(path,'home');
 assert.equal(h.http.length,1,'fresh cache should not make a redundant request');
});

test('leaving the only owning screen cancels its request; late data cannot overwrite the new route cache',async()=>{
 const h=cacheHarness(),path='boxscore/123';
 const old=h.arenaGet(path,'screen');
 const oldRejected=assert.rejects(old,{name:'AbortError'});
 h.abandon('screen');
 assert.equal(h.http[0].signal.aborted,true);
 assert.equal(h.requests.has(path),false);
 const replacement=h.arenaGet(path,'screen');
 assert.equal(h.http.length,2);
 h.http[1].respond({id:'123',score:99});
 assert.deepEqual(await replacement,{id:'123',score:99});
 // Simulate a provider responding even after the browser's abort.
 h.http[0].respond({id:'123',score:1});
 await oldRejected;
 assert.deepEqual(h.responses.get(path).data,{id:'123',score:99});
 assert.equal(h.requests.size,0);
});

test('briefly stale standings can remain visible, but stale live scores must await a fresh response',async()=>{
 const h=cacheHarness(),path='arena/standings';
 const old=h.arenaGet(path);
 h.http[0].respond({cached:'standings'});
 await old;
 h.advance(300001);
 assert.deepEqual(await h.arenaGet(path,'home'),{cached:'standings'});
 assert.equal(h.http.length,2);
 h.http[1].respond({fresh:'standings'});
 await settle();
 assert.deepEqual(h.responses.get(path).data,{fresh:'standings'});

 const gamePath='boxscore/45';
 const original=h.arenaGet(gamePath);
 h.http[2].respond({score:10});
 await original;
 h.advance(15001);
 const fresh=h.arenaGet(gamePath);
 let delivered=false;
 fresh.then(()=>{delivered=true;});
 await settle();
 assert.equal(delivered,false,'expired live score should not be presented as fresh');
 h.http[3].respond({score:11});
 assert.deepEqual(await fresh,{score:11});
});

test('failed requests release their pending slot and can be retried safely',async()=>{
 const h=cacheHarness(),path='games?date=2026-12-17';
 const failed=h.arenaGet(path,'calendar');
 const rejected=assert.rejects(failed,/HTTP 503/);
 h.http[0].respond({error:'unavailable'},503);
 await rejected;
 assert.equal(h.requests.has(path),false);
 assert.equal(h.responses.has(path),false);
 const retry=h.arenaGet(path,'calendar');
 h.http[1].respond({date:'2026-12-17',games:[]});
 assert.deepEqual(await retry,{date:'2026-12-17',games:[]});
});

test('cache remains bounded even after many historical dates have been visited',async()=>{
 const h=cacheHarness();
 for(let i=0;i<91;i++){
  const request=h.arenaGet('boxscore/'+i);
  h.http[i].respond({id:i});
  await request;
 }
 assert.ok(h.responses.size<=85);
 assert.equal(h.responses.has('boxscore/0'),false);
 assert.equal(h.responses.get('boxscore/90').data.id,90);
});

function calendarHarness(extra={}){
 const fixtureDate='2026-12-17',parts=new Map(),days=new Map(),times=new Map();
 const context=vm.createContext({
  archiveDay:fixtureDate,lang:'he',gameDate:fixtureDate,calendarMonth:'2026-12',
  calendarMode:'all',courtState:'',teamFilter:'',gameData:days,gameTimes:times,
  calendarParts:parts,dateLocal:value=>new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Jerusalem',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date(value)),
  canonicalTeam:name=>name==='Los Angeles Clippers'?'LA Clippers':name,...extra
 });
 const calendarRows=vm.runInContext(section('function calendarRows(){','function refreshCalendar(){')+'\n;calendarRows',context);
 return {context,parts,days,times,calendarRows:()=>JSON.parse(JSON.stringify(calendarRows()))};
}
const game=(id,date,extra={})=>({id,date,type:2,teams:[{name:'Boston Celtics'},{name:'LA Clippers'}],state:'pre',completed:false,...extra});

test('game calendar keeps confirmed finals over older/incomplete games, rejects malformed games, and handles Israel midnight',()=>{
 const h=calendarHarness();
 h.parts.set(2,{updatedAt:1000,games:[
  game('final','2026-12-16T22:30Z',{completed:true,state:'post',score:120}),
  game('tbd','2026-12-17T00:00Z',{tbd:true}),
  game('bad-date','not-a-real-date'),game('bad-teams','2026-12-17T00:00Z',{teams:[{name:''}]}),
  game('future','2026-12-18T00:00Z',{teams:[{name:'Miami Heat'},{name:'Los Angeles Clippers'}]})
 ]});
 h.days.set('2026-12-17',[game('final','2026-12-16T22:30Z',{state:'pre',completed:false,score:0})]);
 h.times.set('2026-12-17',2000);
 let rows=h.calendarRows();
 assert.deepEqual(rows.map(g=>g.id),['final','tbd','future']);
 assert.equal(rows[0].completed,true);
 assert.equal(rows[0].score,120);
 assert.equal(rows[0].local,'2026-12-17');
 h.context.calendarMode='month';
 h.context.teamFilter='LA Clippers';
 rows=h.calendarRows();
 assert.equal(rows.length,3,'historical Clippers naming remains compatible');
 h.context.courtState='post';
 assert.deepEqual(h.calendarRows().map(g=>g.id),['final']);
});
