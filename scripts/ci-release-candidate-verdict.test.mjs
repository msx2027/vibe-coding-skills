#!/usr/bin/env node
// ci-release-candidate-verdict.mjs 的红测：先证明它抓得住该红的情形，再谈它变绿。
//
// 为什么必须有这个文件：本仓法条是「没有新鲜验证不得声明完成」。判定器的全部价值在于
// 「真失败能让它变红」，而这个性质只有被机器反复证明才算数——一次性手测不算证据。
//
// 运行：node scripts/ci-release-candidate-verdict.test.mjs
// （未接进 verify.ps1：那会改动被文档钉住的 `default = 35 steps` 锚点，而这条测试
//   不依赖任何仓库状态，单独跑即可。与 scripts/githooks/pre-commit.test.mjs 的接法不同。）
//
// 覆盖矩阵：真实输出形态 × {多一条/少一条/改名未验证、真失败条目、缺聚合声明、
// 有跳过、退出码不自洽、输出文件缺失} —— 每一格都断言判定器的退出码。

import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const CHECKER = join(HERE, 'ci-release-candidate-verdict.mjs');

// 合成一份「总门真实输出」的最小同形样本：7 条已裁决未验证 + 若干通过条目 + 聚合声明。
// 标签带解释器前缀，用来验证判定器会把它剥掉再比对（前缀在不同 runner 上会变）。
const PY = '/usr/bin/python3';
const ADJUDICATED = [
  `${PY} -B scripts/governance_baseline.py --verify tests/governance/baseline-29695fe.json`,
  `${PY} -B scripts/governance_baseline.py --verify tests/governance/baseline-1.0.0.json`,
  `${PY} -B scripts/governance_semantic_projection.py`,
  `${PY} -B scripts/compare_capability_baseline.py`,
  'bundle:codex',
  'bundle:claude-code',
  'bundle:gemini-cli',
];

const BASE = [
  'ENTRY [1] PASS: /usr/bin/python3 -B scripts/some_static_gate.py',
  'ENTRY [2] UNVERIFIED: ' + ADJUDICATED[0],
  'ENTRY [3] UNVERIFIED: ' + ADJUDICATED[1],
  'ENTRY [4] PASS: /usr/bin/python3 -B scripts/another_gate.py',
  'ENTRY [5] UNVERIFIED: ' + ADJUDICATED[2],
  'ENTRY [6] PASS: /usr/bin/python3 -B scripts/third_gate.py',
  'ENTRY [7] UNVERIFIED: ' + ADJUDICATED[3],
  'ENTRY [36] PASS: /usr/bin/python3 -B scripts/fourth_gate.py',
  'ENTRY [37] UNVERIFIED: ' + ADJUDICATED[4],
  'ENTRY [38] UNVERIFIED: ' + ADJUDICATED[5],
  'ENTRY [39] UNVERIFIED: ' + ADJUDICATED[6],
  '',
  'ENTRIES: 39 checked',
  `UNVERIFIED (7): ${ADJUDICATED.join(', ')}`,
  'SUMMARY: 32 verified, 7 unverified, 0 failed, 39 total',
  'UNVERIFIED: 7 of 39 package-release entries were not evaluated (their bound baseline Git ' +
    'object never existed in this repository and cannot be recovered by any permitted means); ' +
    'the rest passed. Not a pass: ' + ADJUDICATED.slice(0, 8).join(', '),
].join('\n');

const ALL_PASS = [
  'ENTRY [1] PASS: /usr/bin/python3 -B scripts/some_static_gate.py',
  'ENTRY [2] PASS: bundle:codex',
  '',
  'ENTRIES: 2 checked',
  'SUMMARY: 2 verified, 0 unverified, 0 failed, 2 total',
  'OK: package-release static contracts and all runtime bundles passed; fresh-session behavior remains UNVERIFIED',
].join('\n');

