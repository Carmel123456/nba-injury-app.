const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(__dirname+'/index.html','utf8');
const source=html.slice(html.indexOf('// Addressable screens.'),html.indexOf('function order(){',html.indexOf('// Addressable screens.')));
function harness(hash=''){
 const events={},calls=[],entries=[],nodes=new Map();
 const location={pathname:'/',search:'',hash};
 let index=-1,context;
 function setUrl(url){location.hash=url.slice(url.indexOf('#'));}
 const browserHistory={
  get state(){return entries[index]?.state;},
  replaceState(state,_title,url){if(index<0)index=0;entries[index]={state,url};setUrl(url);},
  pushState(state,_title,url){entries.splice(index+1);entries.push({state,url});index++;setUrl(url);},
  back(){if(index>0){index--;setUrl(entries[index].url);events.popstate({state:entries[index].state});}},
  forward(){if(index<entries.length-1){index++;setUrl(entries[index].url);events.popstate({state:entries[index].state});}}
 };
 function dialog(id){return {id,open:false,scrollTop:0,handlers:{},addEventListener(k,fn){this.handlers[k]=fn;},querySelector(){return id==='drawer'?{}:null;},showModal(){this.open=true;},close(){this.open=false;}};}
 const cd=dialog('center-dialog'),drawer=dialog('drawer'),injury=dialog('injury-dialog');
 for(const node of [cd,drawer,injury])nodes.set(node.id,node);
 nodes.set('menu',{});nodes.set('search',{value:''});
 const base={
  location,history:[],window:{history:browserHistory,addEventListener:(name,fn)=>events[name]=fn},cd,
  $:id=>nodes.get(id),document:{querySelectorAll:()=>[cd,drawer,injury],addEventListener:()=>{}},
  TABS:['home','injuries','teams','games','settings'],TEAMS:{'Boston Celtics':[]},endYear:()=>2027,
  setTimeout,clearTimeout,scrollY:0,scrollTo:()=>{},tab:'home',filter:'all',injuryClub:'',query:'',selectedTeam:'',
  gameDate:'2026-12-17',calendarMode:'day',calendarMonth:'2026-12',calendarPage:0,teamFilter:'',courtState:'',
  showTab:page=>{context.tab=page;calls.push(['page',page]);},renderPanel:()=>{},loadGames:()=>{},renderFilters:()=>{},renderPlayers:()=>{}
 };
 for(const name of ['openBox','openProfile','arenaTeam','clubPage','arenaLeague','arenaChoose','impactView','openEngines','draftDesk','draftView','portal','globalSearch','arena5Screen','salaryCenter','extraScreen','screen51','openInjuryHistory'])base[name]=(...args)=>{calls.push([name,...args]);cd.showModal();};
 context=vm.createContext(base);
 const api=vm.runInContext(source+'\n;({initializeRoute,navigateEntry,restoreEntry,validRoute,entryFromURL,requestCloseRoute,openDrawer})',context);
 return {api,calls,location,browserHistory,cd,drawer,context};
}
test('nested game, player and club entries support back and forward',async()=>{
 const h=harness();
 h.api.initializeRoute();
 h.api.navigateEntry({page:'games',route:null});h.context.tab='games';
 h.api.navigateEntry({page:'games',route:['game','123']});
 h.api.navigateEntry({page:'games',route:['player','456']});
 h.api.navigateEntry({page:'games',route:['club','Boston Celtics']});
 assert.equal(h.location.hash,'#/games/club/Boston%20Celtics');
 h.browserHistory.back();assert.deepEqual(h.calls.at(-1),['openProfile','456']);
 h.browserHistory.back();assert.deepEqual(h.calls.at(-1),['openBox','123']);
 h.browserHistory.forward();assert.deepEqual(h.calls.at(-1),['openProfile','456']);
 h.browserHistory.forward();assert.deepEqual(h.calls.at(-1),['clubPage','Boston Celtics']);
});
test('direct game/player/team links restore after a new session',()=>{
 for(const [hash,expected] of [['#/games/game/123',['openBox','123']],['#/home/player/nba%3A123',['openProfile','nba:123']],['#/home/club/Boston%20Celtics',['clubPage','Boston Celtics']]]){
  const h=harness(hash);h.api.initializeRoute();assert.deepEqual(h.calls.at(-1),expected);assert.equal(h.browserHistory.state.hasParent,undefined);
 }
});
test('invalid routes are rejected and direct entry close returns to its page',()=>{
 const h=harness('#/games/game/123');h.api.initializeRoute();
 assert.equal(h.api.validRoute(['game','bad']),null);
 assert.equal(h.api.validRoute(['club','invalid']),null);
 assert.equal(h.api.validRoute(['analysis','bad','Boston Celtics']),null);
 h.api.requestCloseRoute(h.cd);
 assert.equal(h.location.hash,'#/games');assert.equal(h.browserHistory.state.route,null);
});
test('repeated route does not duplicate history entries',()=>{
 const h=harness();h.api.initializeRoute();
 h.api.navigateEntry({page:'home',route:['player','456']});
 h.api.navigateEntry({page:'home',route:['player','456']});
 h.browserHistory.back();assert.equal(h.location.hash,'#/home');
});

test('drawer navigation replaces menu entry and returns to original page',()=>{
 const h=harness();h.api.initializeRoute();
 h.api.navigateEntry({page:'games',route:null});h.context.tab='games';
 h.api.openDrawer();assert.equal(h.location.hash,'#/games/menu');
 h.api.navigateEntry({page:'games',route:['club','']});
 assert.equal(h.location.hash,'#/games/club/');
 h.browserHistory.back();assert.equal(h.location.hash,'#/games');
});
test('closing a nested player restores its parent game rather than the home page',()=>{
 const h=harness();h.api.initializeRoute();h.api.navigateEntry({page:'games',route:null});h.context.tab='games';
 h.api.navigateEntry({page:'games',route:['game','123']});
 h.api.navigateEntry({page:'games',route:['player','456']});
 h.api.requestCloseRoute(h.cd);assert.equal(h.location.hash,'#/games/game/123');
});
