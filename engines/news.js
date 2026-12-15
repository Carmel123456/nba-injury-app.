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
