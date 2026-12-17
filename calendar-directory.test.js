'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const slice=(start,end)=>{const a=html.indexOf(start),b=html.indexOf(end,a);assert.ok(a>=0&&b>a);return html.slice(a,b)};
const bi=(he,en)=>he;
const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('"','&quot;');
const games=[
 {id:'101',local:'2026-12-17',date:'2026-12-17T00:00:00Z',teams:[{name:'Boston Celtics',side:'home'},{name:'LA Clippers',side:'away'}],state:'pre'},
 {id:'102',local:'2026-12-17',date:'2026-12-17T01:00:00Z',teams:[{name:'Boston Celtics',side:'home'},{name:'LA Clippers',side:'away'}],state:'pre'},
 {id:'103',local:'2026-12-18',date:'2026-12-18T00:00:00Z',teams:[{name:'Boston Celtics',side:'home'},{name:'LA Clippers',side:'away'}],state:'pre',tbd:true}
];
function harness(mode='month'){
 const formats=new Map();
 const context=vm.createContext({bi,esc,lang:'he',demo:false,endYear:()=>2027,calendarRows:()=>games,calendarPage:0,calendarMode:mode,calendarMonth:'2026-12',gameDate:'2026-12-17',gameDay:()=> '2026-12-17',gamePending:new Set(),calendarBusy:false,gameErrors:new Set(),calendarErrors:new Set(),calendarParts:new Map(),t:k=>({games:'משחקים',today:'היום',refresh:'רענן'}[k]||k),courtState:'',teamFilter:'',clubOptions:()=>'',Matchday:{week:()=>'<div class="courtWeek">week</div>'},skeleton:()=>'',courtStamp:()=>'',gameTimes:new Map(),gw:k=>k,gameFormat:(k,opts)=>formats.get(k)||formats.set(k,new Intl.DateTimeFormat('he-IL',opts)).get(k),players:[],STATUS:[],bucket:()=>'',canonicalTeam:n=>n,gameStatus:()=> 'טרם התחיל',gameTime:()=> '02:00',gameFavorites:[],teamLogo:()=>'',teamName:n=>n,gameOpen:new Set(),lastUpdated:1});
 const api=vm.runInContext(slice('function calendarGroups(rows){',"document.addEventListener('click',e=>{\n  const day=e.target.closest('[data-court-day]')")+'\n;({gamesHTML,calendarGroups})',context);
 return {...api,context};
}
test('calendar groups dates once with localized headings, preserves game actions, labels unknown time',()=>{
 const {gamesHTML}=harness(),out=gamesHTML();
 assert.equal((out.match(/class="scheduleDayTitle"/g)||[]).length,2);
 assert.equal((out.match(/class="game-card"/g)||[]).length,3);
 assert.equal((out.match(/data-boxscore=/g)||[]).length,3);
 assert.ok(out.includes('דצמבר'));
 assert.ok(out.includes('שעה טרם נקבעה'));
 assert.ok(!out.includes('Asia/Jerusalem'));
 assert.ok(!out.includes('id="archiveDay"'));
 assert.ok(out.includes('id="archiveMonth"'));
});
test('daily range shows date picker and avoids repeating date headings',()=>{
 const out=harness('day').gamesHTML();
 assert.ok(out.includes('id="archiveDay"'));
 assert.ok(out.includes('data-calendar-mode="day" aria-pressed="true"'));
 assert.ok(!out.includes('class="scheduleDayTitle"'));
 assert.ok(!out.includes('id="archiveMonth"'));
});
test('player directory filters by canonical team, excludes invalid IDs, sorts and keeps local contract IDs distinct',()=>{
 const context=vm.createContext({canonicalTeam:n=>n==='Los Angeles Clippers'?'LA Clippers':n,playerMatch:(p,q)=>p.name.toLowerCase().includes(q.toLowerCase()),translatedName:n=>n,lang:'en'});
 const rows=vm.runInContext(slice('function playerDirectoryRows(data,q,team){','function searchResults51(q){')+'\n;playerDirectoryRows',context);
 const data={players:[{id:'3',name:'Zoe',team:'LA Clippers'},{id:'nba:1',name:'Ava',team:'Los Angeles Clippers'},{id:'2',name:'Abe',team:'Boston Celtics'},{id:'oops',name:'Adam',team:'LA Clippers'}]};
 assert.deepEqual(Array.from(rows(data,'','LA Clippers'),x=>x.id),['nba:1','3']);
 assert.deepEqual(Array.from(rows(data,'zo',''),x=>x.id),['3']);
});
test('homepage exact news duplicates and tracking variants collapse without merging distinct stories or unknown publishers',()=>{
 const c=vm.createContext({URL,newsTitle:a=>a.originalTitle});
 const unique=vm.runInContext(slice('function uniqueNews(rows){','const newsItems=')+'\n;uniqueNews',c);
 const base='https://www.espn.com/nba/story/_/id/';
 const data=[{url:base+'111/a',source:'ESPN',originalTitle:'Stevens update'},
 {url:base+'111/b?utm_source=x',source:'ESPN',originalTitle:'First story duplicate'},
 {url:base+'222/c',source:'ESPN',originalTitle:'Stevens update'},
 {url:base+'333/d',source:'ESPN',originalTitle:'Stevens update: status changed'},
 {url:'https://example.invalid/a',originalTitle:'Unverified publisher'}];
 assert.deepEqual(Array.from(unique(data),a=>a.url),[data[0].url,data[3].url]);
});
