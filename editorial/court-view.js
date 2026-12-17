'use strict';
// Views for the existing game dialog. All external labels are escaped at the boundary.
function createMatchday(ctx){
 const {$,bi,esc,t,statLabel,centerTable,gameTime,teamName,teamLogo,canonicalTeam,translatedName,remember,clubLink,playerLink,star,portrait,courtStamp,arenaGet,roster,playerMatch,renderCenterGame,playerKey,cc,cd,knownPlayers}=ctx;
 const {list,num,score,reconcile,timeline,form,logRows,mean,ranked}=CourtModel;
 const code=t=>t?.abbreviation||t?.shortDisplayName||'—';
 const name=t=>teamName(canonicalTeam(t?.displayName||t?.name||''))||code(t);
 const note=s=>'<p class="courtNote">'+esc(s)+'</p>';
 const date=value=>value!=null&&Number.isFinite(new Date(value).getTime())?new Date(value).toLocaleDateString(ctx.lang==='he'?'he-IL':'en-GB',{timeZone:'Asia/Jerusalem',day:'numeric',month:'short',year:'numeric'}):'—';
 const period=n=>n>4?'OT'+(n-4):'Q'+n;
 const lookup=d=>list(d.header?.competitions?.[0]?.competitors);
 const bySide=(d,side)=>lookup(d).find(t=>t.homeAway===side);
 function options(id,label,items,value){
  return '<label>'+esc(label)+'<select id="'+id+'">'+items.map(([key,text])=>'<option value="'+esc(key)+'" '+(String(key)===String(value)?'selected':'')+'>'+esc(text)+'</option>').join('')+'</select></label>';
 }
 function metrics(entries){
  return '<dl class="courtNumbers">'+entries.map(([label,value])=>'<div><dt>'+esc(label)+'</dt><dd><bdi dir="ltr">'+esc(value??'—')+'</bdi></dd></div>').join('')+'</dl>';
 }
 function board(d){
  const comp=d.header?.competitions?.[0];
  if(!comp)return note(bi('אין לוח תוצאות מהמקור','Scoreboard unavailable'));
  const status=comp.status||{},kind=status.type||{};
  const live=kind.state==='in',final=kind.completed===true;
  const when=d.header.timeValid===false||comp.timeValid===false?bi('השעה טרם נקבעה','Time TBD'):gameTime(comp.date);
  const clock=live?[status.period?period(status.period):'',status.displayClock||kind.shortDetail||''].filter(Boolean).join(' · '):'';
  const label=final?bi('סיום','Final'):live?bi('שידור נתונים חי','Live'):kind.state==='pre'?bi('לקראת המשחק','Preview'):bi('מצב לא זמין','Unknown');
  const teams=[bySide(d,'away'),bySide(d,'home')];
  const card=(c,i)=>!c?'<span>—</span>':'<button class="courtSide" data-arena-team="'+esc(c.team?.id||'')+'">'+teamLogo(canonicalTeam(c.team?.displayName||''))+
    '<span>'+esc(name(c.team))+'</span><bdi>'+(live||final?score(c.score)??'—':'—')+'</bdi><small>'+bi(i?'בית':'חוץ',i?'Home':'Away')+'</small></button>';
  const count=Math.min(16,Math.max(...teams.map(c=>c?.linescores?.length||0)));
  const splits=count?centerTable([bi('קבוצה','Club'),...Array.from({length:count},(_,i)=>period(i+1)),bi('סה״כ','Total')],teams.filter(Boolean).map(c=>[esc(code(c.team)),...Array.from({length:count},(_,i)=>score(c.linescores?.[i]?.displayValue??c.linescores?.[i]?.value)??'—'),score(c.score)??'—'])):'';
  const venue=d.gameInfo?.venue?.fullName;
  const stamp=d.updatedAt?date(d.updatedAt)+' '+gameTime(d.updatedAt):'—';
  return '<section class="courtBoard"><div class="scorePair" dir="ltr">'+card(teams[0],0)+'<div><strong class="'+(live?'courtLive':'')+'">'+esc(/POSTPONED|DELAYED|CANCEL|SUSPEND/.test(kind.name)?kind.shortDetail||kind.name:label)+'</strong><bdi>'+esc(clock||when)+'</bdi><small>'+esc(date(comp.date))+'</small></div>'+card(teams[1],1)+'</div>'+splits+'</section>'+
    note([venue,'ESPN',bi('עדכון','Updated')+' '+stamp,bi('שעון ישראל','Israel time')].filter(Boolean).join(' · '));
 }
 const reset=()=>({team:'',athlete:'',period:'',value:'',playPeriod:'',scoring:false});
 let filters=reset();
 function resetGame(){filters=reset();}
 function shotView(d){
  const {attempts:all,excluded,mismatch}=reconcile(d.plays,d.players);
  if(!all.length)return note(bi('אין ניסיונות שדה מזוהים במהלך המשחק.','No field goal attempts in the supplied plays.'));
  const people=new Map();
  for(const g of list(d.players))for(const b of list(g.groups))for(const p of list(b.players)){
   if(p.athlete?.id)people.set(String(p.athlete.id),p.athlete.displayName);
  }
  const teamRows=all.filter(s=>!filters.team||s.team===filters.team);
  const subset=teamRows.filter(s=>(!filters.athlete||s.player===filters.athlete)&&(!filters.period||String(s.period)===filters.period)&&(!filters.value||String(s.value)===filters.value));
  const mapped=subset.filter(s=>s.mapped);
  const made=subset.filter(s=>s.made);
  const pct=subset.length?(100*made.length/subset.length).toFixed(1)+'%':'—';
  const ids=[...new Set(teamRows.map(s=>s.player).filter(k=>people.has(k)))];
  const controls=options('shotTeam',bi('קבוצה','Team'),[['',bi('שתיהן','Both')],...lookup(d).map(c=>[c.team?.id,name(c.team)])],filters.team)+
   options('arena-shot-filter',bi('שחקן','Player'),[['',bi('כל השחקנים','All players')],...ids.map(k=>[k,translatedName(people.get(k),k)])],filters.athlete)+
   options('shotPeriod',bi('רבע','Period'),[['',bi('הכול','All')],...periods(all.map(x=>x.period))],filters.period)+
   options('shotValue',bi('סוג זריקה','Attempt'),[['',bi('כל הזריקות','All shots')],[2,bi('לשתיים','Two')],[3,bi('לשלוש','Three')]],filters.value);
  // ESPN supplies feet from the basket, with the rim at (25,0). Do not clamp heaves onto half court.
  const height=Math.max(47,...mapped.map(s=>s.y+6.25));
  const marks=mapped.map(s=>{
   const x=s.x,y=s.y+5.25;
   const title=[people.get(s.player),period(s.period),s.clock,s.made?bi('קליעה','Made'):bi('החטאה','Missed')].filter(Boolean).join(' · ');
   return '<g transform="translate('+x+' '+y+')"><title>'+esc(title)+'</title>'+(s.made?'<circle r=".52" fill="#60e8ba" stroke="#062425" stroke-width=".12"/>':'<path d="M-.44 -.44L.44 .44M-.44 .44L.44 -.44" stroke="#ff916f" stroke-width=".27"/>')+'</g>';
  }).join('');
  return '<div class="courtFilters">'+controls+'</div>'+metrics([[bi('מהשדה','Field goals'),made.length+' / '+subset.length],['FG%',pct],[bi('נקודות שדה','Field points'),made.reduce((n,s)=>n+s.value,0)],[bi('מיקומים זמינים','Located'),mapped.length+' / '+subset.length]])+
   (mapped.length?'<figure class="shotMap"><svg role="img" aria-label="'+bi('מיקום קליעות והחטאות','Made and missed attempts')+'" viewBox="-1 -1 52 '+(height+2)+'"><rect x="0" width="50" height="'+height+'" rx=".4" fill="#13253b" stroke="#94acc7" stroke-width=".2"/><g fill="none" stroke="#96adc6" stroke-width=".18"><path fill="#213d57" d="M17 0H33V19H17Z"/><circle cx="25" cy="19" r="6"/><path d="M3 0V14.2 A23.75 23.75 0 0 0 47 14.2 V0M22 4h6M21 5.25a4 4 0 0 0 8 0M0 47h50M19 47a6 6 0 0 1 12 0"/><circle cx="25" cy="5.25" r=".75" stroke="#fff"/></g>'+marks+'</svg><figcaption><span>● '+bi('קליעה','Made')+'</span><span>× '+bi('החטאה','Missed')+'</span></figcaption></figure>':note(bi('אין מיקומים לסינון הנבחר','No locations for the selected filters')))+
   (mismatch?note(bi('קיים פער מול הבוקס סקור. המפה מבוססת על היומן החלקי.','Totals differ from the box score. Map based on supplied plays.')):'')+
   (excluded?note(bi('זריקות סוף רבע שלא נספרו בבוקס סקור','End-of-period heaves excluded from the box score')+' · '+excluded):'')+
   note(bi('לפי אירועי המשחק, ללא עונשין. ניסיונות ללא מיקום נכללים בחישוב בלבד.','From supplied plays, excluding free throws. Unlocated shots count only in totals.'));
 }
 const periods=values=>[...new Set(values.filter(n=>Number.isInteger(n)&&n>0))].sort((a,b)=>a-b).map(n=>[n,period(n)]);
 function momentum(d){
  const {points,high,low,changes,ties}=timeline(d.plays);
  if(points.length<2)return note(bi('אין מספיק שינויי תוצאה לגרף','Not enough score updates'));
  const max=Math.max(1,high,low);
  const x=i=>20+560*i/(points.length-1);
  const y=p=>109-80*p.margin/max;
  const line=points.map((p,i)=>(i?'L':'M')+x(i).toFixed(1)+' '+y(p).toFixed(1)).join('');
  const ticks=points.map((p,i)=>p.period&&p.period!==points[i-1]?.period?'<path d="M'+x(i)+' 20v176" stroke="currentColor" opacity=".25"/><text x="'+Math.min(551,x(i)+3)+'" y="15" fill="currentColor" font-size="14">'+period(p.period)+'</text>':'').join('');
  const home=code(bySide(d,'home')?.team),away=code(bySide(d,'away')?.team);
  return metrics([[bi('יתרון מרבי','Largest lead')+' '+home,high],[bi('יתרון מרבי','Largest lead')+' '+away,low],[bi('חילופי הובלה','Lead changes'),changes],[bi('שוויונות','Ties'),ties]])+
   '<div class="swing" dir="ltr"><b>↑ '+esc(home)+'</b><svg viewBox="0 0 600 215" role="img" aria-label="'+bi('הפרש התוצאה לפי סדר השינויים','Home lead by scoring event')+'">'+ticks+'<path d="M20 109H580" stroke="currentColor" stroke-dasharray="4 4"/><path d="'+line+' L580 109H20Z" fill="currentColor" opacity=".08"/><path d="'+line+'" stroke="currentColor" stroke-width="2.6" fill="none"/><circle id="swingDot" r="6" stroke="currentColor" fill="var(--surface)"/></svg><b>↓ '+esc(away)+'</b><output id="swingLabel"></output><input aria-label="'+bi('בחירת נקודה במשחק','Choose score update')+'" type="range" min="0" max="'+(points.length-1)+'" value="'+(points.length-1)+'" id="swingSlider"></div>'+
   note(bi('גררו כדי לעבור בין שינויי התוצאה. הציר האופקי מציין את סדר האירועים, לא את הזמן שחלף.','Drag to inspect scoring events. Spacing follows event order, not elapsed time.'));
 }
 function attach(d){
  const slider=$('swingSlider');
  if(!slider)return;
  const {points,high,low}=timeline(d.plays);
  slider.oninput=()=>{
    const i=Number(slider.value),p=points[i];
    $('swingDot').setAttribute('cx',20+560*i/(points.length-1));
    $('swingDot').setAttribute('cy',109-80*p.margin/Math.max(1,high,low));
    $('swingLabel').textContent=[p.period?period(p.period):'',p.clock,code(bySide(d,'away')?.team)+' '+p.away+' – '+p.home+' '+code(bySide(d,'home')?.team)].filter(Boolean).join(' · ');
    slider.setAttribute('aria-valuetext',$('swingLabel').textContent);
  };
  slider.oninput();
 }
 function plays(d){
  const all=CourtModel.unique(d.plays,'id');
  const rows=all.filter(p=>(!filters.playPeriod||String(p.period?.number)===filters.playPeriod)&&(!filters.scoring||p.scoringPlay===true)).reverse();
  return '<div class="courtFilters">'+options('playPeriod',bi('רבע','Period'),[['',bi('הכול','All')],...periods(all.map(p=>p.period?.number))],filters.playPeriod)+'<label><input id="playScoring" type="checkbox" '+(filters.scoring?'checked':'')+'>'+bi('רק נקודות','Scoring only')+'</label></div>'+
   (rows.length?centerTable([bi('זמן','Time'),bi('מהלך · מקור באנגלית','Play · source'),esc(code(bySide(d,'away')?.team))+' – '+esc(code(bySide(d,'home')?.team))],rows.map(p=>['<bdi>'+esc((p.period?.number?period(p.period):'')+' '+(p.clock?.displayValue||''))+'</bdi>','<span dir="auto">'+esc(p.text||'—')+'</span>','<bdi dir="ltr">'+(score(p.awayScore)??'—')+' – '+(score(p.homeScore)??'—')+'</bdi>'])):note(bi('אין מהלכים להצגה','No plays to show')));
 }
 document.addEventListener('change',e=>{
  const key=new Map([['shotTeam','team'],['shotPeriod','period'],['shotValue','value'],['arena-shot-filter','athlete'],['playPeriod','playPeriod'],['playScoring','scoring']]).get(e.target.id);
  if(!key)return;
  const id=e.target.id;
  if(key==='team')filters.athlete='';
  filters[key]=key==='scoring'?e.target.checked:e.target.value;
  const y=cd.scrollTop;renderCenterGame();cd.scrollTop=y;$(id)?.focus({preventScroll:true});
 });
 const empty=()=>note(bi('אין נתונים זמינים','Data unavailable'));
 const bios=new Map();
 const isId=id=>/^(?:nba:)?\d+$/.test(String(id||''));
 const positions={G:'גארד',F:'פורוורד',C:'סנטר',PG:'רכז',SG:'קלע',SF:'סמול פורוורד',PF:'פאוור פורוורד','G-F':'גארד / פורוורד','F-G':'פורוורד / גארד','F-C':'פורוורד / סנטר','C-F':'סנטר / פורוורד',Guard:'גארד',Forward:'פורוורד',Center:'סנטר'};
 const positionLabel=v=>ctx.lang==='he'&&Object.hasOwn(positions,v)?positions[v]:v;
 const published=v=>typeof v==='number'&&Number.isFinite(v)||typeof v==='string'&&v.trim()?v:'—';
 const primary=['PTS','REB','AST','MIN'];
 const shooting=['FG%','3P%','FT%','FG','FGM','FGA','3PT','3PM','3PA','FT','FTM','FTA','eFG%','TS%'];
 function splitValues(split,labels){
  if(split?.values&&typeof split.values==='object'&&!Array.isArray(split.values))return split.values;
  return Object.fromEntries((Array.isArray(labels)?labels:[]).map((key,i)=>[key,split?.stats?.[i]??null]));
 }
 const splitTitle=s=>s==='Regular Season'?bi('עונה סדירה','Regular season'):s==='Career'?bi('קריירה','Career'):({
  'Postseason':bi('פלייאוף','Postseason'),'Preseason':bi('קדם עונה','Preseason'),'Playoffs':bi('פלייאוף','Playoffs')
 })[s]||s||bi('לפי המקור','As reported');
 function profileLink(id,nameText,meta=''){
  if(isId(id)&&nameText&&!knownPlayers[id])remember({id:String(id),name:nameText});
  const label=esc(translatedName(nameText||'',String(id))||bi('שם לא זמין','Name unavailable'));
  const body=portrait(id)+'<span class="courtPersonText"><bdi>'+label+'</bdi>'+(meta?'<small>'+meta+'</small>':'')+'</span>';
  return isId(id)?'<button type="button" class="courtPersonLink" data-profile="'+esc(id)+'">'+body+'</button>':'<span class="courtPersonLink">'+body+'</span>';
 }
 function rosterCards(rows){
  return rows.length?'<div class="courtRosterGrid">'+rows.map(p=>{
   const id=String(p.id),meta=[p.jersey!=null&&String(p.jersey).trim()?'#'+p.jersey:'',positionLabel(p.position)].filter(Boolean).map(esc).join(' · ');
   return '<article class="courtRosterCard">'+profileLink(id,p.displayName,meta)+star(id)+'</article>';
  }).join('')+'</div>':empty();
 }
 function team(d){
  const club=canonicalTeam(d.name||''),rows=CourtModel.unique(d.roster,'id');
  const {results,recent,upcoming,live,wins,margin}=form(d.games,d.id,Date.now());
  const injured=ctx.players.filter(p=>canonicalTeam(p.team)===club&&p.status!=='Available');
  for(const p of rows){
   remember({id:p.id,name:p.displayName,team:club});
   bios.set(String(p.id),{...p,club,teamId:d.id});
  }
  const games=items=>items.length?items.map(g=>'<button class="courtGame" data-boxscore="'+esc(g.id)+'"><small>'+esc(date(g.date))+'</small><span>'+bi(g.own.side==='home'?'בית':'חוץ',g.own.side==='home'?'Home':'Away')+' · '+esc(name(g.other))+'</span><bdi dir="ltr" class="'+(g.completed?g.win?'victory':'defeat':'')+'">'+(g.completed||g.state==='in'?(score(g.own.score)??'—')+' – '+(score(g.other.score)??'—'):g.tbd?'TBD':gameTime(g.date))+'</bdi></button>').join(''):empty();
  return '<div class="courtActions"><button class="btn" data-game-favorite="'+esc(club)+'" aria-pressed="'+ctx.favorites.includes(club)+'">★ '+bi('מעקב','Follow')+'</button><button class="btn" data-arena-league>'+bi('חזרה לליגה','League')+'</button><button class="btn" data-caps="'+esc(club)+'">'+bi('חוזים ושכר','Contracts')+'</button>'+clubLink(club)+'</div>'+
   '<h2>'+teamLogo(club)+esc(teamName(club))+'</h2>'+note([d.season-1+'–'+d.season,bi('עונה סדירה · שעון ישראל','Regular season · Israel time'),'ESPN',d.partial?bi('מידע חלקי','Partial data'):''].filter(Boolean).join(' · '))+
   (recent.length?metrics([[bi('מאזן אחרון','Recent W–L'),wins+' – '+(recent.length-wins)],[bi('הפרש ממוצע','Avg margin'),margin.toFixed(1)],[bi('סגל','Roster'),rows.length||'—']]):'')+
   ctx.experience.teamEdition(d,club,results)+courtStamp(d.updatedAt)+
   (live.length?'<h3>'+bi('עכשיו','Live')+'</h3>'+games(live):'')+
   '<div class="courtPair"><section><h3>'+bi('אחרונים · ניקוד הקבוצה ראשון','Recent · team score first')+'</h3>'+games(recent)+'</section><section><h3>'+bi('הבאים','Upcoming')+'</h3>'+games(upcoming)+'</section></div>'+
   (injured.length?'<h3>'+bi('דיווחי פציעות','Injury reports')+'</h3>'+injured.map(p=>'<button class="chip" data-card="'+esc(playerKey(p))+'">'+esc(translatedName(p.name,p.athleteId))+' · '+esc(ctx.lang==='he'&&p.k&&p.k!=='other'?t(p.k):p.status)+'</button>').join(''):'')+
   '<section class="courtRoster"><h3>'+bi('סגל שחקנים','Player roster')+' '+(rows.length?'<small>('+rows.length+')</small>':'')+'</h3>'+rosterCards(rows)+'</section>'+
   '<details><summary>'+bi('סטטיסטיקות קבוצה','Team statistics')+'</summary>'+ (list(d.stats).length?centerTable([bi('מדד','Stat'),bi('ערך','Value')],d.stats.map(x=>[esc(statLabel(x.label||x.name)),esc(x.value??'—')])):empty())+'</details>';
 }
 function profile(id,p,d){
  const st=d.statistics||{},bio=bios.get(String(id));
  const sourceName=p?.name||d.athlete?.displayName||bio?.displayName||'';
  if(isId(id)&&sourceName&&!knownPlayers[id])remember({id:String(id),name:sourceName});
  const nameText=translatedName(sourceName,id)||bi('שם לא זמין','Name unavailable');
  const club=bio?.club||'';
  const facts=bio?[[bi('עמדה','Position'),positionLabel(bio.position)],[bi('מספר','Jersey'),bio.jersey],[bi('גיל','Age'),bio.age],[bi('גובה','Height'),bio.height],[bi('משקל','Weight'),bio.weight],[bi('שנות ניסיון','Years pro'),bio.years],[bi('שנת בכורה','Debut'),bio.debut]].filter(([,v])=>published(v)!=='—'):[];
  const splits=list(st.splits).sort((a,b)=>Number(b.displayName==='Regular Season')-Number(a.displayName==='Regular Season'));
  const renderSplit=s=>{
   const values=splitValues(s,st.labels),keys=Object.keys(values),main=primary.filter(k=>Object.hasOwn(values,k)),shots=shooting.filter(k=>Object.hasOwn(values,k)),extra=keys.filter(k=>!main.includes(k)&&!shots.includes(k));
   return '<section class="profileSeason"><h3>'+esc(splitTitle(s.displayName))+'</h3>'+
    (main.length?'<div class="profileKeyStats">'+metrics(main.map(k=>[statLabel(k),published(values[k])]))+'</div>':'')+
    (shots.length?'<details class="profileMoreStats"><summary>'+bi('קליעה','Shooting')+'</summary>'+metrics(shots.map(k=>[statLabel(k),published(values[k])]))+'</details>':'')+
    (extra.length?'<details class="profileMoreStats"><summary>'+bi('מדדים נוספים','Additional statistics')+'</summary>'+metrics(extra.map(k=>[statLabel(k),published(values[k])]))+'</details>':'')+
    (!keys.length?empty():'')+'</section>';
  };
  return '<section class="profileHero"><div class="profileHeroIdentity">'+portrait(id)+'<div><h2><bdi>'+esc(nameText)+'</bdi></h2>'+
   (club?'<p>'+teamLogo(club,true)+esc(teamName(club))+'</p>':'')+'</div>'+star(id)+'</div>'+
   '<div class="profileHeroActions">'+(bio&&isId(bio.teamId)?'<button class="btn" data-arena-team="'+esc(bio.teamId)+'">'+bi('לסגל הקבוצה','Team roster')+'</button>':'')+
   '<button class="btn" data-arena-compare data-seed="'+esc(id)+'">'+bi('השוואה לשחקן אחר','Compare player')+'</button></div>'+
   (facts.length?'<details class="profileBio"><summary>'+bi('פרטים אישיים','Player info')+'</summary>'+metrics(facts)+'</details>':'')+'</section>'+
   '<section class="profileStats"><div class="profileStatsHead"><h2>'+bi('סטטיסטיקת שחקן','Player statistics')+'</h2>'+courtStamp(d.updatedAt)+'</div>'+
   (splits.length?splits.map(renderSplit).join(''):empty())+'</section>';
 }
 function log(body,data,limit,fallback){
  const full=logRows(data),rows=full.slice(0,+limit||Infinity);
  if(!rows.length){body.innerHTML=empty();return;}
  const keys=[...new Set(rows.flatMap(r=>Object.keys(r.values)))],measures=['PTS','AST','REB'].filter(k=>keys.includes(k));
  const gameCards=rows.map(r=>{
   const main=primary.filter(k=>Object.hasOwn(r.values,k)),extra=Object.keys(r.values).filter(k=>!main.includes(k));
   return '<article class="profileGameCard"><div class="profileGameHeader"><div><strong>'+esc(date(r.date))+'</strong>'+(r.opponent?'<small>'+esc(r.opponent)+'</small>':'')+'</div>'+
    '<button class="btn" data-boxscore="'+esc(r.id)+'">'+bi('מרכז המשחק','Game center')+'</button></div>'+
    (main.length?metrics(main.map(k=>[statLabel(k),published(r.values[k])])):'')+
    (extra.length?'<details class="profileGameExtra"><summary>'+bi('יתר המדדים','Remaining statistics')+'</summary>'+metrics(extra.map(k=>[statLabel(k),published(r.values[k])]))+'</details>':'')+'</article>';
  }).join('');
  body.innerHTML=(fallback?note(bi('משחקים אחרונים בלבד','Recent games only')):courtStamp(data.updatedAt))+
   '<section class="profileLogSummary"><h3>'+bi('סיכום התקופה שנבחרה','Selected period summary')+'</h3>'+
   metrics([[bi('משחקים ביומן','Recorded games'),rows.length],...measures.map(k=>[statLabel(k),mean(rows,k)?.toFixed(1)])])+'</section>'+
   '<section class="profileLogTrend">'+options('trendMetric',bi('מגמה · מהישן לחדש','Trend · oldest first'),measures.map(k=>[k,statLabel(k)]),measures[0])+
   '<div class="splitForm"></div><div class="trend" dir="ltr"></div></section>'+
   '<h3>'+bi('יומן משחקים','Game log')+' <small>('+rows.length+')</small></h3><section class="profileGameLog">'+gameCards+'</section>';
  const select=body.querySelector('#trendMetric');
  select.onchange=()=>{
   const k=select.value,max=Math.max(1,...rows.map(r=>num(r.values[k])??0));
   body.querySelector('.splitForm').innerHTML=ctx.experience.splitForm(full,k);
   body.querySelector('.trend').innerHTML=rows.slice().reverse().map(r=>{
    const v=num(r.values[k]),label=published(r.values[k]),title=esc(date(r.date)+' · '+statLabel(k)+' '+label);
    return '<button aria-label="'+title+'" title="'+title+'" data-boxscore="'+esc(r.id)+'">'+esc(label)+(v!=null&&v>=0?'<i aria-hidden="true" style="height:'+80*v/max+'px"></i>':'')+'<small>'+esc(new Date(r.date).toLocaleDateString('en-GB',{timeZone:'Asia/Jerusalem',day:'numeric',month:'numeric'}))+'</small></button>';
   }).join('');
  };
  select.onchange();
  const chart=body.querySelector('.trend');chart.scrollLeft=chart.scrollWidth;
 }
 function picker(rank,seed){
  const selected=new Set(/^\d+$/.test(seed)&&knownPlayers[seed]?[String(seed)]:[]),max=rank?10:2;
  cc.innerHTML='<section class="courtPicker"><p>'+ (rank?bi('בחרו בין 2 ל־10 שחקנים ליצירת דירוג אישי.','Choose 2–10 players to create a personal ranking.'):bi('בחרו שני שחקנים והשוו את נתוני העונה הסדירה.','Choose two players to compare their regular-season statistics.'))+'</p>'+
   '<div class="courtPickerSelect"><h3>'+bi('שחקנים שנבחרו','Selected players')+' <span id="courtCount" role="status"></span></h3><div id="courtSelected" class="courtActions"></div></div>'+
   '<label class="courtPickerSearch">'+bi('חיפוש לפי שם או קבוצה','Search by player or team')+'<input type="search" id="courtSearch" autocomplete="off"></label><p id="courtSearchStatus" role="status"></p><div id="courtList"></div>'+
   '<button class="btn courtRun" disabled data-arena-run="'+(rank?'rank':'compare')+'">'+(rank?bi('הצגת דירוג','Show ranking'):bi('השוואת שחקנים','Compare players'))+'</button><div id="arena-result" aria-live="polite"></div></section>';
  const input=$('courtSearch'),run=cc.querySelector('[data-arena-run]'),result=$('arena-result');
  const label=id=>translatedName(knownPlayers[id]?.name||'',id)||'—';
  let loading=true,failed=false;
  function draw(){
   if(!input.isConnected)return;
   const q=input.value.trim().toLowerCase();
   $('courtCount').textContent=selected.size+' / '+max;
   $('courtSelected').innerHTML=[...selected].map(id=>'<button class="chip" data-remove="'+id+'" aria-label="'+esc(bi('הסרת','Remove')+' '+label(id))+'">'+esc(label(id))+' ×</button>').join('')||
    '<p class="courtEmptySelection">'+bi('טרם נבחרו שחקנים','No players selected yet')+'</p>';
   const signature=[...selected].join(',');
   run.disabled=selected.size<2||compareRuns.has(result)&&run.dataset.ids===signature;run.dataset.ids=signature;
   const matches=selected.size===max?[]:Object.keys(knownPlayers).filter(id=>/^\d+$/.test(id)&&!selected.has(id)&&knownPlayers[id]?.name&&playerMatch({...knownPlayers[id],id},q)).sort((a,b)=>label(a).localeCompare(label(b),ctx.lang));
   const rows=matches.slice(0,30);
   $('courtSearchStatus').textContent=selected.size===max?bi('נבחר מספר השחקנים המרבי. הסירו שחקן כדי להחליפו.','Selection is full. Remove a player to replace them.'):loading?bi('טוען את מאגר השחקנים…','Loading player directory…'):failed?bi('לא ניתן לטעון את המאגר המלא; מוצגים שחקנים נטענים בלבד.','The full directory is unavailable; showing known players only.'):rows.length?bi('מציג ','Showing ')+rows.length+bi(' מתוך ',' of ')+matches.length:bi('לא נמצאו שחקנים מתאימים','No matching players');
   $('courtList').innerHTML=rows.map(id=>{
    const club=canonicalTeam(knownPlayers[id].team||'');
    return '<button type="button" class="courtPickRow" data-add="'+id+'"><span class="courtPickIdentity">'+(club?teamLogo(club,true):'')+'<span class="courtPersonText"><bdi>'+esc(label(id))+'</bdi>'+(club?'<small>'+esc(teamName(club))+'</small>':'')+'</span></span><span class="courtPickAdd" aria-hidden="true">+</span></button>';
   }).join('');
  }
  input.oninput=draw;
  for(const root of [$('courtSelected'),$('courtList')])root.onclick=e=>{
   const button=e.target.closest('[data-add],[data-remove]');if(!button||!root.contains(button))return;
   const {add,remove}=button.dataset;
   if(remove)selected.delete(remove);else if(add&&selected.size<max)selected.add(add);else return;
   compareRuns.delete(result);result.replaceChildren();draw();input.focus();
  };
  draw();roster().then(()=>{loading=false;draw();},()=>{loading=false;failed=true;draw();});
 }
 const compareRuns=new WeakMap();
 function comparisonResults(rows,key){
  const sorted=ranked(rows,key);
  const numeric=sorted.filter(r=>r.n!==null),canShowBar=numeric.length>0&&numeric.every(r=>r.n>=0),max=Math.max(1,...numeric.map(r=>r.n));
  return '<div class="statRankGrid">'+sorted.map(r=>{
   const player=knownPlayers[r.id],nameText=player?.name||'';
   const raw=published(r.values[key]),value=raw==='—'?bi('לא זמין','Unavailable'):esc(raw);
   // Only comparable non-negative values receive bars. Never convert missing or invalid values to zero.
   const bar=canShowBar&&r.n!==null?'<div class="statRankTrack" aria-hidden="true"><i style="width:'+(r.n/max*100)+'%"></i></div>':'';
   const extras=Object.keys(r.values).filter(x=>x!==key);
   return '<article class="statRankCard"><div class="statRankHeader"><span class="statRankPlace" aria-label="'+esc(bi('מקום','Rank'))+'">'+(r.rank??'—')+'</span>'+profileLink(r.id,nameText)+'</div>'+
    '<div class="statRankMetric"><span>'+esc(statLabel(key))+'</span><strong><bdi>'+value+'</bdi></strong></div>'+bar+
    (raw!=='—'&&r.n===null?'<small>'+bi('ערך לא ניתן לדירוג מספרי','Value cannot be ranked numerically')+'</small>':'')+
    (extras.length?'<details class="statExtra"><summary>'+bi('כל יתר המדדים','All remaining statistics')+'</summary>'+metrics(extras.map(x=>[statLabel(x),published(r.values[x])]))+'</details>':'')+'</article>';
  }).join('')+'</div>';
 }
 async function compare(){
  const run=cc.querySelector('[data-arena-run]');if(!run||run.disabled)return;
  const signature=run.dataset.ids,ids=signature.split(',').filter(id=>/^\d+$/.test(id)),el=$('arena-result'),rows=[];
  if(ids.length<2||!el)return;
  const token={};compareRuns.set(el,token);run.disabled=true;el.textContent=t('loading');
  const current=()=>el.isConnected&&run.dataset.ids===signature&&compareRuns.get(el)===token;
  try{
   for(let i=0;i<ids.length;i+=3){
    const results=await Promise.allSettled(ids.slice(i,i+3).map(id=>arenaGet('player-profile/'+id)));
    if(!current())return;
    results.forEach((r,j)=>{
     const stats=r.status==='fulfilled'?r.value?.statistics:null;
     const split=list(stats?.splits).find(s=>s.displayName==='Regular Season');
     rows.push({id:ids[i+j],values:split?splitValues(split,stats?.labels):{}});
    });
   }
   const keys=[...new Set(rows.flatMap(r=>Object.keys(r.values)))];
   if(!keys.length){el.innerHTML=empty();return;}
   el.innerHTML=(rows.some(r=>!Object.keys(r.values).some(k=>published(r.values[k])!=='—'))?note(bi('אין נתוני עונה לכל השחקנים שנבחרו','Season data missing for some selections')):'')+
    '<div class="statControls">'+options('arena-sort',bi('מדד להשוואה · עונה סדירה · מהגבוה לנמוך','Comparison metric · regular season · descending'),keys.map(x=>[x,statLabel(x)]),keys.includes('PTS')?'PTS':keys[0])+'</div>'+
    '<div class="statRankBody"></div>';
   const select=$('arena-sort'),body=el.querySelector('.statRankBody');
   const draw=()=>{body.innerHTML=comparisonResults(rows,select.value);};
   select.onchange=draw;draw();
  }finally{if(current()){compareRuns.delete(el);run.disabled=false;}}
 }
 function leaders(d){
  const groups=list(d.categories);
  const updated=d.updatedAt?date(d.updatedAt)+' '+gameTime(d.updatedAt):'';
  const header=note([d.source,d.season,updated,d.stale?bi('עותק שמור','Cached'):'',d.partial?bi('כיסוי חלקי','Partial'):''].filter(Boolean).join(' · '));
  const cards=groups.map(c=>{
   const rows=list(c.players).map(x=>({...x,values:{v:x.raw??x.value}}));
   const sorted=ranked(rows,'v').filter(x=>x.n!==null);
   if(!sorted.length)return '';
   const leader=sorted[0],title=ctx.lang==='he'?c.name:({MPG:'Minutes',PER:'Player efficiency'})[c.key]||statLabel(c.key||c.name);
   // These are positions among displayed qualified leaders; filters may exclude other league players.
   return '<details class="leaderMetricCard"><summary><span class="leaderMetricTitle">'+esc(title)+'</span><span class="leaderMetricName"><bdi>'+esc(translatedName(leader.name,leader.id))+'</bdi></span><strong><bdi>'+esc(published(leader.value))+'</bdi></strong></summary>'+
    '<ol class="leaderResults">'+sorted.map(x=>'<li><span class="statRankPlace" aria-label="'+esc(bi('מקום','Rank'))+'">'+(x.rank??'—')+'</span>'+profileLink(x.id,x.name)+'<strong><bdi>'+esc(published(x.value))+'</bdi></strong></li>').join('')+'</ol></details>';
  }).join('');
  return header+(cards?'<p class="leaderRankNote">'+bi('דירוג בתוך התוצאות המוצגות לפי המדד והסינון שנבחרו.','Ranks are within the displayed results for the selected metric and filters.')+'</p><div class="leaderMetricGrid">'+cards+'</div>':empty());
 }
 function week(day,min,max){
  const locale=ctx.lang==='he'?'he-IL':'en';
  const date=new Date(day+'T00:00:00Z');
  const move=offset=>new Date(+date+offset*86400000).toISOString().slice(0,10);
  const jump=(offset,label)=>{const target=move(offset),clamped=target<min?min:target>max?max:target;return '<button class="btn" data-court-day="'+clamped+'" '+(clamped===day?'disabled':'')+'>'+label+'</button>';};
  const full=dt=>dt.toLocaleDateString(locale,{timeZone:'UTC',weekday:'long',day:'numeric',month:'long',year:'numeric'});
  return '<div class="courtWeekNav">'+jump(-7,bi('שבוע קודם','Previous week'))+'<strong>'+esc(full(date))+'</strong>'+jump(7,bi('שבוע הבא','Next week'))+'</div><div class="courtWeek">'+Array.from({length:7},(_,i)=>{
   const dt=new Date(+date+(i-3)*86400000),iso=dt.toISOString().slice(0,10);
   return '<button '+(iso<min||iso>max?'disabled':'')+' data-court-day="'+iso+'" aria-label="'+esc(full(dt))+'" aria-pressed="'+(iso===day)+'"><small>'+esc(dt.toLocaleDateString(locale,{timeZone:'UTC',weekday:'short'}))+'</small><bdi>'+dt.getUTCDate()+'/'+(dt.getUTCMonth()+1)+'</bdi></button>';
  }).join('')+'</div>';
 }

 return {board,resetGame,shotView,momentum,attach,plays,team,profile,log,picker,compare,leaders,week};
}
