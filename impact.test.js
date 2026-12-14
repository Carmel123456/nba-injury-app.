'use strict';
const {sample,summarize}=require('./impact');
const test=require('node:test');
const assert=require('node:assert/strict');

function fixture(id,margin,minutes,dnp){
  const team={id:'13'};
  const header={id,season:{year:2027,type:2},competitions:[{status:{type:{completed:true}},competitors:[{team,score:String(100+margin)},{team:{id:'1'},score:'100'}]}]};
  const athlete={id:'11',displayName:'Test Player'};
  const athletes=[{athlete,didNotPlay:dnp,stats:minutes===null?[]:[minutes]}];
  return {header,boxscore:{players:[{team,statistics:[{labels:['MIN'],athletes}]}]}};
}
const parse=d=>sample(d,'13',d.header.id,2027);
test('exclude unfinished, playoff, wrong season, wrong game, tie and missing score',()=>{
  const d=fixture('1',5,'33',false);
  assert.equal(parse(d).margin,5);
  assert.equal(sample(d,'13','2',2027),undefined);
  assert.equal(sample(d,'13','1',2026),undefined);
  assert.equal(parse(fixture('2',0,'31',false)),undefined);
  d.header.season.type=3;assert.equal(parse(d),undefined);
  d.header.season.type=2;
  d.header.competitions[0].status.type.completed=false;assert.equal(parse(d),undefined);
  d.header.competitions[0].status.type.completed=true;
  d.header.competitions[0].competitors[0].score=null;assert.equal(parse(d),undefined);
});
test('missing or contradictory participation is unknown',()=>{
  for(const [minutes,dnp] of [[null,false],['0',false],['10',true],['14',undefined],['bad',false]])assert.equal(parse(fixture('1',5,minutes,dnp)),undefined);
  assert.equal(parse(fixture('1',5,null,true)).players[0].played,false);
});
test('separate samples, signed average margins, duplicate games and minimum sizes',()=>{
  const games=[10,-6,2,-9,-3,6].map((m,i)=>parse(fixture(String(i),m,i<3?'30':null,i>=3)));
  assert.deepEqual(summarize([...games.slice(0,5),games[4],undefined]).players,[]);
  const report=summarize([...games,games[0]]);
  assert.equal(report.games,6);
  assert.deepEqual(report.players[0].with,{n:3,winRate:67,margin:2});
  assert.deepEqual(report.players[0].without,{n:3,winRate:33,margin:-2});
  games[0].players.push(games[0].players[0]);
  assert.equal(summarize(games).players.length,0);
});
