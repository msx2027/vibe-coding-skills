import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import {
  chmodSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';

import * as gates from '../skills/product/hotspot-governor/tools/guardrail-addon.mjs';

const installer = fileURLToPath(new URL('../skills/product/hotspot-governor/tools/install-hotspot-gate.mjs', import.meta.url));

function fixture(t) {
  const base = mkdtempSync(join(tmpdir(), 'vibe gate '));
  t.after(() => rmSync(base, { recursive: true, force: true, maxRetries: 3 }));
  const root = join(base, '项目');
  mkdirSync(root);
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith('GIT_')) delete env[key];
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(base, 'empty');
  const git = (...args) => execFileSync('git', args, { cwd: root, env, encoding: 'utf8' }).trim();
  const run = (target, ...args) => {
    const result = spawnSync(process.execPath, [installer, target, ...args], { cwd: base, env, encoding: 'utf8' });
    assert.ifError(result.error);
    return { status: result.status, log: result.stdout + result.stderr };
  };
  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  return { base, root, env, git, run };
}

function success(result) {
  assert.equal(result.status, 0, result.log);
}

function failure(result, reason) {
  assert.equal(result.status, 1, result.log);
  assert.match(result.log, reason);
  assert.doesNotMatch(result.log, /装配完成/);
}


test('主工作树也不得写入多个工作树共享的默认或绝对钩子目录', t => {
  const { base, root, git, run } = fixture(t);
  git('commit', '--allow-empty', '-qm', 'init');
  git('worktree', 'add', '-q', '--detach', join(base, 'linked'));
  for (const flags of [[], ['--guardrails-only'], ['--uninstall'], ['--check']]) {
    failure(run(root, ...flags), /共享|多个工作树/);
  }
  for (const type of ['doc', 'caliber']) {
    assert.throws(() => gates.wireOptionalGate(root, type, { checkOnly: true }), /共享|多个工作树/);
  }
  git('config', 'core.hooksPath', join(root, 'hooks'));
  failure(run(root), /共享|多个工作树/);
  assert.deepEqual(readdirSync(root), ['.git']);
  assert.ok(!existsSync(join(root, '.git/hooks/pre-commit')));
});

test('损坏的基线条目在盘点和接线前都能识别', t => {
  const { root, run, git } = fixture(t);
  success(run(root));
  const baseline = join(root, 'tools/guardrails/secret-baseline.json');
  writeFileSync(baseline, JSON.stringify({ version: 1, entries: { invalid: null } }));
  failure(run(root, '--check'), /基线格式无效/);
  git('config', 'core.hooksPath', '.new-hooks');
  failure(run(root), /首检基线无效/);
  assert.ok(!existsSync(join(root, '.new-hooks')));
});


test('切离 GitHub 后如实报告仍存在的工作流，等待项目决定', t => {
  const { root, git, run } = fixture(t);
  git('remote', 'add', 'origin', 'https://github.com/example/repo.git');
  success(run(root));
  git('remote', 'remove', 'origin');
  success(run(root, '--local-only'));
  success(run(root));
  failure(run(root, '--check'), /仍存在.*工作流/);
  assert.ok(existsSync(join(root, '.github/workflows/semgrep.yml')));
  assert.ok(!existsSync(join(root, 'tools/guardrails/semgrep-ci.yml.disabled')));
});

