#!/usr/bin/env node
// 仅调用当前分发包的只读入口。0 = 基础静态项齐备，1 = 有缺口，2 = 参数或检查异常。
import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { isGitRoot } from '../skills/product/hotspot-governor/tools/guardrail-addon.mjs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { assertSafeTargetRoot, inspectTargetFile } from '../skills/product/hotspot-governor/tools/safe-target-fs.mjs';
import { resolveTrustedExecutable, spawnTrustedGit } from '../skills/product/hotspot-governor/tools/trusted-git.mjs';

const bundle = dirname(dirname(fileURLToPath(import.meta.url)));
const runtimeTool = 'skills/event/experience-elevator/tools/init-target-runtime.mjs';
const gateTool = 'skills/product/hotspot-governor/tools/install-hotspot-gate.mjs';

function run(exe, args) {
  const result = spawnSync(exe, args, { cwd: bundle, encoding: 'utf8', windowsHide: true, timeout: 30000 });
  if (result.error || result.signal || !result.stdout.trim()) throw Error('检查入口未返回结果，请核对分发包及运行环境');
  return result;
}

function gitState(root) {
  try {
    if (isGitRoot(root)) return { status: 'READY' };
    return { status: 'MISSING', reason: '需确认独立建仓授权' };
  } catch {
    const probe = spawnTrustedGit(root, ['rev-parse', '--show-toplevel']);
    if (probe.status === 0 && relative(root, probe.stdout.trimEnd())) {
      return { status: 'CONFLICT', reason: '属于外层仓库，请核准工作树根' };
    }
    return { status: 'UNVERIFIED', reason: '请核对 Git 工具、仓库、索引与权限' };
  }
}

function privacyState(root, git, host) {
  const file = inspectTargetFile(root, '.gitignore');
  if (git.status !== 'READY') return { status: file.exists ? 'UNVERIFIED' : 'MISSING' };
  const exposed = [];
  const probes = ['.env', '.env.local', '.env.production'];
  const records = ['.claude/feedback/', '.vibe-coding-skills/vibe-hook-state/'];
  const visible = spawnTrustedGit(root, ['ls-files', '-z', '--cached', '--others', '--exclude-standard', '--', ...records]);
  if (visible.status !== 0) return { status: 'UNVERIFIED' };
  if (visible.stdout.length) exposed.push('存在已跟踪或未排除的会话记录，请核对 Git 索引与排除规则');
  if (host !== 'none') probes.push(...records);
  for (const name of probes) {
    const ignored = spawnTrustedGit(root, ['check-ignore', '-q', '--', name]);
    if (ignored.status === 1) exposed.push(name);
    else if (ignored.status !== 0) return { status: 'UNVERIFIED' };
  }
  return { status: exposed.length ? 'MISSING' : 'READY', gitignore: file.exists, exposed,
    scope: '抽查常用环境文件与适用的会话记录，另核项目实际敏感路径' };
}

function hostState(root, host, git) {
  if (host === 'none') return { status: 'N/A' };
  if (git.status !== 'READY') return { status: git.status, reason: '先核准独立 Git 根' };
  const pwsh = resolveTrustedExecutable({ targetRoot: root, pathNames: [process.platform === 'win32' ? 'pwsh.exe' : 'pwsh'] });
  if (!pwsh) return { status: 'UNVERIFIED', reason: '缺少 PowerShell 7' };
  const result = run(pwsh, ['-NoProfile', '-File', join(bundle, 'scripts/install-vibe-hooks.ps1'),
    '-TargetRoot', root, '-HostAdapter', host, '-Check']);
  if (result.status !== 0) throw Error('宿主配置检查失败，请单独运行 -Check');
  const registration = JSON.parse(result.stdout.replace(/^\uFEFF/, ''));
  if (host === 'codex' || host === 'all') {
    registration.projectTrust = 'UNVERIFIED';
    registration.hookTrust = 'UNVERIFIED';
    registration.next = '请在 Codex 核对项目信任和钩子信任，再在新会话中验证两个事件';
  }
  return registration;
}

