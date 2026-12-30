#!/usr/bin/env node
// node scripts/init-doc-governance.mjs <目标项目根> [--force]
// 文档归位和口径账本共用投放流程。--force 只更新工具，保留项目配置和账本。
import { existsSync, mkdirSync, readFileSync, realpathSync, writeFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { projectFile, wireOptionalGate } from '../skills/product/hotspot-governor/tools/guardrail-addon.mjs';
import { DEFAULT_CONFIG } from './doc-gov-shared.mjs';

const selfDir = dirname(fileURLToPath(import.meta.url));

export function installOptionalGate({ type, name, modules, defaultData, testSource }) {
  const [targetArg, ...flags] = process.argv.slice(2);
  if (!targetArg || targetArg.startsWith('--') || flags.some(flag => flag !== '--force')) {
    console.error('用法：node init-' + name + '.mjs <目标项目根> [--force]');
    process.exit(2);
  }
  const target = resolve(targetArg);
  const force = flags.includes('--force');
  try {
    const plan = wireOptionalGate(target, type, { checkOnly: true });
    const dataFile = projectFile(target, 'tools/' + name + '.json');
    const files = modules.map(file => ({
      file, content: readFileSync(join(selfDir, file), 'utf8'),
    }));
    if (testSource) {
      // 源码包的测试在 tests/，投放后与被测模块同目录。
      const content = readFileSync(testSource, 'utf8').replaceAll("from '../scripts/", "from './");
      files.push({ file: 'check-doc-governance.test.mjs', content, test: true });
    }
    // 所有路径和执行器都先核对。跳过不明模块却启用钩子，会在下次提交运行它。
    for (const item of files) {
      const dest = projectFile(target, 'tools/' + item.file);
      item.exists = existsSync(dest);
      if (item.exists && !force && !item.test && !sameContent(dest, item.content)) {
        throw new Error('已有项目脚本与本包不同，请核对后决定是否用 --force 更新：tools/' + item.file);
      }
    }

    mkdirSync(dirname(dataFile), { recursive: true });
    for (const { file, content, exists } of files) {
      if (exists && !force) continue;
      writeFileSync(projectFile(target, 'tools/' + file), content, { flag: exists ? 'w' : 'wx' });
      console.log('✓ 已复制：tools/' + file);
    }
    if (!existsSync(dataFile)) {
      writeFileSync(dataFile, defaultData, { flag: 'wx' });
      console.log('✓ 已生成：tools/' + name + '.json');
    }
    if (!plan.file) {
      console.log('· 目标未初始化 Git，仅投放工具，pre-commit 未接线。初始化后可重跑本命令。');
      return;
    }
    for (const item of files) {
      if (!item.test && !sameContent(projectFile(target, 'tools/' + item.file), item.content)) {
        throw new Error('接线前执行器内容已变化，请复查：tools/' + item.file);
      }
    }
    const result = wireOptionalGate(target, type, { checkOnly: false });
    if (!result.wired || result.file !== plan.file) throw new Error('Git 生效钩子发生变化，请复查接线。');
    console.log('✓ pre-commit 接线已核对，实际提交待实测：' + result.file);
  } catch (error) {
    console.error('✗ ' + error.message);
    process.exit(1);
  }
}

function sameContent(dest, content) {
  return readFileSync(dest, 'utf8').replaceAll('\r\n', '\n') === content.replaceAll('\r\n', '\n');
}

if (process.argv[1] && realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))) {
  const candidates = [
    join(selfDir, 'check-doc-governance.test.mjs'),
    join(selfDir, '..', 'tests', 'test-check-doc-governance.mjs'),
  ];
  installOptionalGate({
    type: 'doc',
    name: 'doc-governance',
    modules: ['check-doc-governance.mjs', 'doc-gov-shared.mjs', 'doc-gov-archive.mjs'],
    defaultData: JSON.stringify(DEFAULT_CONFIG, null, 2) + '\n',
    testSource: candidates.find(file => existsSync(file)),
  });

  // 后续人工步骤
  console.log(
    [
      '',
      '后续人工步骤（项目自行拍板）：',
      '  1. 手改 tools/doc-governance.json 的豁免清单（工具契约名、证据/素材目录等）；',
      '  2. 在项目自己的治理文档登记归位与归档口径（门面+同名文件夹、编号-主题、半自动归档流程）；',
      '  3. 首次运行：node tools/check-doc-governance.mjs --root . 按提示清零 error；',
      '  4. 归档操作：node tools/check-doc-governance.mjs --candidates 查候选，确认后 --archive <路径> --reason <原因>。',
    ].join('\n'),
  );
}
