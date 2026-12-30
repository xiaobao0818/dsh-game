/** Repeatable release matrix. Reports contain no user paths or source material. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {forge} from '../lib/forge.mjs';
import {GENRE_IDS} from '../lib/genres.mjs';
import {auditProject} from '../lib/audit.mjs';

const root=fs.mkdtempSync(path.join(os.tmpdir(),'xiaobao-matrix-'));
const out=process.argv.indexOf('--json');
const browser=process.argv.includes('--browser');
const results=[];
try {
  for(const seed of [0,703,20261230]) {
    for(const genre of GENRE_IDS) {
      const dir=path.join(root,genre+'-'+seed);
      const withChrome=browser && seed===703;
      const r=await forge({dir,genre,seed,brief:'完整游戏',levels:60,browser:withChrome});
      const {sim,singlefile,browser:scene}=r.checks?.stats || {};
      const audit=withChrome ? await auditProject({dir,write:false}) : null;
      const ok=r.ok && r.levels===60 && sim?.wins===60 && sim.total===60 && sim.idleWins===0 && sim.idleTotal===60
        && singlefile?.external===0 && (withChrome ? scene?.flow?.ok && audit?.ok && r.delivery.status==='pass'
        : r.delivery.status==='incomplete' && r.delivery.missing.join(',')==='browser');
      const row={genre,seed,ok:!!ok,wins:sim?.wins,total:sim?.total,idleWins:sim?.idleWins,idleTotal:sim?.idleTotal,
        kb:singlefile?.kb,sha256:singlefile?.sha256,browser:withChrome?{touch:scene?.flow?.ok,fps:scene?.fps,viewport:scene?.viewport}:null,
        audit:audit?.status || null};
      results.push(row);
      console.log(genre,seed,row.wins+'/'+row.total,'idle='+row.idleWins,withChrome?'Chrome '+row.browser.fps+' fps '+row.audit:'sim',ok?'✓':'FAIL');
      if(!ok) console.error(r.error,r.delivery,audit?.checks?.filter(c=>c.status!=='pass'));
    }
  }
} finally {fs.rmSync(root,{recursive:true,force:true});}
const summary={ok:results.every(r=>r.ok),scenarios:results.length,
  wins:results.reduce((n,r)=>n+(r.wins||0),0), idleWins:results.reduce((n,r)=>n+(r.idleWins||0),0),
  touchPassed:results.filter(r=>r.browser?.touch).length, auditPassed:results.filter(r=>r.audit==='pass').length};
if(out>=0) fs.writeFileSync(path.resolve(process.argv[out+1]),JSON.stringify({summary,results},null,2)+'\n');
console.log(summary);
if(!summary.ok) process.exitCode=1;