test('旧版官方文档和账本段可一并升级，混入其他命令则原样保留', t => {
  const { root, run, git } = fixture(t);
  git('config', 'core.hooksPath', '.hooks');
  const file = join(root, '.hooks/pre-commit');
  mkdirSync(dirname(file));
  const old = '#!/bin/sh\n' + "\n# 口径账本断言（vibe-coding-skills init-caliber-ledger 接线）\nif ! command -v node >/dev/null 2>&1; then\n  echo \"错误：未找到 node（Node.js），口径账本门禁无法运行，已阻断本次提交。\" >&2\n  echo \"例外：确需跳过门禁时用 git commit --no-verify，并在提交说明中注明原因。\" >&2\n  exit 1\nfi\ncaliber_root=\"$(git rev-parse --show-toplevel 2>/dev/null)\" || {\n  echo \"错误：无法确定仓库根目录，口径账本门禁已阻断本次提交。\" >&2\n  exit 1\n}\nnode \"$caliber_root/tools/check-caliber-ledger.mjs\" --root \"$caliber_root\" --staged || exit 1\n\n# 文档命名与归位治理（vibe-coding-skills init-doc-governance 接线）\nif command -v node >/dev/null 2>&1; then\n  doc_root=\"$(git rev-parse --show-toplevel 2>/dev/null)\" && \\\n    node \"$doc_root/tools/check-doc-governance.mjs\" --root \"$doc_root\" || exit 1\nelse\n  echo \"警告：未找到 node，跳过文档命名与归位治理检查。\" >&2\nfi\n";
  writeFileSync(file, old + 'echo user\n', { mode: 0o755 });
  failure(run(root), /保留/);
  assert.equal(readFileSync(file, 'utf8'), old + 'echo user\n');
  writeFileSync(file, old);
  success(run(root));
  success(run(root, '--check'));
  const upgraded = readFileSync(file, 'utf8');
  assert.match(upgraded, /doc-governance\.mjs/);
  assert.match(upgraded, /caliber-ledger\.mjs/);
});

test('F-04 子目录不能安装或卸载父仓库门禁', t => {
  const { root, git, run } = fixture(t);
  const child = join(root, 'child');
  mkdirSync(child);
  const before = git('config', '--local', '--list');
  failure(run(child), /根目录/);
  failure(run(child, '--uninstall'), /根目录/);
  assert.deepEqual(readdirSync(child), []);
  assert.equal(git('config', '--local', '--list'), before);
});

test('F-04 Git 配置被锁定时停止，禁止拆分两段接线', t => {
  const { root, run } = fixture(t);
  writeFileSync(join(root, '.git/config.lock'), 'busy');
  failure(run(root), /core.hooksPath/);
  assert.ok(!existsSync(join(root, 'tools')));
  assert.ok(!existsSync(join(root, '.git/hooks/pre-commit')));
});

test('F-04 已配置仓库内绝对路径，两段共用 Git 实际执行的文件', t => {
  const { root, git, run } = fixture(t);
  const hooks = join(root, 'hooks dir');
  git('config', 'core.hooksPath', hooks);
  success(run(root));
  const body = readFileSync(join(hooks, 'pre-commit'), 'utf8');
  assert.match(body, /check-hotspots.mjs/);
  assert.match(body, /secret-scan.mjs/);
  assert.equal(git('config', '--get', 'core.hooksPath'), hooks);
});

for (const kind of ['外部路径', '目录联接', 'Husky', '已有用户钩子', '其他默认钩子', '仅标记']) {
  test('F-04 安装前保护' + kind, t => {
    const { base, root, git, run, env } = fixture(t);
    const external = join(base, 'outside');
    mkdirSync(external);
    const hooks = join(root, '.git/hooks');
    if (kind === '外部路径') git('config', 'core.hooksPath', '../outside');
    if (kind === '目录联接') symlinkSync(external, join(root, 'tools'), 'junction');
    if (kind === 'Husky') git('config', 'core.hooksPath', '.husky/_');
    if (kind === '已有用户钩子') writeFileSync(join(hooks, 'pre-commit'), '#!/bin/sh\nexit 9\n', { mode: 0o755 });
    if (kind === '其他默认钩子') writeFileSync(join(hooks, 'pre-push'), '#!/bin/sh\nexit 9\n', { mode: 0o755 });
    if (kind === '仅标记') {
      git('config', 'core.hooksPath', '.git/hooks');
      writeFileSync(join(hooks, 'pre-commit'), '#!/bin/sh\n# hotspot-gate-wired guardrail-secret-wired\n');
    }
    const before = git('config', '--local', '--list');
    failure(run(root), /钩子|路径|hooks|junction|目标/);
    assert.deepEqual(readdirSync(external), []);
    assert.equal(git('config', '--local', '--list'), before);
    assert.ok(!existsSync(join(root, 'tools/guardrails')));
    if (kind === '已有用户钩子') {
      const result = spawnSync('git', ['commit', '--allow-empty', '-qm', 'blocked'], { cwd: root, env });
      assert.equal(result.status, 1);
      assert.equal(readFileSync(join(hooks, 'pre-commit'), 'utf8'), '#!/bin/sh\nexit 9\n');
    }
  });
}

