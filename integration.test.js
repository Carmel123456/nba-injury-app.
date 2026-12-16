'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');

test('isolated HTTP regression, fallback, caching and missing credentials',{timeout:15000},async t=>{
  const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arena-'));
  const script=`
    const listen=require('express').application.listen;
    require('express').application.listen=function(){
      const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
    };
    let reads=0;
    global.fetch=async url=>{
      if(url.includes('/scoreboard'))return Response.json({events:[]});
      if(url.includes('/injuries'))return Response.json({injuries:[{displayName:'Team A',injuries:[{athlete:{id:'1',displayName:'Test'},status:'Out'}]}]});
      if(url.includes('espn.com/')&&url.endsWith('/leaders')){
        reads++;
        return Response.json({leaders:{categories:[{name:'pointsPerGame',abbreviation:'PTS',leaders:[{athlete:{id:1,displayName:'Test'},value:reads}]}]}});
      }
      return new Response('',{status:503});
    };
    require('./app');
  `;
  const child=spawn(process.execPath,['-e',script],{cwd:__dirname,env:{DATA_DIR:dir,DISABLE_PUSH:'1',NBA_STATS_ALLOWED:'1',NBA_REPORT_ALLOWED:'1'},stdio:['ignore','ignore','inherit','ipc']});
  t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
  const [port]=await once(child,'message');
  const call=url=>fetch('http://127.0.0.1:'+port+url);
  for(const url of ['/','/manifest.webmanifest','/sw.js','/api/games','/api/injuries'])assert.equal((await call(url)).status,200,url);
  for(const url of ['/api/games?date=2026-02-30','/api/arena/draft/1800','/api/arena/contract/bad/2027','/api/arena/caps/unknown','/api/boxscore/bad'])assert.equal((await call(url)).status,400,url);
  for(const url of ['/api/arena/news-he','/api/arena/standings','/api/arena/highlights'])assert.equal((await call(url)).status,503,url);
  for(const url of ['/vapid.json','/snapshot.json','/.env','/app.js'])assert.equal((await call(url)).status,404,url);
  for(const path of ["results","players/1","injuries/1","archive/1"])assert.equal((await call("/api/engines/"+path)).status,403);
  const reports=await Promise.all(Array.from({length:4},()=>call('/api/arena/leaders').then(r=>r.json())));
  for(const d of reports){
    assert.equal(d.source,'ESPN');
    assert.equal(d.categories[0].players[0].value,1);
  }
});

