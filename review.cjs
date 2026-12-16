'use strict';
// This entrypoint is only for the private local archive. It never reads service credentials.
const fs=require('node:fs'),path=require('node:path'),os=require('node:os');
if(require.main===module){
 for(const k of Object.keys(process.env))if(!['PORT','PATH','TZ','TMPDIR'].includes(k))delete process.env[k];
 Object.assign(process.env,{ARENA_OFFLINE:'1',DISABLE_PUSH:'1',ARENA_FEED_REFRESH:'0',ARENA_PREFERENCES:'1',
  DATA_DIR:fs.mkdtempSync(path.join(os.tmpdir(),'arena-review-'))});
 const read=name=>JSON.parse(fs.readFileSync(path.join(__dirname,'.review-data',name),'utf8'));
 const team=read('team'),schedule=read('sched'),game=read('game'),news=read('u2'),injuries=read('u3');
 news.articles=news.articles.filter(a=>/^https:\/\/www\.espn\.com\/nba\/story\/_\/id\/\d+\//.test(a.url));
 const routes=new Map([
  ['/api/arena/news-he',news],['/api/injuries',{...injuries,sources:read('u0')}],['/api/injury-source-status',read('u0')],
  ['/api/translations',read('u4')],['/api/arena/standings',read('gs')],['/api/arena/leaders',read('leaders')],
  ['/api/player-profile/3975',read('player')],['/api/player-profile/3945274',read('luka')],
  ['/api/arena/log/3975/2027',read('log')],['/api/boxscore/'+game.id,game]
 ]);
 global.fetch=async raw=>{
  const u=new URL(raw);
  const match=u.pathname.match(/\/teams\/9(?:\/(roster|schedule|statistics))?$/);
  if(match&&u.hostname==='site.api.espn.com')return Response.json(team[match[1]||'team']);
  throw Error('Offline archive');
 };
 module.exports.mount=app=>{
  app.use((req,res,next)=>{
   res.set('Content-Security-Policy',"connect-src 'self'; img-src 'self' data: blob:; frame-src 'none'; media-src 'self'; font-src 'self'; form-action 'none'");
   if(!['GET','HEAD'].includes(req.method))return res.sendStatus(405);
   if(routes.has(req.path))return res.json(routes.get(req.path));
   if(req.path==='/api/games'&&req.query.date===schedule.date)return res.json(schedule);
   if(req.path.startsWith('/api/')&&!/^\/api\/(?:engines\/|arena\/(?:team\/9$|caps\/|pay$|projections$|draft-assets\/|directory$)|features$)/.test(req.path))
    return res.status(503).json({error:'Outside archive coverage'});
   next();
  });
 };
 require('./app');
}
