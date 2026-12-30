/** Offline tests. Scripted responses verify both AI transports without a paid model. */
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import http from 'node:http';
import assert from 'node:assert/strict';
import {execFile} from 'node:child_process';
import {promisify} from 'node:util';
import {fileURLToPath} from 'node:url';
import {apply} from '../../index.js';
import {planGame,forge,updateProject,buildSpec} from '../lib/forge.mjs';
import {verifyOriginal,buildOriginal,checkProgram} from '../lib/original.mjs';
import {withOriginal} from '../studio/original.mjs';
import {auditProject} from '../lib/audit.mjs';
import {readContentSnapshot} from '../lib/update.mjs';
import {createRule} from '../rules/original.js';
import {GENRE_IDS} from '../lib/genres.mjs';
const root=fileURLToPath(new URL('..',import.meta.url)),work=fs.mkdtempSync(path.join(os.tmpdir(),'xb-author-'));
const read=f=>fs.readFileSync(f,'utf8'),json=f=>JSON.parse(read(f));
const sample=k=>root+'/examples/'+k;
function fixture(k){return {...json(sample(k)+'/program.json'),source:read(sample(k)+'/game.js')};}
const brief='《潮汐渡口》潮水每回合涨落交替，接到旅客后才能去灯塔。';
const design={loop:'划船，接客，返航',choice:'等潮或绕行',progression:'旅客增加',visual:'海岛与灯塔',
  requirements:[{quote:'潮水每回合涨落交替',behavior:'每次操作切换潮位',test:'点等潮，比较亮起的航线'}]};
