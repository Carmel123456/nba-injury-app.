'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {reader,identity,sourceCache}=require('./data');
test('retry, coalesce, expire and bound reads',async t=>{
 let n=0,time=0;
 t.mock.method(global,'fetch',async()=>++n===1?new Response('',{status:503}):Response.json(n));
 const r=reader({limit:1,sleep:async()=>{},clock:()=>time});
 assert.deepEqual(await Promise.all([r.read('a','',2),r.read('a','',2)]),[2,2]);
 time=2;assert.equal(await r.read('a','',2),3);
 await r.read('b','',2);assert.equal(r.metrics().entries,1);
 assert.throws(()=>identity('p','t','a:b'));
 const c=sourceCache({ttl:1,stale:3,clock:()=>time});
 await c.get('a',()=>1);time=4;assert.equal((await c.get('a',()=>null)).state,'stale');
 time=6;await assert.rejects(c.get('a',()=>null));
});
