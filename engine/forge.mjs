#!/usr/bin/env node
/* =========================================================================
 * 游戏工坊 CLI（插件宿主也走这里；每次调用是独立进程，改引擎无需重启 DSH）
 *
 * 一句话入口：
 *   node engine/forge.mjs genres
 *   node engine/forge.mjs plan   --brief "做一个僵尸围山门的塔防"
 *   node engine/forge.mjs forge  --brief "..." --dir /abs/path [--engine cocos] [--runtime cocos-native]
 *   node engine/forge.mjs build  --dir /abs/path
 *   node engine/forge.mjs check  --dir /abs/path [--no-browser]
 *   node engine/forge.mjs docs   --dir /abs/path
 *
 * 资料工程入口：
 *   node engine/forge.mjs import --dir /abs/proj --files 简介.md,规则.md,关卡.csv,参考图.png [--brief "..."]
 *   node engine/forge.mjs spec   --dir /abs/proj [--brief ...] [--engine cocos] [--orientation landscape]
 *   node engine/forge.mjs validate-spec --spec /abs/proj/design/game-spec.json
 *   node engine/forge.mjs forge  --spec /abs/proj/design/game-spec.json --dir /abs/proj/game --overwrite
 *
 * 退出码（与插件回执一致）：0 = 通过；2 = 完成但有未评估的必验项（未完成交付）；1 = 本次失败
 * ========================================================================= */
import { forge, rebuild, checkProject, docsProject, planInputs, listGenres, importProjectSources, buildSpec, validateSpecFile, previewHtml, updateProject, ENGINE_OPTIONS, ENGINE_GENRE_SUPPORT } from './lib/forge.mjs';
import { Run, acquireLock, errorReceipt } from './lib/run.mjs';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const cmd = argv[0];
function program() {
  if(!arg('program'))return undefined;
  const f=path.resolve(arg('program'));
  if(!fs.statSync(f).isDirectory())return JSON.parse(fs.readFileSync(f,'utf8'));
  const meta=JSON.parse(fs.readFileSync(path.join(f,'program.json'),'utf8'));
  return {...meta,source:fs.readFileSync(path.join(f,'game.js'),'utf8')};
}
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const list = (k) => String(arg(k, '') || '').split(',').map((s) => s.trim()).filter(Boolean);
function print(obj) { console.log(JSON.stringify(obj, null, 2)); }
function codeOf(r) {
  if (!r) return 1;
  if (r.ok === false) return 1;
  const d = r.delivery && r.delivery.status;
  return d === 'incomplete' ? 2 : 0;
}
function fail(e, extra) { print(errorReceipt(e, extra)); process.exit(1); }