const dropMarker = (text) =>
  text
    .split('\n')
    .filter((line) => !line.includes('entries were not evaluated (their bound baseline Git object'))
    .join('\n');

const CASES = [
  { name: '真实形态 + exit 2（已裁决 7 条）', text: BASE, code: '2', want: 0 },
  { name: '真实形态 + 不给退出码', text: BASE, code: '', want: 0 },
  { name: '全过档 + exit 0', text: ALL_PASS, code: '0', want: 0 },
  {
    name: '多一条未验证（需重新裁决）',
    text: BASE + '\nENTRY [40] UNVERIFIED: /usr/bin/python3 -B scripts/brand_new_gate.py',
    code: '2',
    want: 1,
  },
  {
    name: '未验证条目被改名',
    text: BASE.replace('bundle:codex', 'bundle:cursor'),
    code: '2',
    want: 1,
  },
  {
    name: '少一条未验证（未验证数≠名单）',
    text: BASE.split('\n').filter((line) => !line.startsWith('ENTRY [39]')).join('\n'),
    code: '2',
    want: 1,
  },
  {
    name: '出现真失败条目',
    text: BASE + '\nENTRY [40] FAIL(exit=1): /usr/bin/python3 -B scripts/broken_gate.py',
    code: '2',
    want: 1,
  },
  { name: '缺聚合声明（2 来自另一条路径）', text: dropMarker(BASE), code: '2', want: 1 },
  {
    name: '有 FAILED 聚合行',
    text: BASE + '\nFAILED (1): /usr/bin/python3 -B scripts/broken_gate.py',
    code: '2',
    want: 1,
  },
  {
    name: '有 FAIL: 行（fail() 出口）',
    text: BASE + '\nFAIL: release candidate source checkout must be clean',
    code: '2',
    want: 1,
  },
  {
    name: '有条目被 re-entrancy guard 跳过',
    text: BASE + '\nSKIPPED (re-entrancy guard) (1): scripts/evaluate_governance_meta_mutations.py',
    code: '2',
    want: 1,
  },
  { name: '退出码 1（真失败）', text: BASE, code: '1', want: 1 },
  { name: '退出码 3（未知）', text: BASE, code: '3', want: 1 },
  {
    name: '退出码 0 却有未验证条目（不自洽）',
    text: BASE,
    code: '0',
    want: 1,
  },
  {
    name: '退出码 2 却无未验证行（不自洽）',
    text: BASE.replace(/^ENTRY \[(\d+)\] UNVERIFIED: /gm, 'ENTRY [$1] PASS: '),
    code: '2',
    want: 1,
  },
  { name: '输出文件缺失', text: null, code: '2', want: 1 },
];

const dir = mkdtempSync(join(tmpdir(), 'cp-verdict-test-'));
let failures = 0;

try {
  for (const [index, testCase] of CASES.entries()) {
    const path = join(dir, `case-${index}.txt`);
    if (testCase.text !== null) writeFileSync(path, testCase.text, 'utf8');
    const args = [CHECKER, '--output', path];
    if (testCase.code !== '') args.push('--exit-code', testCase.code);
    const result = spawnSync(process.execPath, args, { encoding: 'utf8' });
    const got = result.status;
    const ok = got === testCase.want;
    if (!ok) failures += 1;
    const first = (result.stdout + result.stderr)
      .split('\n')
      .find((line) => line.startsWith('判定：')) ?? '(无判定行)';
    console.log(
      `${ok ? 'PASS' : 'FAIL'}  exit=${got} (want ${testCase.want})  ${testCase.name}  ${first}`,
    );
  }
} finally {
  rmSync(dir, { recursive: true, force: true });
}

console.log('');
if (failures > 0) {
  console.log(`红测失败：${failures} / ${CASES.length} 格与预期不符。`);
  process.exit(1);
}
console.log(`红测通过：${CASES.length} / ${CASES.length} 格与预期一致（该红的一格没漏）。`);
