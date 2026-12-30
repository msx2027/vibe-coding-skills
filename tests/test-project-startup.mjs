import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { existsSync, mkdtempSync, mkdirSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const repo = fileURLToPath(new URL('../', import.meta.url));
const required = [
  'scripts/check-project-startup.mjs',
  'scripts/install-vibe-hooks.ps1',
  'scripts/invoke-vibe-hook-adapter.ps1',
  'adapters/vibe-hooks/contract.json',
  'adapters/vibe-hooks/experience-recorder.mjs',
  'scripts/init-doc-governance.mjs',
  'scripts/check-doc-governance.mjs',
  'scripts/doc-gov-shared.mjs',
  'scripts/doc-gov-archive.mjs',
  'scripts/init-caliber-ledger.mjs',
  'scripts/check-caliber-ledger.mjs',
  'scripts/caliber-ledger-core.mjs',
  'scripts/caliber-ledger.example.json'
];

test('共享包能独立盘点、安装并复查新项目', t => {
  const temp = mkdtempSync(join(tmpdir(), 'vibe-startup-'));
  t.after(() => rmSync(temp, { recursive: true, force: true }));
  const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
  env.GIT_CONFIG_NOSYSTEM = '1';
  env.GIT_CONFIG_GLOBAL = join(temp, 'empty.gitconfig');
  function run(command, args, expected = 0) {
    const result = spawnSync(command, args, { cwd: temp, env, encoding: 'utf8', maxBuffer: 8 * 1024 * 1024 });
    assert.ifError(result.error);
    assert.equal(result.status, expected, (result.stderr + result.stdout).slice(0, 1200));
    return result.stdout;
  }

  const shared = process.env.VIBE_TEST_SHARED_ROOT ? resolve(process.env.VIBE_TEST_SHARED_ROOT) : join(temp, 'shared');
  if (!process.env.VIBE_TEST_SHARED_ROOT) {
    run('pwsh', ['-NoProfile', '-File', join(repo, 'scripts/build-shared-runtime-projection.ps1'),
      '-Mode', 'Build', '-RepositoryRoot', repo, '-OutputRoot', shared]);
  }
  assert.deepEqual(required.filter(file => !existsSync(join(shared, file))), []);
  for (const file of required) {
    assert.ok(readFileSync(join(shared, file)).equals(readFileSync(join(repo, file))), file);
  }
  const project = join(temp, '示例 project');
  mkdirSync(project);
  const check = (status = 1, host = 'codex') => JSON.parse(run(process.execPath, [
    join(shared, 'scripts/check-project-startup.mjs'), project, '--host', host,
  ], status));
  const empty = check();
  assert.equal(empty.git.status, 'MISSING');
  assert.equal(empty.workflow.reason, 'not-root');
  assert.equal(empty.runtime.status, 'MISSING');
  assert.equal(empty.host.status, 'MISSING');
  assert.deepEqual(readdirSync(project), []);

  const git = (...args) => run('git', ['-C', project, ...args]);
  const gate = (...args) => run(process.execPath, [
    join(shared, 'skills/product/hotspot-governor/tools/install-hotspot-gate.mjs'), project, ...args,
  ]);
  const rules = mode => run(process.execPath, [
    join(shared, 'skills/event/experience-elevator/tools/init-target-runtime.mjs'), project, mode, '--json',
  ]);
  const hooks = (...args) => JSON.parse(run('pwsh', ['-NoProfile', '-File', join(shared, 'scripts/install-vibe-hooks.ps1'),
    '-TargetRoot', project, '-HostAdapter', 'codex', ...args]));

  git('init', '-q');
  git('config', 'user.name', 'Fixture');
  git('config', 'user.email', 'fixture@example.invalid');
  writeFileSync(join(project, '.gitignore'), '.env\n.env.*\n');
  gate('--local-only');
  assert.equal(hooks('-DryRun').status, 'DRY-RUN');
  assert.equal(JSON.parse(rules('--dry-run')).summary.changes, 3);
  assert.ok(!existsSync(join(project, 'AGENTS.md')));
  assert.ok(!existsSync(join(project, '.codex')));
  mkdirSync(join(project, 'src'));
  writeFileSync(join(project, 'src/index.ts'), '// line\n'.repeat(301));
  writeFileSync(join(project, 'package.json'), JSON.stringify({ scripts: { test: 'exit 1', 'check:ui-reuse': 'exit 0' } }));
  assert.equal(check(1, 'none').privacy.status, 'READY');
  const feedback = '.claude/feedback';
  mkdirSync(join(project, feedback), { recursive: true });
  writeFileSync(join(project, feedback, 'extra.md'), 'fixture');
  assert.equal(check(1, 'none').privacy.status, 'MISSING');
  const partial = check();
  assert.equal(partial.git.status, 'READY');
  assert.equal(partial.privacy.status, 'MISSING');
  assert.ok(partial.privacy.exposed.includes('.claude/feedback/'));
  assert.ok(partial.privacy.exposed.includes('.vibe-coding-skills/vibe-hook-state/'));
  const exclusions = join(shared, 'skills/product/dev-builder/templates/project-scaffolds/cli-feature-first/_gitignore.template');
  writeFileSync(join(project, '.gitignore'), readFileSync(exclusions));
  assert.equal(partial.host.status, 'MISSING');
  assert.equal(partial.runtime.status, 'MISSING');
  assert.equal(partial.quality.status, 'UNVERIFIED');
  assert.ok(partial.quality.candidates.includes('check:ui-reuse'));
  rules('--write');
  assert.equal(hooks().status, 'INSTALLED');
  gate('--local-only');
  const ready = check(0);
  assert.deepEqual(ready.gaps, []);
  assert.equal(ready.ledger.status, 'DISABLED');
  assert.equal(ready.workflow.authorization, 'UNVERIFIED');
  assert.equal(ready.workflow.reason, 'not-ignored');
  assert.equal(ready.host.freshSession, 'UNVERIFIED');
  assert.equal(ready.host.projectTrust, 'UNVERIFIED');
  assert.equal(ready.host.hookTrust, 'UNVERIFIED');
  assert.match(ready.host.next, /项目信任.*钩子信任.*新会话/);
  assert.deepEqual(ready.host.eventsByHost.codex, ['SessionStart', 'UserPromptSubmit']);
  assert.equal(ready.checks.commit, 'UNVERIFIED');
  const state = '.vibe-coding-skills/vibe-hook-state';
  mkdirSync(join(project, state), { recursive: true });
  writeFileSync(join(project, state, 'fixture.json'), '{}');
  git('add', '-f', state + '/fixture.json');
  assert.equal(check().privacy.status, 'MISSING');
  assert.equal(check(1, 'none').privacy.status, 'MISSING');
  git('rm', '--cached', '-q', state + '/fixture.json');
  git('add', '-f', feedback + '/extra.md');
  assert.equal(check(1, 'none').privacy.status, 'MISSING');
  assert.equal(check().privacy.status, 'MISSING');
  git('rm', '--cached', '-q', feedback + '/extra.md');

  git('add', '-A');
  run('git', ['-C', project, 'commit', '-qm', '超限样例'], 1);
  writeFileSync(join(project, 'src/index.ts'), '// line\n'.repeat(300));
  git('add', 'src/index.ts');
  git('commit', '-qm', '正常首次提交');
  assert.match(git('ls-files'), /tools\/check-hotspots\.mjs/);
  assert.doesNotMatch(git('ls-files'), /vibe-hooks\//);
  git('remote', 'add', 'origin', 'https://github.com/example/startup.git');
  const remote = check();
  assert.match(remote.checks.details.join('\n'), /GitHub 远端缺工作流/);
  const workflow = join(project, '.github/workflows/semgrep.yml');
  assert.ok(!existsSync(workflow));
  gate();
  assert.ok(existsSync(workflow));
  assert.equal(check(0).checks.online, 'UNVERIFIED');
  const nested = JSON.parse(run(process.execPath, [
    join(shared, 'scripts/check-project-startup.mjs'), join(project, 'src'), '--host', 'none',
  ], 1));
  assert.equal(nested.git.status, 'CONFLICT');
  assert.equal(nested.host.status, 'N/A');
  assert.deepEqual(readdirSync(join(project, 'src')), ['index.ts']);
});
