'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const crypto=require('node:crypto');
const news=require('./engines/news');

test('rankFlashLiteModels prefers Gemini 3.5 Flash Lite, skips deprecated/non-text and normalizes names',()=>{
 const models=[
  {name:'models/gemini-2.5-flash-lite',supportedGenerationMethods:['generateContent']},
  {name:'models/gemini-3.5-flash-lite-tts',supportedGenerationMethods:['generateContent']},
  {name:'gemini-3.5-flash-lite',supportedGenerationMethods:['generateContent']},
  {name:'models/gemini-3.1-flash-lite',supportedGenerationMethods:['generateContent'],state:'DEPRECATED'},
  {name:'models/gemini-3.5-flash-lite-preview',supportedGenerationMethods:['generateContent']}
 ];
 assert.deepEqual(news.rankFlashLiteModels(models),[
  'models/gemini-3.5-flash-lite',
  'models/gemini-3.5-flash-lite-preview',
  'models/gemini-2.5-flash-lite'
 ]);
 assert.deepEqual(news.rankFlashLiteModels(models,new Set(['models/gemini-3.5-flash-lite'])),[
  'models/gemini-3.5-flash-lite-preview',
  'models/gemini-2.5-flash-lite'
 ]);
});

test('buildGeminiPayload and parseGeminiJson handle Gemini 3.5 thinkingConfig, thought parts and fenced JSON',()=>{
 const p3=news.buildGeminiPayload({model:'models/gemini-3.5-flash-lite',prompt:'hi',systemInstruction:'sys',json:true});
 assert.equal(p3.generationConfig.thinkingConfig.thinkingLevel,'minimal');
 assert.equal(p3.generationConfig.responseMimeType,'application/json');
 assert.equal(p3.systemInstruction.parts[0].text,'sys');

 const p2=news.buildGeminiPayload({model:'models/gemini-2.5-flash-lite',prompt:'hi',json:true});
 assert.equal(p2.generationConfig.thinkingConfig,undefined);

 const parsed=news.parseGeminiJson({
  candidates:[{content:{parts:[
   {thought:true,text:'internal reasoning'},
   {text:'```json\n[{"id":"1","title":"טרייד גדול בליגה","summary":"סיכום קצר בעברית"}]\n```'}
  ]}}]
 });
 assert.equal(parsed[0].id,'1');
});

test('validateHebrewArticle enforces Hebrew quality and strips markdown/entities',()=>{
 const ok=news.validateHebrewArticle({
  title:'**לייקרס** החתימו שחקן חופשי &amp; חיזקו את הסגל',
  summary:'הלייקרס צירפו חיזוק חדש לעונה הקרובה, לפי דיווח.',
  category:'contract',
  importance:88,
  is_breaking:true
 });
 assert.equal(ok.title,'לייקרס החתימו שחקן חופשי & חיזקו את הסגל');
 assert.equal(ok.category,'contract');
 assert.equal(ok.is_breaking,true);

 assert.equal(news.validateHebrewArticle({title:'Lakers sign free agent guard today',summary:'תקציר בעברית על העסקה'}),null);
 assert.equal(news.validateHebrewArticle({title:'כותרת זהה לחלוטין שמופיעה פעמיים בלי שינוי',summary:'כותרת זהה לחלוטין שמופיעה פעמיים בלי שינוי'}),null);
});

