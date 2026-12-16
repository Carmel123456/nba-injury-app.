'use strict';
// All calculations below also run in the offline Node suite.
const Experience=(()=>{
 const clean=x=>String(x??'').normalize('NFD').toLowerCase().replace(/[^a-z0-9א-ת]/g,'');
 const namesHE={'Stephen Curry':'סטפן קרי סטף קרי','LeBron James':'לברון ג׳יימס','Luka Doncic':'לוקה דונצ׳יץ׳','Nikola Jokic':'ניקולה יוקיץ׳','Deni Avdija':'דני אבדיה','Giannis Antetokounmpo':'יאניס אנטטוקומפו','Kevin Durant':'קווין דוראנט','Jayson Tatum':'ג׳ייסון טייטום','Victor Wembanyama':'ויקטור וומבניאמה','Anthony Edwards':'אנתוני אדוארדס','Shai Gilgeous-Alexander':'שיי גילג׳ס אלכסנדר','James Harden':'ג׳יימס הארדן','Kyrie Irving':'קיירי אירווינג','Devin Booker':'דווין בוקר','Damian Lillard':'דמיאן לילארד','Joel Embiid':'ג׳ואל אמביד','Jimmy Butler':'ג׳ימי באטלר','Jaylen Brown':'ג׳יילן בראון','Kawhi Leonard':'קוואי לנארד','Trae Young':'טריי יאנג'};
 const aliases={
  ...namesHE,
  'Brandon Miller':'ברנדון מילר','Coby White':'קובי וייט','Immanuel Quickley':'עמנואל קוויקלי',
  'RJ Barrett':'אר ג׳יי בארט','Collin Sexton':'קולין סקסטון','Miles Bridges':'מיילס ברידג׳ס',
  'Stephen Curry':'סטף קרי','Luka Doncic':'לוקה דונצ׳יץ׳','Nikola Jokic':'ניקולה יוקיץ׳',
  'Scottie Barnes':'סקוטי בארנס','Jalen Johnson':'ג׳יילן ג׳ונסון','Luke Kennard':'לוק קנארד',
  'Austin Reaves':'אוסטין ריבס','LaMelo Ball':'לאמלו בול','Lonzo Ball':'לונזו בול',
  'Paolo Banchero':'פאולו באנקרו','Draymond Green':'דריימונד גרין','Klay Thompson':'קליי תומפסון',
  'Donovan Mitchell':'דונובן מיטשל','Jalen Brunson':'ג׳יילן ברנסון','Tyrese Haliburton':'טייריס הליברטון',
  'Tyrese Maxey':'טייריס מקסי','Karl-Anthony Towns':'קארל־אנתוני טאונס','Cade Cunningham':'קייד קנינגהאם',
  'Cooper Flagg':'קופר פלאג','Ja Morant':'ג׳ה מוראנט','Jamal Murray':'ג׳מאל מארי',
  'Chet Holmgren':'צ׳ט הולמגרן','Anthony Davis':'אנתוני דייוויס','Rudy Gobert':'רודי גובר',
  'DeMar DeRozan':'דמאר דרוזן','De’Aaron Fox':'דיארון פוקס','Chris Paul':'כריס פול',
  'Russell Westbrook':'ראסל וסטברוק','Zion Williamson':'זאיון ויליאמסון','Jalen Williams':'ג׳יילן ויליאמס',
  'Alperen Sengun':'אלפרן שנגון','Mikal Bridges':'מיקל ברידג׳ס','Franz Wagner':'פרנץ ואגנר',
  'Bam Adebayo':'באם אדבאיו','Evan Mobley':'אוון מובלי','Desmond Bane':'דזמונד ביין',
  'Pascal Siakam':'פסקל סיאקם','Julius Randle':'ג׳וליוס רנדל','Jrue Holiday':'ג׳רו הולידיי',
  'Aaron Gordon':'ארון גורדון','Darius Garland':'דריוס גרלנד','Brandon Ingram':'ברנדון אינגרם',
  'Derrick White':'דריק וייט','Kristaps Porzingis':'קריסטפס פורזינגיס','Devin Vassell':'דווין ואסל'
 };
 const names=new Map(Object.entries(aliases).map(([name,value])=>[clean(name),value]));
 const words=[
  ['PTS','נקודות','סך הנקודות שהשחקן קלע.'],['REB','ריבאונדים','כדורים חוזרים בהתקפה ובהגנה.'],
  ['AST','אסיסטים','מסירות שהובילו ישירות לסל.'],['STL','חטיפות','פעולות הגנה שהובילו להעברת הכדור ליריבה של הקבוצה התוקפת.'],
  ['BLK','חסימות','הדיפת ניסיון קליעה חוקית של שחקן יריב.'],['TOV','איבודים','אובדן החזקה בכדור לפני ניסיון קליעה.'],
  ['OREB','ריבאונד התקפה','כדור חוזר שהקבוצה הקולעת אספה אחרי החטאה שלה.'],
  ['DREB','ריבאונד הגנה','כדור חוזר שאספה הקבוצה המגינה אחרי החטאה של היריבה.'],
  ['FG%','אחוזי קליעה מהשדה','מספר הסלים מהשדה חלקי מספר הניסיונות מהשדה, באחוזים.'],
  ['3P%','אחוזי קליעה לשלוש','מספר השלשות שנקלעו חלקי מספר הניסיונות לשלוש, באחוזים.'],
  ['FT%','אחוזי קליעה מהעונשין','מספר זריקות העונשין שנקלעו מתוך כלל הניסיונות, באחוזים.'],
  ['+/−','פלוס ומינוס','הפרש הנקודות של הקבוצה בזמן שהשחקן על המגרש.'],
  ['PG','רכז','שחקן שמוביל את הכדור ומנהל את ההתקפה.'],['SG','קלע','גארד שמתמקד בדרך כלל ביצירת נקודות.'],
  ['SF','סמול פורוורד','שחקן כנף שמשלב קליעה וחדירה לסל.'],['PF','פאוור פורוורד','שחקן פנים או כנף בעמדה ארבע.'],
  ['C','סנטר','שחקן בעמדה חמש, לרוב בקרבת הסל.']
 ];
 // One insertion, deletion, substitution or adjacent transposition. Never fuzz IDs or short initials.
 function near(a,b){
  if(a.length<4||b.length<3||Math.abs(a.length-b.length)>1||/\d/.test(a+b))return false;
  let i=0;
  while(i<a.length&&a[i]===b[i])i++;
  if(a.length!==b.length)return a.length>b.length?a.slice(i+1)===b.slice(i):b.slice(i+1)===a.slice(i);
  return a.slice(i+1)===b.slice(i+1)||(a[i]===b[i+1]&&b[i]===a[i+1]&&a.slice(i+2)===b.slice(i+2));
 }
 function index(fields){
  const terms=[...new Set(fields.filter(Boolean).flatMap(x=>[x,...String(x).split(/[\s-]/)]).map(clean).filter(Boolean))];
  return q=>terms.includes(q)?4:terms.some(x=>x.startsWith(q))?3:terms.some(x=>x.includes(q))?2:terms.some(x=>near(q,x))?1:0;
 }
 function recent(history,query){
  const valid=Array.isArray(history)?history.filter(x=>typeof x==='string'&&x.length<=64):[];
  const term=String(query||'').trim().slice(0,64);
  return (clean(term)?[term,...valid.filter(x=>clean(x)!==clean(term))]:valid).slice(0,5);
 }
 function performers(box){
  const rows=new Map();
  const list=x=>Array.isArray(x)?x:[];
  for(const team of list(box?.players))for(const group of list(team?.groups))for(const p of list(group?.players)){
   const a=p?.athlete,pts=p?.stats?.PTS;
   if(p?.didNotPlay||!a?.displayName||!/^\d+$/.test(a.id)||!/^\d+$/.test(pts))continue;
   rows.set(String(a.id),{id:String(a.id),name:a.displayName,points:Number(pts),team:team.team?.abbreviation});
  }
  return [...rows.values()].sort((a,b)=>b.points-a.points);
 }
 function segment(rows,k,n){
  const values=rows.slice(0,n*2).map(r=>r.values[k]);
  const avg=arr=>arr.length===n&&arr.every(x=>/^\d+(\.\d+)?$/.test(x))?arr.reduce((s,x)=>s+Number(x),0)/n:null;
  const current=avg(values.slice(0,n)),prior=avg(values.slice(n));
  return {current,delta:current==null||prior==null?null:current-prior};
 }
 return {clean,names,searchNames:namesHE,words,near,index,recent,performers,segment};
})();
if(typeof module!=='undefined')module.exports=Experience;

