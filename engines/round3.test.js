'use strict';
const test=require('node:test'),assert=require('node:assert/strict');
const {separate,outcome,firstRoundReview}=require('./trade');
const data=require('../data/league.json');
const league=require('./league').repository(data);
test('whole contracts must fit simultaneously, backtracking avoids greedy failures',()=>{
 assert.equal(separate([10,2],[6,6]),false);
 assert.equal(separate([8,7],[7,5,3]),true);
 assert.equal(separate([7,null],[4]),null);
});
test('protected middle claim removed before second-best selection',()=>{
 const item=Object.values(require('./league').build(data).directory.teams).flatMap(t=>league.club(t.name).assets)
  .find(a=>/^Second favorable of Own.*PHI .*Top-8/i.test(a.terms.conditions));
 const keys=item.terms.underlying_picks;
 const resolve=n=>outcome(item,Object.fromEntries(keys.map((k,i)=>[k,[12,n,16,23][i]])));
 assert.equal(resolve(8),keys[2]);assert.equal(resolve(9),keys[0]);assert.equal(resolve(12),null);
});
test('second round range is expressed as overall picks',()=>{
 const a={round:2,terms:{conditions:'Own (if 31-55)',underlying_picks:['x']}};
 assert.equal(outcome(a,{x:25}),'x');assert.equal(outcome(a,{x:26}),'protected');
});
test('speculative sends cannot be certified against an unchanged inventory',()=>{
 const rights=Array.from({length:7},(_,i)=>({id:String(i),draft_year:2027+i,round:1,terms:{certainFirst:true}}));
 assert.equal(firstRoundReview(rights,[{from:'BOS',round:'1'}],'BOS',2027,true).state,'unknown');
});
test('a rollover might cover either year even with complete inventory',()=>{
 const a={id:'x',round:1,draft_year:2027,terms:{guaranteedYears:[2027,2028]}};
 const r=firstRoundReview([a],[],'BOS',2027,true);
 assert.deepEqual(r.uncertain[0],[2028,2029]);assert.deepEqual(r.gaps[0],[2029,2030]);
});
test('one final cannot regress to live on a different day',async()=>{
 const r=await require('./live').snapshot([1,1,2,3],async n=>[{id:'1',state:'in',completed:n===1}],n=>n,()=>2);
 assert.equal(r.coverage,'partial');assert.deepEqual(r.games,[]);
});
test('observations isolate roster mutations and stale assignments',()=>{
 const r=require('./players').rosterHistory(),add=(time,teamId)=>r.observe({time,players:[{id:'2',teamId}]})[0];
 const old=add(2,'1');add(3,'1');assert.equal(old.membership.lastSeen,2);
 assert.ok(add(1,'2').identityConflict);
});
test('malformed box score is not a played game',()=>{
 assert.equal(require('./stats').fromBox('x',true,{PTS:true,REB:-1,AST:1.5,FGM:9,FGA:2}).played,false);
});
test('duplicate teams and postponed games do not inflate schedule',()=>{
 const row={date:'2026-12-01',id:'1',teams:[{id:'a'},{id:'a'}]};
 assert.equal(require('./schedule').schedule([row,{...row,id:'2',status:'postponed'}],'UTC').get('a').observed,1);
});
test('tracking URL variants retain same-time translation',()=>{
 const a={published:'2026-01-01',url:'https://example.org/a'};
 const r=require('./news').dedupe([null,a,{...a,url:a.url+'?utm_source=x',titleHe:'א'}],()=>true,Date.parse(a.published));
 assert.equal(r.length,1);assert.equal(r[0].titleHe,'א');
});
test('all local records link to profiles and moves are newest first',()=>{
 const moves=league.moves().transactions;
 assert.ok(moves.length&&moves.every((m,i)=>!i||m.date<=moves[i-1].date));
 for(const p of league.directory().players)assert.equal(league.profile(p.id).team,p.team);
});
test('rollover encumbers the next year and allows equal ranks in different drafts',()=>{
 const heat=league.byCode('MIA').assets.filter(a=>a.round===1);
 const right=heat.find(a=>a.terms.protectedThroughNext);
 const next=heat.find(a=>a.draft_year===2028);
 assert.ok(next.terms.overlap&&!next.terms.certainFirst&&!next.terms.transferable);
 const [a,b]=right.terms.underlying_picks;
 assert.equal(outcome(right,{[a]:15}),a);
 assert.equal(outcome(right,{[a]:14,[b]:15}),b);
 assert.equal(outcome(right,{[a]:14,[b]:14}),'protected');
 assert.equal(outcome(right,{[a]:14}),null);
});
test('complementary claims resolve to opposite results at pick 55',()=>{
 const c=league.byCode('CHA').assets.find(a=>a.terms.conditions==='Own (if 31-55)');
 const b=league.byCode('BOS').assets.find(a=>a.terms.conditions==='CHA (protected 31-55)');
 const [key]=b.terms.underlying_picks;
 for(let i=1;i<=30;i++){
  assert.equal(outcome(c,{[key]:i}),i<=25?key:'protected');
  assert.equal(outcome(b,{[key]:i}),i<=25?'protected':key);
 }
});
test('invalid exception, dates and partial sheets cannot replace an edition',()=>{
 for(const mutate of [d=>d.exceptions.tpes[0].amount=-1,d=>d.transactions[0].date='2026-02-30',d=>Object.values(d.teams)[0].players[0].ng=[]]){
  const d=structuredClone(data);mutate(d);assert.throws(()=>require('./snapshot').validate(d));
 }
});
test('malformed seeding inputs do not award wins',()=>{
 const games=[{id:'1',type:2,completed:true,teams:[null,null]}];
 assert.equal(require('./playoffs').seed(games).rejected,1);
 assert.equal(require('./standings').table(games).rejected,1);
});
