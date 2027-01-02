// Runs lock.js, stats.js or any other script here that needs no picture in node instead of a browser, many times faster.
// node node.js lock.js args     PATCH=1 as for page.js
globalThis.sq2=v=>v*v; const fs=require('fs'),path=require('path'),run=require('../page.js')({patch:require('./patch.js')(process.env.PATCH)}); globalThis.BI=b=>{ const i=run('BATTLES').findIndex(q=>q.id===b); return i<0?+b:i; };
(async()=>{ while(!run('CORE.ready||CORE.failed')) await new Promise(r=>setTimeout(r,5)); if(run('CORE.failed')) throw run('CORE.failed'); await new Promise(r=>setTimeout(r,20));
  run('hud=()=>{}'); const p={evaluate:async(f,a)=>run('('+f+')')(a)},args=process.argv.slice(3); await eval('(async()=>{'+fs.readFileSync(path.resolve(__dirname,process.argv[2]),'utf8')+'})()'); process.exit(0); })().catch(e=>{ console.log('FAILED',e.stack.slice(0,900)); process.exit(1); });
