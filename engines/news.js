'use strict';
const {createHash}=require('node:crypto');
function dedupe(articles,allowed,observedAt){
 const byLink=new Map();
 for(const article of articles){
  if(!article?.url||!URL.canParse(article.url)||!/^https?:/i.test(article.url)||!allowed(article.url)||!Number.isFinite(Date.parse(article.published))||Date.parse(article.published)>observedAt+300000)continue;
  const url=new URL(article.url);
  url.hash='';
  for(const key of [...url.searchParams.keys()])if(/^(utm_|fbclid|gclid)/i.test(key))url.searchParams.delete(key);
  url.searchParams.sort();
  const id='story:'+createHash('sha256').update(url.href).digest('hex');
  const prior=byLink.get(id);
  if(prior&&prior.titleHe&&!article.titleHe&&Date.parse(prior.published)===Date.parse(article.published))continue;
  if(prior&&Date.parse(prior.published)>Date.parse(article.published))continue;
  byLink.set(id,{...article,id,observedAt:new Date(observedAt).toISOString(),effectiveAt:article.published,
   schemaVersion:1,verification:'attributed_only',publicationRights:'unverified',
   translation:article.titleHe?'existing_translation':'untranslated'});
 }
 return [...byLink.values()].sort((a,b)=>Date.parse(b.published)-Date.parse(a.published));
}
// Only an explicit publisher decision can enable a new distribution channel.
function publishable(rows,approved){
 return rows.filter(row=>approved.has(row.source)&&row.publicationRights==='verified');
}
module.exports={dedupe,publishable};

function category(title){
 for(const [key,pattern] of [
  ['injury',/injur|surgery|out for|sprain|fracture|torn |פציע|ייעדר/i],
  ['draft',/\bdraft\b|lottery|דראפט/i],['trade',/\btrad(e|es|ed|ing)\b|swap|טרייד/i],
  ['contract',/contract|signs?\b|extension|waives?|חוזה/i],['record',/record|historic|milestone|שיא/i]
 ])if(pattern.test(title))return key;
 return 'news';
}
const sponsored=title=>/^(?:watch:|listen:|podcast:|subscribe|newsletter:|fantasy basketball)|\b(?:promo code|betting odds|sportsbook|sponsored|advertorial|best bets)\b/i.test(title);
function key(title){
 return String(title).toLowerCase().normalize('NFKD').replace(/\p{M}/gu,'')
  .replace(/^(?:report|sources?|rumou?rs?):\s*/,'').replace(/[^a-z0-9א-ת]+/g,' ').trim();
}
function editorial(rows){
 const stories=new Map();
 for(const row of rows){
  const title=row.originalTitle||row.titleHe;
  if(!title||sponsored(title))continue;
  const normalized=key(title);
  const k=normalized.length>=28?normalized:row.url;
  const prev=stories.get(k);
  if(prev&&(prev.titleHe||!row.titleHe))continue;
  const topic=category(title);
  stories.set(k,{...row,category:topic==='news'?row.category||topic:topic,
   attribution:/\b(?:rumou?rs?|could|may|might|in talks)\b|שמוע|עשוי/i.test(title)?'rumor':
    row.source==='NBA.com'&&/official statement|press release|league announces|NBA announces/i.test(title)&&/^https:\/\/(www\.)?nba\.com\/news\//.test(row.url)?'league':'report'});
 }
 return [...stories.values()].map(row=>({...row,isBreaking:row.isBreaking===true&&row.attribution!=='rumor'}));
}
function translationQueue(){
 const retries=new Map();
 function select(rows,now){
  for(const [id,value] of retries)if(now-value.last>86400000)retries.delete(id);
  const priority=x=>Date.parse(x.published_at)+({'injury':4,'trade':4,'contract':2,'draft':2,'record':1}[category(x.original_title)]||0)*3600000;
  const seen=new Set();
  return [...rows].sort((a,b)=>priority(b)-priority(a)).filter(x=>{
   const age=now-Date.parse(x.published_at),id=key(x.original_title);
   if(!id||seen.has(id)||!Number.isFinite(age)||age< -300000||age>=86400000||sponsored(x.original_title))return false;
   seen.add(id);
   return !(retries.get(x.source_id)?.until>now);
  });
 }
 function defer(id,now){
  const count=(retries.get(id)?.count||0)+1;
  retries.set(id,{count,last:now,until:now+(count>=4?86400000:120000*2**count)});
 }
 return {select,defer};
}
Object.assign(module.exports,{category,editorial,translationQueue,key});
