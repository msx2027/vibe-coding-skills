import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';

const gates = [
  { name: 'doc-governance', module: 'doc-gov-archive.mjs' },
  { name: 'caliber-ledger', module: 'caliber-ledger-core.mjs' },
];

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), 'optional gates '));
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));
  const root = join(temp, '项目');
  mkdirSync(root);
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(temp, 'empty');
  const options = { cwd: root, env, encoding: 'utf8' };
  const git = (...args) => execFileSync('git', args, options);
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  function install(name, target = root, ...args) {
    const installer = fileURLToPath(new URL('../scripts/init-' + name + '.mjs', import.meta.url));
    const result = spawnSync(process.execPath, [installer, target, ...args], { ...options, cwd: temp });
    assert.ifError(result.error);
    return { status: result.status, log: result.stdout + result.stderr };
  }
  return { temp, root, git, install, options, hook: join(root, '.git/hooks/pre-commit') };
}

test('从共享根的目录链接启动文档安装器也实际执行', t => {
  const { root, temp, options } = fixture(t);
  const alias = join(temp, '共享根');
  symlinkSync(fileURLToPath(new URL('../scripts', import.meta.url)), alias, 'junction');
  const result = spawnSync(process.execPath, [join(alias, 'init-doc-governance.mjs'), root], options);
  assert.equal(result.status, 0, result.stderr);
  assert.ok(existsSync(join(root, 'tools/check-doc-governance.mjs')));
});

function success(result) {
  assert.equal(result.status, 0, result.log);
}

function rejected(result) {
  assert.notEqual(result.status, 0, result.log);
  assert.doesNotMatch(result.log, /已接线|已复制|已生成/);
}

for (const { name, module } of gates) {
  test(name + ' 无 Git 时只投放工具，明确未接线，保留已有配置或账本', t => {
    const { temp, install } = fixture(t);
    const target = join(temp, 'standalone');
    mkdirSync(join(target, 'tools'), { recursive: true });
    const data = join(target, 'tools', name + '.json');
    writeFileSync(data, '{"custom":true}');
    const result = install(name, target, '--force');
    success(result);
    assert.match(result.log, /未接线/);
    assert.equal(readFileSync(data, 'utf8'), '{"custom":true}');
    assert.ok(existsSync(join(target, 'tools', module)));
    assert.deepEqual(readdirSync(target), ['tools']);
  });

  test(name + ' 拒绝借用父仓库，保护已有用户钩子及外部路径', t => {
    const { root, temp, install, git, hook } = fixture(t);
    const child = join(root, 'child');
    mkdirSync(child);
    rejected(install(name, child));
    assert.deepEqual(readdirSync(child), []);
    assert.equal(existsSync(hook), false);
    const original = '#!/bin/sh\nexit 3\n';
    writeFileSync(hook, original, { mode: 0o755 });
    rejected(install(name, root, '--force'));
    assert.equal(readFileSync(hook, 'utf8'), original);
    const external = join(temp, 'outside');
    mkdirSync(external);
    git('config', 'core.hooksPath', external);
    rejected(install(name));
    assert.deepEqual(readdirSync(external), []);
    assert.equal(existsSync(join(root, 'tools')), false);
  });

  test(name + ' 全部目标路径通过检查后才可写入，含链接和同名执行器', t => {
    const { root, temp, install, hook } = fixture(t);
    const tools = join(root, 'tools');
    const outside = join(temp, 'outside');
    mkdirSync(outside);
    symlinkSync(outside, tools, 'junction');
    rejected(install(name, root, '--force'));
    assert.deepEqual(readdirSync(outside), []);
    rmSync(tools);
    mkdirSync(tools);
    const link = join(tools, module);
    const original = join(outside, module);
    writeFileSync(original, 'existing');
    linkSync(original, link);
    rejected(install(name, root, '--force'));
    assert.equal(readFileSync(original, 'utf8'), 'existing');
    rmSync(link);
    writeFileSync(link, 'custom');
    rejected(install(name));
    assert.equal(readFileSync(link, 'utf8'), 'custom');
    assert.deepEqual(readdirSync(tools), [module]);
    assert.equal(existsSync(hook), false);
    success(install(name, root, '--force'));
    assert.ok(existsSync(hook));
  });
}

test('两项按有效绝对路径共同接线，重跑无重复，实际提交分别拦截并恢复', t => {
  const { root, git, install, options } = fixture(t);
  const hooks = join(root, 'hooks dir');
  git('config', 'core.hooksPath', hooks);
  for (const { name } of gates) success(install(name));
  const file = join(hooks, 'pre-commit');
  const before = readFileSync(file, 'utf8');
  for (const { name } of gates) {
    success(install(name));
    assert.equal(before.split('check-' + name + '.mjs').length, 2);
  }
  assert.equal(readFileSync(file, 'utf8'), before);
  function commit(status, expected) {
    const result = spawnSync('git', ['commit', '--allow-empty', '-qm', 'sample'], options);
    const log = result.stderr + result.stdout;
    assert.equal(result.status, status, log);
    assert.match(log, expected);
  }
  const empty = join(root, 'docs/空目录');
  mkdirSync(empty, { recursive: true });
  commit(1, /E2/);
  rmSync(empty, { recursive: true });
  const ledger = join(root, 'tools/caliber-ledger.json');
  const saved = readFileSync(ledger, 'utf8');
  writeFileSync(ledger, '{broken');
  commit(1, /口径账本不可读/);
  writeFileSync(ledger, saved);
  commit(0, /零条目/);
});

test('源码包投放的文档治理测试可从目标工具目录直接运行', t => {
  const { root, install, options } = fixture(t);
  success(install('doc-governance'));
  const testFile = join(root, 'tools/check-doc-governance.test.mjs');
  delete options.env.NODE_TEST_CONTEXT;
  const result = spawnSync(process.execPath, ['--test', testFile], options);
  assert.equal(result.status, 0, result.stderr + result.stdout);
  assert.match(result.stdout, /合规树/);
});

test('文档门禁识别模板正式登记，拒绝同目录的散落文件和冲突映射', t => {
  const { root, git, install, options } = fixture(t);
  const template = new URL('../skills/product/dev-builder/templates/project-scaffolds/_target-docs/', import.meta.url);
  const mapping = JSON.parse(readFileSync(new URL('_vibe-docs.json.template', template), 'utf8'));
  const registry = join(root, '.vibe-docs.json');
  writeFileSync(registry, JSON.stringify(mapping));
  for (const role of ['currentExecution', 'devPlan', 'manualAcceptance', 'projectProfile', 'constitutionDesign']) {
    const path = mapping[role];
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), readFileSync(new URL(path + '.template', template)));
  }
  success(install('doc-governance'));
  function commit(status) {
    git('add', '-A');
    const result = spawnSync('git', ['commit', '-qm', 'sample'], options);
    const log = result.stderr + result.stdout;
    assert.equal(result.status, status, log);
    if (status) assert.match(log, /E3/);
  }
  commit(0);
  const extra = join(root, 'docs/plans/草稿.md');
  writeFileSync(extra, '# 草稿');
  commit(1);
  rmSync(extra);
  mapping.currentExecution = 'docs/plans/别处.md';
  writeFileSync(registry, JSON.stringify(mapping));
  commit(1);
});
