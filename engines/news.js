'use strict';
const {createHash}=require('node:crypto');

const TRACKING_PARAM=/^(?:utm_[^=]*|fbclid|gclid|mc_cid|mc_eid|ref|ref_src|ex_cid|taid|cmpid|ocid)$/i;
const PREFIX_PATTERN=/^(?:(?:breaking|update|report|reports|sources?|rumou?rs?|official|news|analysis|espn sources?|per sources?|דיווח|פרסום ראשון|עדכון|רשמי|שמועה)\s*:\s*)+/i;
const SUFFIX_PATTERN=/\s*(?:\||-|—|–)\s*(?:espn|nba\.com|hoops rumors|the athletic|marc stein)\s*$/i;
const STOP_WORDS=new Set([
 'the','and','for','with','from','that','this','into','over','after','amid','about','says','said',
 'report','reports','reported','reportedly','source','sources','rumor','rumors','update','nba',
 'game','games','team','teams','season','player','players','league','could','would','will','are',
 'was','were','has','have','had','out','off','not','more','than','his','her','their','its','per'
]);

function canonicalUrl(raw){
 if(typeof raw!=='string'||!raw.trim()||!URL.canParse(raw))return null;
 const url=new URL(raw.trim());
 if(!/^https?:$/i.test(url.protocol)||url.username||url.password)return null;
 url.hash='';
 for(const k of [...url.searchParams.keys()])if(TRACKING_PARAM.test(k))url.searchParams.delete(k);
 url.searchParams.sort();
 url.hostname=url.hostname.toLowerCase();
 return url.href;
}

function storyKeyUrl(raw){
 const canon=canonicalUrl(raw);
 if(!canon)return null;
 const url=new URL(canon);
 url.hostname=url.hostname.replace(/^www\./,'');
 if(url.pathname.length>1)url.pathname=url.pathname.replace(/\/+$/,'');
 return url.href;
}

