'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {combine,reportLinks,extractReport}=require('./sources');
const news=require('./engines/news');
const {matchSalary}=require('./engines/trade');
test('New York summer and winter wall times, deduplication and future reports',()=>{
 const src='https://ak-static.cms.nba.com/referee/injury/Injury-Report_';
 const html=['2026-12-15_10_30AM','2026-12-15_10_30AM','2026-07-01_12_00PM','2026-12-15_11_00AM'].map(x=>src+x+'.pdf').join(' ');
 assert.deepEqual(reportLinks(html,Date.parse('2026-12-15T15:31Z')).map(x=>new Date(x.publishedAt).toISOString()),['2026-12-15T15:30:00.000Z','2026-07-01T16:00:00.000Z']);
});
test('rejects HTML returned as PDF',()=>assert.rejects(extractReport(Buffer.from('<html>'),{},[]),/invalid_pdf/));
test('newer ESPN data and ambiguous normalized names survive NBA reconciliation',()=>{
 for(const dates of [['2026-12-15T16:00Z'],[null,null]]){
  const injuries=dates.map((date,id)=>({date,status:'Out',athlete:{id:String(id+1),displayName:'Example'}}));
  const report={rows:new Map([['bostonceltics/example','Available']]),publishedAt:Date.parse('2026-12-15T15:30Z')};
  combine({injuries:[{displayName:'Boston Celtics',injuries}]},report);
  assert.equal(report.counts.skipped,1);assert.ok(injuries.every(x=>x.status==='Out'));
 }
});
test('over-cap $4m for $20m exceeds matching limit by $11.75m',()=>{
 const result=matchSalary({year:2027,out:4000000,inc:20000000,apron:180000000,cap:164961000,count:1,room:-15039000});
 assert.equal(result.state,'fail');assert.equal(20000000-result.limit,11750000);
});
test('indexed salary band and first apron ceiling both bind',()=>{
 const base={year:2027,out:15000000,inc:23000000,cap:164961000,count:1,room:-1};
 assert.equal(matchSalary({...base,apron:180000000}).limit,15000000+Math.floor(7500000*base.cap/136021000));
 assert.equal(matchSalary({...base,apron:208015000}).limit,16000000);
});
test('news preserves attribution and translation on repeated headline, excludes ads',()=>{
 const a={originalTitle:'Sources: Example player could sign a contract',url:'a'};
 const rows=news.editorial([a,{...a,url:'b',titleHe:'דיווח'},{originalTitle:'Sponsored: best bets',url:'c'}]);
 assert.equal(rows.length,1);assert.equal(rows[0].url,'b');assert.equal(rows[0].attribution,'rumor');assert.equal(rows[0].category,'contract');
});
test('translation cooldown, age ceiling, duplicates and priority',()=>{
 const q=news.translationQueue(),now=Date.now();
 const rows=['General update','Injury update','Report: injury update','Expired'].map((original_title,i)=>({source_id:String(i),original_title,published_at:new Date(now-(i===3?25:i)*3600000).toISOString()}));
 assert.deepEqual(q.select(rows,now).map(x=>x.source_id),['1','0']);
 q.defer('1',now);assert.equal(q.select(rows,now).length,1);assert.equal(q.select(rows,now+240000).length,2);
});
test('push and notification click use safe destinations with and without a window',async()=>{
 const events={},sent=[],opened=[];
 const self={addEventListener:(k,v)=>events[k]=v,registration:{showNotification:async(t,n)=>sent.push(n)},clients:{matchAll:async()=>[],openWindow:url=>opened.push(url)}};
 require('node:vm').runInNewContext(require('node:fs').readFileSync(require.resolve('./sw.js'),'utf8'),{self});
 let pending;
 const waitUntil=p=>pending=p;
 for(const tag of ['close-1','daily-2',null]){
  events.push({waitUntil,data:{json:()=>tag?{tag}:null}});await pending;
  events.notificationclick({waitUntil,notification:{...sent.pop(),close(){}}});await pending;
 }
 assert.deepEqual(opened,['/?view=games','/?view=news','/?view=injuries']);
 events.push({waitUntil,data:{json:()=>({tag:'inj-1',player:'123'})}});await pending;
 const notification=sent.pop();
 assert.equal(notification.icon,'/icon-192.png');
 assert.match(notification.image,/123\.png$/);
 events.notificationclick({waitUntil,notification:{...notification,close(){}}});await pending;
 assert.equal(opened.at(-1),'/?view=injuries&player=123');
 self.clients.matchAll=async()=>[{postMessage:m=>opened.push(m.arenaTarget),focus(){}}];
 events.notificationclick({waitUntil,notification:{data:{arenaTarget:'https://example.org'},close(){}}});await pending;
 assert.equal(opened.at(-1),'injuries');
});
test('publication time is distinct from observation and a newer PDF link alone is not an event',()=>{
 const log=require('./engines/injury').timeline();
 const observe=(t,row)=>log.observe({injuries:[{displayName:'Boston Celtics',injuries:[{athlete:{id:'1'},status:'Out',...row}]}]},t);
 observe(2000,{report:'pdf1',reportAt:1000});
 observe(4000,{report:'pdf2',reportAt:3000});
 observe(5000,{date:new Date(2000).toISOString(),status:'Available'});
 assert.equal(log.history('1').length,1);
 assert.equal(log.history('1')[0].effectiveAt,new Date(1000).toISOString());
 assert.equal(log.history('1')[0].observedAt,new Date(2000).toISOString());
});
test('an attributed rumor cannot become breaking news, or a league feature an official statement',()=>{
 const stories=news.editorial([
  {originalTitle:'Player could move to another team',isBreaking:true,url:'a'},
  {originalTitle:'Season preview',url:'https://www.nba.com/news/preview',source:'NBA.com'},
  {originalTitle:'NBA announces schedule',url:'https://www.nba.com/news/schedule',source:'NBA.com'}
 ]);
 assert.deepEqual(stories.map(x=>x.attribution),['rumor','report','league']);
 assert.equal(stories[0].isBreaking,false);
});
test('report preserves only explicit absence categories, with no guessed severity',()=>{
 const details=new Map();
 const rows=require('./sources').parseReport('12/15/2026 07:00 (ET) BOS@CLE Boston Celtics Test, A Out Personal Reasons\nOther, B Questionable Unknown',['Boston Celtics'],'2026-12-15',details);
 assert.equal(rows.size,2);
 assert.equal(details.get('bostonceltics/atest').category,'Personal Reasons');
 assert.equal(details.get('bostonceltics/bother').category,undefined);
});
test('report diagnostics expose status code without returning remote error text',async t=>{
 t.mock.method(global,'fetch',async()=>new Response('private upstream response',{status:403}));
 const result=await require('./sources').official([]);
 assert.equal(result.http,403);assert.equal(result.state,'index_error');
 assert.doesNotMatch(JSON.stringify(result),/private upstream response/);
});
test('mismatched threshold edition cannot clear a salary screen',()=>{
 const rules={cap:164961000,first:209015000,second:221686000,tax:200000000,room:0,taxTotal:170000000,standard:15,apron:170000000};
 const result=require('./engines/trade').evaluate({sheet:{rules},year:2027,asOf:'2026-12-15',out:100,inc:100,leaving:[{salary:100}],incoming:[{salary:100}]});
 assert.equal(result.state,'unknown');assert.equal(result.limit,null);
});
