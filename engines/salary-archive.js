'use strict';
const {concentration}=require('./intelligence');
function summary(data){
 return {id:'salaries:'+data.season,season:data.season,effectiveAt:data.date,observedAt:data.observedAt,
  stale:data.stale,schemaVersion:1,verification:'estimate',source:'https://jjnba.com/contracts/',teams:concentration(data.players)};
}
// Explicit operator job only. No public request can start a database write.
async function save(payload,env){
 if(env.ARENA_ARCHIVE_WRITE!=='1'||!env.SUPABASE_SECRET_KEY)throw Error('Disabled');
 const url=new URL(env.SUPABASE_URL);
 if(url.protocol!=='https:'||url.username||url.password||!/^([a-z0-9-]+)\.supabase\.co$/.test(url.hostname))throw Error('Invalid host');
 const r=await fetch(new URL('/rest/v1/rpc/arena_save_salary_daily',url),{
  method:'POST',redirect:'error',signal:AbortSignal.timeout(10000),
  headers:{apikey:env.SUPABASE_SECRET_KEY,'Content-Type':'application/json'},body:JSON.stringify({payload})
 });
 if(!r.ok)throw Error('Archive unavailable');
 return r.json();
}
module.exports={summary,save};
if(require.main===module){
 if(process.env.ARENA_ARCHIVE_WRITE!=='1')throw Error('Archive disabled');
 require('../caps').league().then(summary).then(data=>save(data,process.env))
  .then(count=>console.log('Changed rows',count)).catch(()=>{console.error('Archive failed');process.exitCode=1;});
}
