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
 if(mode==='restartPartial'){
  const list=Array.from({length:25},(_,i)=>({id:String(i+1),team:'Boston Celtics',status:'Out',name:'Example '+i}));
  fs.writeFileSync(path.join(dir,'snapshot.json'),JSON.stringify({t:Date.now(),list}));
 }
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
 const sub={endpoint:'https://fcm.googleapis.com/test',keys,frequency:'instant',notification_mode:'favorites',favorite_players:['1'],event_types:process.env.MODE==='multi'?['chg','date','medical']:['chg']};
 require('web-push').sendNotification=async(s,body)=>{
   if(s.endpoint.endsWith('expired'))throw {statusCode:410};
   log.sent.push(JSON.parse(body));
 };
 const article='https://www.espn.com/nba/story/_/id/1/example';
 const savedNews=[];
 let phase=process.env.MODE==='official'?'offline':'first';
 if(process.env.MODE==='official')require('./sources').official=async()=>({
   rows:new Map([['bostonceltics/example','Out']]),
   details:new Map([['bostonceltics/example',{team:'Boston Celtics',name:'Example'}]]),
   publishedAt:Date.now(),state:'ready',url:'https://example.org/report.pdf'
 });
 global.fetch=async(raw,opts={})=>{
   const url=new URL(raw),route=url.pathname.split('/').at(-1);
   if(route==='news')return Response.json({articles:[{headline:'Example injury report from the current season',links:{web:{href:article}},published:new Date().toISOString()}]});
   if(route==='models')return Response.json({models:[{name:'models/gemini-2.5-flash-lite',supportedGenerationMethods:['generateContent']}]});
   if(route.endsWith(':generateContent')){
     log.generated=(log.generated||0)+1;
     const id=require('node:crypto').createHash('sha256').update(article).digest('hex');
     const text=JSON.stringify([{id,title:'כותרת לבדיקה',summary:'תקציר לבדיקה',category:'injury',importance:55}]);
     return Response.json({candidates:[{content:{parts:[{text}]}}]});
   }
   if(route==='scoreboard')return Response.json({events:[]});
   if(route==='overview'){
    log.overviews=(log.overviews||0)+1;
    return Response.json({statistics:{labels:['PTS'],splits:[{name:'Regular Season',stats:['12.0']}]}});
   }
   if(route==='injuries'){
     if((process.env.MODE==='truncate'&&phase==='first')||phase==='restored'){
       const injuries=Array.from({length:25},(_,i)=>({athlete:{id:String(i+1),displayName:'Example '+i},status:'Out'}));
       return Response.json({injuries:[{displayName:'Boston Celtics',injuries}]});
     }
     if(phase==='offline')throw Error('offline');
     const row={athlete:{id:'1',displayName:'Example'},status:phase==='first'?'Out':'Questionable'};
     if(process.env.MODE==='lexicon')row.athlete.displayName='Luka Dončić';
     if(process.env.MODE==='batch'){row.details={type:'Ankle'};row.longComment='Update';}
     if(phase==='several'){row.details={returnDate:'2027-01-10'};row.longComment='Update';}
     if(phase==='partial')delete row.status;
     if(phase==='fallback'){delete row.status;row.type={description:'Questionable'};}
     return Response.json({injuries:[{displayName:'Boston Celtics',injuries:[row]}]});
   }
   if(url.hostname==='translation.googleapis.com'){
     log.translations++;
     return Response.json({data:{translations:[{translatedText:'דוגמה'}]}});
   }
   if(url.hostname!=='fixture.supabase.co')throw Error('network disabled');
   if(route==='nba_news'){
     if(!opts.method||opts.method==='GET')log.reads=(log.reads||0)+1;
     if(opts.method==='POST')savedNews.push(JSON.parse(opts.body));
     return Response.json(savedNews);
   }
   if(route==='reserve_news_ai_request'){log.newsQuota=(log.newsQuota||0)+1;return Response.json(process.env.MODE==='news');}
   if(route==='push_subscriptions'){
     if(opts.method==='PATCH'){
       if(JSON.parse(opts.body).enabled===false)log.patches++;
       return Response.json([sub]);
     }
     if(opts.method==='POST'||opts.method==='DELETE')return Response.json([]);
     return Response.json([{...sub,event_types:{}},{...sub,endpoint:sub.endpoint+'expired'},sub,{...sub,favorite_players:['2']}]);
   }
   if(route==='translation_cache'){
     if(opts.method!=='POST')log.cacheReads=(log.cacheReads||0)+1;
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
   if(cmd==='news')await handlers.refreshNews52();
   else if(cmd!=='state'&&cmd!=='history'){phase=cmd;await handlers.poll();}
   if(cmd==='history')await handlers.recordInjuryHistory();
   await new Promise(resolve=>setImmediate(resolve));
   process.send(log);
 });
 `],{cwd:__dirname,env:{MODE:mode,GEMINI_API_KEY:mode.startsWith('news')?'fixture':'',NBA_REPORT_ALLOWED:mode==="official"?"1":"0",DATA_DIR:dir,SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'fixture',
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
test('official-only cold start stays partial and sends no recovery or removal',async t=>{
 const {cmd,request}=await start(t,'official');
 const d=await (await request('/api/injuries')).json();
 assert.equal(d.stale,true);
 assert.equal(d.sources.official.added,1);
 assert.equal(d.injuries[0].injuries[0].officialOnly,true);
 assert.equal((await cmd('history')).history.length,0);
 assert.equal((await cmd('recover')).sent.length,0);
 assert.equal((await (await request('/api/injuries')).json()).sources.official.matched,1);
});
test('compact injury cache invalidates on stale state and on recovery',async t=>{
 const {request,cmd}=await start(t,'normal');
 const read=async encoding=>(await request('/api/injuries?view=cards',{headers:{'Accept-Encoding':encoding}})).json();
 const first=await read('identity');
 assert.deepEqual(await read('gzip'),first);
 await cmd('offline');
 assert.equal((await read('gzip')).stale,true);
 await cmd('recover');
 const next=await read('identity');
 assert.equal(next.stale,false);
 assert.equal(next.injuries[0].injuries[0].status,'Questionable');
});
for(const mode of ['news','newsDenied'])test('news workflow with simulated persistence and quota '+mode,async t=>{
 const {request,cmd}=await start(t,mode);
 await cmd('news');
 const result=await cmd('news');
 const d=await (await request('/api/arena/news-he')).json();
 const state=await (await request('/api/arena/news-sources')).json();
 assert.equal(result.newsQuota,1);
 assert.equal(result.generated||0,mode==='news'?1:0);
 assert.equal(d.articles.length,1);
 assert.equal(d.articles[0].titleHe||null,mode==='news'?'כותרת לבדיקה':null);
 assert.equal(state.translation.state,mode==='news'?'ready':'quota');
});
test('averages filter is restricted to the injury roster and coalesces concurrent clients',async t=>{
 const {cmd,request}=await start(t,'normal');
 const base='/api/player-stats?ids=';
 assert.equal((await request(base+'1,2,x')).status,400);
 assert.equal((await request(base+Array(13).fill('1').join(','))).status,400);
 const results=await Promise.all(Array.from({length:6},async()=> (await request(base+'1,200')).json()));
 for(const x of results){
  assert.deepEqual(Object.keys(x),['1']);
  assert.equal(x['1'].PTS,'12.0');
 }
 assert.equal((await cmd('state')).overviews,1);
});
test('partial league payload cannot trigger mass removals on repeated polls',async t=>{
 const {cmd,request}=await start(t,'truncate');
 await cmd('small');await cmd('small');
 const d=await (await request('/api/injuries')).json();
 assert.equal(d.stale,true);assert.equal(d.injuries[0].injuries.length,25);
 assert.equal((await cmd('state')).sent.length,0);
});
test('news reads share a database request and an insert invalidates its cached result',async t=>{
 const {cmd,request}=await start(t,'news');
 const get=async()=> (await request('/api/arena/news-he')).json();
 await Promise.all(Array.from({length:8},get));
 assert.equal((await cmd('state')).reads,1);
 await cmd('news');
 assert.equal((await get()).articles[0].titleHe,'כותרת לבדיקה');
});
test('multiple selected updates for the same player produce one push',async t=>{
 const {cmd}=await start(t,'multi');
 const result=await cmd('several');
 assert.equal(result.sent.length,1);
 assert.equal(result.sent[0].player,'1');assert.match(result.sent[0].title,/NBA ARENA/);
 assert.match(result.sent[0].body,/2027-01-10/);
 assert.match(result.sent[0].body,/עדכון רפואי/);
});

test('HTML compression preserves content, revalidation and encoding negotiation',async t=>{
 const {request}=await start(t,'normal');
 const identity=await request('/index.html',{headers:{'Accept-Encoding':'identity'}});
 const gzip=await request('/',{headers:{'Accept-Encoding':'gzip'}});
 assert.equal(identity.headers.get('content-encoding'),null);
 assert.equal(gzip.headers.get('content-encoding'),'gzip');
 assert.match(gzip.headers.get('vary'),/Accept-Encoding/i);
 assert.ok(Number(gzip.headers.get('content-length'))<Number(identity.headers.get('content-length')));
 assert.equal(await identity.text(),await gzip.text());
 const etag=gzip.headers.get('etag');
 assert.ok(etag);
 assert.notEqual(etag,identity.headers.get('etag'));
});

test('truncated injury source at restart cannot overwrite a recent complete snapshot',async t=>{
 const {cmd,request}=await start(t,'restartPartial');
 await cmd('small');
 assert.equal((await request('/api/injuries')).status,503);
 assert.equal((await cmd('state')).sent.length,0);
 await cmd('restored');
 const d=await (await request('/api/injuries')).json();
 assert.equal(d.stale,false);
 assert.equal(d.injuries[0].injuries.length,25);
 assert.equal((await cmd('state')).sent.length,0);
});

test('a confirmed bulk cache miss avoids individual lookups and repeated translation quota',async t=>{
 const {cmd,request}=await start(t,'batch');
 const first=await cmd('state');
 assert.equal(first.cacheReads,1);
 assert.equal(first.translations,3);
 assert.equal(first.reserved,3);
 const translated=await (await request('/api/translations')).json();
 assert.equal(translated['1'].comment,'דוגמה');
 const after=await cmd('first');
 assert.equal(after.cacheReads,1);
 assert.equal(after.reserved,3);
});

test('a locally translated name skips cache queries and translation quota',async t=>{
 const {cmd,request}=await start(t,'lexicon');
 const log=await cmd('state');
 assert.equal(log.cacheReads||0,0);
 assert.equal(log.translations,0);
 assert.equal(log.reserved,0);
 const d=await (await request('/api/translations')).json();
 assert.equal(d['1'].name,'לוקה דונצ׳יץ׳');
});
