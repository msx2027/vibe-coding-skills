import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

const tools = fileURLToPath(new URL('../skills/product/hotspot-governor/tools/', import.meta.url));
const file = '一份 记录.txt';
const marker = '测试用红色纸片';
const rule = 'FALLBACK-AWS-KEY';
const baseline = 'tools/guardrails/secret-baseline.json';

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'vibe scan '));
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));
  const root = join(temp, 'project');
  mkdirSync(join(root, 'tools/guardrails'), { recursive: true });
  const env = { ...process.env };
  for (const key of Object.keys(env)) {
    if (key.startsWith('GIT_')) delete env[key];
  }
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(temp, 'unused');
  const run = (exe, args) => spawnSync(exe, args, { cwd: root, env, encoding: 'utf8' });
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  git('config', 'core.autocrlf', 'false');
  git('config', 'core.hooksPath', '.git/hooks');

  // 只替换两条检测表达式，Git、基线、分级、退出码均执行实际脚本。
  const source = readFileSync(join(tools, 'secret-scan.mjs'), 'utf8');
  const scanner = join(temp, 'secret-scan.mjs');
  const fake = source.replace(/(id: 'FALLBACK-AWS-KEY', re: ).+? \}/, '$1/测试用红色纸片/g }')
    .replace(/(id: 'FALLBACK-GENERIC-SECRET-ASSIGNMENT',\s+re: ).+?,\s+value:/,
      '$1/(蓝色纸片B2)/g, value:');
  assert.ok(fake.includes('/测试用红色纸片/g') && fake.includes('/(蓝色纸片B2)/g'));
  writeFileSync(scanner, fake);
  copyFileSync(join(tools, 'trusted-git.mjs'), join(temp, 'trusted-git.mjs'));
  const mock = join(temp, 'engine.cjs');
  writeFileSync(mock, [
    "const child = require('node:child_process');",
    'const spawn = child.spawnSync;',
    'child.spawnSync = (name, args, opts) => {',
    "  if (name !== 'gitleaks') return spawn(name, args, opts);",
    "  if (!process.env.FIXTURE_ENGINE) return { status: null, error: { code: 'ENOENT' } };",
    "  if (args[0] === 'version') return { status: 0 };",
    "  const report = args[args.indexOf('--report-path') + 1];",
    "  const staged = args.includes('--staged') && process.env.FIXTURE_STAGED;",
    "  require('node:fs').writeFileSync(report, staged || process.env.FIXTURE_ENGINE);",
    "  return { status: Number(process.env.FIXTURE_EXIT || 0) };",
    '};',
    "require('node:module').syncBuiltinESMExports();",
  ].join('\n'));
  const scan = (...args) => run(process.execPath, ['--require', mock, scanner, root, ...args]);
  const write = (value, name = file) => writeFileSync(join(root, name), value);
  const entries = () => existsSync(join(root, baseline))
    ? JSON.parse(readFileSync(join(root, baseline), 'utf8')).entries : {};
  const register = (id = rule) => {
    const hash = createHash('sha256').update(marker).digest('hex').slice(0, 16);
    const key = [id, file, hash].join('|');
    write(JSON.stringify({ version: 1, entries: { [key]: { rule: id, file, line: 1 } } }), baseline);
  };
  return { git, root, env, run, scan, write, entries, register, scanner, mock };
}

function check(result, expected, pattern) {
  assert.ifError(result.error);
  const log = result.stdout + result.stderr;
  assert.equal(result.status, expected, log);
  if (pattern) assert.match(log, pattern);
  assert.ok(!log.includes(marker), '日志不得泄露命中正文');
}

test('首检前已有未跟踪文件，重复首检、首次提交均拦截', t => {
  const { write, scan, git, entries } = fixture(t);
  write(marker);
  for (let i = 0; i < 2; i++) {
    check(scan(), 1, /ERROR \[FALLBACK-AWS-KEY\]/);
    assert.deepEqual(entries(), {});
  }
  git('add', file);
  check(scan('--staged'), 1, /阻断 1/);
});

test('空仓先装，再暂存命中并清空磁盘，真实首次提交仍被拦，修复后可提交', t => {
  const { root, git, write, run, scan, entries, scanner, mock } = fixture(t);
  check(scan(), 0);
  assert.ok(existsSync(join(root, baseline)));
  write(marker);
  git('add', file);
  write('修复稿');
  writeFileSync(join(root, '.git/hooks/pre-commit'), [
    '#!/bin/sh',
    'exec node --require "' + mock.replaceAll('\\', '/') + '" "' + scanner.replaceAll('\\', '/') + '" . --staged',
    '',
  ].join('\n'), { mode: 0o755 });
  check(run('git', ['commit', '-qm', 'blocked']), 1, /阻断 1/);
  assert.deepEqual(entries(), {});
  check(scan(), 1, /阻断 1/);
  git('add', file);
  write(marker);
  check(run('git', ['commit', '-qm', 'fixed']), 0);
  assert.equal(git('show', 'HEAD:' + file), '修复稿');
});

