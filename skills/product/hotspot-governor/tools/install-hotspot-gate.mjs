#!/usr/bin/env node
// node install-hotspot-gate.mjs <项目根> [--check] [--guardrails-only] [--local-only] [--uninstall]
// --check 只读盘点；--local-only 限制新建线上工作流；写入项目和 Git 配置均需授权。
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdirSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { isGitRoot, inspectCi, inspectHook, projectFile, provisionCi, uninstallGuardrails, wireHook } from './guardrail-addon.mjs';
import { assertSafeTargetRoot } from './safe-target-fs.mjs';
import { SCAN_ROOTS } from './hotspot-policy.mjs';
import { parseBaseline } from './secret-scan.mjs';
import { resolveTrustedExecutable } from './trusted-git.mjs';

const TOOL_DIR = path.dirname(fileURLToPath(import.meta.url));
const MODULES = [
  'check-hotspots.mjs', 'hotspot-scan.mjs', 'hotspot-policy.mjs', 'hotspot-git.mjs',
  'hotspot-files.mjs', 'hotspot-findings.mjs', 'hotspot-function-scan.mjs',
  'hotspot-function-shared.mjs', 'hotspot-rust-function-scan.mjs',
  'trusted-git.mjs', 'safe-target-fs.mjs',
];
const CODE_EXT = /\.(ts|tsx|mts|cts|js|jsx|mjs|cjs|rs)$/i;
const SKIP_TOP = new Set(['node_modules', 'target', 'dist', 'build', 'vendor', 'coverage']);
// 明确不入人工源码门禁的顶层目录（调研/夹具/样例/产物等）。
const GENERIC_SKIP = new Set(['docs', 'doc', 'experiments', 'experiment', 'fixtures', 'fixture', 'examples',
  'example', 'samples', 'sample', 'benchmarks', 'benchmark', 'tmp', 'temp', 'scratch', 'drafts',
  'assets', 'static', 'public', 'contracts', 'migrations', 'scripts', ...SKIP_TOP]);
// 保守候选：目录名是约定源码名，或内容带 src/lib/app 子目录 / 包清单文件。
const SRC_MARKERS = ['src', 'lib', 'app', 'tests', 'test'];
const SRC_DIR_NAME = /^(src|app|apps|lib|libs|packages|components|pages|server|client|frontend|backend|worker|workers|services?|api|ui|web|mobile|tests?|tools)$/;
const PKG_MARKERS = ['package.json', 'Cargo.toml', 'go.mod', 'pyproject.toml'];
const say = msg => console.log(`[install-hotspot-gate] ${msg}`);
const SECRET_MODULES = ['trusted-git.mjs', 'secret-scan.mjs', 'gitleaks.toml'];
const OLD_SCANNER = '23c768a9b812c9315b6389db3cd4bb3e9dd4326ec3cc35f734f76e15567020fd';
const ROOTS = /export const SCAN_ROOTS = Object\.freeze\(\[([\s\S]*?)\]\);/;
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

function hasCodeFile(dir, depth, budget) {
  if (depth > 3 || budget.value <= 0 || !existsSync(dir)) return false;
  let entries;
  try { entries = readdirSync(dir, { withFileTypes: true }); } catch { return false; }
  for (const e of entries) {
    if (budget.value <= 0) return false;
    budget.value -= 1;
    const p = path.join(dir, e.name);
    if (e.isFile()) { if (CODE_EXT.test(e.name)) return true; continue; }
    if (e.isDirectory() && e.name !== 'node_modules' && hasCodeFile(p, depth + 1, budget)) return true;
  }
  return false;
}

