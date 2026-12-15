'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {names,validate}=require('./snapshot');
const data=validate(require('../data/league.json'));
const {rights,outcome}=require('../draft-engine/reported');
const assets=rights(data);
test('licensed dataset has all franchises, stable distinct claims and no inferred transfer of a frozen or shared asset',()=>{
 assert.equal(new Set(assets.map(a=>a.holder_team)).size,30);
 assert.equal(new Set(assets.map(a=>a.id)).size,assets.length);
 assert.ok(assets.some(a=>a.terms.transferable));
 assert.ok(assets.filter(a=>a.terms.overlap||a.terms.frozen||a.kind!=='pick').every(a=>!a.terms.transferable));
 assert.throws(()=>validate({...data,draft:{}}));
});
test('simple swap and protection use actual underlying slots',()=>{
 const a=assets.find(a=>a.terms.conditions==='Favorable of Own/CLE');
 const [x,y]=a.terms.underlying_picks;
 assert.equal(outcome(a,{[x]:5,[y]:2}),y);
 assert.equal(outcome(a,{[x]:1}),null);
 const b=assets.find(a=>a.terms.conditions==='DAL (Top-2 Protected)');
 const [key]=b.terms.underlying_picks;
 assert.equal(outcome(b,{[key]:2}),'protected');assert.equal(outcome(b,{[key]:3}),key);
});
const {firstRoundReview,evaluate}=require('./trade');
test('consecutive gaps require complete records and a guaranteed rollover covers either year',()=>{
 const record=year=>({round:1,draft_year:year,id:String(year),terms:{certainFirst:true}});
 const pool=[2028,2030,2032].map(record);
 const moves=[{asset:'2028',from:'A',to:'B',round:'1',year:'2028'}];
 assert.equal(firstRoundReview(pool,[],'A',2027,true).state,'no_adjacent_gap');
 assert.equal(firstRoundReview(pool,moves,'A',2027,true).state,'risk');
 assert.equal(firstRoundReview(pool,moves,'A',2027).state,'unknown');
 pool.push({round:1,id:'r',terms:{guaranteedYears:[2027,2028]}},record(2029));
 assert.equal(firstRoundReview(pool,moves,'A',2027,true).state,'no_adjacent_gap');
});
test('trade screening checks dates, consent, hard caps and second apron',()=>{
 const sheet={exceptions:[],rules:{apron:223e6,first:209015000,second:221686000,tax:200428000,taxTotal:220e6,cap:164961000,hardCap:'2nd Apron',standard:15,room:0}};
 const d=evaluate({sheet,out:12e6,inc:12e6,leaving:[{salary:6e6,until:'2027-01-01'},{salary:6e6,veto:true}],incoming:[{salary:12e6}],asOf:'2026-12-01',year:2027});
 assert.deepEqual(d.blocked,['hardCap','aggregation','date']);assert.ok(d.review.includes('consent'));
});
const {repository}=require('./league');
test('salary, trade rights and multi-team history come from the same validated edition',()=>{
 const repo=repository(data);
 assert.equal(repo.projections().rows.length,30);
 assert.equal(repo.club('LA Clippers').code,'LAC');
 assert.equal(repo.byCode('BOS').roster.find(p=>p.name==='Jayson Tatum').salaries[3].tag,'PO');
 const trade=data.transactions.find(t=>t.type==='Trade');
 for(const name of [trade.team,trade.other_team])assert.ok(repo.club(name).transactions.some(t=>t.date===trade.date&&t.player===trade.player));
});
test('atomic refresh coalesces and retains the last edition on failure',async()=>{
 let n=0;
 const repo=repository(data,async()=>{n++;return {...data,teams:{}};});
 await Promise.all([repo.refresh(),repo.refresh()]);
 assert.equal(n,1);assert.equal(repo.ranked().refreshFailed,true);assert.equal(repo.projections().rows.length,30);
});
const {seed,playIn}=require('./playoffs');
test('conference seeding uses direct record before division leader and flags incomplete coverage',()=>{
 const game=(id,h,a)=>({id,type:2,completed:true,teams:[{side:'home',name:h,score:110},{side:'away',name:a,score:90}]});
 const s=seed([game('a',names[1],names[2]),game('b',names[2],names[8]),game('c',names[7],names[1])],true);
 assert.equal(s.full,false);
 const bos=s.standings.find(x=>x.code==='BOS');
 assert.equal(bos.seed,1);assert.deepEqual(bos.criteria,['headToHead']);assert.equal(bos.best,null);
});
test('play-in loser gets second chance and lower loser cannot advance',()=>{
 const s=['a','b','c','d'].map((code,i)=>({code,conference:'East',seed:7+i}));
 assert.deepEqual(playIn(s,'East',['b','c']).final,['a','c']);
 assert.equal(playIn(s,'East',['b','c','a']).eighth,'a');
 assert.throws(()=>playIn(s,'East',['b','c','d']));
});
test('payroll reconciliation rejects a bad dollar or a duplicated asset',()=>{
 const bad=structuredClone(data);
 bad.teams[names[0]].players[0].s26++;
 assert.throws(()=>validate(bad));
 const repeated=structuredClone(data);
 repeated.draft[names[0]].push(repeated.draft[names[0]][0]);
 assert.throws(()=>validate(repeated));
});
test('updating the dataset replaces every view together and backs off',async()=>{
 const copy=structuredClone(data);copy.observedAt='2026-12-15T12:00:00Z';
 const repo=repository(data,async()=>copy);
 assert.equal(await repo.refresh(),true);
 assert.equal(await repo.refresh(),false);
 for(const d of [repo.directory(),repo.byCode('BOS'),repo.projections(),repo.ranked()])assert.equal(d.observedAt,copy.observedAt);
});
test('overlap, untradeable placeholders, restrictions and fees never clear silently',()=>{
 assert.ok(assets.filter(a=>/fake/i.test(a.terms.reportedTransfer)).every(a=>!a.terms.transferable));
 const sheet=repository(data,undefined,()=>Date.parse(data.date)).byCode('BOS');
 const result=evaluate({sheet,out:100,inc:100,year:2027,asOf:data.date,leaving:[{salary:100,ntc:true,nonGuaranteed:true}],incoming:[{salary:100,poison:true,kicker:.1}]});
 assert.equal(result.state,'unknown');
 for(const code of ['bonus','consent','poison','guarantee'])assert.ok(result.review.includes(code));
});
test('unresolved three-way tie stays unseeded and duplicate results never inflate records',()=>{
 const games=[1,2,3].map((i,j)=>({id:String(i),completed:true,type:2,teams:[{side:'home',name:names[[1,2,19][j]],score:2},{side:'away',name:names[[1,2,19][(j+1)%3]],score:1}]}));
 const d=seed([...games,games[0]]);
 assert.equal(d.rejected,1);assert.equal(d.standings.reduce((n,c)=>n+c.wins,0),3);
 assert.ok(d.standings.filter(c=>c.wins===1).every(c=>c.seed===null));
});
test('validated disk cache survives a restart and corruption falls back to bundled data',async t=>{
 const fs=require('node:fs'),path=require('node:path'),dir=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'edition-'));
 t.after(()=>fs.rmSync(dir,{recursive:true,force:true}));
 const {cachedRepository}=require('./league');
 const prior={...data,observedAt:'2026-12-13T00:00:00Z'};
 const current={...data,observedAt:'2026-12-14T00:00:00Z'};
 const r=cachedRepository(dir,prior,async()=>current);
 assert.ok(await r.refresh());
 assert.equal(cachedRepository(dir,prior).status().observedAt,current.observedAt);
 fs.writeFileSync(path.join(dir,'league-cache.json'),'bad');
 assert.equal(cachedRepository(dir,prior).status().observedAt,prior.observedAt);
});
test('a Supabase transfer consumes the equivalent provider right even when IDs differ',()=>{
 const a={id:'jj:one',round:1,draft_year:2027,terms:{certainFirst:true,underlying_picks:['2027:1:BOS']}};
 const r=firstRoundReview([a],[{from:'BOS',to:'ATL',asset:'ledger-one',key:'2027:1:BOS',round:'1',year:'2027'}],'BOS',2027);
 assert.deepEqual(r.uncertain[0],[2027,2028]);
});
