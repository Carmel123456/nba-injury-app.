'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {clean,names,index,recent,performers,segment,words}=require('./editorial/experience');
const {form}=require('./editorial/court-model');

test('shared Hebrew spelling survives diacritics and punctuation without guessing unknown players',()=>{
 assert.equal(names.get(clean('Luka Dončić')),'לוקה דונצ׳יץ׳');
 assert.equal(names.get(clean('Nikola Jokić')),'ניקולה יוקיץ׳');
 assert.equal(names.get(clean('De\'Aaron Fox')),'דיארון פוקס');
 assert.equal(names.get(clean('Unknown Player')),undefined);
 assert.equal(new Set(words.map(x=>x[0])).size,words.length);
});
test('search favors exact matches and accepts one edit in a surname',()=>{
 const score=index(['Stephen Curry','סטף קרי']);
 for(const q of ['CURRY','קרי','סטף קרי'])assert.equal(score(clean(q)),4);
 for(const q of ['curyr','curri','cury','curryy'])assert.equal(score(q),1);
 for(const q of ['קרא','curry12','abde','12'])assert.equal(score(q),0);
});
test('recent queries stored locally are deduplicated, bounded and recover from malformed data',()=>{
 assert.deepEqual(recent(['LUKA','דני'],'luka'),['luka','דני']);
 assert.equal(recent(['a','b','c','d','e','f'],'g').length,5);
 assert.deepEqual(recent({bad:true},' '),[]);
 assert.deepEqual(recent([{},null,'a'.repeat(70)],'קרי'),['קרי']);
});
test('night scorers omit DNP and missing points, preserve zero and deduplicate',()=>{
 const row=(id,PTS,didNotPlay=false)=>({athlete:{id,displayName:'Test'},stats:{PTS},didNotPlay});
 const rows=[null,row(1,'0'),row(2,null),row(3,19),row(3,19),row(4,22,true),row(5,'')];
 assert.deepEqual(performers({players:[{groups:[{players:rows}]}]}).map(r=>r.points),[19,0]);
 assert.deepEqual(performers({players:{}}),[]);
});
test('recent change uses non-overlapping periods with complete samples only',()=>{
 const rows=Array.from({length:20},(_,i)=>({values:{PTS:String(20-i)}}));
 assert.deepEqual(segment(rows,'PTS',5),{current:18,delta:5});
 assert.deepEqual(segment(rows,'PTS',10),{current:15.5,delta:10});
 rows[5].values.PTS='';
 assert.deepEqual(segment(rows,'PTS',5),{current:18,delta:null});
 assert.deepEqual(segment(rows,'PTS',10),{current:null,delta:null});
 assert.equal(segment(rows.slice(0,2),'PTS',5).current,null);
});
test('club chart retains season results without expanding recent list or counting incomplete games',()=>{
 const rows=Array.from({length:9},(_,i)=>({id:String(i+1),date:'2025-12-0'+(i+1),completed:i!==8,teams:[{id:'1',score:102},{id:'2',score:100}]}));
 const f=form([...rows,rows[0]],'1',Date.now());
 assert.equal(f.results.length,8);assert.equal(f.recent.length,5);assert.equal(f.margin,2);
});
test('installed shortcuts map to existing routes without external origins',()=>{
 const d=JSON.parse(require('node:fs').readFileSync('manifest.webmanifest'));
 assert.deepEqual(d.shortcuts.map(s=>s.url),['/?view=games','/?view=injuries','/?view=news']);
});