function inspectTopDirs(target) {
  const candidates = [];
  const uncovered = [];
  for (const e of readdirSync(target, { withFileTypes: true })) {
    if (!e.isDirectory() || e.name.startsWith('.') || GENERIC_SKIP.has(e.name)) continue;
    const dir = path.join(target, e.name);
    const budget = { value: 400 };
    if (!hasCodeFile(dir, 0, budget)) continue;
    const hasSrcMarker = SRC_MARKERS.some((m) => existsSync(path.join(dir, m)));
    const hasPkg = PKG_MARKERS.some((m) => existsSync(path.join(dir, m)));
    if (SCAN_ROOTS.includes(e.name) || SRC_DIR_NAME.test(e.name) || hasSrcMarker || hasPkg) candidates.push(e.name);
    else uncovered.push(e.name);
  }
  return { candidates: candidates.sort(), uncovered: uncovered.sort() };
}

// 只允许安装器在原模板上追加过的扫描根，拒绝执行同名的本地脚本。
function scanPolicy(source, body, candidates) {
  const block = source.match(ROOTS);
  const existing = body?.match(ROOTS);
  const defaults = SCAN_ROOTS;
  let names = defaults;
  if (existing) {
    try {
      const parsed = JSON.parse('[' + existing[1].trim().replace(/,$/, '') + ']');
      if (parsed.every(name => typeof name === 'string' && name && !name.startsWith('.') && !/[\\/]/.test(name))) names = parsed;
    } catch { /* 自有策略由项目核对，不执行 */ }
  }
  const render = items => source.replace(block[1], () => '\n' + items.map(n => '  ' + JSON.stringify(n) + ',').join('\n') + '\n');
  const current = defaults.every((item, index) => names[index] === item) && body === render(names);
  const added = candidates.filter(name => !names.includes(name));
  return { current, added, source: render([...names, ...added]) };
}

function moduleInfo(target, name, secret, candidates) {
  const prefix = secret ? 'tools/guardrails/' : 'tools/';
  const file = projectFile(target, prefix + name);
  const source = read(path.join(TOOL_DIR, name === 'gitleaks.toml' ? 'templates' : '', name));
  const exists = existsSync(file);
  const body = exists ? read(file) : null;
  const info = { path: file, name: prefix + name, exists, source, current: body === source };
  if (name === 'hotspot-policy.mjs') return { ...info, ...scanPolicy(source, body, candidates) };
  if (name === 'secret-scan.mjs' && body) info.legacy = createHash('sha256').update(body).digest('hex') === OLD_SCANNER;
  return info;
}

function readBaseline(file) {
  if (!existsSync(file)) return '缺少密钥首检基线';
  try {
    parseBaseline(readFileSync(file, 'utf8'));
    return '';
  } catch { /* 留给项目核对，禁止覆盖 */ }
  return '密钥首检基线格式无效';
}

function inspectProject(target, { guardrailsOnly, check, uninstall }) {
  if (!isGitRoot(target)) throw new Error('未找到可读的 Git 工作树根目录');
  const main = !guardrailsOnly && !uninstall;
  const ci = inspectCi(target, TOOL_DIR);
  let hook;
  try {
    hook = inspectHook(target, main && !check);
  } catch (error) {
    if (!check) throw error;
    hook = { issue: error.message };
  }
  const layout = main ? inspectTopDirs(target) : { candidates: [], uncovered: [] };
  const structure = main ? MODULES.map(name => moduleInfo(target, name, false, layout.candidates)) : [];
  const secret = SECRET_MODULES.map(name => moduleInfo(target, name, true));
  const baseline = projectFile(target, 'tools/guardrails/secret-baseline.json');
  const node = resolveTrustedExecutable({ targetRoot: target, pathNames: [process.platform === 'win32' ? 'node.exe' : 'node'] });
  return { target, hook, ci, layout, structure, secret, baseline, node };
}

function reportWiring(label, files, wired, project, additional = []) {
  const gaps = [...additional];
  if (!wired || project.hook.legacy) gaps.push('缺少有效的 pre-commit 接线');
  if (!project.node) gaps.push('缺少 Node');
  for (const file of files) {
    if (!file.current) gaps.push((file.exists ? '待核对或升级 ' : '缺少 ') + file.name);
    if (file.added?.length) gaps.push('缺少扫描根 ' + file.added.join(', '));
  }
  say(label + '：' + (gaps.length ? gaps.join('，') : '静态核对通过，实际提交待实测'));
  return gaps.length === 0;
}

