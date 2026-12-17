'use strict';

function rateLimit({limit,windowMs,now=Date.now,maxEntries=10000}){
 if(!Number.isInteger(limit)||limit<1||!Number.isFinite(windowMs)||windowMs<1||!Number.isInteger(maxEntries)||maxEntries<1)throw new TypeError('Invalid rate limit');
 const entries=new Map();
 const overflow=Symbol('overflow');
 let lastSweep=0;
 return function limitRequests(req,res,next){
  const time=now();
  let key=String(req.ip||req.socket?.remoteAddress||'unknown');
  if(time-lastSweep>=windowMs){
   for(const [ip,entry] of entries)if(entry.until<=time)entries.delete(ip);
   lastSweep=time;
  }
  let entry=entries.get(key);
  if(!entry||entry.until<=time){
   if(!entry&&entries.size>=maxEntries)key=overflow;
   entry=entries.get(key);
  }
  if(!entry||entry.until<=time){
   entry={count:0,until:time+windowMs};
   entries.set(key,entry);
  }else{
   entries.delete(key);
   entries.set(key,entry);
  }
  entry.count++;
  if(entry.count>limit){
   const retry=Math.max(1,Math.ceil((entry.until-time)/1000));
   res.set('Retry-After',String(retry));
   return res.status(429).json({error:'Too many requests'});
  }
  next();
 };
}

module.exports={rateLimit};