// Browser views share the existing dialog lifecycle, escaping and request cache.
function createExperience(ctx){
 const {$,bi,t,esc,matches,feed,gameDay,gameDateLabel,gameTime,dateLocal,gw,teamCode,canonicalTeam,TEAMS,arenaStart,cc,cd,skeleton,arenaGet,gameMini,courtStamp,statLabel,centerTable,playerLink,translatedName,knownPlayers,newsItems,newsTitle,languageTag,teamName,store,namesHE,teamEntries,teamLogo,rosterLine,refreshFeed,newsKey,standingKey}=ctx;
function dailyEdition(rows){
 const today=gameDay(),finals=rows.filter(g=>g.completed&&dateLocal(g.date)===today),live=rows.filter(g=>g.state==='in');
 const next=rows.find(g=>g.state==='pre'&&Date.parse(g.date)>=Date.now()&&!g.tbd&&!/POSTPONED|CANCEL|SUSPEND|DELAYED/.test(g.status));
 const ready=feed('games?date='+gameDay());
 const title=bi('היום בליגה','Today in the NBA');
 return '<header class="daily"><div><small>NBA ARENA &nbsp; / &nbsp; '+esc(gameDateLabel(gameDay()))+'</small><h2>'+title+'</h2></div>'+
  '<div class="dayFacts">'+(ready?'<button data-tab="games"><b>'+finals.length+'</b>'+bi('הסתיימו','Final')+'</button>'+
  (live.length?'<button data-arena5-live><b>'+live.length+'</b>'+bi('בשידור חי','Live')+'</button>':''):'')+
  (next?'<button data-boxscore="'+esc(next.id)+'"><b>'+esc(gameTime(next.date))+'</b>'+esc(gameDateLabel(dateLocal(next.date)))+' · '+gw('zone')+'</button>':'')+
  '<button data-51="leaders"><svg aria-hidden="true" width="18" height="18" viewBox="0 0 18 18" fill="none" stroke="currentColor" stroke-width="2"><path d="M3 16V9M9 16V2M15 16V6"/></svg>'+bi('מובילי הליגה','Leaders')+'</button></div></header>';
}
function nightDesk(rows){
 const today=gameDay(),games=rows.filter(g=>g.completed&&dateLocal(g.date)===today&&/^\d+$/.test(g.id));
 if(!games.length)return '';
 return '<section class="desk spotlight"><div><h2>'+bi('קלעי הלילה','Night scoring')+'</h2><small>ESPN · '+bi('לפי משחק','By game')+'</small></div>'+
 '<div class="nightOptions">'+games.map(g=>'<button data-night="'+esc(g.id)+'">'+g.teams.map(x=>esc(TEAMS[canonicalTeam(x.name)]?teamCode(canonicalTeam(x.name)):x.name)).join(' · ')+'</button>').join('')+'</div></section>';
}
async function scoringDesk(id){
 const g=matches().find(x=>String(x.id)===id&&x.completed);
 if(!g)return;
 const seq=arenaStart(bi('קלעי הלילה','Night scoring'));
 cc.innerHTML=skeleton();
 try{
  const box=await arenaGet('boxscore/'+id);
  if(seq!==ctx.centerSeq||!cd.open)return;
  const rows=Experience.performers(box);
  if(!rows.length||String(box.id)!==id)throw Error();
  cc.innerHTML='<div class="nightScore">'+gameMini(g)+'</div>'+courtStamp(box.updatedAt)+comparisonBars(rows.slice(0,5).map(p=>({...p,n:p.points})),statLabel('PTS'))+
   centerTable([bi('שחקן','Player'),bi('קבוצה','Team'),statLabel('PTS')],rows.map(p=>[playerLink({id:p.id,displayName:p.name}),esc(p.team||'—'),p.points]));
 }catch{if(seq===ctx.centerSeq)cc.innerHTML='<p role="status">'+bi('נתוני הקלעים אינם זמינים כרגע','Scoring unavailable')+'</p>'+gameMini(g);}
}
function comparisonBars(rows,label){
 const data=rows.filter(r=>Number.isFinite(r.n)&&r.n>=0);
 if(!data.length)return '';
 const max=Math.max(1,...data.map(r=>r.n));
 return '<figure class="race"><figcaption>'+esc(label)+'</figcaption>'+data.map(r=>
  '<div><bdi>'+esc(translatedName(r.name||knownPlayers[r.id]?.name||'—',r.id))+'</bdi><i aria-hidden="true"><span style="width:'+100*r.n/max+'%"></span></i><bdi>'+r.n+'</bdi></div>').join('')+'</figure>';
}
function teamEdition(d,club,results){
 const items=newsItems().filter(x=>Array.isArray(x.teams)&&x.teams.some(y=>canonicalTeam(y)===club)).slice(0,3);
 const max=Math.max(1,...results.map(x=>Math.abs(x.margin)));
 const chart=results.length>1?'<figure class="clubChart"><figcaption>'+bi('הפרש נקודות לאורך העונה','Season scoring margins')+' · '+results.length+' '+bi('משחקים זמינים','available games')+'</figcaption>'+
  '<div dir="ltr">'+results.slice().reverse().map(g=>{
   const label=esc(gameDateLabel(dateLocal(g.date))+' · '+teamName(canonicalTeam(g.other.name))+' · '+(g.win?'+':'')+g.margin);
   return '<button data-boxscore="'+esc(g.id)+'" aria-label="'+label+'" title="'+label+'" class="'+(g.win?'win':'loss')+'"><i style="height:'+Math.abs(g.margin)*48/max+'%"></i></button>';
  }).join('')+'</div><small>'+bi('מוקדם ← מאוחר · מעל הקו ניצחון, מתחתיו הפסד','Oldest to newest · wins above, losses below')+'</small></figure>':'';
 return chart+'<div class="courtActions"><button class="btn" data-club-page="'+esc(club)+'">'+bi('לוח משחקים, חוזים ובחירות דראפט','Schedule, contracts and draft picks')+'</button></div>'+
 (items.length?'<section class="teamWire"><h3>'+bi('חדשות הקבוצה','Team news')+'</h3>'+items.map(a=>'<a href="'+esc(a.url)+'" target="_blank" rel="noopener"><bdi>'+esc(newsTitle(a))+'</bdi>'+languageTag(a)+'</a>').join('')+'</section>':'');
}
function splitForm(rows,k){
 return [5,10].map(n=>{
  const {current,delta}=Experience.segment(rows,k,n);
  if(current===null)return '';
  return '<span>'+n+' '+bi('משחקים','games')+' · <b>'+current.toFixed(1)+'</b> '+(delta===null?'':'<bdi>'+(delta>0?'+':'')+delta.toFixed(1)+'</bdi> '+bi('לעומת '+n+' הקודמים','vs previous '+n))+'</span>';
 }).join('');
}
function bindLeaders(root,data,view){
 const categories=CourtModel.list(data.categories);
 if(!categories.length){root.innerHTML=view(data);return;}
 const option=(v,title)=>'<option value="'+esc(v)+'">'+esc(title)+'</option>';
 const filter=(id,label,choices)=>'<select aria-label="'+label+'" id="'+id+'">'+option('',label)+choices+'</select>';
 root.innerHTML='<div class="statControls">'+filter('categoryFilter',bi('כל המדדים','All metrics'),categories.map((c,i)=>option(String(i),c.name)).join(''))+
  filter('clubFilter',bi('כל הקבוצות','All teams'),'')+filter('roleFilter',bi('כל העמדות','All positions'),'')+'</div><small id="filterNote"></small><div id="rankRows"></div>';
 const metric=$('categoryFilter'),team=$('clubFilter'),role=$('roleFilter'),out=$('rankRows'),note=$('filterNote');
 let rows=categories;
 function draw(){
  const result=rows.filter((c,i)=>!metric.value||i===Number(metric.value)).map(c=>({...c,players:CourtModel.list(c.players).filter(p=>(!team.value||p.club===team.value)&&(!role.value||p.role===role.value))}));
  out.innerHTML=view({...data,categories:result});
  if(metric.value)out.querySelector('details')?.setAttribute('open','');
 }
 metric.onchange=team.onchange=role.onchange=draw;
 draw();
 team.disabled=role.disabled=true;
 note.textContent=bi('טוען שיוך לקבוצות ולעמדות…','Loading roster filters…');
 arenaGet('engines/roster').then(directory=>{
  if(!out.isConnected)return;
  const names=new Map();
  for(const p of directory.players){
   const key=Experience.clean(p.name);
   names.set(key,names.has(key)?null:p);
  }
  const clubs=new Set(),positions=new Set();
  rows=categories.map(c=>({...c,players:CourtModel.list(c.players).map(p=>{
   const person=names.get(Experience.clean(p.name));
   const club=canonicalTeam(person?.team),role=person?.position;
   if(club)clubs.add(club);
   if(role)positions.add(role);
   return {...p,id:p.id||person?.id,club,role};
  })}));
  for(const club of [...clubs].sort((a,b)=>teamName(a).localeCompare(teamName(b),ctx.lang)))team.add(new Option(teamName(club),club));
  for(const pos of [...positions].sort()){
   const term=Experience.words.find(x=>x[0]===pos);
   role.add(new Option(term&&ctx.lang==='he'?term[1]+' · '+pos:pos,pos));
  }
  team.disabled=!clubs.size;role.disabled=!positions.size;
  note.textContent=bi('סינון מתוך המובילים שפורסמו לפי סגל JJNBA מ־','Published leaders filtered by JJNBA roster dated ')+directory.date+
    bi('. גם בעונות עבר השיוך לפי סגל זה. שחקנים ללא זיהוי חד־משמעי אינם נכללים בסינון.','. This roster also applies to past seasons. Unmatched players are excluded when filtering.');
 }).catch(()=>{if(out.isConnected)note.textContent=bi('שיוך לסגל אינו זמין. אפשר לסנן לפי מדד.','Roster unavailable. Metric filter still available.');});
}
async function smartFind(value){
 const seq=arenaStart(bi('חיפוש','Search'));
 const storage='arenaRecentQueries';
 cc.innerHTML='<input type="search" id="globalQuery" maxlength="64" autocomplete="off" aria-label="'+bi('חיפוש באתר','Search')+'" placeholder="'+esc($('siteQuery').placeholder)+'"><div id="recents"></div><div id="matches"></div>';
 const field=$('globalQuery'),root=$('matches'),recent=$('recents');
 let people=[],delay,complete=false;
 const lookup=(list,q,n)=>list.map(x=>[x,x.match(q)]).filter(x=>x[1]).sort((a,b)=>b[1]-a[1]).slice(0,n).map(x=>x[0]);
 const clubs=Object.keys(TEAMS).map(name=>({name,match:Experience.index([name,teamCode(name),teamName(name)])}));
 const block=(title,items)=>items.length?'<section><h3>'+title+'</h3>'+items.join('')+'</section>':'';
 function build(directory){
  people=CourtModel.list(directory?.players).filter(p=>p.name&&p.id).map(p=>({p,match:Experience.index([p.name,translatedName(p.name,p.id),namesHE[p.name],teamName(p.team),p.team])}));
 }
 function draw(){
  if(seq!==ctx.centerSeq||!field.isConnected)return;
  const q=Experience.clean(field.value);
  const history=Experience.recent(store.get(storage,[]));
  recent.innerHTML=!q&&history.length?'<h3>'+bi('חיפושים אחרונים','Recent searches')+'</h3>'+history.map(x=>'<button data-recent="'+esc(x)+'">'+esc(x)+'</button>').join('')+'<button data-forget>'+bi('ניקוי','Clear')+'</button>':'';
  const results=lookup(clubs,q,q?5:4).map(({name})=>{
   const id=teamEntries().find(e=>canonicalTeam(e.team.displayName)===name)?.team.id||teamCode(name);
   return '<button data-arena-team="'+esc(id)+'">'+teamLogo(name)+esc(teamName(name))+'</button>';
  });
  const games=q?matches().filter(g=>g.teams.some(x=>Experience.index([x.name,teamName(canonicalTeam(x.name)),TEAMS[canonicalTeam(x.name)]&&teamCode(canonicalTeam(x.name))])(q))).map(g=>'<button data-boxscore="'+esc(g.id)+'">'+esc(g.teams.map(x=>teamName(canonicalTeam(x.name))).join(' · '))+' <small>'+esc(gameDateLabel(dateLocal(g.date)))+' '+esc(g.completed?gw('final'):gameTime(g.date))+'</small></button>'):[];
  const stories=q?newsItems().filter(x=>[newsTitle(x),x.originalTitle,x.descriptionHe,...(Array.isArray(x.teams)?x.teams:[]).map(y=>teamName(canonicalTeam(y)))].some(s=>Experience.clean(s).includes(q))).slice(0,5).map(x=>'<a href="'+esc(x.url)+'" target="_blank" rel="noopener">'+esc(newsTitle(x))+languageTag(x)+'</a>'):[];
  const first=lookup(people,q,q?12:4);
  const playersBlock=block(bi('שחקנים','Players'),first.map(x=>rosterLine(x.p)));
  const teamBlock=block(bi('קבוצות','Teams'),results);
  const html=(q&&first[0]?.match(q)===4&&!clubs.some(c=>c.match(q)===4)?playersBlock+teamBlock:teamBlock+playersBlock)+
   block(bi('משחקים · היום ומחר','Games · today and tomorrow'),games)+block(bi('חדשות','News'),stories);
  root.innerHTML=html||'<p role="status">'+(!complete?t('loading'):bi('לא נמצאו תוצאות במידע הזמין. נסו שם משפחה או קיצור קבוצה.','No results in available data. Try a surname or team code.'))+'</p>';
 }
 field.value=String(value||'').slice(0,64);
 field.oninput=()=>{clearTimeout(delay);delay=setTimeout(draw,90);};
 field.onkeydown=e=>{if(e.key==='Enter'&&!e.isComposing){e.preventDefault();clearTimeout(delay);draw();root.querySelector('button:not(.star),a')?.click();}};
 recent.onclick=e=>{
  if(e.target.hasAttribute('data-forget'))store.set(storage,[]);
  if(e.target.dataset.recent)field.value=e.target.dataset.recent;
  draw();field.focus();
 };
 root.addEventListener('click',e=>{
  if(e.target.closest('button,a'))store.set(storage,Experience.recent(store.get(storage,[]),field.value));
 },true);
 field.focus();
 build(feed('arena/directory')||{players:ctx.players.map(p=>({...p,id:p.athleteId}))});
 draw();
 await Promise.all([refreshFeed('arena/directory'),refreshFeed(newsKey),refreshFeed(standingKey)]);
 if(seq!==ctx.centerSeq)return;
 if(feed('arena/directory'))build(feed('arena/directory'));
 complete=true;draw();
}
function enableExperience(){
 let install;
 window.addEventListener('beforeinstallprompt',e=>{
  e.preventDefault();install=e;
  const b=$('installArena');if(b)b.hidden=false;
 });
 window.addEventListener('appinstalled',()=>{install=null;const b=$('installArena');if(b)b.hidden=true;});
 document.addEventListener('click',async e=>{
  const b=e.target.closest('button');
  if(!b)return;
  if(b.dataset.night)scoringDesk(b.dataset.night);
  if(b.id==='installArena'){
   if(install){
    const prompt=install;install=null;
    try{await prompt.prompt();await prompt.userChoice;return;}catch{}
   }
   arenaStart(bi('הוספה למסך הבית','Add to Home Screen'));
   cc.innerHTML='<section class="studio"><h2>NBA ARENA</h2></section><h3>iPhone · Safari</h3><p>'+bi('בתפריט השיתוף בחרו ״הוספה למסך הבית״ ואשרו.','Share → Add to Home Screen → Add.')+'</p><h3>Android · Chrome</h3><p>'+bi('פתחו את תפריט הדפדפן ובחרו ״התקנת אפליקציה״ או ״הוספה למסך הבית״.','Open the browser menu and choose Install app or Add to Home screen.')+'</p><p>'+bi('נתונים עדכניים דורשים חיבור לרשת.','Current data requires a network connection.')+'</p>';
  }
 });
}
 return {dailyEdition,nightDesk,comparisonBars,teamEdition,splitForm,bindLeaders,smartFind,enableExperience};
}
