'use strict';
const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const html=fs.readFileSync(require.resolve('./index.html'),'utf8');
function section(start,end){
 const a=html.indexOf(start),b=html.indexOf(end,a+start.length);
 assert.ok(a>=0&&b>a,'expected production section: '+start);
 return html.slice(a,b);
}
const esc=s=>String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/"/g,'&quot;');
function portalHarness(lang){
 const cc={innerHTML:''},calls=[];
 const context=vm.createContext({cc,lang,esc,bi:(he,en)=>lang==='he'?he:en,arenaStart:(title,route)=>calls.push([title,String(route)])});
 vm.runInContext(section('function portalGroups(gm){','function localFront(d){'),context);
 return {cc,calls,open:gm=>vm.runInContext('portal('+gm+')',context)};
}
test('management and statistics have meaningful categories and retain each existing action',()=>{
 for(const lang of ['he','en']){
  const h=portalHarness(lang);
  h.open(true);
  assert.deepEqual(h.calls[0],[lang==='he'?'מרכז הניהול':'GM Center','gm']);
  for(const attr of ['data-hub="clubs"','data-51="caps"','data-51="trade"','data-51="draft"','data-hub="rights"','data-hub="history"','data-hub="engines"'])
   assert.equal(h.cc.innerHTML.split(attr).length,2,'unique management action '+attr);
  assert.equal((h.cc.innerHTML.match(/class="portalSection"/g)||[]).length,3);
  assert.doesNotMatch(h.cc.innerHTML,/FRONT OFFICE|<small>0[1-9]<\/small>|>undefined</);
  assert.match(h.cc.innerHTML,/JJNBA/);
  h.open(false);
  assert.deepEqual(h.calls[1],[lang==='he'?'סטטיסטיקות':'Statistics','stats']);
  for(const attr of ['data-51="leaders"','data-arena-compare','data-arena-rank','data-arena-league','data-hub="impact"','data-hub="engines"','data-extra60="glossary"'])
   assert.equal(h.cc.innerHTML.split(attr).length,2,'unique statistics action '+attr);
  assert.equal((h.cc.innerHTML.match(/class="portalSection"/g)||[]).length,3);
  assert.doesNotMatch(h.cc.innerHTML,/>undefined</);
 }
});
test("home retains today's scores, source notices, injuries, favorites and both management and custom shortcuts",()=>{
 const context=vm.createContext({lang:'he',demo:false,newsKey:'news',standingKey:'standings',
  bi:(he)=>he,esc,lastUpdated:1,counts:()=>({out:7,q:3}),gameTime:()=> '19:00',
  feeds:new Map(),feed:key=>key==='news'?{stale:true}:null,newsItems:()=>[{id:'a'}],feature:()=>({html:'HEADLINE'}),
  matches:()=>[],dailyEdition:()=>'<header class="daily">DAILY</header>',ticker:()=>'<section>TICKER</section>',
  nightDesk:()=>'<div>NIGHT</div>',latest:()=>'<section>LATEST</section>',availability:()=>'<button data-card="injury">INJURY</button>',
  snapshot:()=>'<section>STANDINGS</section>',personal:()=>'<section><button data-tab="favorites">FAVORITES</button></section>',
  order:()=>['caps','live'],homeShortcutLabel:x=>x
 });
 const result=vm.runInContext(section('function homeHTML(){','async function loadHome(){')+';homeHTML()',context);
 for(const marker of ['DAILY','TICKER','NIGHT','HEADLINE','LATEST','INJURY','STANDINGS','FAVORITES','data-block="today"','data-block="explore"','data-block="quick"','data-hub="gm"','data-tab="injuries"','data-extra60="prefs"','data-51="caps"','data-arena5-live','<b>7</b>','<b>3</b>','כתבות שמורות'])
  assert.ok(result.includes(marker),'missing '+marker);
 assert.doesNotMatch(result,/playbook\.svg|class="quickLine"/);
 assert.ok(result.indexOf('TICKER')<result.indexOf('HEADLINE'),'scores before feature for default visual flow');
});
test('existing custom home settings and block/shortcut order remain effective',()=>{
 const entries={blockOrder:['explore','quick','today'],homeOrder:['news','caps']};
 const element=(dataset)=>({dataset,style:{},hidden:false});
 const today=element({block:'today'}),quick=element({block:'quick'}),explore=element({block:'explore'}),news=element({'51':'news'}),caps=element({'51':'caps'}),live=element({});
 live.hasAttribute=()=>true;
 const main={classList:{toggle(key,value){assert.equal(key,'customOrder');main.custom=value;}},append(el){el.parentNode=main;}};
 const side={append(el){el.parentNode=side;}};
 quick.parentNode=side;
 const front={querySelector(key){return {'aside':side,'.mainColumn':main,'.shortcuts':quick}[key];},querySelectorAll(key){return key==='[data-block]'?[today,quick,explore]:[news,caps,live];}};
 let stored='{"today":false,"quick":true,"caps":false}';
 const context=vm.createContext({lang:'he',$:id=>id==='front'?front:null,localStorage:{getItem:()=>stored},
  store:{get:(key,fallback)=>entries[key]||fallback},order:()=>entries.homeOrder,esc});
 vm.runInContext(section('const homeSections60=','const glossary60=')+section('function prefs60(){','// Keep dynamic inputs named')+';applyHome60()',context);
 assert.equal(today.hidden,true);assert.equal(quick.hidden,false);assert.equal(explore.hidden,false);
 assert.equal(quick.parentNode,main);assert.equal(main.custom,true);assert.equal(explore.style.order,1);assert.equal(quick.style.order,2);assert.equal(today.style.order,3);
 assert.equal(caps.hidden,true);assert.equal(news.hidden,false);assert.equal(news.style.order,1);assert.equal(caps.style.order,2);
 stored='{}';entries.blockOrder=['today','quick','explore'];
 vm.runInContext('applyHome60()',context);
 assert.equal(quick.parentNode,side);assert.equal(main.custom,false);assert.equal(quick.hidden,true);
});
