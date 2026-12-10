import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, mkdir, readFile, writeFile, rm, stat, symlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { spawnSync } from 'node:child_process';

const repo = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const shell = process.platform === 'win32' ? 'powershell' : 'pwsh';
function run(script, args, extraEnv = {}) {
  const env = { ...process.env, ...extraEnv };
  if (process.platform === 'win32') delete env.PSModulePath;
  const result = spawnSync(shell, ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(repo, 'scripts', script), ...args], { encoding: 'utf8', env, maxBuffer: 16 * 1024 * 1024 });
  return { code: result.status, output: result.stdout, error: result.stderr };
}
function succeeded(result) {
  assert.equal(result.code, 0, result.error || result.output);
  return JSON.parse(result.output.replace(/^\uFEFF/, ''));
}
async function sandbox(fn) {
  const root = await mkdtemp(path.join(tmpdir(), 'vibe-omp-contract-'));
  try { await fn(root); } finally { await rm(root, { recursive: true, force: true }); }
}

test('Omp dry-run selects the isolated skill name and leaves the destination untouched', async () => {
  await sandbox(async root => {
    const install = path.join(root, 'skills');
    const result = succeeded(run('install-runtime-projection.ps1', ['-TargetHost', 'Omp', '-RepositoryRoot', repo, '-InstallRoot', install, '-DryRun']));
    assert.equal(result.status, 'DRY-RUN');
    assert.equal(result.installPath, path.join(install, 'vibe-coding-skills-omp'));
    await assert.rejects(stat(install), { code: 'ENOENT' });
  });
});

test('Omp installs a verifiable bundle and detects modified content', async () => {
  await sandbox(async root => {
    const installed = succeeded(run('install-runtime-projection.ps1', ['-TargetHost', 'Omp', '-RepositoryRoot', repo, '-InstallRoot', root]));
    assert.equal(installed.status, 'INSTALLED');
    const output = installed.installPath;
    const args = ['-Mode', 'Validate', '-RepositoryRoot', repo, '-OutputRoot', output];
    assert.equal(succeeded(run('build-omp-runtime-projection.ps1', args)).status, 'PASS');
    await writeFile(path.join(output, 'SKILL.md'), '\nunauthorized change\n', { flag: 'a' });
    assert.notEqual(run('build-omp-runtime-projection.ps1', args).code, 0);
  });
});

test('Omp refuses a mismatched directory name before creating the installation', async () => {
  await sandbox(async root => {
    const install = path.join(root, 'skills');
    const result = run('install-runtime-projection.ps1', ['-TargetHost', 'Omp', '-RepositoryRoot', repo, '-InstallRoot', install, '-Name', 'vibe-coding-skills']);
    assert.notEqual(result.code, 0);
    await assert.rejects(stat(install), { code: 'ENOENT' });
  });
});

test('Omp refuses a linked installation root without touching its target', async () => {
  await sandbox(async root => {
    const shared = path.join(root, 'shared');
    const linked = path.join(root, 'linked');
    await mkdir(shared);
    await writeFile(path.join(shared, 'keep.txt'), 'other agent');
    await symlink(shared, linked, process.platform === 'win32' ? 'junction' : 'dir');
    const result = run('install-runtime-projection.ps1', ['-TargetHost', 'Omp', '-RepositoryRoot', repo, '-InstallRoot', path.join(linked, 'new-child')]);
    assert.notEqual(result.code, 0);
    assert.equal(await readFile(path.join(shared, 'keep.txt'), 'utf8'), 'other agent');
    await assert.rejects(stat(path.join(shared, 'new-child')), { code: 'ENOENT' });
  });
});

test('Omp dry-run works without the Windows TEMP environment variable', async () => {
  await sandbox(async root => {
    const result = succeeded(run('install-runtime-projection.ps1', ['-TargetHost', 'Omp', '-RepositoryRoot', repo, '-InstallRoot', root, '-DryRun'], { TEMP: '' }));
    assert.equal(result.status, 'DRY-RUN');
    await assert.rejects(stat(path.join(root, 'vibe-coding-skills-omp')), { code: 'ENOENT' });
  });
});