function checkProject(project) {
  const { target, hook, ci, structure, secret, baseline, layout } = project;
  say('Git 工作树根目录：' + target + '，生效钩子：' + (hook.issue || path.relative(target, hook.file)));
  const extra = layout.uncovered.map(name => '扫描范围待核对 ' + name);
  const structureOk = !structure.length || reportWiring('结构接线', structure, hook.structure, project, extra);
  const secretOk = reportWiring('密钥接线', secret, hook.secret, project, [readBaseline(baseline)].filter(Boolean));
  say('Semgrep CI：' + ci.message);
  if (!structureOk || !secretOk || !ci.ok) process.exitCode = 1;
}

function runScan(target, name, label) {
  const scan = spawnSync(process.execPath, [path.join(target, name), target], { cwd: target, stdio: 'inherit' });
  if (scan.status !== 0) throw new Error(label + '首检未通过，请核对后重跑');
}

function install(project, { guardrailsOnly, localOnly }) {
  const { target, structure, secret, hook, ci, baseline, node, layout } = project;
  if (!node) throw new Error('缺少可供 Git 钩子使用的 Node');
  const files = [...structure, ...secret];
  const local = files.find(item => item.exists && !item.current && !item.legacy);
  if (local) throw new Error('保留本地适配，请先核对：' + local.name);
  if (existsSync(baseline) && readBaseline(baseline)) throw new Error('首检基线无效，已保留原文件');
  wireHook(target, hook, { structure: hook.structure || !guardrailsOnly, secret: true });
  for (const item of files) {
    if (item.current && !item.added?.length) continue;
    mkdirSync(path.dirname(item.path), { recursive: true });
    writeFileSync(item.path, item.source, { flag: item.exists ? 'w' : 'wx' });
    say('已写入 ' + item.name);
  }
  if (layout.uncovered.length) say('扫描范围待核对：' + layout.uncovered.join(', '));
  if (!guardrailsOnly) runScan(target, 'tools/check-hotspots.mjs', '结构');
  runScan(target, 'tools/guardrails/secret-scan.mjs', '密钥');
  if (readBaseline(baseline)) throw new Error(readBaseline(baseline));
  provisionCi(ci, localOnly);
  say('Semgrep CI：' + inspectCi(target, TOOL_DIR).message);
  say('本地装配完成，实际提交待实测：' + path.relative(target, hook.file));
}

const flags = new Set(process.argv.slice(2).filter(arg => arg.startsWith('--')));
const check = flags.has('--check');
try {
  const params = process.argv.slice(2).filter(arg => !arg.startsWith('--'));
  const options = { check, guardrailsOnly: flags.has('--guardrails-only'), uninstall: flags.has('--uninstall'), localOnly: flags.has('--local-only') };
  if (params.length !== 1 || [...flags].some(arg => !['--check', '--guardrails-only', '--uninstall', '--local-only'].includes(arg))
    || (options.uninstall && flags.size > 1)) throw new Error('请指定目标目录并核对操作参数');
  const { realRoot: target } = assertSafeTargetRoot(params[0]);
  if (!check && existsSync(path.join(target, 'skills/product/hotspot-governor/tools'))) throw new Error('拒绝装回分发包自身');
  const project = inspectProject(target, options);
  if (check) checkProject(project);
  else if (options.uninstall) uninstallGuardrails(project.hook, project.ci, project.secret, say);
  else install(project, options);
} catch (error) {
  if (check) {
    say('Git 盘点异常：' + error.message);
    for (const item of ['结构接线', '密钥接线', 'Semgrep CI']) say(item + '：待核实');
  } else say('装配失败：' + error.message);
  process.exitCode = 1;
}
