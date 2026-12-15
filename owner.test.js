'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {ranking}=require('./caps');
const {normalize,season}=require('./season');

test('ranking deduplicates, sorts dollar values, rejects stale or wrong season',()=>{
  const row=(name,value)=>`<tr><td></td><td><span class="player-name">${name}</span></td><td>Los Angeles Clippers</td><td>$${value}</td><td>2.5%</td></tr>`;
  const html='<meta name="dateModified" content="2026-12-13"><table><tr><th>2026-27 Salary</th></tr>'+row('A','954')+row('B','1,205')+row('B','1,205')+'</table>';
  const now=new Date('2026-12-14');
  const result=ranking(html,now);
  assert.deepEqual(result.players.map(p=>p.salary),[1205,954]);
  assert.equal(result.players[0].team,'LA Clippers');
  assert.equal(result.players[0].pct,2.5);
  assert.throws(()=>ranking(html,new Date('2026-12-21')));
  assert.throws(()=>ranking(html.replace('2026-27','2025-26'),now));
});
const event={id:'99',seasonType:{type:2},competitions:[{competitors:[]}]};
test('unknown tipoff is preserved and other phases are excluded',()=>{
  assert.equal(normalize(event,2).tbd,true);
  assert.equal(normalize(event,3),null);
});
test('schedule coalesces concurrent loads, limits fanout and flags gaps',async t=>{
  let active=0,peak=0,count=0;
  t.mock.method(global,'fetch',async url=>{
    const id=Number(url.split('/')[1]);
    peak=Math.max(++active,peak);
    count++;
    await new Promise(resolve=>setImmediate(resolve));
    active--;
    return Response.json({team:{id},requestedSeason:{year:2027,type:2},events:[event]},{status:id===4?503:200});
  });
  const [a,b]=await Promise.all([season(2027,2,''),season(2027,2,'')]);
  assert.equal(a,b);
  assert.equal(peak,3);
  assert.equal(count,30);
  assert.equal(a.games.length,1);
  assert.deepEqual(a.missing,[4]);
});
