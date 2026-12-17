'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {rateLimit}=require('./rate-limit');

function invoke(middleware,ip){
 let next=false,status=200,headers={},body;
 const res={
  set:(key,value)=>{headers[key]=value;return res;},
  status:value=>{status=value;return res;},
  json:value=>{body=value;return res;}
 };
 middleware({ip},res,()=>{next=true;});
 return {next,status,headers,body};
}

test('rate limit is isolated by client and resets after its fixed window',()=>{
 let time=1000;
 const middleware=rateLimit({limit:2,windowMs:60000,now:()=>time});
 assert.equal(invoke(middleware,'client-a').next,true);
 assert.equal(invoke(middleware,'client-a').next,true);
 const limited=invoke(middleware,'client-a');
 assert.equal(limited.status,429);
 assert.equal(limited.headers['Retry-After'],'60');
 assert.deepEqual(limited.body,{error:'Too many requests'});
 assert.equal(invoke(middleware,'client-b').next,true);
 time+=60000;
 assert.equal(invoke(middleware,'client-a').next,true);
});

test('rate limiter rejects invalid limits and sends excess new clients to a shared bucket',()=>{
 assert.throws(()=>rateLimit({limit:0,windowMs:1000}),TypeError);
 assert.throws(()=>rateLimit({limit:1,windowMs:1000,maxEntries:0}),TypeError);
 let time=1000;
 const middleware=rateLimit({limit:1,windowMs:60000,maxEntries:2,now:()=>time});
 invoke(middleware,'a');
 invoke(middleware,'b');
 assert.equal(invoke(middleware,'c').next,true);
 assert.equal(invoke(middleware,'d').status,429);
 assert.equal(invoke(middleware,'a').status,429);
 time+=60000;
 assert.equal(invoke(middleware,'a').next,true);
});
