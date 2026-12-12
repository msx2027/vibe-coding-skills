#!/usr/bin/env node
// 发布候选总门的 CI 判定器：把「总门判定」翻译成「变更检测信号」。
//
// 为什么要有这个文件（2026-12-12 owner 裁决）
// ------------------------------------------
// 总门的退出码是**判定**语义：0 = 全过；2 = 有 UNVERIFIED，即 "Not a pass"；1 = 真失败。
// CI 的红/绿是**变更检测**语义：这次推送有没有弄坏东西、有没有人要处理。
//
// 本仓登记态下，那 7 条未验证绑定的是两个在本仓库从未存在过的 Git 对象
// （29695fe099c6b38c9b5c470abbb2e065fc1ff936、fff62091f1ac19239af42739d18bc77276426c0a）；
// 三个源项目已由 owner 裁决快照后删除、归档亦删除，AGENTS.md 禁止从任何外部副本恢复，
// 因此任何许可手段都取不回。总门于是永远返回 2、main 永远红。
//
// **永久红等于没有红**：第 8 条真失败出现时，它和今天的红长得一模一样——要丢的正是这个信号。
//
// 本文件把两种语义分开，且**不改变总门的任何判定**：总门照旧返回 2、照旧打印 "Not a pass"，
// step summary 与 artifact 照旧逐条列出未验证条目。改的只是「什么情况下 CI 允许变绿」。
//
// 绿灯的精确含义（比「永远红」强，不是放松）
// -----------------------------------------
// 判定依据是**总门的输出文本**（退出码只作自洽交叉校验，不作为唯一信源）：
//   全过档（无未验证条目）：
//     ① 无 ENTRY FAIL 行、无 FAILED 聚合行、无 FAIL: 行；② 无 re-entrancy guard 跳过。
//   已裁决未验证档（7 条）：
//     ① 同上；
//     ② 出现总门那条聚合声明——证明这次 2 来自「基线对象不可得」这条代码路径，
//        而不是另外几个同样返回 2 的出口（validate_release_candidate.py 的 378/393/498/536）；
//     ③ ENTRY 未验证行恰好 7 条，且去掉解释器前缀后的标签集合**精确等于**本文件登记名单；
//     ④ 退出码自洽：给了 0 却有条目未验证、或给了 2 却一条未验证都没有 → 红。
//   任何新增 / 减少 / 改名的未验证条目、任何 FAIL、任何跳过、任何其它退出码 → 红。
//
// 名单不是护身符
// --------------
// 豁免由总门**每次运行自己重新证明**：governance_baseline.py 的 assertion_unavailable()
// 要求「manifest 声明 unavailable-declared」**且**「对象确实取不到」；对象一旦出现即抛
// BaselineError 硬红。届时本文件无论如何都会判红。本名单只是把「今天这 7 条」写下来供人
// 复核——改名单必须走一次可见的 diff。
//
// 用法：
//   node scripts/ci-release-candidate-verdict.mjs --output <总门输出文件> [--exit-code <码>]

import { readFileSync } from 'node:fs';

// 已裁决：这 7 条绑定的 Git 对象从未存在过、且任何许可手段都取不回。
// 标签口径 = 总门 ENTRY 行里去掉解释器前缀后的命令文本。
const ADJUDICATED_UNVERIFIED = [
  'scripts/governance_baseline.py --verify tests/governance/baseline-29695fe.json',
  'scripts/governance_baseline.py --verify tests/governance/baseline-1.0.0.json',
  'scripts/governance_semantic_projection.py',
  'scripts/compare_capability_baseline.py',
  'bundle:codex',
  'bundle:claude-code',
  'bundle:gemini-cli',
];

// 只有「基线对象不可得」这条代码路径会打印这句；它是 exit 2 来源的指纹。
const AGGREGATE_MARKER =
  'entries were not evaluated (their bound baseline Git object never existed in this repository';

const ENTRY_RE = /^ENTRY \[(\d+)\] (PASS|UNVERIFIED|FAIL[^:]*): (.*)$/;

function argValue(flag) {
  const index = process.argv.indexOf(flag);
  if (index === -1 || index + 1 >= process.argv.length) return '';
  return process.argv[index + 1];
}

function normalizeLabel(label) {
  const marker = ' -B ';
  const index = label.indexOf(marker);
  return index === -1 ? label : label.slice(index + marker.length);
}

function annotate(level, title, message) {
  if (process.env.GITHUB_ACTIONS !== 'true') return;
  const flat = String(message).replace(/\r?\n/g, ' ');
  console.log(`::${level} title=${title}::${flat}`);
}

