'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {num,score,shots,reconcile,timeline,form,logRows,mean,ranked}=require('./editorial/court-model');
const {normalize,season}=require('./season');

test('empty, invalid or fractional scores never become legitimate zeroes',()=>{
 for(const x of [false,true,'','  ',null,undefined,'—','0x10','2-3',Infinity,{},[]])assert.equal(num(x),null);
 for(const x of [-1,1.2,'-4'])assert.equal(score(x),null);
 assert.equal(score('0'),0);
 assert.equal(num('-.5'),-.5);
});
const attempt=(id,x,y,value=2)=>({id,team:{id:1},shootingPlay:true,pointsAttempted:value,scoringPlay:false,coordinate:{x,y}});
test('shot totals count field attempts once and keep missing locations off court',()=>{
 const rows=shots([null,attempt(1,25,0),attempt(1,25,0),attempt(2,null,2,3),attempt(3,0,-5),attempt(4,25,15,1),attempt(5,51,15),attempt(6,12,90),attempt(7,25,48)]);
 assert.deepEqual(rows.map(r=>r.mapped),[true,false,true,false,false,true]);
 assert.equal(shots({}).length,0);
});
test('heaves are reconciled per team only when box totals agree',()=>{
 const rows=[attempt(1,25,0),{...attempt(2,25,50,3),type:{text:'Heave Jump Shot'}},{...attempt(3,25,3),team:{id:2}}];
 const box=(FGA,FGM)=>[{team:{id:'1'},groups:[{totals:{FGA,FGM}}]}];
 assert.equal(reconcile(rows,box(1,0)).attempts.length,2);
 assert.equal(reconcile(rows,box(2,0)).excluded,0);
 assert.equal(reconcile(rows,box(1,1)).mismatch,true);
 assert.equal(reconcile(rows,box(0,0)).excluded,0);
 assert.equal(reconcile(rows,[]).attempts.length,3);
});
test('lead changes ignore repeated scores and ties, preserve overtime',()=>{
 const rows=[[0,0],[2,0],[2,2],[2,2],[2,3],[3,3],[3,5],[null,10],[6,5]].map(([homeScore,awayScore],i)=>({homeScore,awayScore,id:i,sequenceNumber:String(i),period:{number:i===8?5:4}}));
 const r=timeline([...rows,rows[2]].reverse());
 assert.deepEqual([r.changes,r.ties,r.high,r.low,r.points.length,r.points.at(-1).period],[2,2,2,2,7,5]);
});
const game=(id,a,b)=>({id,date:'2026-12-'+String(id).padStart(2,'0')+'T20:00Z',completed:true,teams:[{id:1,score:a},{id:2,score:b}]});
test('form uses only the five most recent valid finals and future scheduled games',()=>{
 const upcoming=id=>({...game(id,0,0),state:'pre',completed:false});
 const r=form([game(1,2,4),game(2,5,4),game(3,5,4),game(4,5,4),game(5,5,4),game(6,3,4),game(6,3,4),game(7,0,0),game(8,0,null),upcoming(9),{...upcoming(10),status:'STATUS_POSTPONED'},upcoming(12),upcoming(11),{...upcoming(13),state:'in'}], '1',Date.parse('2026-12-10'));
 assert.deepEqual(r.recent.map(g=>g.id),[6,5,4,3,2]);
 assert.deepEqual([r.wins,r.margin,r.live.length],[4,.6,1]);
 assert.deepEqual(r.upcoming.map(g=>g.id),[11,12]);
 assert.equal(form([game(2,5,1)],3,0).margin,null);
});
test('game log sorts before sampling and does not impute missing stats',()=>{
 const rows=logRows({events:{1:{gameDate:'2026-01-01'},2:{gameDate:'2026-02-01'}},statistics:[{labels:['PTS','AST'],events:[{eventId:1,stats:[2,0]},{eventId:2,stats:[0,null]},{eventId:2,stats:[0,null]},{eventId:3,stats:[2,3]}]}]});
 assert.deepEqual(rows.map(x=>x.id),['2','1']);
 assert.equal(mean(rows,'PTS'),1);
 assert.equal(mean(rows,'AST'),null);
 assert.equal(mean([],'PTS'),null);
});
test('competition ranking shares ties and leaves missing last',()=>{
 assert.deepEqual(ranked([null,0,'3',3,''].map(PTS=>({values:{PTS}})),'PTS').map(r=>r.rank),[1,1,3,null,null]);
});
test('malformed schedule entries and primitive scores',()=>{
 assert.equal(normalize(null,2),null);
 const result=normalize({id:2,seasonType:{type:'2'},competitions:[{competitors:[null,{score:0},{score:'15'}]}]},2);
 assert.deepEqual(result.teams.map(t=>t.score),[0,'15']);
 assert.equal(result.tbd,true);
});
test('schedule outage keeps original observation timestamp and expires after six hours',async t=>{
 let now=1000,offline=false;
 t.mock.method(Date,'now',()=>now);
 t.mock.method(global,'fetch',async url=>{
  if(offline)throw Error('offline');
  return Response.json({team:{id:url.split('/')[1]},requestedSeason:{year:2028,type:2},events:[{id:1,seasonType:{type:2},competitions:[{}]}]});
 });
 const first=await season(2028,2,'');
 now+=31*60000;offline=true;
 const stale=await season(2028,2,'');
 assert.equal(stale.updatedAt,first.updatedAt);
 assert.equal(stale.stale,true);
 assert.equal(stale.missing.length,30);
 now+=6*3600000;
 await assert.rejects(season(2028,2,''),/No schedules/);
});
test('leader rows preserve raw precision, skip broken categories and avoid duplicate athletes',()=>{
 const {leaders}=require('./sources');
 const player={athlete:{id:12,displayName:'A'},value:12.34,displayValue:'12.3'};
 const d=leaders({leaders:{categories:[null,{abbreviation:'AST'},{abbreviation:'PTS',leaders:[player,null,player]}]}});
 assert.deepEqual(d.categories[0].players,[{name:'A',id:'12',value:'12.3',raw:12.34}]);
});