test('已暂存的安全内容与磁盘上的命中彼此独立', t => {
  const { git, write, scan } = fixture(t);
  write('安全');
  git('add', file);
  write(marker);
  check(scan('--staged'), 0, /阻断 0/);
  check(scan(), 1, /阻断 1/);
});

test('未提交的旧基线不能豁免首提，已提交但过期的指纹也不能豁免再犯', t => {
  const { git, write, register, scan } = fixture(t);
  register();
  write(marker);
  git('add', '.');
  check(scan('--staged'), 1, /阻断 1/);
  write('安全');
  git('add', file);
  git('commit', '-qm', 'stale');
  write(marker);
  git('add', file);
  check(scan('--staged'), 1, /阻断 1/);
});

test('历史高置信必须有已登记例外，真实存量不得覆盖同文件新增命中', t => {
  const { git, write, register, scan, entries } = fixture(t);
  write(marker);
  git('add', file);
  git('commit', '-qm', 'history');
  check(scan(), 1, /阻断 1/);
  assert.deepEqual(entries(), {});
  register();
  git('add', baseline);
  git('commit', '-qm', 'reviewed');
  check(scan(), 0);
  write('说明\n' + marker);
  git('add', file);
  check(scan('--staged'), 0);
  write(marker + '\n' + marker);
  git('add', file);
  check(scan('--staged'), 1, /阻断 1/);
  assert.equal(Object.keys(entries()).length, 1);
  git('rm', '-qf', file);
  check(scan('--staged'), 0, /修复剔除 1/);
  assert.deepEqual(entries(), {});
});

test('首检只吸收历史低置信，新增低置信在提交时首次警告', t => {
  const { git, write, scan, entries } = fixture(t);
  write('蓝色纸片B2', 'old.txt');
  git('add', 'old.txt');
  git('commit', '-qm', 'old');
  write('蓝色纸片B2');
  check(scan(), 0, /WARNING/);
  assert.deepEqual(Object.values(entries()).map(entry => entry.file), ['old.txt']);
  git('add', file);
  check(scan('--staged'), 0, /WARNING/);
  check(scan('--staged'), 0, /新增疑似 0/);
  assert.equal(Object.keys(entries()).length, 2);
});

test('基线损坏不得静默重建，修复后恢复', t => {
  const { scan, write, root } = fixture(t);
  write('{', baseline);
  check(scan(), 1, /基线/);
  assert.equal(readFileSync(join(root, baseline), 'utf8'), '{');
  write('{"version":1,"entries":{}}', baseline);
  check(scan(), 0);
});

test('外部检测器异常或报告格式错误时首检失败，命中也不得吸收', t => {
  const { scan, env, entries, write, git } = fixture(t);
  write('普通文字');
  git('add', file);
  env.FIXTURE_ENGINE = '[]';
  env.FIXTURE_EXIT = '2';
  check(scan(), 1, /gitleaks/);
  env.FIXTURE_EXIT = '0';
  env.FIXTURE_ENGINE = '{}';
  check(scan('--staged'), 1, /gitleaks/);
  env.FIXTURE_ENGINE = JSON.stringify([{ RuleID: 'ordinary', File: file, StartLine: 1, Secret: marker }]);
  check(scan(), 1, /ERROR \[ordinary\]/);
  check(scan('--staged'), 1, /ERROR \[ordinary\]/);
  assert.deepEqual(entries(), {});
});

test('同一行新增相同高置信内容也要拦截', t => {
  const { write, git, scan, register } = fixture(t);
  register();
  write(marker);
  git('add', '.');
  git('commit', '-qm', 'reviewed');
  write(marker + ' ' + marker);
  git('add', file);
  check(scan('--staged'), 1, /阻断 1/);
});

test('外部检测器仅认可已登记的历史次数，额外命中照常拦截', t => {
  const { write, git, scan, register, env } = fixture(t);
  register('reviewed');
  write(marker);
  git('add', '.');
  git('commit', '-qm', 'reviewed');
  const finding = { RuleID: 'reviewed', File: file, StartLine: 1, Secret: marker };
  env.FIXTURE_STAGED = '[]';
  env.FIXTURE_ENGINE = JSON.stringify([finding]);
  check(scan(), 0, /基线存量 1/);
  write(marker + '\n' + marker);
  env.FIXTURE_ENGINE = JSON.stringify([finding, { ...finding, StartLine: 2 }]);
  check(scan(), 1, /阻断 1/);
  git('add', file);
  env.FIXTURE_STAGED = JSON.stringify([{ ...finding, StartLine: 2 }]);
  check(scan('--staged'), 1, /阻断 1/);
});

test('基线条目结构不完整时保留原件并报告错误', t => {
  const { write, scan, root } = fixture(t);
  const damaged = '{"version":1,"entries":{"broken":{}}}';
  write(damaged, baseline);
  check(scan(), 1, /基线/);
  assert.equal(readFileSync(join(root, baseline), 'utf8'), damaged);
});
