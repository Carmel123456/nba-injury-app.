'use strict';
const test=require('node:test'), assert=require('node:assert/strict');
const {registry,allows,feeds}=require('./engines/source-policy');
test('T64: distinct immutable sources and purposes',()=>{
 assert.equal(new Set(registry.map(r=>r.id)).size,registry.length);
 for(const r of registry){
  assert.equal(new URL(r.url).protocol,'https:');
  assert.ok(Object.isFrozen(r)&&Object.isFrozen(r.uses)&&r.uses.length);
  assert.equal(new Set(r.uses).size,r.uses.length);
  if(r.mode==='attribution')assert.ok(r.license);
 }
});
test('T65: deny unregistered purposes, unknown sources and offline access',()=>{
 assert.equal(allows('unknown','rss',{}),false);
 for(const r of registry){
  assert.equal(allows(r.id,'other',{}),false);
  for(const use of r.uses){
   assert.equal(allows(r.id,use,{[r.gate]:'1',ARENA_OFFLINE:'1'}),false);
   if(!r.gate)continue;
   assert.equal(allows(r.id,use,{}),false);
   assert.equal(allows(r.id,use,{[r.gate]:' '}),false);
   assert.equal(allows(r.id,use,{[r.gate]:'1'}),true);
   if(r.mode==='restricted')assert.equal(allows(r.id,use,{[r.gate]:'true'}),false);
  }
 }
});
test('T65: RSS selection excludes everything offline',()=>{
 assert.deepEqual(feeds({}).map(([name])=>name),['Hoops Rumors','Marc Stein']);
 assert.deepEqual(feeds({ARENA_OFFLINE:'1'}),[]);
});
test('Hebrew names cover every bundled roster entry',()=>{
 const {names,clean}=require('./editorial/experience');
 const players=Object.values(require('./data/league.json').teams).flatMap(t=>t.players);
 assert.ok(players.length);
 for(const p of players)assert.match(names.get(clean(p.name)),/^[^a-z]*[א-ת][^a-z]*$/i,p.name);
});