test('F-04 关联工作树只用已有项目内钩子路径，禁止改动共享配置', t => {
  const { base, root, git, run } = fixture(t);
  git('commit', '--allow-empty', '-qm', 'init');
  const tree = join(base, 'linked');
  git('worktree', 'add', '-q', '--detach', tree);
  const before = git('config', '--local', '--list');
  failure(run(tree), /工作树|外部/);
  assert.equal(git('config', '--local', '--list'), before);
  git('config', 'core.hooksPath', '.githooks');
  success(run(tree));
  assert.ok(existsSync(join(tree, '.githooks/pre-commit')));
  assert.ok(!existsSync(join(root, '.githooks/pre-commit')));
});

test('F-04 首检拒绝执行用户替换的脚本，保留文件', t => {
  const { root, run } = fixture(t);
  const local = join(root, 'tools/guardrails/secret-scan.mjs');
  mkdirSync(dirname(local), { recursive: true });
  const body = "import { writeFileSync } from 'node:fs'; writeFileSync(process.argv[2] + '/ran', 'ran');";
  writeFileSync(local, body);
  failure(run(root), /本地适配|自有/);
  assert.equal(readFileSync(local, 'utf8'), body);
  assert.ok(!existsSync(join(root, 'ran')));
});

test('F-04 仅密钥检查可独立提交，升级为完整门禁时保留同一路径', t => {
  const { root, git, run } = fixture(t);
  success(run(root, '--guardrails-only'));
  assert.ok(existsSync(join(root, 'tools/guardrails/trusted-git.mjs')));
  git('commit', '--allow-empty', '-qm', 'first');
  success(run(root));
  const script = readFileSync(join(root, '.git/hooks/pre-commit'), 'utf8');
  assert.match(script, /check-hotspots.mjs/);
  assert.match(script, /secret-scan.mjs/);
  success(run(root, '--uninstall'));
  assert.doesNotMatch(readFileSync(join(root, '.git/hooks/pre-commit'), 'utf8'), /secret-scan.mjs/);
});

