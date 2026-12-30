/** End-to-end checks run from a clean clone. Only the disposable test directory is mutated. */
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { planGame, forge, updateProject, checkProject } from '../lib/forge.mjs';
import { GENRE_IDS,loadGenreBuilders } from '../lib/genres.mjs';
import { mergeContent, readContentSnapshot, writeContentSnapshot } from '../lib/update.mjs';
import { solve,trace } from '../rules/prism.js';
import { auditProject } from '../lib/audit.mjs';
import { Run } from '../lib/run.mjs';

const home = fs.mkdtempSync(path.join(os.tmpdir(),'xiaobao-test-'));
const read = f=>fs.readFileSync(f,'utf8');
const json = f=>JSON.parse(read(f));
const write = (f,data)=>fs.writeFileSync(f,JSON.stringify(data,null,2));
const here = path.dirname(fileURLToPath(import.meta.url));
const check = async (name,fn)=>{await fn(); console.log('✓ '+name);};
const quick = process.argv.includes('--quick');
const forgeLocal = async (dir,opts={})=>{
  const r = await forge({dir,check:false,...opts});
  assert.equal(r.ok,true,JSON.stringify(r.error || r.delivery));
  return r;
};
try {
  await check('runtime routing and invalid selections',async()=>{
    assert.equal(planGame('不用 Godot、Cocos，合成塔防').runtime,'html');
    assert.equal(planGame('3D 开放世界的骨骼模型').reason.recommendedEngine,'godot');
    assert.equal(planGame('制作 3D 跑酷').renderer,'webgl');
    assert.equal(planGame('Cocos 经营').runtime,'cocos-bridge');
    assert.equal(planGame('多场景+Prefab 合成塔防').reason.recommendedEngine,'cocos');
    assert.equal(planGame('纯文字逻辑推理').reason.supported,false);
    assert.throws(()=>planGame('打捞',{engine:'html',runtime:'cocos-native'}));
    assert.throws(()=>planGame('打捞',{levels:'10.4'}));
    const r=await forge({dir:home+'/bad',brief:'Godot 3D 跑酷'});
    assert.equal(r.error.code,'E_ENGINE_GENRE');
  });
  const builders=await loadGenreBuilders();
  await check('all genres generate 60 stages and every stage belongs to a chapter',async()=>{
    for (const genre of GENRE_IDS) {
      const c=builders[genre].buildContent(planGame('游戏',{genre,levels:60,seed:73}));
      assert.equal(c.levels.length,60,genre);
      assert.deepEqual(c.chapters.flatMap(ch=>ch.levels),c.levels.map(l=>l.id),genre);
    }
  });
  await check('seeded optical puzzles, reachability and optimality',async()=>{
    for (const seed of [0,1,2,703,4294967295]) {
      const p=planGame('折光解谜',{levels:60,seed});
      const levels=builders.prism.buildContent(p).levels;
      assert.deepEqual(levels,builders.prism.buildContent(p).levels);
      for(const l of levels) {
        const steps=solve(l,l.mask);
        assert.equal(steps.length,l.par);
        assert.ok(steps.length>0);
        assert.ok(trace(l,steps.reduce((mask,i)=>mask^(1<<i),l.mask)).won);
        if (l.mirrors.length<=6) {
          // Independent enumeration on small boards.
          for(let mask=0;mask<2**l.mirrors.length;mask++) {
            if(trace(l,mask).won) assert.ok((mask^l.mask).toString(2).replace(/0/g,'').length>=l.par);
          }
        }
      }
    }
  });
  const dir=home+'/authored', specPath=dir+'/design/game-spec.json';
  const md=home+'/game.md',csv=home+'/levels.csv',table=home+'/game.json';
  await check('brief + markdown + CSV → typed editable native data',async()=>{
    fs.writeFileSync(md,'# 深蓝航线\n\n钩爪打捞，竖屏，限时 88 秒\n');
    fs.writeFileSync(csv,'关卡,名称,目标,时限秒,外部备注\n'+Array.from({length:6},(_,i)=>[i+1,'潮汐'+i,500+i,i===2?67:'','备选'].join(',')).join('\n'));
    const r=await forgeLocal(dir,{files:[md,csv],seed:0});
    const c=readContentSnapshot(dir);
    assert.equal(c.genre,'hook');
    assert.equal(c.levels[0].sec,88);assert.equal(c.levels[2].sec,67);
    assert.equal(c.levels[3].target,503);assert.equal(c.levels[3].name,'潮汐3');
    assert.equal(c.levels[3].star3,805);
    assert.deepEqual(r.mapping.unmapped,['外部备注']);
    assert.equal(json(specPath).seed,0);
    assert.ok(!fs.existsSync(dir+'/js/gl3d.js'));
    assert.ok(!read(dir+'/'+r.singleFile).includes('class GLApp'));
    assert.ok(!read(dir+'/'+r.singleFile).includes('class Designer'));
  });
  await check('Markdown level rows and source locators',async()=>{
    const f=home+'/rows.md';
    fs.writeFileSync(f,'# 轻松打砖块\n| 关卡 | 名称 | 生命 |\n| --- | --- | --- |\n'+Array.from({length:6},(_,i)=>'| '+(i+1)+' | 青石 | '+(i+1)+' |').join('\n'));
    await forgeLocal(home+'/md',{files:[f]});
    assert.equal(readContentSnapshot(home+'/md').levels[4].lives,5);
    assert.equal(json(home+'/md/design/game-spec.json').levels.table[0].source.locator.row,4);
  });
  await check('JSON → real overrides, zero values and validation',async()=>{
    const levels=Array.from({length:6},(_,i)=>({id:i+1,startGold:0,baseHp:140,waveCount:3}));
    write(table,{levels});
    await forgeLocal(home+'/json',{brief:'合成塔防',files:[table]});
    const c=readContentSnapshot(home+'/json');
    assert.equal(c.levels[4].startGold,0);assert.equal(c.levels[4].waves.length,3);
    levels[0].baseHp=-1; write(table,{levels});
    const r=await forge({dir:home+'/bad-level',brief:'合成塔防',files:[table],check:false});
    assert.equal(r.ok,false);
    assert.ok(!fs.existsSync(home+'/bad-level/dist'));
  });
  await check('preview is read-only, unrelated user changes survive repeated updates',async()=>{
    const c=readContentSnapshot(dir);
    c.levels[0].items=23;
    writeContentSnapshot(dir,c);
    const script=dir+'/js/rules/hook.js';
    fs.appendFileSync(script,'\n// custom input behavior\n');
    const spec=json(specPath);
    spec.levels.table[0].target=750;
    write(specPath,spec);
    const file=dir+'/delivery/latest-run.json', before=read(file);
    const inventory=fs.readdirSync(dir,{recursive:true}).sort();
    const p=await updateProject({dir,preview:true});
    assert.ok(p.ok,JSON.stringify(p.error));assert.equal(p.conflicts.length,0);
    assert.deepEqual(fs.readdirSync(dir,{recursive:true}).sort(),inventory);
    assert.equal(read(file),before);
    assert.equal(readContentSnapshot(dir).levels[0].target,500);
    for (const target of [750,790]) {
      spec.levels.table[0].target=target;write(specPath,spec);
      const u=await updateProject({dir,check:false});
      assert.ok(u.ok,JSON.stringify(u.error));
      const lv=readContentSnapshot(dir).levels[0];
      assert.equal(lv.target,target);assert.equal(lv.items,23);
      assert.ok(read(script).includes('custom input behavior'));
      assert.ok(fs.existsSync(dir+'/delivery/archive/'+u.runId+'/js/content.js'));
    }
  });
  await check('simultaneous edits produce candidates without partially updating the game',async()=>{
    const spec=json(specPath);spec.levels.table[0].items=19;
    const current=read(dir+'/js/content.js'), manifest=read(dir+'/delivery/generation-manifest.json');
    const f=home+'/alternative.json';write(f,spec);
    const u=await updateProject({dir,specPath:f,check:false});
    assert.equal(u.error?.code,'E_UPDATE_CONFLICT');
    assert.ok(fs.existsSync(dir+'/'+u.candidates[0].candidate));
    assert.equal(read(dir+'/js/content.js'),current);
    assert.equal(read(dir+'/delivery/generation-manifest.json'),manifest);
    assert.notEqual(json(specPath).levels.table[0].items,19);
    const m=mergeContent({'a.b':1,deleted:2,keep:1},{'a.b':3,keep:1},{'a.b':1,deleted:2,keep:5});
    assert.deepEqual(m.content,{'a.b':3,keep:5});
  });
  await check('editor patch applies once and rejects stale replay',async()=>{
    const c=readContentSnapshot(dir);
    const f=home+'/patch.json';
    write(f,{kind:'xiaobao.levels.v1',slug:c.slug,genre:c.genre,rows:[{id:3,before:{sec:67},changes:{sec:99}}]});
    const u=await updateProject({dir,specPath:f,check:false});
    assert.ok(u.ok,JSON.stringify(u.error));
    assert.equal(readContentSnapshot(dir).levels[2].sec,99);
    assert.equal((await updateProject({dir,specPath:f,check:false})).error?.code,'E_LEVEL_PATCH');
  });
  await check('multi-file publish rolls back a failed rename',async()=>{
    const d=home+'/transaction';
    const run=new Run({dir:d,command:'test'});
    fs.writeFileSync(d+'/first','old');fs.writeFileSync(d+'/blocked','file');
    fs.writeFileSync(run.staging+'/a','new');fs.writeFileSync(run.staging+'/b','second');
    assert.throws(()=>run.publish([{from:run.staging+'/a',to:d+'/first'},{from:run.staging+'/b',to:d+'/blocked/sub'}]));
    assert.equal(read(d+'/first'),'old');assert.equal(read(run.staging+'/a'),'new');
  });
  if (!quick) {
    const project=home+'/audit';
    const r=await forgeLocal(project,{brief:'《夜航折光》折光解谜，18关',check:true});
    assert.equal(r.delivery.status,'pass',JSON.stringify(r.delivery));
    await check('designer changes runtime and runs bot in browser',async()=>{
      const v=spawnSync(process.execPath,[path.join(here,'headless.mjs'),'--project',project,'--page','designer.html','--designer-test'],{encoding:'utf8',timeout:60000});
      assert.equal(v.status,0,v.stderr+v.stdout);
    });
    await check('touch puzzle, undo, win, advance and restore progress',async()=>{
      const v=spawnSync(process.execPath,[path.join(here,'headless.mjs'),'--project',project,'--page',r.singleFile,'--w','390','--h','844','--flow','--prism-test'],{encoding:'utf8',timeout:60000});
      assert.equal(v.status,0,v.stderr+v.stdout);
    });
    await check('six independent corruptions are detected and the restored game passes',async()=>{
      const audit=()=>auditProject({dir:project,write:false});
      const original=await audit();assert.equal(original.status,'pass',JSON.stringify(original.checks));
      const tamper=async (file,change,expected)=>{
        const f=project+'/'+file, pristine=read(f);
        try {
          fs.writeFileSync(f,change(pristine));
          const a=await audit();
          assert.ok(a.checks.some(c=>c.id===expected && c.status==='fail'),expected);
        } finally {fs.writeFileSync(f,pristine);}
      };
      const change=edit=>s=>{const j=JSON.parse(s);edit(j);return JSON.stringify(j);};
      await tamper(r.singleFile,s=>s+'<!-- modified -->','A5-build');
      await tamper('design/game-spec.json',change(s=>s.title+='改'),'A1-identity');
      await tamper('design/game-spec.json',change(s=>s.levels.table[0].slack=13),'A2-levels');
      await tamper('delivery/generation-manifest.json',change(s=>s.specHash='old'),'A4-manifest');
      await tamper('check-report.json',change(s=>s.runId='old'),'A6-run');
      await tamper('check-report.json',change(s=>s.browser.flow.events=[]),'A10-touch');
      assert.equal((await audit()).status,'pass');
    });
    await check('incomplete checks never count as browser passes',async()=>{
      const r=await checkProject(project,{browser:false});
      assert.equal(r.delivery.status,'incomplete');
      assert.ok(r.delivery.missing.includes('browser'));
      assert.notEqual((await auditProject({dir:project,write:false})).status,'pass');
    });
  }
} finally {fs.rmSync(home,{recursive:true,force:true});}
