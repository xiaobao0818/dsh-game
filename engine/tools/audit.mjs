#!/usr/bin/env node
/* =========================================================================
 * audit.mjs —— 独立审计 CLI（审查与开发分离）
 *
 *   node engine/tools/audit.mjs --dir samples/tower-merge
 *   node engine/tools/audit.mjs --dir <工程> --spec design/game-spec.json --json out.json --no-write
 *
 * 退出码：0 pass / 1 fail / 2 incomplete
 * 结果默认写入 <工程>/delivery/audit.json（便于 check/门禁 G24 读取）
 * ========================================================================= */
import fs from 'node:fs';
import path from 'node:path';
import { auditProject } from '../lib/audit.mjs';

const argv = process.argv.slice(2);
const arg = (k, d) => { const i = argv.indexOf('--' + k); return i >= 0 ? argv[i + 1] : d; };
const has = (k) => argv.includes('--' + k);
const dir = arg('dir', '');
if (!dir) { console.error('用法：node engine/tools/audit.mjs --dir <工程目录> [--spec <规格>] [--json out.json] [--no-write]'); process.exit(2); }

const res = await auditProject({ dir, specPath: arg('spec', ''), write: !has('no-write') });
const jsonOut = arg('json', '');
if (jsonOut) fs.writeFileSync(path.resolve(jsonOut), JSON.stringify(res, null, 2) + '\n');
console.log(`# 独立审计 · ${res.dir}`);
console.log(`状态：${res.status}  （通过 ${res.counts.pass} / 失败 ${res.counts.fail} / 未评估 ${res.counts.unevaluated}）`);
for (const c of res.checks) {
  const icon = c.status === 'pass' ? '✅' : c.status === 'fail' ? '❌' : '❔';
  console.log(`${icon} ${c.id}  ${c.detail}`);
}
for (const w of res.warnings || []) console.log('⚠️ ' + w);
console.log(`\n${res.ok ? '✅' : '❌'} ${res.status === 'pass' ? '独立审计通过' : res.status === 'incomplete' ? '审计未完成（缺证据）' : '审计发现问题'}`);
process.exit(res.status === 'pass' ? 0 : res.status === 'incomplete' ? 2 : 1);
