'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {spawn}=require('node:child_process');
const fs=require('node:fs');
const os=require('node:os');
const path=require('node:path');
const {once}=require('node:events');
const Odds=require('./editorial/odds-model');

// Expected values below were computed independently with Python's math.erf, not with this code.
const entry=(id,wins,losses,stats={},name='Team '+id)=>({team:{id:String(id),displayName:name},stats:[
 {name:'wins',value:wins},{name:'losses',value:losses},...Object.entries(stats).map(([k,v])=>({name:k,value:v}))]});
const rated=(id,rating,name='Team '+id)=>({id:String(id),name,rating});

test('normal CDF matches reference values',()=>{
 assert.ok(Math.abs(Odds.normalCdf(0)-.5)<1e-7);
 assert.ok(Math.abs(Odds.normalCdf(1)-.8413447)<1e-6);
 assert.ok(Math.abs(Odds.normalCdf(-1.96)-.0249979)<1e-6);
 for(const x of [-3,-.7,.2,2.4])assert.ok(Math.abs(Odds.normalCdf(x)+Odds.normalCdf(-x)-1)<1e-7);
});

test('rating shrinks the point differential while the sample is small',()=>{
 assert.equal(Odds.strength(entry(1,10,10,{differential:5})).rating,2.5);
 assert.equal(Odds.strength(entry(1,20,40,{differential:-3})).rating,-2.25);
 const s=Odds.strength(entry(7,3,1,{differential:'+4.5'},'Seven'));
 assert.deepEqual([s.id,s.name,s.games,s.diff],['7','Seven',4,4.5]);
 assert.ok(Math.abs(s.rating-4.5*4/24)<1e-12);
});

test('strength refuses records and margins it cannot trust',()=>{
 const stat=(name,value)=>({name,value});
 assert.equal(Odds.strength(null),null);
 assert.equal(Odds.strength({}),null);
 assert.equal(Odds.strength(entry(1,0,0,{differential:3})),null,'no games played');
 assert.equal(Odds.strength(entry(1,'x',5,{differential:3})),null);
 assert.equal(Odds.strength(entry(1,4.5,5,{differential:3})),null,'fractional wins');
 assert.equal(Odds.strength(entry(1,-1,5,{differential:3})),null);
 assert.equal(Odds.strength(entry(1,5,5)),null,'no margin at all');
 assert.equal(Odds.strength(entry(1,5,5,{differential:Infinity})),null);
 assert.equal(Odds.strength(entry(1,5,5,{differential:''})),null);
 assert.equal(Odds.strength({team:{id:'',displayName:'X'},stats:[stat('wins',1),stat('losses',1),stat('differential',1)]}),null);
 assert.equal(Odds.strength({team:{id:'4'},stats:[stat('wins',1),stat('losses',1),stat('differential',1)]}),null,'no name');
 assert.equal(Odds.strength({team:{id:'4',displayName:'X'}}),null);
 // A season total (not a per-game margin) is out of range and must not be used as one.
 assert.equal(Odds.strength(entry(1,30,10,{differential:312})),null);
 // ...but per-game points for and against can stand in.
 const f=Odds.strength(entry(1,30,10,{differential:312,avgPointsFor:118.5,avgPointsAgainst:111}));
 assert.equal(f.diff,7.5);
 assert.equal(Odds.strength(entry(1,30,10,{avgPointsFor:118.5})),null);
});

test('estimate gives whole percentages that add to 100 and stay inside 1 to 99',()=>{
 const equal=Odds.estimate(rated(1,0),rated(2,0));
 assert.deepEqual([equal.home.pct,equal.away.pct,equal.margin],[58,42,2.5]);
 const mid=Odds.estimate(rated(1,5),rated(2,-2));
 assert.deepEqual([mid.home.pct,mid.away.pct,mid.margin],[79,21,9.5]);
 const rout=Odds.estimate(rated(1,100),rated(2,-100));
 assert.deepEqual([rout.home.pct,rout.away.pct],[99,1]);
 const upset=Odds.estimate(rated(1,-100),rated(2,100));
 assert.deepEqual([upset.home.pct,upset.away.pct],[1,99]);
 for(let h=-15;h<=15;h+=.7)for(let a=-15;a<=15;a+=.9){
  const r=Odds.estimate(rated(1,h),rated(2,a));
  assert.equal(r.home.pct+r.away.pct,100);
  assert.ok(Number.isInteger(r.home.pct)&&r.home.pct>=1&&r.home.pct<=99);
 }
});

