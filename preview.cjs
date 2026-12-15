'use strict';
// Standalone, read-only demo. Never inherit database or provider credentials.
const fs=require('node:fs'),os=require('node:os'),path=require('node:path');
for(const key of Object.keys(process.env)){
 if(!['PORT','PATH','TZ','TMPDIR','NODE_ENV'].includes(key))delete process.env[key];
}
process.env.DATA_DIR=fs.mkdtempSync(path.join(os.tmpdir(),'arena-demo-'));
process.env.DISABLE_PUSH='1';
process.env.ARENA_FEED_REFRESH='0';
process.env.ARENA_PREFERENCES='1';
process.env.ARENA_DEMO='1';
global.fetch=async()=>{throw Error('Network disabled in snapshot preview');};
require('./app');
