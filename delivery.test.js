'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
const {outbox}=require('./engines/delivery');
const row=endpoint=>({endpoint,keys:{auth:'private-auth',p256dh:'private-key'}});
const event=status=>[{p:{team:'team',id:'7',status,comment:'private-comment'},t:'chg'}];
function setup(t){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'delivery-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const file=path.join(dir,'queue');
 const f={file,time:Date.now(),rows:[row('private-endpoint')],sent:[],disabled:[],
  now:()=>f.time,subscriptions:async()=>f.rows,
  messages:(s,events,b)=>s.optOut?[]:b?[b.message]:events.map(e=>({tag:e.p.id,status:e.p.status})),
  send:async(s,m,ttl)=>{f.sent.push([s.endpoint,m.status,ttl]);if(s.error)throw s.error;},
  disable:async s=>f.disabled.push(s.endpoint),open:()=>outbox(f)};
 return f;
}
test('partial delivery survives reload without storing recipients or repeating successful sends',async t=>{
 const f=setup(t),bad=row('retry-endpoint');
 bad.error={statusCode:503};f.rows.push(bad,bad);
 const q=f.open();
 await Promise.all([q.enqueue(event('out')),q.enqueue(event('out')),q.drain()]);
 assert.equal(f.sent.length,2);
 assert.doesNotMatch(fs.readFileSync(f.file,'utf8'),/private-|retry-endpoint/);
 assert.equal(fs.statSync(f.file).mode&0o777,0o600);
 delete bad.error;f.time+=30000;
 await f.open().drain();await f.open().enqueue(event('out'));
 assert.deepEqual(f.sent.slice(2),[['retry-endpoint','out',870]]);
});
test('dead endpoint is disabled, permanent bad request is not retried',async t=>{
 const f=setup(t);f.rows[0].error={statusCode:410};f.rows.push({...row('bad'),error:{statusCode:400}},row('ok'));
 const q=f.open();await q.enqueue(event('out'));
 assert.deepEqual(f.disabled,['private-endpoint']);assert.equal(q.status().accepted,1);assert.equal(q.status().pendingBatches,0);
});
for(const reason of ['optOut','rotation','expiry'])test('retry respects '+reason,async t=>{
 const f=setup(t);f.rows[0].error=Error();
 const q=f.open();await q.enqueue(event('out'));
 if(reason==='optOut')f.rows[0].optOut=true;
 if(reason==='rotation')f.rows[0].keys.auth='changed';
 f.time+=reason==='expiry'?900000:30000;
 await q.drain();assert.equal(f.sent.length,1);assert.equal(q.status().pendingBatches,0);
});
test('lookup outage retries only latest state and allows a real status reversal',async t=>{
 const f=setup(t),rows=f.rows;f.rows=null;
 const q=f.open();await q.enqueue(event('old'));assert.equal(q.status().lookupErrors,1);
 f.rows=rows;await q.enqueue(event('new'),null,1);f.time+=30000;await q.drain();
 await q.enqueue(event('old'),null,2);await q.enqueue(event('new'),null,3);
 assert.deepEqual(f.sent.map(x=>x[1]),['new','old','new']);
});
for(const format of ['date','seconds'])test('429 respects retry-after '+format,async t=>{
 const f=setup(t),q=f.open();
 f.rows[0].error={statusCode:429,headers:{'retry-after':format==='date'?new Date(f.time+60000).toUTCString():'60'}};
 await q.enqueue(event('out'));delete f.rows[0].error;
 f.time+=45000;await q.drain();assert.equal(f.sent.length,1);
 f.time+=15000;await q.drain();assert.equal(f.sent.length,2);
});
test('late close-game bulletin expires and remains deduplicated across restart',async t=>{
 const f=setup(t),q=f.open(),b={kind:'close',teams:[],message:{tag:'close-7'}};
 f.rows[0].error=Error();await q.enqueue([],b);
 f.time+=90000;await q.drain();await f.open().enqueue([],b);
 assert.equal(f.sent.length,1);assert.equal(q.status().expired,1);
});

