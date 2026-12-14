// Append to app.js; diagnostic only, Node 18+. No credentials or data persistence.
(() => {
 const sources = [
 ['NBA scoreboard','https://cdn.nba.com/static/json/liveData/scoreboard/todaysScoreboard_00.json','json', d=>Array.isArray(d.scoreboard?.games)],
 ['NBA schedule','https://cdn.nba.com/static/json/staticData/scheduleLeagueV2_1.json','json',d=>Array.isArray(d.leagueSchedule?.gameDates)],
 ['NBA standings','https://stats.nba.com/stats/leaguestandingsv3?LeagueID=00&Season=2026-27&SeasonType=Regular+Season','json',d=>Array.isArray(d.resultSets)&&d.resultSets.some(s=>s.rowSet?.length>=30)],
 ['NBA leaders','https://stats.nba.com/stats/leagueleaders?LeagueID=00&Season=2026-27&SeasonType=Regular+Season&PerMode=PerGame&StatCategory=PTS&Scope=S','json',d=>!!(d.resultSet?.rowSet?.length||d.resultSets?.[0]?.rowSet?.length)],
 ['NBA injury report','https://www.nba.com/players/injury-report','html',d=>/injury report/i.test(d)&&/\.pdf/i.test(d)]
 ];
 let cache, pending, expires=0;
 async function probe([source,url,type,validate]) {
  const start=Date.now();
  try {
   const r=await fetch(url,{redirect:'manual',signal:AbortSignal.timeout(12000),headers:{Accept:type==='json'?'application/json':'text/html'}});
   const result={source,http:r.status,contentType:r.headers.get('content-type'),valid:false};
   if(!r.ok){await r.body?.cancel();return {...result,ms:Date.now()-start};}
   const reader=r.body.getReader();const chunks=[];let size=0;
   try {while(true){const {done,value}=await reader.read();if(done)break;size+=value.length;if(size>12*1024*1024)throw Error('response_too_large');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
   const body=Buffer.concat(chunks).toString('utf8');
   try{result.valid=Boolean(validate(type==='json'?JSON.parse(body):body));}catch{result.valid=false;}
   return {...result,bytes:size,ms:Date.now()-start};
  }catch(e){return {source,valid:false,error:e.cause?.code||e.name,ms:Date.now()-start};}
 }
 app.get('/api/nba-source-check',async(_req,res)=>{
  res.set('Cache-Control','no-store');
  if(cache&&Date.now()<expires)return res.json(cache);
  if(!pending)pending=Promise.all(sources.map(probe)).then(results=>{cache={checkedAt:new Date().toISOString(),results};expires=Date.now()+600000;return cache;}).finally(()=>{pending=null;});
  return res.json(await pending);
 });
})();
// Temporary diagnostic: append to app.js. Node 18+.
(() => {
  const sources = {
    JJNBA: 'https://jjnba.com/',
    HoopsHype: 'https://www.hoopshype.com/salaries/players/',
    ESPN: 'https://sports.core.api.espn.com/v2/sports/basketball/leagues/nba/athletes/3975/contracts'
  };
  let cached, pending, expires = 0;
  async function probe(name, url) {
    const started = Date.now();
    try {
      const r = await fetch(url, {redirect:'manual', signal:AbortSignal.timeout(8000), headers:{Accept:'application/json,text/html;q=0.9'}});
      const reader = r.body?.getReader(); let sample = '', bytes = 0;
      if (reader) { try { while(bytes < 65536) { const {done,value}=await reader.read(); if(done)break; bytes+=value.length; sample+=Buffer.from(value).toString('utf8'); } } finally { await reader.cancel().catch(()=>{}); } }
      let keys=null; try {keys=Object.keys(JSON.parse(sample)).slice(0,25);}catch{}
      return {source:name,http:r.status,contentType:r.headers.get('content-type'),bytesSampled:bytes,jsonKeys:keys,hasSalaryTerms:/salary|salaries|contract|cap hit/i.test(sample),redirect:r.status>=300&&r.status<400,ms:Date.now()-started};
    } catch(e) {return {source:name,error:e.cause?.code||e.name,ms:Date.now()-started};}
  }
  app.get('/api/contract-source-check', async (_req,res) => {
    res.set('Cache-Control','no-store');
    if(Date.now()<expires && cached)return res.json(cached);
    if(!pending)pending=Promise.all(Object.entries(sources).map(([n,u])=>probe(n,u))).then(results=>{cached={checkedAt:new Date().toISOString(),results};expires=Date.now()+600000;return cached;}).finally(()=>{pending=null;});
    res.json(await pending);
  });
})();