test('cross-source deduplication, URL canonicalization and sponsored filtering prevent waste',()=>{
 const now=Date.now();
 const q=news.translationQueue();
 const rows=[
  {source_id:'1',original_title:'Odds: Celtics vs Heat best bets and player props',published_at:new Date(now-1000).toISOString()},
  {source_id:'2',original_title:'Sources: Lakers agree to sign guard Spencer Dinwiddie',published_at:new Date(now-2000).toISOString()},
  {source_id:'3',original_title:'Lakers agree to sign Spencer Dinwiddie — Hoops Rumors',published_at:new Date(now-3000).toISOString()},
  {source_id:'4',original_title:'Celtics waive backup center before deadline',published_at:new Date(now-4000).toISOString()}
 ];
 assert.deepEqual(q.select(rows,now).map(x=>x.source_id),['2','4']);
 assert.deepEqual(q.select(rows,now,[{original_title:'Report: Lakers sign guard Spencer Dinwiddie',published_at:new Date(now-5000).toISOString()}]).map(x=>x.source_id),['4']);

 const merged=news.dedupe([
  {url:'https://www.espn.com/nba/story/_/id/10/test?utm_source=x#top',source:'ESPN',published:'2026-12-15T10:00:00Z',titleHe:'כותרת שמורה'},
  {url:'https://espn.com/nba/story/_/id/10/test/',source:'ESPN',published:'2026-12-15T10:01:00Z',originalTitle:'Original'}
 ],()=>true,Date.parse('2026-12-15T10:05:00Z'));
 assert.equal(merged.length,1);
 assert.equal(merged[0].titleHe,'כותרת שמורה');
});

test('parseFeedXml handles RSS, Atom, double-encoded entities and unsafe URLs',()=>{
 const xml=`<rss><channel>
  <item>
   <title><![CDATA[Sources: Nuggets&#8217; Murray probable]]></title>
   <link>https://www.hoopsrumors.com/2026/12/murray.html?utm_source=rss#more</link>
   <pubDate>Tue, 15 Dec 2026 15:00:00 GMT</pubDate>
   <dc:creator>Luke Adams</dc:creator>
   <description>&amp;lt;p&amp;gt;Jamal Murray &amp;amp; Denver prepare.&amp;lt;/p&amp;gt;</description>
  </item>
  <item>
   <title>Bad host</title>
   <link>http://evil.example.com/item</link>
   <pubDate>Tue, 15 Dec 2026 15:00:00 GMT</pubDate>
  </item>
 </channel></rss>`;
 const items=news.parseFeedXml(xml,'Hoops Rumors',u=>u.startsWith('https://www.hoopsrumors.com/'));
 assert.equal(items.length,1);
 assert.equal(items[0].original_title,"Sources: Nuggets’ Murray probable");
 assert.equal(items[0].original_summary,'Jamal Murray & Denver prepare.');
 assert.equal(items[0].original_url,'https://www.hoopsrumors.com/2026/12/murray.html');
 assert.equal(items[0].reporter,'Luke Adams');
});

