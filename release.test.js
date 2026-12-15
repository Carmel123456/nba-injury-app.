'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const path=require('node:path');

// Exercise the real poll, REST handlers and workers, with no external connections.
async function start(t,mode){
 const dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'arena-release-'));
 fs.writeFileSync(path.join(dir,'snapshot.json'),'{"list":[null]}');
 const child=spawn(process.execPath,['-e',`
 const handlers={},timeout=setTimeout;
 global.setTimeout=(fn,ms,...args)=>{
   if(fn.name==='pollLoop'){handlers.poll=fn;return;}
   if(['recordInjuryHistory','refreshHebrewTranslations','refreshNews52'].includes(fn.name))return;
   return timeout(fn,ms,...args);
 };
 global.setInterval=fn=>{handlers[fn.name]=fn;return {unref(){}};};
 const listen=require('express').application.listen;
 require('express').application.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
 };
 const log={sent:[],patches:0,reserved:0,translations:0,writes:[],history:[],queries:[]};
 const keys={p256dh:'a'.repeat(87),auth:'b'.repeat(22)};
 const sub={endpoint:'https://fcm.googleapis.com/test',keys,frequency:'instant',notification_mode:'favorites',favorite_players:['1'],event_types:['chg']};
 require('web-push').sendNotification=async(s,body)=>{
   if(s.endpoint.endsWith('expired'))throw {statusCode:410};
   log.sent.push(JSON.parse(body));
 };
 let phase='first';
 global.fetch=async(raw,opts={})=>{
   const url=new URL(raw),route=url.pathname.split('/').at(-1);
   if(route==='scoreboard')return Response.json({events:[]});
   if(route==='injuries'){
     if(phase==='offline')throw Error('offline');
     const row={athlete:{id:'1',displayName:'Example'},status:phase==='first'?'Out':'Questionable'};
     if(phase==='partial')delete row.status;
     if(phase==='fallback'){delete row.status;row.type={description:'Questionable'};}
     return Response.json({injuries:[{displayName:'Boston Celtics',injuries:[row]}]});
   }
   if(url.hostname==='translation.googleapis.com'){
     log.translations++;
     return Response.json({data:{translations:[{translatedText:'דוגמה'}]}});
   }
   if(url.hostname!=='fixture.supabase.co')throw Error('network disabled');
   if(route==='push_subscriptions'){
     if(opts.method==='PATCH'){
       if(JSON.parse(opts.body).enabled===false)log.patches++;
       return Response.json([sub]);
     }
     if(opts.method==='POST'||opts.method==='DELETE')return Response.json([]);
     return Response.json([{...sub,event_types:{}},{...sub,endpoint:sub.endpoint+'expired'},sub,{...sub,favorite_players:['2']}]);
   }
   if(route==='translation_cache'){
     if(process.env.MODE==='cached')return Response.json([{translated_text:'שמור'}]);
     if(opts.method==='POST')log.writes.push(JSON.parse(opts.body).translated_text);
     return Response.json([]);
   }
   if(route==='reserve_translation_quota'){log.reserved++;return Response.json(process.env.MODE!=='quota');}
   if(route==='injury_history'){
     if(opts.method==='POST'){
       for(const row of JSON.parse(opts.body))log.history.push({...row,id:log.history.length+1});
       return Response.json([]);
     }
     log.queries.push(url.search);
     const after=Number((url.searchParams.get('id')||'gt.0').slice(3));
     return Response.json(log.history.filter(x=>x.id>after));
   }
   throw Error('unknown request');
 };
 if(process.env.MODE==='broken')require.cache[require.resolve('./data/league.json')]={loaded:true,exports:{}};
 require('./app');
 process.on('message',async cmd=>{
   if(cmd!=='state'&&cmd!=='history'){phase=cmd;await handlers.poll();}
   if(cmd==='history')await handlers.recordInjuryHistory();
   await new Promise(resolve=>setImmediate(resolve));
   process.send(log);
 });
 `],{cwd:__dirname,env:{MODE:mode,DATA_DIR:dir,SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'fixture',
 GOOGLE_TRANSLATE_API_KEY:'fixture',ARENA_FEED_REFRESH:'0',...(mode==='broken'?{VAPID_PUBLIC_KEY:'broken'}:{})},stdio:['ignore','ignore','inherit','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const [port]=await once(child,'message');
 const request=(path,options)=>fetch('http://127.0.0.1:'+port+path,options);
 const cmd=async name=>{child.send(name);return (await once(child,'message'))[0];};
 await cmd('state');
 return {request,cmd};
}
test('poll retains good data during source errors and sends one matching change on recovery',{timeout:12000},async t=>{
 const {cmd,request}=await start(t,'normal');
 const report=async()=> (await request('/api/injuries')).json();
 const first=await report();
 assert.equal(first.injuries[0].injuries[0].status,'Out');
 assert.equal((await cmd('history')).history.length,1);
 for(const failure of ['offline','partial']){
  assert.equal((await cmd(failure)).sent.length,0);
  const old=await report();
  assert.ok(old.stale);assert.equal(old.fetchedAt,first.fetchedAt);
  assert.equal((await cmd('history')).history.length,1);
 }
 const result=await cmd('recover');
 assert.equal(result.sent.length,1);assert.equal(result.patches,1);
 assert.equal((await report()).stale,false);
 assert.equal((await cmd('history')).history.length,2);
 const again=await cmd('fallback');
 assert.equal((await report()).stale,false);
 assert.equal(again.sent.length,1);
 assert.equal(again.translations,1);assert.equal(again.reserved,1);
 assert.deepEqual(again.writes,['דוגמה']);
 assert.equal((await (await request('/api/translations')).json())['1'].name,'דוגמה');
 assert.ok((await cmd('history')).queries.some(q=>q.includes('id=gt.1')));
 const sub={endpoint:'https://fcm.googleapis.com/test',keys:{p256dh:'a'.repeat(87),auth:'b'.repeat(22)},preferences:{mode:'all',events:['chg'],teams:[],players:[]}};
 for(const url of ['subscribe','unsubscribe']){
  assert.equal((await request('/api/'+url,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(sub)})).status,200);
 }
});
for(const mode of ['cached','quota','broken'])test('isolation and fallback '+mode,{timeout:12000},async t=>{
 const {cmd,request}=await start(t,mode);
 const log=await cmd('first');
 if(mode==='broken'){
  for(const url of ['/healthz','/api/vapid-public-key','/api/arena/pay','/api/engines/brief'])assert.equal((await request(url)).status,503,url);
  assert.equal((await request('/api/injuries')).status,200);
  assert.equal((await request('/')).status,200);
 }else{
  assert.equal(log.translations,0);
  assert.equal(log.reserved,mode==='cached'?0:1);
  assert.equal((await (await request('/api/translations')).json())['1'].name,mode==='cached'?'שמור':null);
 }
});
test('stream limits apply to both advertised and actual bytes',async()=>{
 const {boundedBody}=require('./engines/data');
 assert.equal((await boundedBody(new Response('test'),4)).toString(),'test');
 await assert.rejects(boundedBody(new Response('12345'),4),/too large/);
 await assert.rejects(boundedBody(new Response('a',{headers:{'content-length':'9'}}),4),/too large/);
});
test('read cache evicts by response bytes as well as entry count',async t=>{
 const entries=new Map();
 const {read}=require('./engines/data').reader({entries,byteBudget:6});
 t.mock.method(global,'fetch',async url=>Response.json(url));
 await read('1','aa',1000);
 await read('2','ab',1000);
 assert.deepEqual([...entries.keys()],['2']);
 assert.equal(await read('3','long response',1000),'long response');
 assert.equal(entries.size,0);
});
