'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const CourtModel=require('./editorial/court-model');
const viewSource=fs.readFileSync(__dirname+'/editorial/court-view.js','utf8');
const createMatchday=vm.runInNewContext(viewSource+'\ncreateMatchday',{CourtModel,document:{addEventListener(){}}});
const esc=v=>String(v??'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function fixture(overrides={}){
 const knownPlayers={'1':{name:'Player A',team:'Test club'},'2':{name:'Player B',team:'Test club'}};
 const ctx={lang:'he',bi:(he,en)=>he,esc,t:x=>x,statLabel:x=>x,
  centerTable:()=>'<table></table>',teamName:x=>x,teamLogo:()=>'',canonicalTeam:x=>x,
  translatedName:x=>x,remember(){},clubLink:()=>'',playerLink:()=>'',star:id=>'<button aria-pressed="false" data-star="'+id+'">☆</button>',
  portrait:id=>'<img alt="" data-avatar="/api/portrait/'+id+'">',gameTime:()=>'',courtStamp:()=>'',knownPlayers,
  favorites:[],players:[],experience:{teamEdition:()=>''},...overrides};
 return createMatchday(ctx);
}
test('profile prioritizes current season and retains real zero, missing dash and escaped provider values',()=>{
 const matchday=fixture();
 const html=matchday.profile('1',{name:'<test>'},{statistics:{splits:[
  {displayName:'Career',values:{PTS:'20.5'}},
  {displayName:'Regular Season',values:{PTS:0,REB:null,AST:'8.4','FG%':'48.9',GP:'7',OTHER:'<unsafe>'}}
 ]}});
 assert.match(html,/profileHero/);
 assert.match(html,/&lt;test&gt;/);
 assert.ok(html.indexOf('עונה סדירה')<html.indexOf('קריירה'));
 assert.match(html,/<dt>PTS<\/dt><dd><bdi dir="ltr">0<\/bdi>/);
 assert.match(html,/<dt>REB<\/dt><dd><bdi dir="ltr">—<\/bdi>/);
 assert.match(html,/<dt>FG%<\/dt><dd><bdi dir="ltr">48\.9<\/bdi>/);
 assert.match(html,/&lt;unsafe&gt;/);
 assert.doesNotMatch(html,/<unsafe>/);
});
test('legacy provider array stats still render, absent profile does not invent values',()=>{
 const matchday=fixture();
 const html=matchday.profile('1',{name:'Player A'},{statistics:{labels:['PTS','REB','MIN'],splits:[{displayName:'Regular Season',stats:['24.1','',null]}]}});
 assert.match(html,/<dt>PTS<\/dt><dd><bdi dir="ltr">24\.1<\/bdi>/);
 assert.match(html,/<dt>REB<\/dt><dd><bdi dir="ltr">—<\/bdi>/);
 assert.match(html,/<dt>MIN<\/dt><dd><bdi dir="ltr">—<\/bdi>/);
 assert.match(matchday.profile('1',null,{}),/אין נתונים זמינים/);
});
test('team roster uses profile and favorite controls with correct power forward label; keeps deduplication',()=>{
 const matchday=fixture();
 const row={id:'1',displayName:'Player A',position:'PF',jersey:0};
 const html=matchday.team({id:'30',name:'Test club',roster:[row,row],games:[],stats:[],season:2027});
 assert.match(html,/courtRosterGrid/);
 assert.equal((html.match(/data-profile="1"/g)||[]).length,1);
 assert.equal((html.match(/data-star="1"/g)||[]).length,1);
 assert.match(html,/#0 · פאוור פורוורד/);
 assert.doesNotMatch(html,/עבירות/);
 assert.doesNotMatch(html,/<table/);
 const profile=matchday.profile('1',row,{statistics:{splits:[]}});
 assert.match(profile,/פאוור פורוורד/);
 assert.match(profile,/data-arena-team="30"/);
});
test('leader metric cards rank by raw precision, show rounded published values and share ties',()=>{
 const matchday=fixture();
 const html=matchday.leaders({season:'2026–27',categories:[{name:'נקודות',key:'PTS',players:[
  {id:'1',name:'Player A',raw:30.01,value:'30.0'},
  {id:'2',name:'Player B',raw:30.04,value:'30.0'},
  {id:'3',name:'Player C',raw:30.04,value:'30.0'},
  {id:'4',name:'Unknown',value:'—'}
 ]}]});
 assert.match(html,/leaderMetricGrid/);
 assert.match(html,/דירוג בתוך התוצאות המוצגות/);
 assert.ok(html.indexOf('data-profile="2"')<html.indexOf('data-profile="1"'));
 assert.equal((html.match(/aria-label="מקום">1<\/span>/g)||[]).length,2);
 assert.equal((html.match(/aria-label="מקום">3<\/span>/g)||[]).length,1);
 assert.doesNotMatch(html,/Unknown/);
 assert.doesNotMatch(html,/30\.04/);
});
test('comparison preserves original values and does not fabricate ranking or bars when missing',async()=>{
 const run={disabled:false,dataset:{ids:'1,2'}};
 const select={value:'PTS'};
 const body={innerHTML:''};
 const result={isConnected:true,innerHTML:'',textContent:'',querySelector:q=>q==='.statRankBody'?body:null};
 const cc={querySelector:()=>run};
 const matchday=fixture({cc,$:id=>id==='arena-result'?result:id==='arena-sort'?select:null,
   arenaGet:async path=>({statistics:{splits:[{displayName:'Regular Season',values:path.endsWith('/1')?{PTS:'0.0',REB:'7.2'}:{PTS:null,REB:'6.1'}}]}})});
 await matchday.compare();
 assert.match(result.innerHTML,/arena-sort/);
 assert.match(body.innerHTML,/<bdi>0\.0<\/bdi>/);
 assert.match(body.innerHTML,/לא זמין/);
 assert.equal((body.innerHTML.match(/statRankTrack/g)||[]).length,1);
 assert.match(body.innerHTML,/aria-label="מקום">—<\/span>/);
 assert.equal(run.disabled,false);
 select.value='REB';select.onchange();
 assert.match(body.innerHTML,/<bdi>7\.2<\/bdi>/);
 assert.match(body.innerHTML,/<bdi>6\.1<\/bdi>/);
});
test('comparison abandons a response when the selection changes',async()=>{
 const run={disabled:false,dataset:{ids:'1,2'}};
 const result={isConnected:true,innerHTML:'',textContent:'',querySelector:()=>null};
 const deferred=[];
 const matchday=fixture({cc:{querySelector:()=>run},$:id=>id==='arena-result'?result:null,
  arenaGet:()=>new Promise(resolve=>deferred.push(resolve))});
 const pending=matchday.compare();
 run.dataset.ids='1,3';run.disabled=false;result.innerHTML='new selection';
 deferred.forEach(resolve=>resolve({statistics:{splits:[{displayName:'Regular Season',values:{PTS:99}}]}}));
 await pending;
 assert.equal(result.innerHTML,'new selection');
 assert.equal(run.disabled,false);
});
test('game log has compact cards linked to games, with missing stats not plotted as zeros',()=>{
 const trend={innerHTML:'',scrollWidth:90},select={value:'PTS'},split={innerHTML:''};
 const body={innerHTML:'',querySelector:q=>q==='#trendMetric'?select:q==='.trend'?trend:split};
 const matchday=fixture({experience:{splitForm:()=>''}});
 matchday.log(body,{events:{11:{gameDate:'2026-12-01',opponentCode:'BOS'},12:{gameDate:'2026-12-02'}},statistics:[
  {labels:['PTS','REB','AST','MIN','STL'],events:[{eventId:11,stats:[0,'4',null,'12','3']},{eventId:12,stats:[null,'9','2','30','1']}]}
 ]},0,false);
 assert.match(body.innerHTML,/profileGameLog/);
 assert.match(body.innerHTML,/data-boxscore="11"/);
 assert.match(body.innerHTML,/data-boxscore="12"/);
 assert.match(body.innerHTML,/<dt>PTS<\/dt><dd><bdi dir="ltr">0<\/bdi>/);
 assert.match(body.innerHTML,/<dt>STL<\/dt><dd><bdi dir="ltr">3<\/bdi>/);
 assert.doesNotMatch(body.innerHTML,/<table/);
 assert.equal((trend.innerHTML.match(/<i aria-hidden/g)||[]).length,1);
 assert.equal(trend.scrollLeft,90);
});