test('estimate is monotonic, favours the home side and refuses nonsense',()=>{
 let last=0;
 for(let h=-10;h<=10;h+=.5){
  const p=Odds.estimate(rated(1,h),rated(2,0)).home.pct;
  assert.ok(p>=last);last=p;
 }
 for(const d of [-6,0,3.3,9]){
  const home=Odds.estimate(rated(1,d),rated(2,0)).home.pct;
  const road=100-Odds.estimate(rated(2,0),rated(1,d)).home.pct;
  assert.ok(home>road,'home court must help the same team, d='+d);
 }
 assert.equal(Odds.estimate(null,rated(2,0)),null);
 assert.equal(Odds.estimate(rated(1,0),undefined),null);
 assert.equal(Odds.estimate(rated(1,0),rated(1,3)),null,'a team cannot play itself');
});

const game=(id,home,away,over={})=>({id:String(id),regular:true,date:'2026-12-20T00:30:00Z',state:'pre',completed:false,
 teams:[{id:String(home),name:'Team '+home,side:'home'},{id:String(away),name:'Team '+away,side:'away'}],...over});
const standings=[entry(1,30,10,{differential:7.5}),entry(2,15,25,{differential:-2.5}),entry(3,20,20,{differential:0})];

test('pairGames keeps only upcoming regular-season games with usable ratings',()=>{
 const r=Odds.pairGames([
  game(5,1,2),
  game(6,1,2,{regular:false}),
  game(7,1,2,{state:'in'}),
  game(8,1,2,{state:'post',completed:true}),
  game(9,1,2,{completed:true}),
  game(5,3,1),
  game(10,9,1),
  game(11,2,3,{date:'2026-12-19T00:30:00Z'}),
  game(12,1,2,{date:'soon'}),
  game('x',1,2),
  game(13,1,1),
  {...game(14,1,2),teams:[{id:'1',side:'home'}]},
  {...game(15,1,2),teams:[{id:'1',side:'home'},{id:'2',side:'home'}]},
  null,'x',
 ],standings);
 assert.deepEqual(r.games.map(g=>g.id),['11','5']);
 assert.equal(r.skipped,2,'game 10 has an unrated team and game 13 pairs a team with itself');
 const five=r.games.find(g=>g.id==='5');
 assert.deepEqual([five.home.pct,five.away.pct,five.margin],[78,22,9.2]);
 assert.deepEqual([five.home.name,five.away.name],['Team 1','Team 2']);
 assert.equal(Odds.pairGames('x',null).games.length,0);
});

test('forTeams picks each team\'s earliest game, normalises names and ignores bad rows',()=>{
 const g=(id,date,h,a,hp,ap)=>({id,date,home:{name:h,pct:hp},away:{name:a,pct:ap}});
 const canon=n=>n==='Los Angeles Clippers'?'LA Clippers':n;
 const map=Odds.forTeams({games:[
  g('2','2026-12-21T00:00:00Z','LA Clippers','Utah Jazz',70,30),
  g('1','2026-12-20T00:00:00Z','Utah Jazz','Los Angeles Clippers',55,45),
  g('3','2026-12-19T00:00:00Z','Bad A','Bad B',60,41),
  g('4','2026-12-19T00:00:00Z','Bad C','Bad D',100,0),
  g('5','2026-12-19T00:00:00Z','Bad E','Bad F',50.5,49.5),
  g('6','nope','Bad G','Bad H',50,50),
  {id:'7',date:'2026-12-19T00:00:00Z',home:{name:'',pct:50},away:{name:'Z',pct:50}},
 ]},canon);
 assert.deepEqual([...map.keys()].sort(),['LA Clippers','Utah Jazz']);
 const clip=map.get('LA Clippers');
 assert.deepEqual([clip.id,clip.home,clip.own.pct,clip.opp.name,clip.opp.pct],['1',false,45,'Utah Jazz',55]);
 const jazz=map.get('Utah Jazz');
 assert.deepEqual([jazz.id,jazz.home,jazz.own.pct,jazz.opp.name],['1',true,55,'LA Clippers']);
 assert.equal(Odds.forTeams(null).size,0);
 assert.equal(Odds.forTeams({games:'x'}).size,0);
});