test('isolated engines with simulated Supabase, schedule and scoreboard',{timeout:15000},async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'engine-http-'));
 const script=`
 const listen=require('express').application.listen;
 require('express').application.listen=function(){
  const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
 };
 global.fetch=async(url,opts={})=>{
  if(url.includes('arena_draft_assets?')){
   if(opts.headers.apikey!=='fixture'||opts.redirect!=='error')return new Response('',{status:403});
   return Response.json([{id:'fixture-a',draft_year:2027,round:1,kind:'pick',original_team:'BOS',holder_team:'BOS',source_url:'https://example.com/fixture',source_date:'2025-01-01',verified_at:'2025-01-02T00:00:00Z',status:'verified',private_note:'do not expose',terms:{underlying_picks:['2027:1:BOS'],transferable:true}}]);
  }
  if(url.includes('/scoreboard'))return Response.json({events:[]});
  if(url.includes('/injuries'))return Response.json({injuries:[{displayName:'Fixture',injuries:[{athlete:{id:'1',displayName:'Test'},status:'Out'}]}]});
  if(url.includes('/schedule?')){
   const year=Number(new URL(url).searchParams.get('season'));
   const team={id:url.split('/teams/')[1].split('/')[0]};
   const competitors=['1','2'].map((id,i)=>({homeAway:i?'away':'home',team:{id},score:{value:i?90:91}}));
   const event={id:'11',date:'2026-01-01T12:00Z',seasonType:{type:2},competitions:[{status:{type:{completed:true}},competitors}]};
   return Response.json({team,requestedSeason:{year,type:2},events:[event]});
  }
  return Response.json([]);
 };
 require('./app');
 `;
 const child=spawn(process.execPath,['-e',script],{cwd:__dirname,env:{DATA_DIR:dir,DISABLE_PUSH:'1',ARENA_RESULTS_ALLOWED:'1',NBA_REPORT_ALLOWED:'0',SUPABASE_URL:'https://fixture.supabase.co',SUPABASE_SECRET_KEY:'fixture'},stdio:['ignore','ignore','inherit','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const [port]=await once(child,'message');
 const get=path=>fetch('http://127.0.0.1:'+port+'/api/'+path);
 const d=await (await get('arena/draft-assets/BOS')).json();
 assert.equal(d.assets.length,1);assert.equal(d.assets[0].private_note,undefined);
 assert.equal((await get('arena/draft-assets/INVALID')).status,400);
 const table=await (await get('engines/results')).json();
 assert.equal(table.teams[0].wins,1);assert.equal(table.coverage,'partial');
 assert.equal((await (await get('engines/archive/1')).json()).history.length,1);
 assert.equal((await (await get('engines/injuries/1')).json()).changes[0].status,'Out');
 assert.equal((await get('engines/players/INVALID')).status,400);
 assert.equal((await (await get('arena/live')).json()).coverage,'provided_days_only');
});

test('local league API works offline for all clubs with dated rights and two-sided history',async t=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'arena-local-'));
 const child=spawn(process.execPath,['-e',`
 const listen=require('express').application.listen;
 require('express').application.listen=function(){
  const s=listen.call(this,0,'127.0.0.1',()=>process.send(s.address().port));
 };
 global.fetch=async()=>{throw Error('offline')};
 require('./app');`],{cwd:__dirname,env:{DATA_DIR:dir,DISABLE_PUSH:'1',ARENA_FEED_REFRESH:'0'},stdio:['ignore','ignore','ignore','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const [port]=await once(child,'message');
 const get=p=>fetch('http://127.0.0.1:'+port+'/api/'+p);
 for(const code of require('./engines/snapshot').codes){
  const r=await (await get('engines/rights/'+code)).json();
  assert.ok(r.assets.length);assert.equal(r.assets[0].holder_team,code);
  assert.equal((await get('engines/history/'+code)).status,200);
 }
 const directory=await (await get('arena/directory')).json();
 assert.equal(new Set(directory.players.map(p=>p.id)).size,directory.players.length);
 const person=directory.players[0];
 const profile=await (await get('engines/profile/'+person.id.slice(4))).json();
 assert.equal(profile.player.name,person.name);
 assert.equal((await get('engines/profile/invalid')).status,400);
 assert.equal((await get('engines/rights/xyz')).status,400);
 assert.equal((await (await get('arena/projections')).json()).rows.length,30);
 assert.equal((await (await get('arena/caps/LA%20Clippers')).json()).code,'LAC');
 assert.equal((await (await get('engines/salary')).json()).teams.length,30);
});

test('read-only preview, complete league inventory and no inherited write access',{timeout:15000},async t=>{
 const child=spawn(process.execPath,['-e',`
  const listen=require('express').application.listen;
  require('express').application.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send({port:server.address().port,dir:process.env.DATA_DIR,isolated:!process.env.SUPABASE_SECRET_KEY}));
  };
  require('./preview.cjs');
 `],{cwd:__dirname,env:{SUPABASE_SECRET_KEY:'fixture'},stdio:['ignore','ignore','inherit','ipc']});
 t.after(()=>child.kill());
 const [{port,dir,isolated}]=await once(child,'message');
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 assert.ok(isolated);
 const get=(route,options)=>fetch('http://127.0.0.1:'+port+route,options);
 assert.equal((await get('/healthz')).status,200);
 assert.match(await (await get('/')).text(),/data-demo="1"/);
 assert.equal((await get('/api/subscribe',{method:'POST'})).status,405);
 assert.equal((await get('/api/injuries')).status,503);
 const directory=await (await get('/api/engines/roster')).json();
 assert.equal(directory.teams.length,30);
 assert.ok(directory.players.length>0&&directory.date);
 for(const file of ['arena.js','arena.css']){
  const bundle=await get('/editorial/'+file,{headers:{'Accept-Encoding':'gzip'}});
  assert.equal(bundle.headers.get('content-encoding'),'gzip');
  const content=await bundle.text();
  if(file.endsWith('.js'))new (require('node:vm').Script)(content);
  else assert.match(content,/nightOptions/);
  const response=await get('/editorial/'+file,{headers:{'Accept-Encoding':'identity'}});
  assert.equal(await response.text(),content);
  assert.equal((await get('/editorial/'+file,{headers:{'Accept-Encoding':'identity','Cache-Control':'max-age=0','If-None-Match':response.headers.get('etag')}})).status,304);
 }
 const {assets}=await (await get('/api/engines/draft')).json();
 assert.equal(new Set(assets.map(a=>a.holder_team)).size,30);
 assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
 const {teams}=await (await get('/api/arena/directory')).json();
 for(const team of teams){
  const sheet=await (await get('/api/arena/caps/'+encodeURIComponent(team.name))).json();
  assert.equal(sheet.code,team.id);
  assert.deepEqual(sheet.assets,assets.filter(a=>a.holder_team===team.id));
 }
});
