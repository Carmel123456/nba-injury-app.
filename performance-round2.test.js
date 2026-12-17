'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const zlib=require('node:zlib');
const app=fs.readFileSync(__dirname+'/app.js','utf8');
const publicFeedSource=app.slice(app.indexOf('function publicFeed(){'),app.indexOf('const sendInjuries='));
const routesSource=app.slice(app.indexOf('// A lightweight token'),app.indexOf('/* Arena 2: league and team data */'));
function server(){
 const routes=new Map(),centerCache=new Map();
 let normalizations=0,compressions=0,reads=0;
 const context=vm.createContext({
  centerCache,centerFetch:async key=>{reads++;return centerCache.get(key).data;},
  console:{error(){}},licensedResults:false,courtList:x=>Array.isArray(x)?x:[],
  enrichBox(labels,values){normalizations++;return Object.fromEntries(labels.map((l,i)=>[l,values[i]]));},
  video54:v=>v,
  getRoute:(route,fn)=>routes.set(route,fn),
  require:name=>name==='node:zlib'?{gzipSync:(...args)=>{compressions++;return zlib.gzipSync(...args);}}:require(name)
 });
 vm.runInContext(publicFeedSource+'\n'+routesSource,context);
 async function call(route,id,encoding='gzip'){
  let status=200,body,contentEncoding;
  const res={
   vary(){return this;},type(){return this;},set(k,v){if(k==='Content-Encoding')contentEncoding=v;return this;},
   status(n){status=n;return this;},json(value){body=JSON.stringify(value);},send(value){body=value;}
  };
  await routes.get(route)({params:{id},acceptsEncodings:()=>encoding},res);
  return {status,body:JSON.parse(contentEncoding==='gzip'?zlib.gunzipSync(body):body)};
 }
 return {centerCache,call,counts:()=>({normalizations,compressions,reads})};
}
function game(id,points,time){
 return {time,data:{header:{id,competitions:[{id,status:{type:{completed:false}}}]},
  boxscore:{players:[{team:{id:'A'},statistics:[{labels:['PTS'],totals:[points],athletes:[{athlete:{id:'9'},stats:[points]}]}]}]}}};
}
test('25 requests to one cached game revision perform one normalization and compression; updates still invalidate',async()=>{
 const h=server(),route='/api/boxscore/:id';
 h.centerCache.set('game:1',game('1',20,1000));
 for(let i=0;i<25;i++){
  const {status,body}=await h.call(route,'1',i===5?'identity':'gzip');
  assert.equal(status,200);
  assert.equal(body.players[0].groups[0].players[0].stats.PTS,20);
  assert.equal(body.updatedAt,1000);
 }
 assert.deepEqual(h.counts(),{normalizations:2,compressions:1,reads:25});
 h.centerCache.set('game:1',game('1',24,2000));
 const {body}=await h.call(route,'1');assert.equal(body.players[0].groups[0].players[0].stats.PTS,24);assert.equal(body.updatedAt,2000);
 assert.deepEqual(h.counts(),{normalizations:4,compressions:2,reads:26});
 h.centerCache.set('game:2',game('2',17,2000)); // Same timestamp, different source key.
 assert.equal((await h.call(route,'2')).body.id,'2');
 assert.equal((await h.call(route,'1')).body.id,'1');
});
test('player profile serialization preserves source revision, missing values and validates identity before cache reuse',async()=>{
 const h=server(),route='/api/player-profile/:id';
 let transformations=0;
 const stat={get stats(){transformations++;return [7,null]}};
 const entry={time:500,data:{athlete:{id:'5'},statistics:{labels:['PTS','AST'],splits:[stat]}}};
 h.centerCache.set('player:5',entry);
 for(let i=0;i<10;i++){
  const {body,status}=await h.call(route,'5');
  assert.equal(status,200);
  assert.deepEqual(body.statistics.splits[0].values,{PTS:7,AST:null});
  assert.equal(body.updatedAt,500);
 }
 const warm=transformations;assert(warm>0);assert(warm<10);
 assert.equal(h.counts().compressions,1);
 h.centerCache.set('player:5',{time:600,data:{athlete:{id:'5'},statistics:{labels:['PTS'],splits:[{stats:[11]}]}}});
 assert.equal((await h.call(route,'5')).body.statistics.splits[0].values.PTS,11);
 h.centerCache.set('player:5',{time:700,data:{athlete:{id:'6'}}});
 assert.equal((await h.call(route,'5')).status,503);
});
const exp=fs.readFileSync(__dirname+'/editorial/experience.js','utf8');
function search(initialFeeds=new Map()){
 const feeds=new Map(initialFeeds),pending=new Map(),nodes=new Map();
 for(const id of ['globalQuery','matches','recents','findSource','siteQuery']){
  nodes.set(id,{value:'',innerHTML:'',textContent:'',placeholder:'Search',isConnected:true,focus(){},addEventListener(){}});
 }
 const ctx={
  centerSeq:1,players:[],cc:{},$:(id)=>nodes.get(id),arenaStart:()=>ctx.centerSeq,bi:(_he,en)=>en,t:x=>x,esc:String,
  TEAMS:{},teamCode:String,teamName:String,canonicalTeam:String,teamEntries:()=>[],matches:()=>[],teamLogo:()=>'',languageTag:()=>'',
  newsItems:()=>feeds.get('news')||[],newsTitle:x=>x.title,newsKey:'news',standingKey:'standings',store:{get:()=>[],set(){}},
  namesHE:{},translatedName:x=>x,rosterLine:p=>'<button>'+p.id+' '+p.name+'</button>',
  feed:key=>feeds.get(key),refreshFeed:key=>new Promise(resolve=>pending.set(key,data=>{if(data)feeds.set(key,data);resolve();}))
 };
 const vmctx=vm.createContext({CourtModel:require('./editorial/court-model'),ctx,setTimeout,clearTimeout});
 const api=vm.runInContext(exp+'\ncreateExperience(ctx)',vmctx);
 return {api,ctx,nodes,pending,settle:(key,data)=>{assert(pending.has(key),key);pending.get(key)(data);},
  tick:()=>new Promise(resolve=>setImmediate(resolve))};
}
test('saved roster and news appear as they finish, without waiting for slow live roster',async()=>{
 const h=search(),run=h.api.smartFind('LeBron');
 h.settle('engines/roster',{date:'2026-12-16',players:[{id:'nba:23',name:'LeBron James',team:'LA Lakers'}]});
 await h.tick();
 assert.match(h.nodes.get('matches').innerHTML,/nba:23 LeBron James/);
 assert.match(h.nodes.get('findSource').textContent,/Saved roster · JJNBA · 2026-12-16/);
 h.settle('news',[{title:'LeBron scores',url:'https://example.test'}]);await h.tick();
 assert.match(h.nodes.get('matches').innerHTML,/LeBron scores/);
 h.settle('standings',{});
 h.settle('arena/directory',{time:1000,players:[{id:'1966',name:'LeBron James',team:'LA Lakers'}]});
 await run;
 assert.match(h.nodes.get('matches').innerHTML,/1966 LeBron James/);
 assert(!h.nodes.get('matches').innerHTML.includes('nba:23'));
 assert.equal(h.nodes.get('findSource').textContent,'ESPN roster');
});
test('warm live results avoid an additional saved-roster request and late responses never repaint after leaving search',async()=>{
 const h=search(new Map([['arena/directory',{time:1000,players:[{id:'1966',name:'LeBron James',team:'LA Lakers'}]}]])),run=h.api.smartFind('LeBron');
 assert(!h.pending.has('engines/roster'));
 assert.match(h.nodes.get('matches').innerHTML,/1966 LeBron/);
 const previous=h.nodes.get('matches').innerHTML;
 h.ctx.centerSeq++;
 h.settle('arena/directory',{time:2000,players:[{id:'1967',name:'LeBron James',team:'LA Lakers'}]});h.settle('news',[]);h.settle('standings',{});
 await run;assert.equal(h.nodes.get('matches').innerHTML,previous);
});