const info={id:'1',date:'2026-12-20T00:30:00Z',home:true,own:{name:'Boston Celtics',pct:64},opp:{name:'Utah Jazz',pct:36}};
const before=Date.parse('2026-12-19T00:00:00Z');

test('card shows both percentages, who is at home and the limits of the estimate',()=>{
 const he=Odds.card(info,{lang:'he',now:before});
 for(const s of ['64%','36%','Boston Celtics','Utah Jazz','בבית','פציעות והרכבים','width:64%','role="img"'])assert.ok(he.includes(s),s);
 const en=Odds.card({...info,home:false},{lang:'en',now:before,teamName:n=>n.toUpperCase()});
 for(const s of ['Away','BOSTON CELTICS 64%','UTAH JAZZ 36%','injuries or lineups'])assert.ok(en.includes(s),s);
 assert.ok(!en.includes('Home'));
});

test('card renders nothing without a valid upcoming game',()=>{
 const o={now:before};
 assert.equal(Odds.card(undefined,o),'');
 assert.equal(Odds.card(null,o),'');
 assert.equal(Odds.card({...info,date:'2026-12-18T00:00:00Z'},o),'','already started');
 assert.equal(Odds.card({...info,date:info.date},{now:Date.parse(info.date)}),'','exactly at tip-off');
 assert.equal(Odds.card({...info,date:'bad'},o),'');
 assert.equal(Odds.card({...info,own:{...info.own,pct:64.5}},o),'');
 assert.equal(Odds.card({...info,opp:{...info.opp,pct:30}},o),'','must add up to 100');
 assert.equal(Odds.card({...info,own:{name:'',pct:64}},o),'');
});

