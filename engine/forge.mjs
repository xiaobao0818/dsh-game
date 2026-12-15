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
import { forge, rebuild, checkProject, docsProject, planGame, listGenres, importProjectSources, buildSpec, validateSpecFile, previewHtml, updateProject, ENGINE_OPTIONS, ENGINE_GENRE_SUPPORT } from './lib/forge.mjs';
import { errorReceipt } from './lib/run.mjs';
import fs from 'node:fs';
import path from 'node:path';

const argv = process.argv.slice(2);
const cmd = argv[0];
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
    print({ ok: true, genres: listGenres(), engines: ['html', 'cocos', 'godot'], runtimes: ['cocos-native', 'cocos-bridge', 'godot-gdscript'], engineOptions: ENGINE_OPTIONS, engineGenreSupport: ENGINE_GENRE_SUPPORT, recommendedEngine: 'html' });
  } else if (cmd === 'plan') {
    const brief = arg('brief', '');
    const plan = planGame(brief, { genre: arg('genre'), theme: arg('theme'), levels: arg('levels'), title: arg('title'), seed: arg('seed'), engine: arg('engine'), runtime: arg('runtime'), orientation: arg('orientation') });
    if (has('full')) print({ ok: true, plan });
    else print({ ok: true, plan: {
      brief: plan.brief, seed: plan.seed, title: plan.title, subtitle: plan.subtitle, tagline: plan.tagline,
      genre: plan.genre, genreName: plan.meta.name, dimension: plan.meta.dimension || '2d', renderer: plan.meta.renderer || 'canvas2d', htmlOnly: !!plan.meta.htmlOnly, theme: plan.theme.id, themeName: plan.theme.name,
      levels: plan.levelCount, orientation: plan.orientation, orientationReason: plan.orientationReason,
      engine: plan.engine, runtime: plan.runtime, scope: plan.scope, reason: plan.reason,
      engineOptions: ENGINE_OPTIONS, engineGenreSupport: ENGINE_GENRE_SUPPORT, recommendedEngine: 'html',
      themes: Object.fromEntries(Object.entries(plan.scores)),
    } });
  } else if (cmd === 'forge') {
    const r = await forge({
      brief: arg('brief', ''), dir: arg('dir', ''), specPath: arg('spec', ''),
      genre: arg('genre'), theme: arg('theme'), levels: arg('levels'), title: arg('title'), seed: arg('seed'),
      engine: arg('engine'), runtime: arg('runtime'), orientation: arg('orientation'),
      check: !has('no-check'), overwrite: has('overwrite'), browser: !has('no-browser'),
    });
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'build') {
    const r = await rebuild(arg('dir', ''));
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'check') {
    const r = await checkProject(arg('dir', ''), { browser: !has('no-browser') });
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'update') {
    const r = await updateProject({ dir: arg('dir', ''), specPath: arg('spec', ''), preview: has('preview'), check: !has('no-check'), browser: !has('no-browser') });
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'docs') {
    const r = await docsProject(arg('dir', ''));
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'import') {
    const r = await importProjectSources({ dir: arg('dir', ''), files: list('files'), brief: arg('brief', ''), notes: arg('notes', '') });
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'spec') {
    const r = await buildSpec({
      dir: arg('dir', ''), brief: arg('brief', ''), files: list('files'), engine: arg('engine'), runtime: arg('runtime'),
      orientation: arg('orientation'), levels: arg('levels'), genre: arg('genre'), theme: arg('theme'), seed: arg('seed'), title: arg('title'),
    });
    print(r);
    process.exit(codeOf(r));
  } else if (cmd === 'validate-spec') {
    const r = await validateSpecFile(arg('spec', ''));
    print(r);
    process.exit(r.ok ? 0 : 1);
  } else if (cmd === 'restore') {
    const dir = path.resolve(arg('dir', ''));
    const runId = arg('run', '');
    const archive = path.join(dir, 'delivery', 'archive');
    if (!fs.existsSync(archive)) fail(Object.assign(new Error('没有可回退的归档：' + archive), { code: 'E_NO_ARCHIVE' }));
    const runs = fs.readdirSync(archive).filter((n) => fs.statSync(path.join(archive, n)).isDirectory()).sort();
    const useRun = runId || runs[runs.length - 1];
    if (!useRun) fail(Object.assign(new Error('没有归档运行'), { code: 'E_NO_ARCHIVE' }));
    const base = path.join(archive, useRun);
    const restored = [];
    const walk = (d, rel) => {
      for (const e of fs.readdirSync(d, { withFileTypes: true })) {
        const from = path.join(d, e.name);
        const r2 = rel ? rel + '/' + e.name : e.name;
        if (e.isDirectory()) walk(from, r2);
        else {
          const to = path.join(dir, r2);
          fs.mkdirSync(path.dirname(to), { recursive: true });
          fs.copyFileSync(from, to);
          restored.push({ path: to, bytes: fs.statSync(to).size });
        }
      }
    };
    walk(base, '');
    print({ ok: true, action: 'restore', runId: useRun, archive: path.relative(dir, base), restored });
  } else {
    console.error('用法：forge.mjs <genres|plan|forge|build|check|docs|import|spec|validate-spec|update|restore> [options]');
    process.exit(2);
  }
} catch (e) {
  print({ ok: false, error: { code: (e && e.code) || 'E_FAIL', message: String((e && e.message) || e) } });
  process.exit(1);
}
