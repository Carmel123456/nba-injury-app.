'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {validDay,parseReport,combine,leaders,quiet,closeGame}=require('./sources');

test('season archive has a real calendar and rolling future window',()=>{
  const valid=x=>validDay(x,'2027-01-02');
  for(const x of ['2026-09-01','2026-12-31','2027-01-08'])assert.ok(valid(x));
  for(const x of ['2026-08-31','2026-11-31','2027-01-09','invalid',null,[]])assert.ok(!valid(x));
});
test('report carries team within a game, skips other dates and uncertain identities',()=>{
  const rows=parseReport('12/14/2026 07:00 (ET) AAA@BBB Team A Test, A Out\nDuo, B Out\nDuo, B Available\nTeam B NOT YET SUBMITTED\n12/15/2026 07:00 (ET) AAA@BBB Team A Test, A Available',['Team A','Team B'],'2026-12-14');
  assert.equal(rows.get('teama/atest'),'Out');
  assert.equal(rows.get('teama/bduo'),null);
});
test('merge preserves ESPN IDs and dates, removes duplicates and avoids cross-team matches',()=>{
  const line=id=>({athlete:{id,displayName:'A Tést'},status:'Day-To-Day',details:{returnDate:'2026-12-17'}});
  const raw={injuries:[{displayName:'Team A',injuries:[line('1'),line('1')]},{displayName:'Team B',injuries:[line('2')]}]};
  combine(raw,{rows:new Map([['teama/atest','Out']]),url:'report'});
  const a=raw.injuries[0].injuries;
  assert.equal(a.length,1);
  assert.equal(a[0].status,'Out');
  assert.equal(a[0].details.returnDate,'2026-12-17');
  assert.equal(raw.injuries[1].injuries[0].status,'Day-To-Day');
});
test('no report retains ESPN status',()=>{
  const item={athlete:{displayName:'A Test'},status:'Questionable'};
  combine({injuries:[{displayName:'Team',injuries:[item]}]},null);
  assert.equal(item.status,'Questionable');
});
test('leaders drop malformed entries, avoid total/per-game duplication',()=>{
  const row={athlete:{id:1,displayName:'Test'},value:20};
  const cat={name:'pointsPerGame',abbreviation:'PTS',leaders:[row,{}]};
  const r=leaders({leaders:{categories:[cat,{...cat,name:'points'}]}});
  assert.equal(r.categories.length,1);
  assert.equal(r.categories[0].players.length,1);
  assert.throws(()=>leaders({leaders:{categories:[]}}));
});
test('quiet hours are half open across midnight',()=>{
  const p={quiet:true,start:'23:00',end:'07:00'};
  assert.ok(quiet(p,'23:00')&&quiet(p,'04:30'));
  assert.ok(!quiet(p,'07:00')&&!quiet(null,'23:45'));
  assert.ok(quiet({...p,start:'01:00'},'04:30'));
});
test('close alerts require actual scores and a live fourth quarter or overtime',()=>{
  const c={status:{type:{state:'in'},period:4},competitors:['95','100'].map(score=>({score,team:{displayName:'Team'}}))};
  const g={competitions:[c]};
  assert.ok(closeGame(g));
  c.status.period=3;assert.ok(!closeGame(g));
  c.status.period=5;c.competitors[0].score=null;assert.ok(!closeGame(g));
  c.competitors[0].score='90';assert.ok(!closeGame(g));
});
test('browser scripts compile',()=>{
  const html=require('node:fs').readFileSync('index.html','utf8');
  const scripts=Array.from(html.matchAll(/<script>([\s\S]*?)<\/script>/g));
  assert.ok(scripts.length>=2);
  scripts.forEach(m=>new Function(m[1]));
});
test('cap sheets require matching team, dates and five seasons',()=>{
  const {sheet}=require('./caps');
  const fixture='<meta name="dateModified" content="2026-12-13"><h1>Team A 2026-27 Salary Cap Sheet</h1><table class="roster-table"><tr>'+
    ['Pos','Name','Age','2026-27','2027-28','2028-29','2029-30','2030-31'].map(y=>'<th>'+y+'</th>').join('')+
    '</tr><tr><td>G</td><td><a class="player-name">Test</a></td><td></td><td data-tag="PO">$1M</td><td>UFA / $9M</td><td></td><td></td><td></td></tr></table>';
  const now=new Date('2026-12-14');
  const {roster}=sheet(fixture,'Team A',now);
  assert.equal(roster[0].salaries[0].tag,'PO');
  assert.equal(roster[0].salaries[1].value,'UFA');
  assert.throws(()=>sheet(fixture,'Team B',now));
  assert.throws(()=>sheet(fixture,'Team A',new Date('2026-12-23')));
});