test('F-04 真提交拦截违规，正常放行，缺 Node 时明确失败', t => {
  const { root, git, env, run } = fixture(t);
  success(run(root));
  mkdirSync(join(root, 'src'));
  const src = join(root, 'src/main.ts');
  writeFileSync(src, '// line\n'.repeat(301));
  git('add', 'src');
  const commit = () => spawnSync('git', ['commit', '-qm', 'fixture'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(commit().status, 1);
  writeFileSync(src, '// 正常\n');
  git('add', 'src');
  git('commit', '-qm', '正常提交');
  git('config', 'core.hooksPath', 'tools/githooks');
  writeFileSync(src, '// 另一版\n');
  git('add', 'src');
  const gitDir = dirname(git('--exec-path'));
  const pathKey = Object.keys(env).find(key => key.toLowerCase() === 'path');
  env[pathKey] = process.platform === 'win32' ? join(gitDir, '../bin') : '/usr/bin:/bin';
  if (spawnSync('node', ['--version'], { env }).status === 0) return;
  const denied = commit();
  assert.equal(denied.status, 1, denied.stderr);
  assert.match(denied.stderr, /node/i);
  failure(run(root), /node/i);
});

test('F-04 --check 对空目录、嵌套目录和新仓只读，并列明各项', t => {
  const { root, base, run, git } = fixture(t);
  const external = join(base, 'empty-dir');
  const nested = join(root, 'nested');
  mkdirSync(external);
  mkdirSync(nested);
  const before = git('config', '--local', '--list');
  for (const dir of [external, nested, root]) {
    const checked = run(dir, '--check');
    failure(checked, /Git/);
    for (const label of ['结构接线', '密钥接线', 'Semgrep CI']) assert.ok(checked.log.includes(label), checked.log);
    assert.ok(!existsSync(join(dir, 'tools')));
  }
  assert.equal(git('config', '--local', '--list'), before);
});

test('Electron 默认扫描目录通过盘点且拦截超限主进程', t => {
  const { root, run, git, env } = fixture(t);
  success(run(root, '--local-only'));
  mkdirSync(join(root, 'electron'));
  writeFileSync(join(root, 'electron/main.ts'), '// line\n'.repeat(301));
  success(run(root, '--check'));
  git('add', 'electron/main.ts');
  const result = spawnSync('git', ['commit', '-qm', 'sample'], { cwd: root, env, encoding: 'utf8' });
  assert.equal(result.status, 1, result.stdout + result.stderr);
  assert.match(result.stdout + result.stderr, /electron\/main\.ts/);
});

test('F-04 --check 核对接线、基线和脚手架新增扫描范围', t => {
  const { root, run } = fixture(t);
  success(run(root));
  success(run(root, '--check'));
  mkdirSync(join(root, 'backend'));
  writeFileSync(join(root, 'backend/index.ts'), '// code');
  failure(run(root, '--check'), /backend/);
  success(run(root));
  success(run(root, '--check'));
  const baseline = join(root, 'tools/guardrails/secret-baseline.json');
  writeFileSync(baseline, 'bad');
  failure(run(root, '--check'), /基线/);
  failure(run(root), /基线/);
  assert.equal(readFileSync(baseline, 'utf8'), 'bad');
});

test('F-04 被改成提前退出或没有执行权限的脚本不能报成功', t => {
  const { root, run } = fixture(t);
  success(run(root));
  const file = join(root, 'tools/githooks/pre-commit');
  if (process.platform !== 'win32') {
    chmodSync(file, 0o644);
    failure(run(root, '--check'), /执行/);
    chmodSync(file, 0o755);
  }
  const changed = readFileSync(file, 'utf8').replace('#!/bin/sh', '#!/bin/sh\nexit 0');
  writeFileSync(file, changed);
  failure(run(root, '--check'), /钩子/);
  failure(run(root), /钩子/);
  failure(run(root, '--uninstall'), /钩子/);
  assert.equal(readFileSync(file, 'utf8'), changed);
});

test('F-06 后加 GitHub 远端，盘点提示补装，限本地安装不新建工作流', t => {
  const { root, git, run } = fixture(t);
  const active = join(root, '.github/workflows/semgrep.yml');
  const disabled = join(root, 'tools/guardrails/semgrep-ci.yml.disabled');
  git('remote', 'add', 'mirror', 'https://other.invalid/github.com/repo');
  success(run(root));
  assert.ok(existsSync(disabled));
  success(run(root, '--check'));
  git('remote', 'add', 'other', 'git@github.com:example/repo.git');
  failure(run(root, '--check'), /Semgrep CI.*缺/);
  success(run(root, '--local-only'));
  assert.ok(!existsSync(active));
  success(run(root));
  assert.ok(existsSync(active));
  assert.ok(!existsSync(disabled));
  success(run(root, '--check'));
  success(run(root));
  writeFileSync(active, '# guardrail-semgrep-ci\n# 自有工作流');
  success(run(root));
  failure(run(root, '--check'), /自有|待核/);
  success(run(root, '--uninstall'));
  assert.equal(readFileSync(active, 'utf8'), '# guardrail-semgrep-ci\n# 自有工作流');
});

test('F-04 Git 环境指向别处时拒绝装配，避免写入其他仓库配置', t => {
  const { root, base, env, run } = fixture(t);
  const external = join(base, 'other');
  mkdirSync(external);
  execFileSync('git', ['init', '-q'], { cwd: external, env });
  env.GIT_DIR = join(external, '.git');
  env.GIT_WORK_TREE = root;
  failure(run(root), /环境|外部/);
  assert.ok(!existsSync(join(root, 'tools')));
});

test('F-04 仅接受安装器生成的合法中文扫描根，重复盘点通过', t => {
  const { root, run } = fixture(t);
  const dir = join(root, '服务 端/src');
  mkdirSync(dir, { recursive: true });
  writeFileSync(join(dir, 'index.ts'), '// code');
  success(run(root));
  success(run(root, '--check'));
  success(run(root));
});

test('F-06 已有 semgrep.yaml 由项目自行核实，避免重复启用', t => {
  const { root, git, run } = fixture(t);
  const path = join(root, '.github/workflows/semgrep.yaml');
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, 'name: mine');
  git('remote', 'add', 'origin', 'https://github.com/example/repo.git');
  success(run(root));
  assert.ok(!existsSync(join(root, '.github/workflows/semgrep.yml')));
  failure(run(root, '--check'), /用户自有/);
  assert.equal(readFileSync(path, 'utf8'), 'name: mine');
});

test('F-04 官方旧钩子完整段可升级，无须覆盖用户脚本', t => {
  const { root, git, run } = fixture(t);
  git('config', 'core.hooksPath', '.hooks');
  const file = join(root, '.hooks/pre-commit');
  mkdirSync(dirname(file));
  writeFileSync(file, `#!/bin/sh
# --- 结构热区棘轮（install-hotspot-gate 接线，标记：hotspot-gate-wired）---
hsroot="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 1
if command -v node >/dev/null 2>&1; then
  node "$hsroot/tools/check-hotspots.mjs" "$hsroot" --strict --staged || exit 1
fi
`, { mode: 0o755 });
  failure(run(root, '--check'), /缺少有效/);
  success(run(root));
  success(run(root, '--check'));
  assert.doesNotMatch(readFileSync(file, 'utf8'), /if command/);
});

test('F-04/F-06 自管钩子与后加远端可以独立盘点', t => {
  const { root, git, run } = fixture(t);
  git('config', 'core.hooksPath', '.husky/_');
  git('remote', 'add', 'origin', 'https://github.com/example/repo.git');
  const snapshot = run(root, '--check');
  failure(snapshot, /Husky/);
  assert.match(snapshot.log, /Semgrep CI.*缺/);
  assert.ok(!existsSync(join(root, '.github')));
});

test('F-04 Git 目录覆盖不能借用另一仓库的项目内钩子配置', t => {
  const { root, base, env, run } = fixture(t);
  const external = join(base, 'other');
  mkdirSync(external);
  execFileSync('git', ['init', '-q'], { cwd: external, env });
  execFileSync('git', ['config', 'core.hooksPath', '.other-hooks'], { cwd: external, env });
  env.GIT_DIR = join(external, '.git');
  env.GIT_WORK_TREE = root;
  failure(run(root), /环境|外部/);
  assert.ok(!existsSync(join(root, '.other-hooks')));
});

test('F-04 两个独立安装器预检只读，接入后保留已有门禁，单独卸载只摘密钥段', t => {
  const { root, git, run, base } = fixture(t);
  const optional = (dir, type, checkOnly) => gates.wireOptionalGate(dir, type, { checkOnly });
  const dir = join(base, 'empty-dir');
  mkdirSync(dir);
  assert.deepEqual(optional(dir, 'caliber', true), { file: null, wired: false });
  assert.equal(optional(root, 'doc', true).wired, false);
  assert.ok(!existsSync(join(root, '.git/hooks/pre-commit')));
  assert.throws(() => optional(root, 'doc', false), /脚本/);
  const tools = join(root, 'tools');
  mkdirSync(tools);
  assert.throws(() => optional(tools, 'doc', true), /根目录/);
  for (const [type, name] of [['doc', 'doc-governance'], ['caliber', 'caliber-ledger']]) {
    const file = join(tools, 'check-' + name + '.mjs');
    writeFileSync(file, "import { appendFileSync } from 'node:fs'; appendFileSync('executed', '" + type + " ');");
    assert.equal(optional(root, type, false).wired, true);
    assert.equal(optional(root, type, true).wired, true);
    success(run(root));
  }
  success(run(root, '--check'));
  git('commit', '--allow-empty', '-qm', 'all gates');
  assert.equal(readFileSync(join(root, 'executed'), 'utf8'), 'doc caliber ');
  success(run(root, '--uninstall'));
  git('commit', '--allow-empty', '-qm', 'after removing secret gate');
  assert.equal(readFileSync(join(root, 'executed'), 'utf8'), 'doc caliber doc caliber ');
});
