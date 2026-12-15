'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validateAsset,inventory,assessTransfers}=require('./ledger');
const pick={id:'fixture-a',draft_year:2027,round:1,kind:'pick',original_team:'DEN',holder_team:'OKC',source_url:'https://example.com/fixture',source_date:'2026-12-01',verified_at:'2026-12-02T00:00:00Z',status:'verified',terms:{underlying_picks:['2027:1:DEN'],transferable:true}};
test('verified fixture is listed only for holder',()=>{assert.equal(inventory([pick],'OKC').length,1);assert.equal(inventory([pick],'DEN').length,0)});
test('pending and duplicate records are excluded',()=>{assert.equal(inventory([{...pick,status:'pending'}],'OKC').length,0);assert.equal(inventory([pick,pick],'OKC').length,0)});
test('invalid underlying identity rejected',()=>assert.equal(validateAsset({...pick,terms:{underlying_picks:['2028:1:DEN']}}),false));
test('overlapping swap and pick cannot be transferred together',()=>{const swap={...pick,id:'fixture-b',kind:'swap',terms:{underlying_picks:['2027:1:DEN','2027:1:OKC'],conditions:'Synthetic test only'}};assert.equal(assessTransfers([pick,swap],[{id:pick.id,from:'OKC',to:'BOS'},{id:swap.id,from:'OKC',to:'BOS'}]).status,'rejected')});
test('first round transfer never claims full legality',()=>assert.equal(assessTransfers([pick],[{id:pick.id,from:'OKC',to:'BOS'}]).fullCbaValidated,false));
test('swap rank and rollover boundary require evidence',()=>{
 const {resolveRight}=require('./ledger');
 const [a,b,c]=['2027:1:DEN','2027:1:BOS','2028:1:DEN'];
 const swap={...pick,kind:'swap',terms:{conditions:'test',underlying_picks:[a,b],priority:1}};
 assert.equal(resolveRight(swap,{[a]:3}).status,'review_required');
 assert.equal(resolveRight(swap,{[a]:3,[b]:1}).key,b);
 const asset={...pick,kind:'conditional',terms:{conditions:'test',underlying_picks:[a,c],primary:a,rollover:c,protectTop:5}};
 assert.equal(resolveRight(asset,{[a]:5}).key,c);
 assert.equal(resolveRight(asset,{[a]:6}).key,a);
});
test('reject future verification and credentialed links',()=>{
 assert.equal(validateAsset({...pick,verified_at:'2100-12-01'}),false);
 assert.equal(validateAsset({...pick,source_url:'https://test@example.com'}),false);
});