test('card escapes team names everywhere they appear',()=>{
 const evil='<img src=x onerror=alert(1)> " \' &';
 const html=Odds.card({...info,own:{name:evil,pct:64}},{now:before});
 assert.ok(!html.includes('<img'));
 assert.equal((html.match(/&lt;img src=x onerror=alert\(1\)&gt;/g)||[]).length,2,'text and aria-label');
 assert.ok(!html.includes('" \''),'quotes are escaped');
 // Only the validated integer can reach the style attribute.
 assert.deepEqual(html.match(/style="[^"]*"/g),['style="width:64%"']);
});

test('dayTime uses Israel time and survives a bad date',()=>{
 assert.equal(Odds.dayTime('nope','he'),'—');
 assert.ok(Odds.dayTime('2026-12-19T23:30:00Z','en').includes('01:30'),'winter time is UTC+2, so the next morning');
 assert.ok(Odds.dayTime('2026-07-01T12:00:00Z','en').includes('15:00'),'summer time is UTC+3');
 assert.ok(Odds.dayTime('2026-01-15T12:00:00Z','en').includes('14:00'),'winter time is UTC+2');
});

// ---------- isolated HTTP: real routes, simulated upstream ----------
const boot=async(t,upstream)=>{
 const dir=fs.mkdtempSync(path.join(os.tmpdir(),'odds-'));
 const script=`
  const listen=require('express').application.listen;
  require('express').application.listen=function(){
   const server=listen.call(this,0,'127.0.0.1',()=>process.send(server.address().port));
  };
  ${upstream}
  require('./app');
 `;
 const child=spawn(process.execPath,['-e',script],{cwd:__dirname,env:{DATA_DIR:dir,DISABLE_PUSH:'1'},stdio:['ignore','ignore','ignore','ipc']});
 t.after(()=>{child.kill();fs.rmSync(dir,{recursive:true,force:true});});
 const [port]=await once(child,'message');
 return url=>fetch('http://127.0.0.1:'+port+url);
};
const fixture=`
 let standingsReads=0;
 const when=h=>new Date(Date.now()+h*3600000).toISOString();
 const comp=(state,completed,home,away)=>({status:{type:{state,completed,name:'STATUS_X'}},competitors:[
  {homeAway:'home',team:{id:String(home),displayName:'Team '+home,logo:''},score:'0'},
  {homeAway:'away',team:{id:String(away),displayName:'Team '+away,logo:''},score:'0'}]});
 const ev=(id,type,state,completed,home,away,hours)=>({id:String(id),date:when(hours),season:{type},competitions:[comp(state,completed,home,away)]});
 const entry=(id,w,l,d)=>({team:{id:String(id),displayName:'Team '+id},stats:[{name:'wins',value:w},{name:'losses',value:l},{name:'differential',value:d}]});
 global.fetch=async url=>{
  if(url.includes('/scoreboard'))return Response.json({events:[
   ev(100,2,'pre',false,1,2,5),ev(101,3,'pre',false,1,2,5),ev(102,2,'in',false,1,2,5),
   ev(103,2,'pre',false,3,1,5),ev(104,2,'post',true,1,2,5)]});
  if(url.includes('/standings')){
   standingsReads++;
   return Response.json({children:[{standings:{entries:[entry(1,30,10,7.5),entry(2,15,25,-2.5)]}}]});
  }
  if(url.includes('/injuries'))return Response.json({injuries:[]});
  return new Response('',{status:503});
 };
`;

test('win-probability route returns only upcoming regular-season games, computed and cached',{timeout:20000},async t=>{
 const call=await boot(t,fixture);
 const cold=await Promise.all(Array.from({length:5},()=>call('/api/arena/win-probability')));
 for(const r of cold)assert.equal(r.status,200);
 const bodies=await Promise.all(cold.map(r=>r.json()));
 for(const b of bodies)assert.deepEqual(b,bodies[0],'parallel cold requests share one computation');
 const body=bodies[0];
 assert.equal(body.method.id,'margin-normal-v1');
 assert.deepEqual([body.method.sigma,body.method.homeAdvantage,body.method.shrinkGames],[12,2.5,20]);
 assert.equal(body.source,'ESPN');
 assert.equal(body.skipped,1,'the game with a team missing from the standings');
 assert.equal(body.games.length,1);
 const g=body.games[0];
 assert.deepEqual([g.id,g.state,g.home.id,g.away.id,g.home.pct,g.away.pct],['100','pre','1','2',78,22]);
 assert.ok(Date.parse(g.date)>Date.now());
 const again=await (await call('/api/arena/win-probability')).json();
 assert.deepEqual(again,body,'served from cache inside the window');
 assert.ok((await call('/api/arena/win-probability')).headers.get('cache-control').includes('max-age=60'));
});

test('win-probability route fails closed when the standings or schedule are unavailable',{timeout:20000},async t=>{
 const noStandings=await boot(t,fixture.replace("url.includes('/standings')","url.includes('/never-standings')"));
 const r=await noStandings('/api/arena/win-probability');
 assert.equal(r.status,503);
 assert.deepEqual(await r.json(),{error:'Win probability unavailable'});
 const noSchedule=await boot(t,fixture.replace("url.includes('/scoreboard')","url.includes('/never-scoreboard')"));
 assert.equal((await noSchedule('/api/arena/win-probability')).status,503);
});

test('win-probability route ignores query strings and refuses other methods',{timeout:20000},async t=>{
 const call=await boot(t,fixture);
 const r=await call('/api/arena/win-probability?date=1999-01-01&x=%00');
 assert.equal(r.status,200);
 assert.equal((await r.json()).games.length,1);
 const post=await fetch(r.url.split('?')[0],{method:'POST'});
 assert.ok([404,405].includes(post.status));
});

test('page, script and stylesheet are wired together',{timeout:20000},async t=>{
 const call=await boot(t,fixture);
 const page=await (await call('/')).text();
 assert.ok(page.includes('/editorial/odds-model.js'));
 assert.ok(page.includes('/editorial/odds.css'));
 assert.ok(page.includes('data-game-odds'));
 assert.ok(page.includes('/api/arena/win-probability'));
 assert.ok(page.indexOf('/editorial/odds-model.js')<page.indexOf('function loadGameOdds'),'model is loaded before the page script uses it');
 const js=await call('/editorial/odds-model.js');
 assert.equal(js.status,200);
 assert.match(js.headers.get('content-type'),/javascript/);
 assert.equal((await call('/editorial/odds.css')).status,200);
});
