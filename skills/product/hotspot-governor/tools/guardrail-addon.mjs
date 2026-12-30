// 安装、盘点与卸载共用 Git 实际生效路径。只接管本安装器生成的完整钩子。
import { accessSync, constants, existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { assertSafeTargetRoot, inspectTargetFile } from './safe-target-fs.mjs';
import { stagedFiles } from './hotspot-git.mjs';
import { resolveTrustedExecutable, spawnTrustedGit } from './trusted-git.mjs';

// 兼容旧安装器的完整段，用户修改过的内容留给项目自行整合。
const OLD_STRUCTURE = `# --- 结构热区棘轮（install-hotspot-gate 接线，标记：hotspot-gate-wired）---
hsroot="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 1
if command -v node >/dev/null 2>&1; then
  node "$hsroot/tools/check-hotspots.mjs" "$hsroot" --strict --staged || exit 1
fi
`;

const OLD_SECRET = `# --- 密钥泄漏护栏加购（install-hotspot-gate 接线，标记：guardrail-secret-wired）---
grroot="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
if command -v node >/dev/null 2>&1; then
  node "$grroot/tools/guardrails/secret-scan.mjs" "$grroot" --staged || {
    echo "错误：密钥泄漏护栏阻断本次提交（高置信命中，或无法完成验证）。" \\
         "修复来源后重新提交；确需跳过用 git commit --no-verify，并在提交说明注明原因。" >&2
    exit 1
  }
fi
`;

const INITIAL_SECRET = `# --- 密钥泄漏护栏加购（install-hotspot-gate 接线，标记：guardrail-secret-wired）---
grroot="$(git rev-parse --show-toplevel 2>/dev/null)" || exit 0
if command -v node >/dev/null 2>&1; then
  node "$grroot/tools/guardrails/secret-scan.mjs" "$grroot" --staged || true
fi
`;

const OLD_DOC = `
# 文档命名与归位治理（vibe-coding-skills init-doc-governance 接线）
if command -v node >/dev/null 2>&1; then
  doc_root="$(git rev-parse --show-toplevel 2>/dev/null)" && \\
    node "$doc_root/tools/check-doc-governance.mjs" --root "$doc_root" || exit 1
else
  echo "警告：未找到 node，跳过文档命名与归位治理检查。" >&2
fi
`;
const OLD_CALIBER = `
# 口径账本断言（vibe-coding-skills init-caliber-ledger 接线）
if ! command -v node >/dev/null 2>&1; then
  echo "错误：未找到 node（Node.js），口径账本门禁无法运行，已阻断本次提交。" >&2
  echo "例外：确需跳过门禁时用 git commit --no-verify，并在提交说明中注明原因。" >&2
  exit 1
fi
caliber_root="$(git rev-parse --show-toplevel 2>/dev/null)" || {
  echo "错误：无法确定仓库根目录，口径账本门禁已阻断本次提交。" >&2
  exit 1
}
node "$caliber_root/tools/check-caliber-ledger.mjs" --root "$caliber_root" --staged || exit 1
`;
const LEGACY_BLOCKS = [
  ['structure', OLD_STRUCTURE], ['secret', OLD_SECRET], ['secret', INITIAL_SECRET],
  ['doc', OLD_DOC], ['caliber', OLD_CALIBER],
];

export const HOOK_MARKER = 'guardrail-secret-wired';
const HEADER = `#!/bin/sh
command -v node >/dev/null 2>&1 || { echo "缺少 Node，无法执行提交检查" >&2; exit 1; }
root="$(git rev-parse --show-toplevel)" || exit 1
`;
const STRUCTURE = `# hotspot-gate-wired
node "$root/tools/check-hotspots.mjs" "$root" --strict --staged || exit 1
`;
const SECRET = `# ${HOOK_MARKER}
node "$root/tools/guardrails/secret-scan.mjs" "$root" --staged || exit 1
`;

const DOC = 'node "$root/tools/check-doc-governance.mjs" --root "$root" || exit 1\n';
const CALIBER = 'node "$root/tools/check-caliber-ledger.mjs" --root "$root" --staged || exit 1\n';

export function isGitRoot(target) {
  const overrides = ['GIT_DIR', 'GIT_COMMON_DIR', 'GIT_WORK_TREE', 'GIT_INDEX_FILE', 'GIT_CONFIG'];
  if (overrides.some(name => process.env[name])) throw new Error('Git 环境指定了仓库、索引或临时配置，请在项目的独立终端核对');
  const top = spawnTrustedGit(target, ['rev-parse', '--show-toplevel'], { env: { ...process.env, PATH: process.env.PATH, LC_ALL: 'C' } });
  if (top.status === 128 && /not a git repository/i.test(top.stderr)) {
    for (let dir = target; ; dir = path.dirname(dir)) {
      if (existsSync(path.join(dir, '.git'))) throw new Error('Git 仓库不可读，请核对根目录');
      if (dir === path.dirname(dir)) return false;
    }
  }
  if (top.status !== 0 || stagedFiles(target) === null) throw new Error('目标须为可读的 Git 工作树根目录，禁止借用父仓库');
  return true;
}

export function projectFile(target, name) {
  const info = inspectTargetFile(target, name);
  if (info.stat?.nlink > 1) throw new Error('目标文件存在硬链接：' + name);
  return info.path;
}

function git(target, args, optional = false) {
  const result = spawnTrustedGit(target, args);
  if (optional && result.status === 1 && !result.stderr) return null;
  if (result.status !== 0) throw new Error('Git 调用失败：' + args[0] + '，请核查本地配置与 core.hooksPath');
  return result.stdout.trimEnd();
}

function activeHook(target) {
  const file = git(target, ['rev-parse', '--path-format=absolute', '--git-path', 'hooks/pre-commit']);
  if (!path.isAbsolute(file)) throw new Error('无法核对 Git 生效钩子路径');
  const rel = path.relative(target, file);
  if (rel.startsWith('..') || path.isAbsolute(rel)) throw new Error('工作树使用外部或共享钩子路径，请先确认项目边界');
  if (rel.split(path.sep).includes('.husky')) throw new Error('检测到 Husky 管理的钩子，请由项目整合');
  return projectFile(target, rel);
}

function renderHook({ structure, secret, doc, caliber }) {
  const commands = (structure ? STRUCTURE : '') + (secret ? SECRET : '') + (doc ? DOC : '') + (caliber ? CALIBER : '');
  return commands ? HEADER + commands : '';
}

function hookContents(file) {
  if (!existsSync(file)) return { body: '', structure: false, secret: false };
  const body = readFileSync(file, 'utf8');
  const gates = {
    structure: body.includes(STRUCTURE), secret: body.includes(SECRET),
    doc: body.includes(DOC), caliber: body.includes(CALIBER),
  };
  if (body && body === renderHook(gates)) return { body, ...gates };
  const legacy = { legacy: true, body };
  let rest = body.startsWith('#!/bin/sh\n') ? body.slice('#!/bin/sh\n'.length) : '';
  while (rest) {
    const match = LEGACY_BLOCKS.find(([name, block]) => !legacy[name] && rest.startsWith(block));
    if (!match) break;
    const [name, block] = match;
    legacy[name] = true;
    rest = rest.slice(block.length);
    if (!rest) return legacy;
  }
  throw new Error('已有自有钩子或脚本内容不完整，保留原文件，请核对 pre-commit 接线');
}

export function inspectHook(target, installStructure = false) {
  let file = activeHook(target);
  const current = hookContents(file);
  const configured = git(target, ['config', '--show-scope', '--get', 'core.hooksPath'], true);
  if (configured?.startsWith('command')) throw new Error('Git 环境临时覆盖 core.hooksPath，请先核对项目配置');
  // 默认目录和共用的绝对路径会影响别的工作树，所有入口都须先核准。
  const hooksPath = git(target, ['config', '--path', '--get', 'core.hooksPath'], true);
  if (!hooksPath || path.isAbsolute(hooksPath) || path.relative(target, file).split(path.sep)[0] === '.git') {
    const trees = git(target, ['worktree', 'list', '--porcelain', '-z']).split('\0').filter(s => s.startsWith('worktree '));
    if (trees.length !== 1) throw new Error('多个工作树共享钩子路径，请先确认独立目录');
  }
  let configure = false;
  if (installStructure && configured === null && !current.body) {
    // 改 hooksPath 会同时绕开其它钩子，也会影响共享本地配置的关联工作树。
    const dir = path.dirname(file);
    if (existsSync(dir) && readdirSync(dir).some(name => !name.endsWith('.sample'))) {
      throw new Error('已有其他默认钩子，请先核对 core.hooksPath');
    }
    projectFile(target, '.git/config');
    file = projectFile(target, 'tools/githooks/pre-commit');
    configure = true;
  }
  const hook = configure ? hookContents(file) : current;
  if (hook.body && process.platform !== 'win32') {
    try { accessSync(file, constants.X_OK); } catch { throw new Error('pre-commit 钩子缺少执行权限'); }
  }
  return { ...hook, file, configure };
}

export function wireHook(target, hook, additions) {
  if (hook.configure) git(target, ['config', '--local', 'core.hooksPath', 'tools/githooks']);
  if (activeHook(target) !== hook.file) throw new Error('core.hooksPath 生效路径与预期不一致');
  const body = renderHook({ ...hook, ...additions });
  if (body !== hook.body) {
    mkdirSync(path.dirname(hook.file), { recursive: true });
    if (hookContents(hook.file).body !== hook.body) throw new Error('钩子内容已改变，请重新核对');
    writeFileSync(hook.file, body, { flag: hook.body ? 'w' : 'wx', mode: 0o755 });
  }
  const after = inspectHook(target);
  if (after.file !== hook.file || after.body !== body) throw new Error('Git 实际钩子接线验证失败');
}

export function wireOptionalGate(root, type, { checkOnly = true } = {}) {
  const { realRoot: target } = assertSafeTargetRoot(root);
  if (!['doc', 'caliber'].includes(type)) throw new Error('未知的可选门禁');
  if (!isGitRoot(target)) return { file: null, wired: false };
  const hook = inspectHook(target);
  const name = type === 'doc' ? 'tools/check-doc-governance.mjs' : 'tools/check-caliber-ledger.mjs';
  const script = projectFile(target, name);
  const node = resolveTrustedExecutable({ targetRoot: target, pathNames: [process.platform === 'win32' ? 'node.exe' : 'node'] });
  if (!node) throw new Error('缺少可供 Git 钩子使用的 Node');
  if (checkOnly) return { file: hook.file, wired: Boolean(hook[type]) };
  if (!existsSync(script)) throw new Error('缺少门禁脚本：' + name);
  wireHook(target, hook, { [type]: true });
  return { file: hook.file, wired: true };
}

function hasGithub(target) {
  const remotes = git(target, ['remote']).split('\n').filter(Boolean);
  for (const remote of remotes) {
    const urls = git(target, ['remote', 'get-url', '--push', '--all', '--', remote]);
    for (const url of urls.split('\n')) {
      if (/^(?:[^/@:]+@)?github\.com:[^/]/i.test(url)) return true;
      if (!/^(?:https?|git|ssh):\/\//i.test(url)) continue;
      try { if (new URL(url).hostname.toLowerCase() === 'github.com') return true; } catch { /* 非标准远端 */ }
    }
  }
  return false;
}

export function inspectCi(target, toolDir) {
  const active = projectFile(target, '.github/workflows/semgrep.yml');
  const disabled = projectFile(target, 'tools/guardrails/semgrep-ci.yml.disabled');
  const template = readFileSync(path.join(toolDir, 'templates/semgrep-ci.yml'), 'utf8');
  const owned = file => existsSync(file) && readFileSync(file, 'utf8').replaceAll('\r\n', '\n') === template.replaceAll('\r\n', '\n');
  const github = hasGithub(target);
  const custom = existsSync(projectFile(target, '.github/workflows/semgrep.yaml')) || (existsSync(active) && !owned(active));
  const state = { active, disabled, template, owned, github, custom };
  if (custom) return { ...state, ok: false, message: '用户自有工作流，保留并待核实' };
  if (github) return owned(active)
    ? { ...state, ok: true, message: 'GitHub 工作流文件已就位，线上运行未验证' }
    : { ...state, ok: false, message: 'GitHub 远端缺工作流，获授权后重跑安装器' };
  if (owned(active)) return { ...state, ok: false, message: '无 GitHub 远端，仍存在 Semgrep 工作流，请确认是否保留' };
  return owned(disabled)
    ? { ...state, ok: true, message: '无 GitHub 远端，停用模板已就位' }
    : { ...state, ok: false, message: '无 GitHub 远端，停用模板缺失或待核实' };
}

export function provisionCi(ci, localOnly) {
  if (ci.custom || (!ci.github && ci.owned(ci.active))) return;
  const activate = ci.github && !localOnly;
  const file = activate ? ci.active : ci.disabled;
  if (!existsSync(file) && !(localOnly && ci.owned(ci.active))) {
    mkdirSync(path.dirname(file), { recursive: true });
    writeFileSync(file, ci.template, { flag: 'wx' });
  }
  if (activate && ci.owned(ci.active) && ci.owned(ci.disabled)) rmSync(ci.disabled);
}

export function uninstallGuardrails(hook, ci, files, say) {
  if (hook.secret) {
    const kept = renderHook({ ...hook, secret: false });
    if (kept) writeFileSync(hook.file, kept);
    else rmSync(hook.file);
  }
  for (const file of files) {
    if (file.current || file.legacy) rmSync(file.path);
    else if (file.exists) say('保留本地适配：' + file.name);
  }
  for (const file of [ci.active, ci.disabled]) if (ci.owned(file)) rmSync(file);
  say('卸载完成，已有首检基线保留供复核。');
}