try {
  if (cmd === 'genres') {
    print({ ok: true, original:{genre:'original',format:'xiaobao.original.v1',api:'engine/original-api.md',levels:[1,60],mode:'独立实现规则、绘制和机器人，不受下列内置玩法限制'}, genres: listGenres(), engines: ['html', 'cocos', 'godot'], runtimes: ['html','cocos-native', 'cocos-bridge', 'godot-gdscript'], engineOptions: ENGINE_OPTIONS, engineGenreSupport: ENGINE_GENRE_SUPPORT, recommendedEngine: 'html' });
  } else if (cmd === 'plan') {
    const brief = arg('brief', '');
    const {plan} = planInputs(brief,list('files'),{ program:program(),genre: arg('genre'), theme: arg('theme'), levels: arg('levels'), title: arg('title'), seed: arg('seed'), engine: arg('engine'), runtime: arg('runtime'), orientation: arg('orientation') });
    if (has('full')) print({ ok: true, plan });
    else print({ ok: true, plan: {
      brief: plan.brief, seed: plan.seed, title: plan.matched ? plan.title : null, subtitle:plan.matched ? plan.subtitle : null, tagline:plan.matched ? plan.tagline : null,
      genre:plan.reason.genre, genreName:plan.matched ? plan.meta.name : '需定制', dimension:plan.dimension, renderer:plan.renderer, htmlOnly: !!plan.meta.htmlOnly, theme: plan.theme.id, themeName: plan.theme.name,
      levels: plan.levelCount, orientation: plan.orientation, orientationReason: plan.orientationReason,
      mode:plan.reason.mode || 'builtin',requiresAuthoring:!!plan.reason.requiresAuthoring,design:plan.reason.design, supported:plan.reason.supported, gaps:plan.reason.gaps,
      engine: plan.engine, runtime: plan.runtime, scope: plan.scope, reason: plan.reason,
      engineOptions: plan.reason.engineOptions, engineGenreSupport: ENGINE_GENRE_SUPPORT, recommendedEngine: plan.reason.recommendedEngine,
      themes: Object.fromEntries(Object.entries(plan.scores)),
    } });
  } else if (cmd === 'forge') {
    const options = {
      program:program(), files: list('files').map(f=>path.resolve(f)), brief: arg('brief', ''), dir: arg('dir', ''), specPath: arg('spec', ''),
      genre: arg('genre'), theme: arg('theme'), levels: arg('levels'), title: arg('title'), seed: arg('seed'),
      engine: arg('engine'), runtime: arg('runtime'), orientation: arg('orientation'),
      check: !has('no-check'), overwrite: has('overwrite'), browser: !has('no-browser'),
    };
    let r;
    if(has('ai')&&!options.specPath&&!options.program){
      const {withOriginal,requestModel}=await import('./studio/original.mjs');
      r=await withOriginal(null,options,null,extra=>forge({...options,program:extra.length?JSON.parse(fs.readFileSync(extra[1],'utf8')):undefined}),{request:requestModel});
    }else r=await forge(options);
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'build') {
    const r = await rebuild(arg('dir', ''));
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'check') {
    const r = await checkProject(arg('dir', ''), { browser: !has('no-browser') });
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'update') {
    const r = await updateProject({ dir: arg('dir', ''), specPath: arg('spec', ''), sourcePath:arg('source',''), preview: has('preview'), check: !has('no-check'), browser: !has('no-browser') });
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'docs') {
    const r = await docsProject(arg('dir', ''));
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'import') {
    const r = await importProjectSources({ dir: arg('dir', ''), files: list('files'), brief: arg('brief', ''), notes: arg('notes', '') });
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'spec') {
    const r = await buildSpec({
      dir: arg('dir', ''), brief: arg('brief', ''), program:program(),files: list('files').map(f=>path.resolve(f)), engine: arg('engine'), runtime: arg('runtime'),
      orientation: arg('orientation'), levels: arg('levels'), genre: arg('genre'), theme: arg('theme'), seed: arg('seed'), title: arg('title'),
    });
    print(r);
    process.exitCode = codeOf(r);
  } else if (cmd === 'validate-spec') {
    const r = await validateSpecFile(arg('spec', ''));
    print(r);
    process.exitCode = r.ok ? 0 : 1;
  } else if (cmd === 'restore') {
    const dir = path.resolve(arg('dir', ''));
    const runId = arg('run', '');
    const archive = path.join(dir, 'delivery', 'archive');
    if (!fs.existsSync(archive)) fail(Object.assign(new Error('没有可回退的归档：' + archive), { code: 'E_NO_ARCHIVE' }));
    const runs = fs.readdirSync(archive).filter((n) => fs.statSync(path.join(archive, n)).isDirectory()).sort();
    const useRun = runId || runs[runs.length - 1];
    if (!useRun) fail(Object.assign(new Error('没有归档运行'), { code: 'E_NO_ARCHIVE' }));
    if (!runs.includes(useRun)) throw Object.assign(new Error('找不到该次归档'),{code:'E_NO_ARCHIVE'});
    const base = path.join(archive, useRun);
    const lock = acquireLock(dir);
    try {
      const run = new Run({dir,command:'restore'});
      try {
        const entries = [];
        const walk = (folder,rel='') => {
          for (const e of fs.readdirSync(folder,{withFileTypes:true})) {
            const item = path.join(rel,e.name);
            if (e.isDirectory()) walk(path.join(folder,e.name),item);
            else if (e.isFile()) {
              const from = path.join(run.staging,item);
              fs.mkdirSync(path.dirname(from),{recursive:true});
              fs.copyFileSync(path.join(folder,e.name),from);
              entries.push({from,to:path.join(dir,item)});
            }
          }
        };
        walk(base);
        const restored = run.publish(entries);
        run.finish('incomplete',{restoredFrom:useRun});
        print({ok:true,action:'restore',runId:run.id,restoredFrom:useRun,archive:path.relative(dir,base),restored,requiresCheck:true});
      } catch(e) { run.finish('fail',errorReceipt(e)); throw e; }
    } finally { lock.release(); }
  } else {
    console.error('用法：forge.mjs <genres|plan|forge|build|check|docs|import|spec|validate-spec|update|restore> [options]');
    process.exit(2);
  }
} catch (e) {
  print({ ok: false, error: { code: (e && e.code) || 'E_FAIL', message: String((e && e.message) || e) } });
  process.exit(1);
}
