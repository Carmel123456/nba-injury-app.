'use strict';
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const {once}=require('node:events');
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
async function smoke(base,online){
 async function get(route,html=false){
  const response=await fetch(base+route,{redirect:'error',signal:AbortSignal.timeout(15000)});
  assert.equal(response.status,200,route+' HTTP '+response.status);
  return html?response.text():response.json();
 }
 const home=await get('/',true);
 assert.match(home,/dir=["']rtl/);
 assert.match(home,/id=["']notification-form/);
 const health=await get('/healthz');
 assert.ok(health.date);
 assert.equal(typeof (await get('/api/features')).advancedPrefs,'boolean');
 if(online){
  assert.equal(health.stale,false,'League edition stale');
  const cards=await get('/api/injuries?view=cards');
  assert.ok(Array.isArray(cards.injuries)&&cards.injuries.length&&!cards.stale,'Injury data unavailable or stale');
  const news=await get('/api/arena/news-he');
  assert.ok(Array.isArray(news.articles)&&news.articles.length&&!news.stale,'News unavailable or stale');
 }else{
  assert.equal((await get('/api/features')).tradeAI,false);
 }
 console.log(online?'Read-only HTTP checks passed':'Isolated snapshot checks passed');
}
async function main(){
 if(process.argv.length>2){
  assert.equal(process.argv[2],'--post');
  const url=new URL(process.argv[3]);
  assert.ok(url.protocol==='https:'||url.protocol==='http:'&&url.hostname==='127.0.0.1');
  assert.ok(!url.username&&!url.password&&url.href===url.origin+'/','Provide only the service origin');
  return smoke(url.origin,true);
 }
 const tmp=fs.mkdtempSync(path.join(os.tmpdir(),'arena-check-'));
 const child=spawn(process.execPath,['-e',`
  const app=require('express').application,listen=app.listen;
  app.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
  };
  require('./preview.cjs');
 `],{cwd:path.resolve(__dirname,'..'),env:{TMPDIR:tmp},stdio:['ignore','ignore','inherit','ipc']});
 try{
  const [port]=await once(child,'message',{signal:AbortSignal.timeout(12000)});
  await smoke('http://127.0.0.1:'+port,false);
 }finally{
  if(child.exitCode===null&&child.signalCode===null){const stopped=once(child,'exit');child.kill();await stopped;}
  fs.rmSync(tmp,{recursive:true,force:true});
 }
}
main().catch(e=>{console.error(e.name==='AssertionError'?e.message:'Check failed. Verify service URL, connectivity and response format.');process.exitCode=1;});
