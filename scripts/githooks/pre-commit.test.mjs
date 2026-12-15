#!/usr/bin/env node
// 提交关卡清单自检（fs-agent tools/githooks/pre-commit.test.mjs 同款模式的最小实现）。
// 解析 scripts/githooks/pre-commit 的「检查清单」声明块，断言：
//   ① 清单非空（空清单 = 提交关卡形同虚设）；
//   ② 每条声明引用的脚本文件真实存在（改名/挪位后清单不漂成假红）；
//   ③ 必需检查在列（密钥泄漏护栏 + 口径账本断言 + 提交快照）；
//   ④ 清单行与 run_check 定义均无 `|| true` / `|| exit 0` 类放行后缀（fail-closed 不变量）。
// 由两处消费：scripts/githooks/pre-commit 清单第 2 项（提交期）与
// verify.ps1 步骤「提交关卡清单自检」（总验期）。
// 用法：node scripts/githooks/pre-commit.test.mjs <repoRoot>
import { execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import path from 'node:path';
import { stagedPathSet } from '../caliber-ledger-core.mjs';

const root = path.resolve(process.argv[2] ?? '.');
const hookRel = ['scripts', 'githooks', 'pre-commit'];
const hookPath = path.join(root, ...hookRel);

let text;
try {
  text = readFileSync(hookPath, 'utf8');
} catch (error) {
  console.log(`[pre-commit.test] 读不到提交关卡文件 ${hookPath}：${error.message}`);
  process.exit(1);
}

const failures = [];
const markerIndex = text.indexOf('---- 检查清单');
if (markerIndex === -1) {
  failures.push('找不到「---- 检查清单」声明块锚点——清单结构被破坏');
}
const block = markerIndex === -1 ? '' : text.slice(markerIndex);
const declared = block.split('\n').filter((line) => line.trim().startsWith('run_check '));

if (declared.length === 0) {
  failures.push('检查清单声明块为空或丢失——提交关卡形同虚设');
}

const scriptTokens = [];
for (const line of declared) {
  const m = /^run_check\s+"([^"]+)"\s+node\s+(\S+)/.exec(line.trim());
  if (!m) {
    failures.push(`清单行不是预期的「run_check "<标签>" node <脚本>」格式：${line.trim()}`);
    continue;
  }
  const [, label, token] = m;
  scriptTokens.push(token);
  const scriptPath = token.replaceAll('$root', root).replaceAll('"', '');
  if (!existsSync(scriptPath)) {
    failures.push(`清单项「${label}」引用的脚本不存在：${token}`);
  }
  if (/\|\|\s*(true|exit 0)/.test(line)) {
    failures.push(`清单项「${label}」带放行后缀（|| true / || exit 0）——违反 fail-closed`);
  }
}

const requiredChecks = [
  { token: 'secret-scan.mjs', label: '密钥泄漏护栏' },
  // 2026-10-01 交叉复核补：原先只钉 secret-scan，实测把清单第 3 行口径账本整条删掉，
  // 本自检仍报「N 项声明全部可实现且 fail-closed」exit 0——提交门可以被无声摘走。
  { token: 'check-caliber-ledger.mjs', label: '口径账本断言（同一事实的多副本）' },
  { token: 'check-commit-snapshot.mjs', label: '提交快照' },
];
for (const need of requiredChecks) {
  if (!scriptTokens.some((token) => token.includes(need.token))) {
    failures.push(`必需检查缺失：${need.label}（${need.token}）不在清单中`);
  }
}

if (!declared.some(line => / node "\$root\/scripts\/githooks\/check-commit-snapshot\.mjs" --staged\s*$/.test(line))) {
  failures.push('提交快照必须核对 --staged');
}
const postHook = path.join(root, 'scripts', 'githooks', 'post-commit');
if (!existsSync(postHook) || !readFileSync(postHook, 'utf8').includes('check-commit-snapshot.mjs" --post-commit')) {
  failures.push('提交后必须复读新提交的快照');
}