test('YouTube requests coalesce, respect hourly backoff and expire stale results',{timeout:12000},async t=>{
 const {spawn}=require('node:child_process'),{once}=require('node:events');
 const f=setup(t);
 const child=spawn(process.execPath,['-e',`
  const app=require('express').application,listen=app.listen;
  app.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
  };
  let calls=0,clock=Date.now(),fail=false;
  Date.now=()=>clock;
  process.on('message',seconds=>{clock+=seconds*1000;fail=true;process.send(calls)});
  global.fetch=async url=>{
   if(!String(url).includes('youtube/v3/'))throw Error('offline');
   calls++;
   if(fail)return new Response('',{status:429});
   const id='abcdefghijk';
   if(url.includes('playlistItems'))return Response.json({items:[{contentDetails:{videoId:id}}]});
   return Response.json({items:[{id,status:{embeddable:true,privacyStatus:'public'},
    contentDetails:{duration:'PT1M'},snippet:{liveBroadcastContent:'none',title:'Test highlights'}}]});
  };
  require('./app');
 `],{cwd:__dirname,env:{DATA_DIR:path.dirname(f.file),YOUTUBE_API_KEY:'fixture',DISABLE_PUSH:'1',ARENA_FEED_REFRESH:'0'},stdio:['ignore','ignore','ignore','ipc']});
 t.after(()=>child.kill());
 const [port]=await once(child,'message');
 const req=()=>fetch('http://127.0.0.1:'+port+'/api/arena/highlights');
 const tick=async s=>{const reply=once(child,'message');child.send(s);return (await reply)[0];};
 const rows=await Promise.all(Array.from({length:12},async()=>await (await req()).json()));
 assert.ok(rows.every(r=>r.videos.length===1&&!r.stale));
 assert.equal(await tick(301),2);
 assert.equal((await (await req()).json()).stale,true);
 assert.equal(await tick(310),3);
 assert.equal((await req()).status,200);
 assert.equal(await tick(3000),3);
 assert.equal((await req()).status,503);
 assert.equal(await tick(0),3);
});

test('subscription writes are rate-limited per client before validation or database access',{timeout:12000},async t=>{
 const {spawn}=require('node:child_process'),{once}=require('node:events');
 const f=setup(t);
 const child=spawn(process.execPath,['-e',`
  const app=require('express').application,listen=app.listen;
  app.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
  };
  require('./app');
 `],{cwd:__dirname,env:{DATA_DIR:path.dirname(f.file),DISABLE_PUSH:'1',ARENA_FEED_REFRESH:'0',RENDER:'true'},stdio:['ignore','ignore','ignore','ipc']});
 t.after(()=>child.kill());
 const [port]=await once(child,'message');
 const request=ip=>fetch('http://127.0.0.1:'+port+'/api/subscribe',{
  method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':ip},body:JSON.stringify({})
 });
 for(let i=0;i<10;i++)assert.equal((await request('198.51.100.1')).status,400);
 assert.equal((await request('198.51.100.2')).status,400);
 const limited=await request('198.51.100.1');
 assert.equal(limited.status,429);
 assert.equal(Number(limited.headers.get('retry-after'))>0,true);
 const malformed=ip=>fetch('http://127.0.0.1:'+port+'/api/subscribe',{
  method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':ip},body:'{'
 });
 for(let i=0;i<10;i++)assert.equal((await malformed('198.51.100.5')).status,400);
 assert.equal((await malformed('198.51.100.5')).status,429);
 const health=ip=>fetch('http://127.0.0.1:'+port+'/api/database-health',{headers:{'X-Forwarded-For':ip}});
 for(let i=0;i<30;i++)assert.equal((await health('198.51.100.3')).status,503);
 assert.equal((await health('198.51.100.3')).status,429);
 const suggest=()=>fetch('http://127.0.0.1:'+port+'/api/arena/suggest',{
  method:'POST',headers:{'Content-Type':'application/json','X-Forwarded-For':'198.51.100.4'},
  body:JSON.stringify({ids:['1','2']})
 });
 for(let i=0;i<3;i++)assert.equal((await suggest()).status,503);
 assert.equal((await suggest()).status,429);
});
