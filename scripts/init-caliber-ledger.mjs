#!/usr/bin/env node
// node scripts/init-caliber-ledger.mjs <目标项目根> [--force]
// CLI 与判定核必须成套投放，已有账本由项目维护，--force 也只更新执行器。
import { readFileSync } from 'node:fs';
import { installOptionalGate } from './init-doc-governance.mjs';

installOptionalGate({
  type: 'caliber',
  name: 'caliber-ledger',
  modules: ['check-caliber-ledger.mjs', 'caliber-ledger-core.mjs'],
  defaultData: readFileSync(new URL('./caliber-ledger.example.json', import.meta.url), 'utf8'),
});

// 后续人工步骤
console.log(
  [
    '',
    '后续人工步骤（项目自行拍板）：',
    '  1. 首批入账：把「这次已经改过、以后还会被再写出来」的口径写进 tools/caliber-ledger.json 的 entries',
    '     （每条必有 truth.anchorRegex；判据见同文件 conventions，那是入账规矩的唯一真源）；',
    '  2. 首次全貌：node tools/check-caliber-ledger.mjs --root . --report（只汇总不阻断，看清有几处红）；',
    '  3. 清零后再靠提交门禁：node tools/check-caliber-ledger.mjs --root .（断言红即非零）；',
    '  4. 产物目录若不止默认那几类，改账本顶层 skipDirs。',
  ].join('\n'),
);
