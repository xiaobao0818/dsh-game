/** Generate new projects from fixtures, then interact with their offline builds
 * through Chrome. Run with --out <new directory> to keep portable evidence. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import {fileURLToPath} from 'node:url';
import {spawnSync} from 'node:child_process';
import assert from 'node:assert/strict';
import {forge} from '../lib/forge.mjs';
import {auditProject} from '../lib/audit.mjs';

const engine=fileURLToPath(new URL('..',import.meta.url));
const opt=process.argv.indexOf('--out');
const out=opt<0?null:path.resolve(process.argv[opt+1]);
if(out)fs.mkdirSync(out);
const work=fs.mkdtempSync(path.join(os.tmpdir(),'xb-play-'));
const results=[];
function browser(dir,args){
  const r=spawnSync(process.execPath,[engine+'/tools/headless.mjs','--project',dir,...args],{encoding:'utf8',timeout:115000});
  assert.equal(r.status,0,String(r.error||r.stderr||r.stdout).slice(-1200));
  const report=JSON.parse(r.stdout);
  assert.ok(report.ok);
  return report;
}
try{
  for(const key of ['tide','port','orbit']){
    const dir=path.join(work,key),fixture=engine+'/examples/'+key;
    const files=[fixture+(key==='port'?'/brief.txt':'/brief.md')];
    if(key!=='orbit')files.push(fixture+'/levels.csv');
    const program=key==='port'?null:{...JSON.parse(fs.readFileSync(fixture+'/program.json','utf8')),source:fs.readFileSync(fixture+'/game.js','utf8')};
    const r=await forge({dir,files,program,seed:412});
    assert.equal(r.delivery?.status,'pass',JSON.stringify(r.error||r.delivery));
    const a=await auditProject({dir,write:false});
    assert.ok(a.ok,JSON.stringify(a.checks.filter(c=>c.status!=='pass')));
    assert.ok(a.checks.some(c=>c.id==='A16-behavior'&&c.status==='pass'));
    console.log(r.title,'replay',r.original.replayed,'audit',a.counts);
    const size=key==='orbit'?['--w','844','--h','390']:['--w','390','--h','844'];
    const played=browser(dir,['--page',r.singleFile,...size,'--flow','--original-test']);
    assert.ok(played.progression?.reload&&played.progression?.lossTaps&&played.progression?.wonTaps);
    const editor=key==='tide'?browser(dir,['--page','designer.html','--w','1320','--h','880','--designer-test',
      ...(out?['--shot',path.join(out,'original-editor.png')]:[])]).editor:null;
    if(editor)assert.equal(editor.actual,editor.expected);
    console.log(r.title,played.progression,editor||'');
    const stats=r.checks.stats;
    results.push({key,title:r.title,input:program?'program + brief':'Chinese text compiler + CSV',
      levels:r.levels,seed:r.seed,hash:stats.singlefile.sha256,bytes:stats.singlefile.bytes,
      replay:r.original,sim:{wins:stats.sim.wins,idleWins:stats.sim.idleWins},touch:played.flow,progression:played.progression,
      errors:played.errors,audit:a.counts,editor});
    if(out){
      fs.copyFileSync(path.join(dir,r.singleFile),path.join(out,key+'.html'));
      fs.copyFileSync(path.join(dir,'shots','play.png'),path.join(out,key+'.png'));
    }
  }
  if(out)fs.writeFileSync(path.join(out,'matrix.json'),JSON.stringify(results,null,2)+'\n');
}finally{fs.rmSync(work,{recursive:true,force:true});}