test('read-only court routes validate identity, gzip, cache, partial rosters and legacy responses',{timeout:15000},async t=>{
 const {spawn}=require('node:child_process'),fs=require('node:fs'),{once}=require('node:events');
 const dir=fs.mkdtempSync(require('node:path').join(require('node:os').tmpdir(),'court-'));
 const child=spawn(process.execPath,['-e',`
   const express=require('express'),listen=express.application.listen;
   express.application.listen=function(){
    const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
   };
   let calls=0;
   global.fetch=async url=>{
    const u=new URL(url);
    if(u.pathname.endsWith('/teams/9'))return Response.json({team:{id:9,displayName:'A'}});
    if(u.pathname.endsWith('/teams/9/roster'))return Response.json({team:{id:9},athletes:[null,{id:1,displayName:'B',contracts:['private']} ]});
    if(u.pathname.endsWith('/teams/9/statistics'))return Response.json({team:{id:7}});
    if(u.pathname.endsWith('/athletes/56/overview'))return Response.json({athlete:{id:42}});
    if(u.pathname.endsWith('/summary')){
     calls++;
     return Response.json({header:{id:'3',competitions:[{id:'3',status:{type:{completed:true}}}]},plays:[null,{id:calls}],boxscore:{players:[null],teams:[{statistics:[null]}]}});
    }
    throw Error('offline');
   };
   require('./app');
 `],{cwd:__dirname,env:{DATA_DIR:dir,DISABLE_PUSH:'1',ARENA_FEED_REFRESH:'0'},stdio:['ignore','ignore','ignore','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{force:true,recursive:true});});
 const [port]=await once(child,'message');
 const get=path=>fetch('http://127.0.0.1:'+port+'/api/'+path);
 const compact=await get('arena/team/9?view=court');
 assert.equal(compact.headers.get('content-encoding'),'gzip');
 const data=await compact.json();
 assert.equal(data.partial,true);
 assert.deepEqual(data.roster,[{id:'1',displayName:'B'}]);
 assert.deepEqual(data.games,[]);
 assert.deepEqual(data.stats,[]);
 const original=await (await get('arena/team/9')).json();
 assert.equal(original.roster.athletes[1].displayName,'B');
 assert.equal((await get('arena/team/31?view=court')).status,400);
 assert.equal((await get('arena/team/1?view=court')).status,503);
 assert.equal((await get('player-profile/56')).status,503);
 const first=await (await get('boxscore/3')).json();
 assert.deepEqual(first.teams[0].statistics,[]);
 assert.deepEqual(first.plays,[{id:1}]);
 assert.deepEqual(await (await get('boxscore/3')).json(),first);
 assert.equal((await get('boxscore/4')).status,503);
});