const results=[];
const test=async(name,run)=>{await run();results.push(name);console.log('✓',name);};
const code=p=>['\x60\x60\x60json',JSON.stringify({...p,source:undefined}),'\x60\x60\x60','\x60\x60\x60js',p.source,'\x60\x60\x60'].join('\n');
const tide=fixture('tide');
const tmp=key=>path.join(work,key);
const options={brief,dir:tmp('host'),check:false};
const dispose=[];
try{
  await test('title, incidental keywords and mixed mechanics do not force a built-in genre',async()=>{
    for(const b of ['《黄金矿工》文字推理','海底解谜，选择证词','塔防结合卡牌','经营推理酒馆','每次翻页都能回溯时间']){
      const p=planGame(b);assert.equal(p.genre,'original',b);assert.equal(p.reason.requiresAuthoring,true);
    }
    assert.equal(planGame('钩爪打捞').genre,'hook');
    assert.equal(planGame('钩爪打捞',{genre:'original'}).genre,'original');
    assert.equal(planGame('只需要一个小游戏',{genre:'original',levels:1}).levelCount,1);
    assert.ok(!GENRE_IDS.includes('original'));
  });
  await test('two previously unregistered programs pass replay from fresh state',async()=>{
    for(const k of ['tide','orbit']){
      const p=fixture(k),c=buildOriginal(planGame(brief,{program:p}));
      const proof=await verifyOriginal(c);
      assert.equal(proof.replayed,p.count);assert.ok(proof.loss);
    }
  });
  await test('resource names, costs, products and goals compile straight from text',async()=>{
    for(const b of ['初始甘蔗2，蔗糖0，点心0；压榨：消耗1甘蔗，获得2蔗糖；烘焙：消耗2蔗糖，获得1点心；目标点心达到2；限5步；补货：获得1甘蔗',
      '初始体力4，邮票0；补给：获得1体力；投递：消耗2体力，获得3邮票；目标邮票达到6；限4步']){
      const p=planGame(b);assert.equal(p.genre,'original');
      assert.equal((await verifyOriginal(buildOriginal(p))).replayed,1);
    }
    const r=await forge({files:[sample('port')+'/brief.txt',sample('port')+'/levels.csv'],dir:tmp('port'),check:false});
    assert.ok(r.ok,r.error?.message);assert.equal(r.original.replayed,6);
    assert.equal(readContentSnapshot(r.dir).levels.at(-1).quota,7);
  });
  await test('VM rejects host access, unbounded code, invalid draw commands and reserved keys',async()=>{
    assert.throws(()=>checkProgram({...tide,tuning:[{...tide.tuning[0],key:'constructor'}]}));
    const c=buildOriginal(planGame(brief,{program:tide,levels:1}));
    const run=source=>verifyOriginal({...c,original:{...tide,source}});
    await run("if(typeof process!=='undefined'||typeof fetch!=='undefined'||typeof require!=='undefined'||typeof document!=='undefined')throw Error('host API');\n"+tide.source);
    await assert.rejects(run('while(true){}\n'+tide.source),/超时|interrupt/);
    await assert.rejects(run(tide.source.replace('sea(g,t);','g.text(1,NaN,0,30,"red");')),/绘制参数/);
    await assert.rejects(run(tide.source+'\nfunction bot(){return [-2,1]}'),/越界/);
  });
  await test('a solvable game still fails when its player action contradicts a required behavior',async()=>{
    const c=buildOriginal(planGame(brief,{program:tide,levels:1}));
    await assert.rejects(verifyOriginal(c,[{...tide.probes[0],expect:{tide:1}}]),/需求测试/);
    assert.equal((await verifyOriginal(c,tide.probes)).assertions.length,1);
  });
  await test('no premature win, ghost bot victory or missing failure route',async()=>{
    const c=buildOriginal(planGame(brief,{program:tide,levels:1}));
    const run=patch=>verifyOriginal({...c,original:{...tide,...patch}});
    await assert.rejects(run({source:tide.source+'\nfunction outcome(){return "won"}'}),/未操作/);
    await assert.rejects(run({loss:[[360,1110]]}),/失败路径/);
    await assert.rejects(run({source:tide.source+'\nlet cheat=false;function bot(){cheat=true;return [360,1110]}function outcome(s){return cheat?"won":s.fuel<=0?"lost":"playing"}'}),/replay/);
    const r=createRule({content:c,level:c.levels[0],W:720,H:1280,finish(){}});
    try {r.init();const start=r.state();r.play([360,1110]);assert.equal(r.state().tide,1-start.tide);assert.equal(r.state().fuel,start.fuel-1);}finally{r.dispose();}
  });
  await test('Harness session reads sources, repairs invalid JS, preserves quote and publishes once',async()=>{
    const tools=new Map(),calls=[];
    const llm={prepareCall:async()=>({stream:async function*(payload){
      calls.push(payload.messages[0].content[0].text);
      const text= calls.length===1?JSON.stringify(design):code(calls.length===2?{...tide,source:'function broken('}:tide);
      yield {type:'text-delta',text};
    }})};
    const ctx={get:k=>k==='llm'?llm:null,effect(f){dispose.push(f());},tools:{register(t){tools.set(t.name,t);}},
      skills:{registerProvider(){}},inject(_,cb){cb(ctx);},logger:{warn(){}}};
    apply(ctx);
    const r=await tools.get('game_forge').execute({...options,files:sample('tide')+'/brief.md,'+sample('tide')+'/levels.csv'},
      {agent:{model:{current:()=>({provider:'mock',model:'offline'})}}});
    assert.ok(r.ok,JSON.stringify(r.error));assert.equal(r.creation.attempts.length,2);
    assert.ok(calls[0].includes('划一条小船')||calls[0].includes('划船'));assert.ok(calls[2].includes('上一版未通过'));
    assert.equal(r.original.replayed,9);assert.equal(r.genre,'original');
    assert.ok(!read(r.dir+'/'+r.singleFile).includes('潮水每回合涨落交替'));
    assert.ok(read(r.dir+'/docs/creative-design.json').includes('涨落交替'));
    assert.equal(readContentSnapshot(r.dir).levels.at(-1).guests,3);
  });
  await test('source-only update is previewable and unsolvable changes cannot overwrite the project',async()=>{
    const dir=options.dir,sourcePath=tmp('new.js'),before=read(dir+'/js/content.js');
    fs.writeFileSync(sourcePath,tide.source+'\nfunction bot(){return null}');
    const bad=await updateProject({dir,sourcePath,check:false});
    assert.equal(bad.ok,false);assert.equal(read(dir+'/js/content.js'),before);
    fs.writeFileSync(sourcePath,tide.source.replace('400+s.fuel','450+s.fuel'));
    assert.equal((await updateProject({dir,sourcePath,preview:true})).ok,true);
    assert.equal(read(dir+'/js/content.js'),before);
    const r=await updateProject({dir,sourcePath,check:false});
    assert.ok(r.ok,JSON.stringify(r.error));assert.equal(readContentSnapshot(dir).original.source,read(sourcePath));
    const f=tmp('change.json');const {slug,genre}=readContentSnapshot(dir);
    fs.writeFileSync(f,JSON.stringify({kind:'xiaobao.levels.v1',slug,genre,rows:[{id:2,before:{fuel:10},changes:{fuel:11}}]}));
    const patch=await updateProject({dir,specPath:f,check:false});
    assert.ok(patch.ok,patch.error?.message);assert.equal(readContentSnapshot(dir).levels[1].fuel,11);
  });
  await test('studio edits guest source without touching the VM or rule adapter',async()=>{
    const dir=options.dir;
    const {quickEdit}=await import('../studio/quick-edit.mjs');
    const {projectMeta}=await import('../studio/projects.mjs');
    const before=read(dir+'/js/rules/original.js');
    const sampleReply={summary:'更改提示用语',edits:[{file:'game.js',find:'旅客已上船，驶向灯塔',replace:'旅客上船了，请返航'}]};
    const host={stream(){},prepareCall:async()=>({stream:async function*(){yield {type:'text-delta',text:JSON.stringify(sampleReply)};}})};
    const run=()=>quickEdit({get:k=>k==='llm'?host:null},{project:projectMeta(dir),route:{provider:'mock',model:'fixture'},instruction:'更改提示用语',skipVerify:true});
    const good=await run();
    assert.ok(good.ok,good.error);
    const src=readContentSnapshot(dir).original.source;
    assert.ok(src.includes('旅客上船了，请返航'));
    assert.equal(read(dir+'/js/rules/original.js'),before);
    sampleReply.edits=[{file:'game.js',find:'s.tide=1-s.tide;',replace:'s.tide=0;'}];
    const bad=await run();
    assert.equal(bad.ok,false);
    assert.equal(readContentSnapshot(dir).original.source,src);
  });
  await test('malformed design, invented quote, missing model and failed repairs leave no project',async()=>{
    const dir=tmp('reject');let n=0;
    for(const [request,expected] of [[null,'E_AUTHOR_REQUIRED'],[async()=>'not JSON','E_DESIGN'],
      [async()=>JSON.stringify({...design,requirements:[{quote:'未提供的要求',test:'x',behavior:'y'}]}),'E_DESIGN'],
      [async()=>++n===1?JSON.stringify(design):code({...tide,source:'throw Error("bad")'}),'E_AUTHOR_RETRY']]){
      const r=await withOriginal({}, {...options,dir},null,()=>assert.fail('must not publish'),{request});
      assert.equal(r.error.code,expected);assert.ok(!fs.existsSync(dir));
    }
    assert.equal(n,4);
  });
  await test('standalone --ai talks only to an explicit local test endpoint and validates a single-stage game',async()=>{
    let n=0;
    const server=http.createServer(async(req,res)=>{
      let raw='';for await(const chunk of req)raw+=chunk;
      const v=JSON.parse(raw);assert.equal(v.model,'fixture');
      const content=++n===1?JSON.stringify(design):code({...tide,count:1});
      res.end(JSON.stringify({choices:[{message:{content}}]}));
    });
    await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
    try {
      const dir=tmp('cli');
      const env={...process.env,XIAOBAO_MODEL:'fixture',XIAOBAO_MODEL_URL:'http://127.0.0.1:'+server.address().port,XIAOBAO_MODEL_KEY:''};
      const v=await promisify(execFile)(process.execPath,[root+'/forge.mjs','forge','--ai','--dir',dir,'--brief',brief,'--no-browser'],{env}).catch(e=>e);
      const receipt=JSON.parse(v.stdout);
      assert.ok(receipt.ok,JSON.stringify(receipt.error));assert.equal(n,2);assert.equal(receipt.levels,1);
      assert.deepEqual(receipt.delivery.missing,['browser']);
      const data=readContentSnapshot(dir);data.original.source+='// mutation';
      fs.writeFileSync(dir+'/js/content.js','export const CONTENT = '+JSON.stringify(data)+';\n');
      const audit=await auditProject({dir,write:false});
      assert.ok(audit.checks.some(c=>c.id==='A14-original'&&c.status==='fail'));
    }finally{server.close();}
  });
  await test('program-only spec can be compiled, replayed and rebuilt without a model',async()=>{
    const dir=tmp('spec'),v=await buildSpec({dir,program:tide});
    assert.ok(v.ok,JSON.stringify(v.error));
    const r=await forge({dir:tmp('derived'),specPath:dir+'/design/game-spec.json',check:false});
    assert.equal(r.original?.replayed,tide.count,r.error?.message);
  });
  console.log('原创开发测试通过 '+results.length+'/'+results.length);
}finally{
  for(const d of dispose)if(typeof d==='function')d();
  fs.rmSync(work,{force:true,recursive:true});
}