function main() {
  const outputPath = argValue('--output');
  const exitCodeRaw = argValue('--exit-code').trim();

  if (!outputPath) {
    console.error('用法：node scripts/ci-release-candidate-verdict.mjs --output <文件> [--exit-code <码>]');
    return 2;
  }

  let text;
  try {
    text = readFileSync(outputPath, 'utf8');
  } catch (error) {
    // 输出文件不存在 = 总门根本没跑起来（解释器缺失、脚本崩溃在 tee 之前）。
    // 读不到证据不可能是绿灯。
    console.error(`判定：红 —— 读不到总门输出文件 ${outputPath}：${error.message}`);
    annotate('error', 'control-plane-verdict', `读不到总门输出：${error.message}`);
    return 1;
  }

  const unverified = [];
  const failed = [];
  const failLines = [];
  let failedAggregate = '';
  let unverifiedAggregate = '';
  let skipped = '';
  let markerSeen = false;

  for (const line of text.split(/\r?\n/)) {
    const entry = ENTRY_RE.exec(line);
    if (entry) {
      const verdict = entry[2];
      const label = entry[3];
      if (verdict === 'UNVERIFIED') unverified.push(label);
      else if (verdict !== 'PASS') failed.push(label);
      continue;
    }
    if (line.startsWith('FAILED (')) failedAggregate = line;
    else if (line.startsWith('UNVERIFIED (')) unverifiedAggregate = line;
    else if (line.startsWith('SKIPPED (re-entrancy guard)')) skipped = line;
    else if (line.startsWith('FAIL: ')) failLines.push(line);
    if (line.includes(AGGREGATE_MARKER)) markerSeen = true;
  }

  const problems = [];
  const notes = [];

  if (failed.length) problems.push(`有 ${failed.length} 条 ENTRY FAIL：${failed.slice(0, 8).join(' | ')}`);
  if (failedAggregate) problems.push(`总门聚合判红：${failedAggregate}`);
  if (failLines.length) problems.push(`总门判红：${failLines.slice(0, 4).join(' | ')}`);
  if (skipped) problems.push(`有条目被 re-entrancy guard 跳过（跳过不是通过）：${skipped}`);

  if (exitCodeRaw !== '') {
    if (!/^\d+$/.test(exitCodeRaw)) problems.push(`退出码不是整数：${exitCodeRaw}`);
    else if (exitCodeRaw !== '0' && exitCodeRaw !== '2') {
      problems.push(`退出码 ${exitCodeRaw} 既不是 0（全过）也不是 2（未验证）：按真失败处理`);
    } else if (exitCodeRaw === '0' && unverified.length > 0) {
      problems.push(`退出码 0 却有 ${unverified.length} 条未验证条目：文本与退出码不自洽`);
    } else if (exitCodeRaw === '2' && unverified.length === 0) {
      problems.push('退出码 2 却没有任何 ENTRY 未验证行：这个 2 来自另一条代码路径（非基线不可得）');
    }
  } else {
    notes.push('未提供退出码，判定完全基于输出文本');
  }

  if (unverified.length > 0) {
    if (!markerSeen) {
      problems.push(
        '输出里没有总门的聚合声明：无法证明这次未验证来自「基线对象不可得」这条代码路径',
      );
    }
    const got = unverified.map(normalizeLabel).sort();
    const want = [...ADJUDICATED_UNVERIFIED].sort();
    const extra = got.filter((label) => !want.includes(label));
    const missing = want.filter((label) => !got.includes(label));
    if (got.length !== want.length || extra.length || missing.length) {
      if (extra.length) problems.push(`未验证集合新增/改名（需重新裁决）：${extra.join(' | ')}`);
      if (missing.length) problems.push(`未验证集合少了已登记条目（需重新裁决）：${missing.join(' | ')}`);
      if (!extra.length && !missing.length) {
        problems.push(`未验证条目数为 ${got.length}，与已登记名单的 ${want.length} 条不一致`);
      }
    }
  }

  const verdictLine = unverifiedAggregate || `UNVERIFIED (${unverified.length})`;

  if (problems.length) {
    console.error('判定：红 —— 这次推送有需要人处理的东西');
    for (const problem of problems) console.error(`  ✗ ${problem}`);
    for (const note of notes) console.error(`  · ${note}`);
    console.error(`  · 总门判定原文：${verdictLine}`);
    annotate('error', 'control-plane-verdict', `红：${problems.join(' / ')}`);
    return 1;
  }

  if (unverified.length === 0) {
    console.log('判定：绿 —— 总门全部条目通过，无未验证、无跳过。');
    for (const note of notes) console.log(`  · ${note}`);
    annotate('notice', 'control-plane-verdict', '绿：总门全部条目通过');
    return 0;
  }

  console.log(
    `判定：绿 —— 0 条失败；${unverified.length} 条未验证精确等于已裁决名单（基线 Git 对象从未存在且不可恢复）。`,
  );
  console.log('  · 总门判定本身未变：仍是 exit 2 / "Not a pass"，下列条目仍未验证：');
  for (const label of unverified) console.log(`      - ${label}`);
  for (const note of notes) console.log(`  · ${note}`);
  annotate(
    'warning',
    'control-plane-verdict',
    `绿（0 失败），但总门判定仍为 Not a pass：${unverified.length} 条未验证=${ADJUDICATED_UNVERIFIED.join(' | ')}`,
  );
  return 0;
}

process.exit(main());