if (!/run_check\(\)\s*\{/.test(text)) {
  failures.push('run_check 函数定义丢失——清单行不会被真正执行');
} else {
  const fn = text.slice(text.indexOf('run_check()'), markerIndex);
  if (/\|\|\s*(true|exit 0)/.test(fn)) failures.push('run_check 定义含放行后缀——违反 fail-closed');
  if (!/exit 1/.test(fn)) failures.push('run_check 失败分支不阻断（缺 exit 1）');
}

// ⑤ README 的「pre-commit N 项」自称必须与清单块实际项数一致（A7，2026-12-10 接线）。
// 依据 docs/archive/20261210-ai-governance-benchmark-and-audit.md:309/:333：README 长期写「两项」
// 而清单块实际三项，无人发现——本测试原先只读 hook、不读 README，同类漂移必然复发。
const readmePath = path.join(root, 'README.md');
if (!existsSync(readmePath)) {
  failures.push('读不到 README.md——提交关卡清单的对外声明无法核对');
} else {
  // README 用中文数字（「三项」）书写，这里两种形态都收：只认阿拉伯数字会让本断言静默失效
  // ——第一次接线时正是这个坑：正则不匹配 → 报「找不到自称」而不是「项数不符」。
  const CN_NUMERAL = { 一: 1, 二: 2, 两: 2, 三: 3, 四: 4, 五: 5, 六: 6, 七: 7, 八: 8, 九: 9, 十: 10 };
  const claim = /pre-commit\s*([0-9]+|[一二两三四五六七八九十]+)\s*项/.exec(readFileSync(readmePath, 'utf8'));
  if (!claim) {
    failures.push('README 找不到「pre-commit N 项」自称——无法核对该清单的对外声明');
  } else {
    const raw = claim[1];
    const claimed = /^[0-9]+$/.test(raw) ? Number(raw)
      : raw.split('').reduce((sum, ch) => sum + (CN_NUMERAL[ch] ?? NaN), 0);
    if (!Number.isFinite(claimed)) {
      failures.push(`README 的「pre-commit ${raw} 项」无法解析成数字`);
    } else if (claimed !== declared.length) {
      failures.push(`README 自称 pre-commit ${claimed} 项，清单块实际 ${declared.length} 项`);
    }
  }
}

// 只在提交这组脚本或 CI 复核时要求整组入库，避免让并行草稿阻塞无关提交。
try {
  const { set, error } = stagedPathSet(root);
  if (error) throw error;
  const requireHooks = process.env.CI || process.env.GITHUB_ACTIONS ||
    [...set].some(file => file.startsWith('scripts/githooks/'));
  const listing = execFileSync('git', ['ls-files', '--stage', '-z', '--', 'scripts/githooks/'],
    { cwd: root, encoding: 'utf8' });
  const modes = new Map(listing.split('\0').filter(Boolean).map(line =>
    [line.slice(line.indexOf('\t') + 1), line.split(' ')[0]]));
  // Windows 的普通 git add 会把新钩子标成 100644，其他平台克隆后便不会运行。
  for (const name of ['pre-commit', 'post-commit']) {
    const file = 'scripts/githooks/' + name;
    if ((requireHooks || modes.has(file)) && modes.get(file) !== '100755') {
      failures.push(file + ' 未以可执行方式登记，请运行 git add --chmod=+x -- ' + file);
    }
  }
  if (requireHooks) {
    for (const name of ['pre-commit.test.mjs', 'check-commit-snapshot.mjs']) {
      const file = 'scripts/githooks/' + name;
      if (!modes.has(file)) failures.push('提交缺少检查脚本，请运行 git add -- ' + file);
    }
  }
} catch (error) {
  failures.push('无法核对提交脚本与执行权限：' + error.message);
}

// ⑥ 提交关卡部署自证（A2，2026-12-10 接线）：清单写对了 ≠ 关卡挂上了。
// 实测教训 docs/archive/20261210-ai-governance-benchmark-and-audit.md:42：core.hooksPath 指向
// .git/hooks 而该目录生效钩子 0 个，三项目标全绿照过——本地防线整体空转且无人收到提示。
// CI 豁免（有据）：Actions 里没有也不该有本机 hook 安装；豁免会打印出来，不是静默跳过。
if (process.env.CI || process.env.GITHUB_ACTIONS) {
  console.log('[pre-commit.test] CI 环境：跳过 core.hooksPath 部署自证（本机 hook 安装不适用于 CI）。');
} else {
  try {
    const hookspath = execFileSync('git', ['config', '--get', 'core.hooksPath'], {
      cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
    if (!hookspath) {
      failures.push('core.hooksPath 未设置——提交关卡未部署（修复：git config core.hooksPath scripts/githooks）');
    } else {
      const resolved = path.isAbsolute(hookspath) ? hookspath : path.join(root, hookspath);
      if (!existsSync(resolved)) {
        failures.push(`core.hooksPath 指向不存在的目录：${hookspath}（git 会静默不执行任何 hook；修复：git config core.hooksPath scripts/githooks）`);
      } else if (!existsSync(path.join(resolved, 'post-commit'))) {
        failures.push('core.hooksPath 目录里没有 post-commit，提交后复读未部署');
      } else if (!existsSync(path.join(resolved, 'pre-commit'))) {
        failures.push(`core.hooksPath 目录里没有 pre-commit：${hookspath}——本地提交关卡空转（修复：git config core.hooksPath scripts/githooks）`);
      }
    }
  } catch {
    failures.push('读不到 core.hooksPath（git config 调用失败）——提交关卡部署状态未知');
  }
}

// 失败信息走 stdout（而非 stderr）：verify 步骤 5d 的 Detail 只捕获 stdout，
// 阻断语义不受影响（退出码 1），但保证失败明细能进验证留痕。
if (failures.length > 0) {
  console.log('[pre-commit.test] 提交关卡清单自检未通过：');
  for (const failure of failures) console.log(`  - ${failure}`);
  process.exit(1);
}
console.log(`[pre-commit.test] 清单自检通过：${declared.length} 项声明全部可实现且 fail-closed。`);