function ledgerState(root) {
  const docs = inspectTargetFile(root, '.vibe-docs.json');
  if (!docs.exists) return { status: 'DISABLED' };
  const registration = JSON.parse(readFileSync(docs.path, 'utf8')).experienceGovernance;
  if (!registration) return { status: 'DISABLED' };
  inspectTargetFile(root, registration.replace(/^\.[\\/]/, ''));
  const check = run(process.execPath, [join(bundle, 'adapters/vibe-hooks/experience-recorder.mjs'), root, '--action', 'check']);
  const record = JSON.parse(check.stdout);
  return check.status === 0 && record.ok ? { status: 'READY' } : { status: 'UNVERIFIED', reason: record.error };
}

function workflowState(root, git) {
  const report = { authorization: 'UNVERIFIED', status: 'UNVERIFIED' };
  if (git.status !== 'READY') return { ...report, reason: 'not-root' };
  const tool = join(bundle, 'skills/product/dev-builder/tools/workflow.mjs');
  const result = run(process.execPath, [tool, root, 'inspect', '--read-only']);
  return result.status === 0 ? { ...report, ...JSON.parse(result.stdout) } : report;
}

function qualityState(root) {
  const pkg = inspectTargetFile(root, 'package.json');
  const scripts = pkg.exists ? JSON.parse(readFileSync(pkg.path, 'utf8')).scripts : {};
  const candidates = Object.keys(scripts ?? {}).filter(key => /build|check|test|lint|type|cycle|boundar|arch|contract|reuse/i.test(key));
  const tools = ['tools/check-doc-governance.mjs', 'tools/check-caliber-ledger.mjs']
    .filter(file => inspectTargetFile(root, file).exists);
  return { status: 'UNVERIFIED', candidates, tools, next: '首次相关改动前核实项目规则与实际执行器，逐项实测' };
}

function inspect(root, selectedHost) {
  const git = gitState(root);
  const gates = run(process.execPath, [join(bundle, gateTool), root, '--check']);
  const checks = { status: gates.status === 0 ? 'READY' : 'UNVERIFIED',
    details: gates.stdout.trim().split(/\r?\n/), commit: 'UNVERIFIED', online: 'UNVERIFIED' };
  const result = run(process.execPath, [join(bundle, runtimeTool), root, '--check', '--json']);
  const data = JSON.parse(result.stdout);
  const runtime = { status: data.ok && result.status === 0 ? 'READY' : data.summary?.failures === 0 ? 'MISSING' : 'CONFLICT',
    files: data.files?.map(({ file, action }) => ({ file, action })) };
  const report = { root, selectedHost, git, checks, runtime };
  for (const [key, probe] of Object.entries({
    privacy: () => privacyState(root, git, selectedHost),
    host: () => hostState(root, selectedHost, git),
    ledger: () => ledgerState(root),
    workflow: () => workflowState(root, git),
    quality: () => qualityState(root),
  })) {
    try { report[key] = probe(); }
    catch { report[key] = { status: 'UNVERIFIED', reason: '检查异常，请核对路径、配置及对应工具' }; }
  }
  const required = ['git', 'privacy', 'runtime', 'checks', 'host'];
  if (report.ledger.status !== 'DISABLED') required.push('ledger');
  report.gaps = required.filter(key => !['READY', 'N/A'].includes(report[key].status));
  report.scope = '基础静态盘点。按授权补缺并复查，实际提交、新会话、项目专项和线上运行分别取证';
  return report;
}

try {
  const [target, flag, host, ...extra] = process.argv.slice(2);
  if (!target || flag !== '--host' || !['codex', 'claude', 'zcode', 'all', 'none'].includes(host) || extra.length) {
    throw Error('用法：node check-project-startup.mjs <项目根> --host codex|claude|zcode|all|none');
  }
  const { realRoot } = assertSafeTargetRoot(target);
  const report = inspect(realRoot, host);
  console.log(JSON.stringify(report, null, 2));
  process.exitCode = report.gaps.length ? 1 : 0;
} catch (error) {
  console.log(JSON.stringify({ status: 'ERROR', reason: error.message }));
  process.exitCode = 2;
}