function decodeHtml(value){
 const decodePass=v=>String(v||'')
  .replace(/&#(\d+);/g,(_,n)=>{const code=Number(n);return code>=32&&code<=0x10ffff?String.fromCodePoint(code):' ';})
  .replace(/&#x([\da-f]+);/gi,(_,h)=>{const code=parseInt(h,16);return code>=32&&code<=0x10ffff?String.fromCodePoint(code):' ';})
  .replace(/&nbsp;/gi,' ')
  .replace(/&amp;/gi,'&')
  .replace(/&quot;/gi,'"')
  .replace(/&apos;/gi,"'")
  .replace(/&lt;/gi,'<')
  .replace(/&gt;/gi,'>');
 return decodePass(
  decodePass(String(value||'').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g,'$1'))
   .replace(/<[^>]*>/g,' ')
 ).replace(/<[^>]*>/g,' ').replace(/\s+/g,' ').trim();
}

function dedupe(articles,allowed,observedAt){
 const byLink=new Map();
 for(const article of articles){
  const canon=canonicalUrl(article?.url);
  if(!canon||!allowed(canon)||!Number.isFinite(Date.parse(article.published))||Date.parse(article.published)>observedAt+300000)continue;
  const linkKey=storyKeyUrl(canon)||canon;
  const id='story:'+createHash('sha256').update(linkKey).digest('hex');
  const prior=byLink.get(id);
  const nextTime=Date.parse(article.published);
  const priorTime=prior?Date.parse(prior.published):-Infinity;
  const keepPrior=prior&&(priorTime>nextTime||(priorTime===nextTime&&prior.titleHe&&!article.titleHe));
  const base=keepPrior?{
   ...article,
   ...prior,
   titleHe:prior.titleHe||article.titleHe,
   descriptionHe:prior.descriptionHe||article.descriptionHe,
   image:prior.image||article.image||null,
   teams:prior.teams?.length?prior.teams:article.teams,
   players:prior.players?.length?prior.players:article.players,
   topics:prior.topics?.length?prior.topics:article.topics
  }:{
   ...prior,
   ...article,
   url:canon,
   titleHe:article.titleHe||prior?.titleHe,
   descriptionHe:article.descriptionHe||prior?.descriptionHe,
   image:article.image||prior?.image||null,
   teams:article.teams?.length?article.teams:prior?.teams,
   players:article.players?.length?article.players:prior?.players,
   topics:article.topics?.length?article.topics:prior?.topics
  };
  byLink.set(id,{
   ...base,
   id,
   observedAt:new Date(observedAt).toISOString(),
   effectiveAt:base.published,
   schemaVersion:1,
   verification:'attributed_only',
   publicationRights:'unverified',
   translation:base.titleHe?'existing_translation':'untranslated'
  });
 }
 return [...byLink.values()].sort((a,b)=>Date.parse(b.published)-Date.parse(a.published));
}

// Only an explicit publisher decision can enable a new distribution channel.
function publishable(rows,approved){
 return rows.filter(row=>approved.has(row.source)&&row.publicationRights==='verified');
}

function category(title){
 for(const [key,pattern] of [
  ['injury',/injur|surgery|out for|sprain|fracture|torn |concussion|פציע|ייעדר/i],
  ['draft',/\bdraft\b|lottery|דראפט/i],
  ['trade',/\btrad(e|es|ed|ing)\b|swap|טרייד/i],
  ['contract',/contract|signs?\b|extension|waives?|buyout|free agen|חוזה/i],
  ['record',/record|historic|milestone|שיא/i]
 ])if(pattern.test(title))return key;
 return 'news';
}

const sponsored=title=>/^(?:watch:|listen:|podcast:|subscribe|newsletter:|fantasy basketball|fantasy:|odds:|picks?:|parlay:|how to watch|where to watch|live stream|tv channel|mailbag:|daily lines|best bets)|\b(?:promo code|betting odds|sportsbook|sponsored|advertorial|best bets|player props|betting picks|draftkings|fanduel|betmgm|caesars sportsbook)\b/i.test(String(title||'').trim());

function key(title){
 return String(title||'')
  .toLowerCase()
  .normalize('NFKD')
  .replace(/\p{M}/gu,'')
  .replace(/[\u2018\u2019'`]/g,"'")
  .replace(/'s\b/g,'s')
  .replace(PREFIX_PATTERN,'')
  .replace(SUFFIX_PATTERN,'')
  .replace(/[^a-z0-9א-ת]+/g,' ')
  .trim();
}

function titleTokens(title){
 const normalized=key(title);
 if(!normalized)return [];
 return [...new Set(normalized.split(' ').filter(w=>w.length>=3&&!STOP_WORDS.has(w)))];
}

function isNearDuplicate(aTitle,bTitle,aTime,bTime){
 // Negation, availability and numerical updates must not disappear as duplicate reports.
 const facts=t=>(String(t).toLowerCase().match(/\b(?:out|doubtful|questionable|probable|available|not|never|denies|ruled|play|miss|\d+(?:\.\d+)?)\b/g)||[]).sort().join(',');
 if(facts(aTitle)!==facts(bTitle))return false;
 const ka=key(aTitle),kb=key(bTitle);
 if(!ka||!kb)return false;
 if(ka===kb)return true;
 if(Number.isFinite(aTime)&&Number.isFinite(bTime)&&Math.abs(aTime-bTime)>172800000)return false;
 const ta=titleTokens(aTitle),tb=titleTokens(bTitle);
 if(ta.length<3||tb.length<3)return false;
 const setB=new Set(tb);
 let shared=0;
 for(const token of ta)if(setB.has(token))shared++;
 const minLen=Math.min(ta.length,tb.length);
 const union=ta.length+tb.length-shared;
 return (shared>=3&&shared/minLen>=0.8)||(shared>=4&&shared/union>=0.68);
}

function editorial(rows){
 const stories=new Map();
 const accepted=[];
 for(const row of rows){
  const title=row.originalTitle||row.titleHe;
  if(!title||sponsored(title))continue;
  const normalized=key(title);
  const tokenCount=normalized?normalized.split(' ').length:0;
  const k=(normalized.length>=16||tokenCount>=3)?normalized:row.url;
  const heKey=row.titleHe?key(row.titleHe):'';
  const rowTime=Date.parse(row.published);
  let prevKey=stories.has(k)?k:null;
  if(!prevKey){
   const dup=accepted.find(x=>{
    if(heKey&&x.heKey&&heKey.length>=12&&x.heKey===heKey)return true;
    return isNearDuplicate(title,x.title,rowTime,x.time);
   });
   if(dup)prevKey=dup.mapKey;
  }
  const prev=prevKey?stories.get(prevKey):null;
  if(prev){
   const merged={
    ...(prev.titleHe||!row.titleHe?row:prev),
    ...(prev.titleHe||!row.titleHe?prev:row),
    titleHe:prev.titleHe||row.titleHe,
    descriptionHe:prev.descriptionHe||row.descriptionHe,
    image:prev.image||row.image||null,
    teams:prev.teams?.length?prev.teams:row.teams,
    players:prev.players?.length?prev.players:row.players,
    topics:prev.topics?.length?prev.topics:row.topics,
    isBreaking:Boolean(prev.isBreaking||row.isBreaking)
   };
   stories.set(prevKey,merged);
   continue;
  }
  const topic=category(title);
  stories.set(k,{...row,category:topic==='news'?row.category||topic:topic,
   attribution:/\b(?:rumou?rs?|could|may|might|in talks)\b|שמוע|עשוי/i.test(title)?'rumor':
    row.source==='NBA.com'&&/official statement|press release|league announces|NBA announces/i.test(title)&&/^https:\/\/(www\.)?nba\.com\/news\//.test(row.url)?'league':'report'});
  accepted.push({mapKey:k,title,heKey,time:rowTime});
 }
 return [...stories.values()].map(row=>({...row,isBreaking:row.isBreaking===true&&row.attribution!=='rumor'}));
}

function translationQueue(){
 const retries=new Map();
 function select(rows,now,existing=[]){
  for(const [id,value] of retries)if(now-value.last>86400000)retries.delete(id);
  const priority=x=>Date.parse(x.published_at)+({'injury':4,'trade':4,'contract':2,'draft':2,'record':1}[category(x.original_title)]||0)*3600000;
  const seenKeys=new Set();
  const seenTitles=[];
  for(const item of existing){
   const raw=typeof item==='string'?item:item?.original_title;
   const t=typeof item==='object'&&item?.published_at?Date.parse(item.published_at):NaN;
   const k=key(raw);
   if(k){seenKeys.add(k);seenTitles.push({title:raw,time:t});}
  }
  return [...rows].sort((a,b)=>priority(b)-priority(a)).filter(x=>{
   const published=Date.parse(x.published_at),age=now-published,id=key(x.original_title);
   if(!id||seenKeys.has(id)||!Number.isFinite(age)||age< -300000||age>=86400000||sponsored(x.original_title))return false;
   if(seenTitles.some(prev=>isNearDuplicate(x.original_title,prev.title,published,prev.time)))return false;
   seenKeys.add(id);
   seenTitles.push({title:x.original_title,time:published});
   return !(retries.get(x.source_id)?.until>now);
  });
 }
 function defer(id,now){
  const count=(retries.get(id)?.count||0)+1;
  retries.set(id,{count,last:now,until:now+(count>=4?86400000:120000*2**count)});
 }
 function clear(id){retries.delete(id);}
 return {select,defer,clear};
}

function normalizeModelName(name){
 if(typeof name!=='string')return null;
 const cleaned=name.trim().replace(/^\/+/,'');
 if(!cleaned)return null;
 const full=cleaned.startsWith('models/')?cleaned:'models/'+cleaned;
 return /^models\/[a-z0-9][a-z0-9._-]{1,120}$/i.test(full)?full:null;
}

function modelScore(name){
 const lower=name.toLowerCase();
 if(/embedding|image|veo|tts|audio|live|robotics|computer-use|aqa|bison|gecko/i.test(lower))return -1;
 if(!/flash.*lite/i.test(lower))return -1;
 const isStable=!/preview|exp|experimental/i.test(lower);
 if(lower==='models/gemini-3.5-flash-lite')return 100;
 if(/^models\/gemini-3[.\-]5-flash-lite/.test(lower))return isStable?95:90;
 if(lower==='models/gemini-3.1-flash-lite')return 80;
 if(/^models\/gemini-3[.\-]1-flash-lite/.test(lower))return isStable?75:70;
 if(lower==='models/gemini-flash-lite-latest')return 65;
 if(lower==='models/gemini-2.5-flash-lite')return 60;
 if(/^models\/gemini-2[.\-]5-flash-lite/.test(lower))return isStable?55:50;
 return isStable?35:30;
}

function rankFlashLiteModels(models,blocked=new Set()){
 const ranked=[];
 const seen=new Set();
 for(const item of Array.isArray(models)?models:[]){
  if(!Array.isArray(item?.supportedGenerationMethods)||!item.supportedGenerationMethods.includes('generateContent'))continue;
  if(item.state==='DEPRECATED'||/deprecated/i.test(item.description||''))continue;
  const name=normalizeModelName(item.name);
  if(!name||seen.has(name)||blocked.has(name))continue;
  const score=modelScore(name);
  if(score<0)continue;
  seen.add(name);
  ranked.push({name,score});
 }
 ranked.sort((a,b)=>b.score-a.score||a.name.localeCompare(b.name));
 return ranked.map(x=>x.name);
}

function buildGeminiPayload({prompt,systemInstruction,model,json=false,temperature=0.2,maxOutputTokens}){
 const generationConfig={temperature};
 if(json)generationConfig.responseMimeType='application/json';
 if(Number.isInteger(maxOutputTokens)&&maxOutputTokens>0)generationConfig.maxOutputTokens=maxOutputTokens;
 // Gemini 3.x Flash-Lite uses thinkingLevel ('minimal') instead of legacy thinkingBudget.
 if(typeof model==='string'&&/models\/gemini-3/i.test(model)){
  generationConfig.thinkingConfig={thinkingLevel:'minimal'};
 }
 const body={contents:[{role:'user',parts:[{text:String(prompt||'')}]}],generationConfig};
 if(systemInstruction)body.systemInstruction={parts:[{text:String(systemInstruction)}]};
 return body;
}

function extractGeminiText(response){
 const parts=response?.candidates?.[0]?.content?.parts;
 if(!Array.isArray(parts))throw Error('Empty Gemini response');
 const text=parts.filter(p=>p&&p.thought!==true&&typeof p.text==='string').map(p=>p.text).join('').trim();
 if(!text)throw Error('Empty Gemini response');
 return text;
}

function parseGeminiJson(response){
 let text=extractGeminiText(response);
 text=text.replace(/^```(?:json)?\s*/i,'').replace(/\s*```$/,'').trim();
 try{return JSON.parse(text);}catch{
  const firstArr=text.indexOf('['),lastArr=text.lastIndexOf(']');
  if(firstArr>=0&&lastArr>firstArr){
   try{return JSON.parse(text.slice(firstArr,lastArr+1));}catch{}
  }
  const firstObj=text.indexOf('{'),lastObj=text.lastIndexOf('}');
  if(firstObj>=0&&lastObj>firstObj){
   return JSON.parse(text.slice(firstObj,lastObj+1));
  }
  throw Error('Invalid Gemini JSON');
 }
}

function cleanHebrewText(value){
 return decodeHtml(String(value||''))
  .replace(/\*\*([^*]+)\*\*/g,'$1')
  .replace(/__([^_]+)__/g,'$1')
  .replace(/^[#>*\-\s]+/gm,'')
  .replace(/\s+/g,' ')
  .trim();
}

function validateHebrewArticle(item){
 if(!item||typeof item.title!=='string'||typeof item.summary!=='string')return null;
 const title=cleanHebrewText(item.title);
 const summary=cleanHebrewText(item.summary);
 if(title.length<4||title.length>300||summary.length<8||summary.length>1500)return null;
 const heTitle=(title.match(/[א-ת]/g)||[]).length;
 const heSummary=(summary.match(/[א-ת]/g)||[]).length;
 if(heTitle<3||heSummary<5)return null;
 const latinTitle=(title.match(/[A-Za-z]/g)||[]).length;
 if(latinTitle>12&&heTitle<latinTitle*0.5)return null;
 if(title.length>25&&title===summary)return null;
 return {
  title,
  summary,
  category:Number.isFinite(item.importance)&&item.importance<40?'low_priority':
   ['trade','injury','record','game','contract','analysis','news'].includes(item.category)?item.category:'news',
  is_breaking:item.is_breaking===true&&Number.isFinite(item.importance)&&item.importance>=85
 };
}

function parseFeedXml(xml,sourceName,safeUrl,maxItems=20){
 const source=String(xml||'');
 const rss=[...source.matchAll(/<item(?:\s[^>]*)?>([\s\S]*?)<\/item>/gi)];
 const atom=rss.length?[]:[...source.matchAll(/<entry(?:\s[^>]*)?>([\s\S]*?)<\/entry>/gi)];
 const nodes=(rss.length?rss:atom).slice(0,maxItems);
 const out=[];
 for(const m of nodes){
  const block=m[1];
  const field=k=>decodeHtml(block.match(new RegExp('<'+k+'(?:\\s[^>]*)?>([\\s\\S]*?)</'+k+'>','i'))?.[1]);
  let link=field('link');
  if(!link){
   const hrefMatch=block.match(/<link\b[^>]*\bhref=(["'])([^"']+)\1[^>]*>/i);
   link=hrefMatch?decodeHtml(hrefMatch[2]):'';
  }
  const canon=canonicalUrl(link);
  const title=field('title');
  const rawDate=field('pubDate')||field('published')||field('updated')||field('dc:date');
  const date=Date.parse(rawDate);
  if(!canon||!safeUrl(canon)||!title||!Number.isFinite(date))continue;
  const reporter=field('dc:creator')||decodeHtml(block.match(/<author(?:\s[^>]*)?>[\s\S]*?<name(?:\s[^>]*)?>([\s\S]*?)<\/name>[\s\S]*?<\/author>/i)?.[1])||field('author')||null;
  const summary=field('description')||field('summary')||field('content:encoded')||field('content')||'';
  out.push({
   source_id:createHash('sha256').update(canon).digest('hex'),
   source_name:sourceName,
   reporter:reporter||null,
   original_url:canon,
   original_title:title.slice(0,300),
   original_summary:summary.slice(0,500),
   image_url:null,
   published_at:new Date(date).toISOString()
  });
 }
 return out;
}

module.exports={
 dedupe,
 publishable,
 category,
 editorial,
 translationQueue,
 key,
 sponsored,
 canonicalUrl,
 storyKeyUrl,
 isNearDuplicate,
 decodeHtml,
 normalizeModelName,
 rankFlashLiteModels,
 buildGeminiPayload,
 extractGeminiText,
 parseGeminiJson,
 cleanHebrewText,
 validateHebrewArticle,
 parseFeedXml
};
