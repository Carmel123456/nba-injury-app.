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
  const reports=await Promise.all(Array.from({length:4},()=>call('/api/arena/leaders').then(r=>r.json())));
  for(const d of reports){
    assert.equal(d.source,'ESPN');
    assert.equal(d.categories[0].players[0].value,1);
  }
});