async function spawnNewsApp(t,mode){
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arena-news-'));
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
  const log={modelsCalls:0,genModels:[],thinkingLevels:{},newsQuota:0,transQuota:0,transCacheHits:0,espnNewsFail:false};
  let offset=0;
  const now=Date.now;
  Date.now=()=>now()+offset;
  const savedNews=[];
  const espnUrl='https://www.espn.com/nba/story/_/id/55/lakers-sign-guard';
  const rssUrl='https://www.hoopsrumors.com/2026/12/lakers-guard.html';
  global.fetch=async(raw,opts={})=>{
   const url=new URL(raw),route=url.pathname.split('/').at(-1);
   if(route==='injuries')return Response.json({injuries:[{displayName:'Boston Celtics',injuries:[
    {athlete:{id:'10',displayName:'Player One'},status:'Out'},
    {athlete:{id:'11',displayName:'Player Two'},status:'Out'},
    {athlete:{id:'12',displayName:'12345'},status:'Out'}
   ]}]});
   if(route==='scoreboard')return Response.json({events:[]});
   if(route==='news'){
    if(log.espnNewsFail&&process.env.MODE==='malformed')return Response.json({articles:[null,{headline:{},published:'broken'}]});
    if(log.espnNewsFail)return new Response('',{status:503});
    return Response.json({articles:[{headline:'Sources: Lakers agree to sign guard Spencer Dinwiddie',links:{web:{href:espnUrl+'?utm_source=espn'}},published:new Date().toISOString()}]});
   }
   if(url.hostname==='www.hoopsrumors.com'){
    return new Response('<rss><channel><item><title>Lakers agree to sign Spencer Dinwiddie</title><link>'+rssUrl+'</link><pubDate>'+new Date().toUTCString()+'</pubDate><description>Report summary</description></item></channel></rss>');
   }
   if(url.hostname==='marcstein.substack.com')return new Response('',{status:503});
   if(route==='models'){
    log.modelsCalls++;
    if(process.env.MODE==='nontext')return Response.json({models:['3.1-flash-lite-image','3.5-flash-lite-preview','9-flash-lite'].map(x=>({name:'models/gemini-'+x,supportedGenerationMethods:['generateContent']}))});
    if(!url.searchParams.get('pageToken'))return Response.json({models:[{name:'models/gemini-2.5-flash-lite',supportedGenerationMethods:['generateContent']}],nextPageToken:'p2'});
    return Response.json({models:[{name:'models/gemini-3.5-flash-lite',supportedGenerationMethods:['generateContent']}]});
   }
   if(route.endsWith(':generateContent')){
    const model='models/'+route.slice(0,route.indexOf(':generateContent'));
    const body=JSON.parse(opts.body);
    log.genModels.push(model);
    log.thinkingLevels[model]=body.generationConfig?.thinkingConfig?.thinkingLevel||null;
    if(process.env.MODE==='rate')return new Response('',{status:429});
    if(process.env.MODE==='all404'||(process.env.MODE==='fallback404'&&model==='models/gemini-3.5-flash-lite'))return new Response('',{status:404});
    const id=require('node:crypto').createHash('sha256').update(espnUrl).digest('hex');
    const text=JSON.stringify([{id,title:'לייקרס החתימו את הגארד ספנסר דינווידי',summary:'לפי דיווחים, הלייקרס הגיעו לסיכום עם הגארד.',category:'contract',importance:75}]);
    return Response.json({candidates:[{content:{parts:[{thought:true,text:'skip'},{text}]}}]});
   }
   if(route==='nba_news'){
    if(opts.method==='GET')log.dbReads=(log.dbReads||0)+1;
    if(opts.method==='POST')savedNews.push(JSON.parse(opts.body));
    return Response.json(savedNews);
   }
   if(route==='reserve_news_ai_request'){log.newsQuota++;return Response.json(process.env.MODE!=='quota');}
   if(route==='translation_cache'){log.transCacheHits++;return Response.json([]);}
   if(route==='reserve_translation_quota'){log.transQuota++;return Response.json(false);}
   return Response.json([]);
  };
  require('./app');
  process.on('message',async cmd=>{
   if(cmd==='failEspn'){log.espnNewsFail=true;offset+=121000;}
   if(cmd==='expire')offset+=3600000;
   if(cmd==='minute')offset+=60000;
   if(cmd==='news')await handlers.refreshNews52();
   if(cmd==='poll')await handlers.poll();
   await new Promise(resolve=>setImmediate(resolve));
   process.send({...log,savedCount:savedNews.length});
  });
 `],{cwd:__dirname,env:{MODE:mode,GEMINI_API_KEY:'fixture',GOOGLE_TRANSLATE_API_KEY:'fixture',NBA_REPORT_ALLOWED:'0',ARENA_FEED_REFRESH:'0',DATA_DIR:dir,SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'fixture'},stdio:['ignore','ignore','inherit','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const [port]=await once(child,'message');
 const req=p=>fetch('http://127.0.0.1:'+port+p);
 const cmd=async name=>{child.send(name);return (await once(child,'message'))[0];};
 return {req,cmd};
}

test('Gemini 3.5 Flash Lite selection, pagination, 404 fallback, RSS resilience and quota guards',{timeout:15000},async t=>{
 const {req,cmd}=await spawnNewsApp(t,'fallback404');
 const res=await cmd('news');
 // 3.5 returned 404, automatically fell back to 2.5 without reserving quota twice, and RSS duplicate was skipped.
 assert.deepEqual(res.genModels,['models/gemini-3.5-flash-lite','models/gemini-2.5-flash-lite']);
 assert.equal(res.newsQuota,1);
 assert.equal(res.savedCount,1);
 assert.equal(res.thinkingLevels['models/gemini-3.5-flash-lite'],'minimal');
 assert.equal(res.thinkingLevels['models/gemini-2.5-flash-lite'],null);

 const src=await (await req('/api/arena/news-sources')).json();
 assert.equal(src.translation.state,'ready');
 assert.equal(src.translation.model,'models/gemini-2.5-flash-lite');
 assert.equal(src.rss['Hoops Rumors'].ok,true);
 assert.equal(src.rss['Marc Stein'].ok,false);

 // Warm news-he, then fail ESPN live feed and verify stale graceful degradation.
 const liveOk=await (await req('/api/arena/news-he')).json();
 assert.equal(liveOk.articles.length,1);
 assert.equal(liveOk.articles[0].titleHe,'לייקרס החתימו את הגארד ספנסר דינווידי');
 await cmd('failEspn');
 const staleRes=await (await req('/api/arena/news-he')).json();
 assert.equal(staleRes.articles.length,1);
 assert.equal(staleRes.stale,true);
 assert.equal(staleRes.updatedAt,liveOk.updatedAt);

 // Injury translation quota exhaustion pauses further reserve_translation_quota RPC calls in the same cycle.
 const pollRes=await cmd('poll');
 assert.equal(pollRes.transQuota,1);
});

test('all Gemini models returning 404 surfaces model_unavailable state cleanly',{timeout:15000},async t=>{
 const {req,cmd}=await spawnNewsApp(t,'all404');
 await cmd('news');
 const src=await (await req('/api/arena/news-sources')).json();
 assert.equal(src.translation.state,'model_unavailable');
});

test('upstream failure crosses cache TTL and expires without a database copy',async t=>{
 const {req,cmd}=await spawnNewsApp(t,'offline');
 const get=()=>req('/api/arena/news-he');
 const initial=await (await get()).json();
 assert.equal(initial.articles.length,1);
 await cmd('failEspn');
 const stale=await (await get()).json();
 assert.equal(stale.stale,true);
 assert.equal(stale.updatedAt,initial.updatedAt);
 await cmd('expire');
 assert.equal((await get()).status,503);
});

test('new translation invalidates the shared read immediately',async t=>{
 const {req,cmd}=await spawnNewsApp(t,'fallback404');
 const get=async()=> (await (await req('/api/arena/news-he')).json()).articles[0];
 assert.ok(!(await get()).titleHe);
 await cmd('news');
 assert.match((await get()).titleHe,/[א-ת]/);
});

for(const [mode,state,reservations,calls] of [
 ['nontext','model_unavailable',0,0],['rate','rate_limit',1,1],['quota','quota',1,0]
])test('news generation stops safely during '+mode,async t=>{
 const {req,cmd}=await spawnNewsApp(t,mode);
 await cmd('news');
 const after=await cmd('news');
 assert.equal(after.newsQuota,reservations);
 assert.equal(after.genModels.length,calls);
 assert.equal(after.savedCount,0);
 const status=await (await req('/api/arena/news-sources')).json();
 assert.equal(status.translation.state,state);
});

test('do not lose changed injury status, negation or score during news deduplication',()=>{
 const now=Date.now();
 for(const [a,b] of [['probable','questionable'],['expected to play','not expected to play'],['31 points','32 points']]){
  const rows=[a,b].map((v,i)=>({source_id:String(i),original_title:'Boston Celtics starting point guard update '+v,published_at:new Date(now).toISOString()}));
  assert.equal(news.translationQueue().select(rows,now).length,2);
 }
});

test('malformed success does not evict a good edition or refresh its observation time',async t=>{
 const {req,cmd}=await spawnNewsApp(t,'malformed');
 const get=async()=> (await req('/api/arena/news-he')).json();
 const initial=await get();
 await cmd('minute');
 await Promise.all([get(),get(),get()]);
 assert.equal((await cmd('state')).dbReads,1);
 await cmd('failEspn');
 const next=await get();
 assert.equal(next.stale,true);
 assert.equal(next.updatedAt,initial.updatedAt);
 assert.equal(next.articles[0].url,initial.articles[0].url);
});
