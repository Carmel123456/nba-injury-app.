'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reader,identity,sourceCache}=require('./data');
test('retry, coalesce, expire and bound reads',async t=>{
 let n=0,time=0;
 t.mock.method(global,'fetch',async()=>++n===1?new Response('',{status:503}):Response.json(n));
 const r=reader({limit:1,sleep:async()=>{},clock:()=>time});
 assert.deepEqual(await Promise.all([r.read('a','',2),r.read('a','',2)]),[2,2]);
 time=2;assert.equal(await r.read('a','',2),3);
 await r.read('b','',2);assert.equal(r.metrics().entries,1);
 assert.throws(()=>identity('p','t','a:b'));
 const c=sourceCache({ttl:1,stale:3,clock:()=>time});
 await c.get('a',()=>1);time=4;assert.equal((await c.get('a',()=>null)).state,'stale');
 time=6;await assert.rejects(c.get('a',()=>null));
});
test('salary separates unknown options and cap proportions',()=>{
 const {terms,dollars}=require('./salary');
 const [p]=terms({years:['y','z'],roster:[{name:'test',salaries:[{value:'$1.25M',tag:'PO'},{value:'—'}]}],totals:{'Salary Cap':['$2,500,000']}},'test');
 assert.equal(p.salaries[0].capShare,.5);assert.equal(p.salaries[0].option,'player');
 assert.equal(p.salaries[1].amount,null);assert.equal(dollars('$2,,4'),null);
});
test('apron limits, unsupported years and possible consecutive gaps',()=>{
 const {matchSalary,stepien}=require('./trade');
 const a={year:2027,out:10000000,inc:10000000,cap:164961000,apron:221686000,count:2};
 assert.equal(matchSalary(a).state,'unknown');
 assert.equal(matchSalary({...a,inc:a.inc+1}).state,'fail');
 assert.equal(matchSalary({...a,apron:209015000,count:1}).state,'pass');
 assert.equal(matchSalary({...a,year:2028}).limit,null);
 assert.equal(stepien([[true,false,false,true,true,true,true]]),'risk');
 assert.equal(stepien([[true]]),'unknown');
});
test('injury absence or old snapshot never invents a recovery',()=>{
 const t=require('./injury').timeline();
 const raw=status=>({injuries:[{injuries:[{athlete:{id:'1'},status}]}]});
 t.observe(raw('Out'),2);t.observe(raw('Out'),3);t.observe({},4);t.observe(raw('Available'),1);
 assert.equal(t.history('1').length,1);t.observe(raw('Questionable'),5);
 assert.equal(t.history('1')[1].previous,'Out');
});
test('game flow, DNP, duplicate, unfinished and partial stats',()=>{
 const {aggregate,fromBox,scoreChanges}=require('./stats');
 const g=fromBox('1',true,{PTS:'20',MIN:'21:30',FGM:4,FGA:8});
 const d=aggregate([g,g,fromBox('2',false,{PTS:'9'}),fromBox('3',true,null)]);
 assert.equal(d.played,1);assert.equal(d.totals.minutes,21.5);assert.equal(d.fgPct,50);assert.equal(d.averages.reb,null);
 assert.equal(scoreChanges([{id:1,homeScore:2,awayScore:0},{id:2,homeScore:2,awayScore:3}]).leadChanges,1);
});
test('standings use final scores, deduplicate and distinguish unresolved ties',()=>{
 const {table,standings}=require('./standings');
 const game={type:2,id:'1',completed:true,teams:[{id:'1',side:'home',score:'95'},{id:'2',side:'away',score:'94'}]};
 const {rows}=table([game,game,{...game,id:'2',completed:false}]);
 assert.equal(rows[0].wins,1);assert.equal(rows[0].maxWins,2);
 assert.equal(standings(['a','b'],[{completed:true,id:'t',home:'a',away:'b',homeScore:1,awayScore:1}]).rejected,1);
 assert.equal(table([game,{...game,id:'3',teams:game.teams.map(t=>({...t,score:t.id==='2'?100:80}))}]).rows[0].tieUnresolved,true);
});
test('membership dates reflect observations and game updates replace duplicates',()=>{
 const p=require('./players').rosterHistory();
 for(const time of [1,2,3])p.observe({time,players:[{id:'5',teamId:time===3?'2':'1'}]});
 for(const pts of [8,9])p.record('5',{id:'1',completed:true,played:true,pts});
 const d=p.summary('5');assert.equal(d.periods.length,2);assert.equal(d.stats.totals.pts,9);
});
test('rest across DST with a changed start time and no assumed venue',()=>{
 const {schedule}=require('./schedule');
 const a={id:'A',date:'2026-03-08T04:00Z',teams:[{id:'t',side:'away'}]};
 const b={...a,id:'B',date:'2026-03-09T03:00Z'};
 const row=schedule([b,a,a,{...b,id:'C',tbd:true}],'America/New_York',new Map([['B',a.date]])).get('t');
 assert.equal(row.backToBack,1);assert.equal(row.reschedules,1);assert.equal(row.venuePairs,0);
});
test('bounded archive counts UTF-8 bytes and expires duplicate writes',()=>{
 let t=0;
 const a=require('./archive').archive({budget:250,ttl:2,clock:()=>t});
 const f=require('./data').observation({id:'x',source:'בדיקה',observedAt:'2026-12-01',effectiveAt:'2026-12-01',value:'a'});
 assert.ok(a.write(f));assert.ok(!a.write(f));assert.equal(a.usage().bytes,Buffer.byteLength(JSON.stringify(f)));
 a.write({...f,id:'y'});assert.equal(a.usage().evicted,1);t=2;assert.equal(a.read().length,0);
});
test('story tracking variants deduplicate without granting publication rights',()=>{
 const {dedupe,publishable}=require('./news');
 const a={url:'https://example.com/a',source:'test',published:'2026-10-01'};
 const d=dedupe([a,{...a,url:a.url+'?utm_campaign=test'},{...a,published:'bad'}],()=>true,Date.parse(a.published));
 assert.equal(d.length,1);assert.equal(publishable(d,new Set(['test'])).length,0);
});
test('concentration counts known salaries once and suppresses short samples',()=>{
 const {concentration,insights}=require('./intelligence');
 const players=[1,2,3,4,4].map(salary=>({team:'a',salary,name:String(salary)}));
 assert.equal(concentration(players)[0].topThree,.9);
 assert.equal(concentration(players.slice(0,2))[0].topThree,null);
 const i=insights();assert.equal(i.season({year:2027,games:[],updatedAt:10,missing:[],skipped:0}).coverage,'partial');
 assert.equal(i.usage().count,0);
});
test('failed scoreboard dates stay partial and newer final beats stale live',async()=>{
 const {snapshot}=require('./live');
 const result=await snapshot([1,2,3],async i=>{
  if(i===3)throw Error();
  return [{id:'1',state:i===1?'in':'post'}];
 },i=>i,()=>100000);
 assert.equal(result.coverage,'partial');assert.equal(result.stale,true);assert.deepEqual(result.games,[]);
 await assert.rejects(snapshot([1],async()=>{throw Error();},()=>0));
});
test('archive RPC is opt-in, sends only the payload and rejects redirects',async t=>{
 const {save}=require('./salary-archive');
 await assert.rejects(save({},{}));
 const env={ARENA_ARCHIVE_WRITE:'1',SUPABASE_SECRET_KEY:'fixture',SUPABASE_URL:'https://test.supabase.co'};
 await assert.rejects(save({},{...env,SUPABASE_URL:'https://test.supabase.co.example.org'}));
 t.mock.method(global,'fetch',async(url,options)=>{
  assert.equal(url.pathname,'/rest/v1/rpc/arena_save_salary_daily');
  assert.equal(options.redirect,'error');assert.deepEqual(JSON.parse(options.body),{payload:{}});
  return Response.json(1);
 });
 assert.equal(await save({},env),1);
});
test('cancelled games do not count and impossible shooting stays unknown',()=>{
 const {table}=require('./standings');
 const {fromBox}=require('./stats');
 assert.equal(table([{type:2,status:'CANCELED'}]).rows.length,0);
 assert.equal(fromBox('1',true,{FGM:4,FGA:3}).fgm,null);
});
