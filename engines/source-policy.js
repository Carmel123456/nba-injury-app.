'use strict';
// T64. Access conditions describe application behavior, never a grant from a publisher.
const registry=[
 ['league','JJNBA','https://jjnba.com/','attribution',['roster','contracts','draft'],'https://creativecommons.org/licenses/by/4.0/'],
 ['photos','Wikimedia Commons','https://commons.wikimedia.org/','attribution',['bundled-images'],'/editorial/credits.html'],
 ['espn','ESPN','https://site.api.espn.com/','legacy',['schedule','injuries','scores','news','profiles']],
 ['results','ESPN results','https://site.api.espn.com/','restricted',['archive'],null,'ARENA_RESULTS_ALLOWED'],
 ['report','NBA injury reports','https://official.nba.com/','restricted',['injury-pdf'],null,'NBA_REPORT_ALLOWED'],
 ['statistics','NBA Stats','https://stats.nba.com/','restricted',['leaders'],null,'NBA_STATS_ALLOWED'],
 ['hoops','Hoops Rumors','https://www.hoopsrumors.com/feed','legacy',['rss']],
 ['stein','Marc Stein','https://marcstein.substack.com/feed','legacy',['rss']],
 ['video','YouTube','https://www.googleapis.com/youtube/v3/','credential',['metadata'],null,'YOUTUBE_API_KEY'],
 ['translate','Google Translation','https://translation.googleapis.com/','credential',['translation'],null,'GOOGLE_TRANSLATE_API_KEY'],
 ['summaries','Gemini','https://generativelanguage.googleapis.com/','credential',['summarize'],null,'GEMINI_API_KEY']
].map(([id,name,url,mode,uses,license=null,gate=null])=>Object.freeze({id,name,url,mode,uses:Object.freeze(uses),license,gate}));
Object.freeze(registry);
// T65. No fallback to another provider when a use is denied.
function allows(id,use,env=process.env){
 const row=registry.find(x=>x.id===id);
 if(!row||!row.uses.includes(use)||env.ARENA_OFFLINE==='1')return false;
 switch(row.mode){
  case 'restricted':return env[row.gate]==='1';
  case 'credential':return !!env[row.gate]?.trim();
  case 'legacy':case 'attribution':return true;
  default:return false;
 }
}
function feeds(env=process.env){
 return registry.filter(r=>allows(r.id,'rss',env)).map(r=>[r.name,r.url]);
}
module.exports={registry,allows,feeds};
