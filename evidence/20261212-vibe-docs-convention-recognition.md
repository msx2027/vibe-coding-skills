# 控制面承认 `.vibe-docs.json` 为既有文档约定（2026-12-12）

本轮起因：`session-a1cde173-c69a-4901-85f2-8b187cf886b5`（cwd `E:\fs`，飞升项目，2026-12-12，39 轮）
在新项目立项时**建错了文档体系**——按控制面的 `dev-docs/` + 英文文件名建了一套，而用户要的是
`vibe-coding-skills` 产品层规定的 `.vibe-docs.json` + `docs/` 四字中文那一套。用户当场指出后
（T34「你创建的和 vibe coding skills 里规定的不一样」）才改建。

本文件记录：① 现场取证；② 根因；③ 改了什么；④ 加载预算实测；⑤ 登记面与验证读数。

---

## 一、现场取证（从 session 原始记录解出）

session 记录为 2106 个 zstd 帧拼接的 `session.v4.jsonl.zstd`（3.5 MB / 3878 事件 / 686 次工具调用）。

| 轮 | 事实 |
|---|---|
| T25 | 全场**唯一一次** `skill` 调用（加载 `vibe-coding-skills`）。紧接着读的全是控制面：`references/project-intake.md`、`assets/project-bootstrap/{AGENTS.md,dev-docs/*}`、`assets/project-decision/adr.md`、`scripts/check_project_guardrails.py` |
| T28 | 建出 `E:\fs\dev-docs\`：`README.md` + `project-brief.md` + `technical-selection.md` + `architecture.md` + `acceptance.md` + `decisions/adr-*.md` ×8 |
| T29/T31 | 用户问「到处都是英文是啥原因」→ 查明文件名由 `check_project_guardrails.py` 写死（本仓实测：第 38–41 行 `{truth_dir}/project-brief.md`、`technical-selection.md`、`architecture.md`、`acceptance.md`） |
| T32 | 该会话去改**本仓库**两个文件（`governance/sliver-core/scripts/check_project_guardrails.py`、`README.md`）以支持中文 → 用户「这个仓库是我自己的」 |
| T33 | 回滚 |
| T34 | 用户拿图对比 → 该会话承认「我用错了模板源，skill 里有两套文档体系」 |
| T36 | 改建标准那套：`.vibe-docs.json`、`文档索引.md`、`docs/需求文档.md`、`docs/项目治理/*`、`docs/plans/执行光标.md`、`docs/adr/0001-*.md` |

实测 `E:\fs` 现状：`.vibe-docs.json` ✅、`文档索引.md` ✅、`docs/项目治理/` ✅、`dev-docs/` 已不存在 ✅
——最终结果正确，代价是 30 余轮来回 + 一次越权改仓库 + 回滚。

## 二、根因（三层，均可复现）

1. **入口规则把空项目送进控制面**：`SKILL.md` 启动动作第 3 步规定「高风险、**或目标项目还没有「一页纸」**」
   即加载控制面，并写明「立项归控制面」；同文件「一页纸」节又写「不替代项目真源（耐久决定仍按控制面原有规则落盘）」
   ——空项目从零起步因此默认落进控制面。
2. **控制面全树不认这份约定**：实测 `governance/sliver-core/**` 对 `.vibe-docs.json` **零引用**；
   其 `references/project-intake.md` 在 `dev-docs/` 缺失且「无既有约定」时提议 `dev-docs/`，
   模板集是 `assets/project-bootstrap/` 的英文名那一套，且门禁脚本把英文名写死。
3. **产品层技能自己进不来**：`product-spec-builder` 等 frontmatter 为 `user-invocable: false` +
   `disable-model-invocation: true`，只能由总入口路由；控制面拿到「立项」后不转交。
   实测该 session 39 轮里产品层技能**加载 0 次**。

## 三、改了什么（4 个文件）

| 文件 | 改动 |
|---|---|
| `SKILL.md`（入口） | 启动动作第 3 步追加一段「**新项目的文档体系归产品层**」：目标项目还没有真源时先按 `product/` 组约定建立（`.vibe-docs.json` 登记 role→路径 ＋ `docs/` 四字中文 ＋ `文档索引.md`）；控制面加载后必须认这份既有约定，不得另建平行真源根；`dev-docs/` 只在项目既没有该约定、也没有其它既有约定时才可提议。另把「一页纸」节末句由「耐久决定仍按控制面原有规则落盘」改为「耐久决定仍要落盘；落哪一份、什么形态，按启动动作第 3 步的文档体系约定」 |
| `governance/sliver-core/SKILL.md` | 真源条款加 119 字节短句：`A root \`.vibe-docs.json\` manifest is such a convention: follow its role map, and do not create a parallel truth root.` |
| `governance/sliver-core/references/project-intake.md` | 新增一节 `## If The Project Uses The \`.vibe-docs.json\` Convention`（5 条：按 role map 落盘／不提议 `dev-docs/`、不物化 bootstrap·adoption 模板集／跑门禁改 `--truth-dir <映射目录>`／缺 role 就同批扩 manifest 与索引／守住四字中文与根目录只留 `AGENTS.md`·`CLAUDE.md`·`文档索引.md`）；`Development Docs Audit` 触发条件补一句前置判定；`If \`dev-docs/\` Is Missing` 第 1–2 步改为先查 manifest |
| `governance/sliver-core/references/project-flow.md` | `Project Space And Internal Truth Root` 一节点明：带 `.vibe-docs.json` 的项目已有「更好的约定」，按它的 role map 走、不提议 `dev-docs/` |

## 四、加载预算实测（本批最硬的一处约束）

`governance/sliver-core/SKILL.md` 在 **D0 加载集内**，预算 67,000 字节、改动前基线 66,839（占 99.76%）。

| 版本 | 该处净增 | `evaluate_execution_backbone.py` 读数 | 结论 |
|---|---|---|---|
| 首稿（含 role map 全文说明） | 382 字节 | `FAIL: D0 base loading budget exceeded: 67221 bytes > 67000 bytes`（exit 1） | 超预算，按本仓法条「**不得上调预算、要零净增**」裁短 |
| 定稿（短句） | 119 字节 | `OK: … UI_D0=66957 bytes, bounded_D1_UI=74167 bytes`（exit 0） | 回到预算内，余量 43 字节 |

规则正文因此放在**按需加载**的 `references/project-intake.md`（不占 D0），控制面 SKILL.md 只留指认句。

## 五、登记面（保真树的合法修订通道）

来源三项目已删除，`record-provenance-integrity.ps1` 按设计 fail-closed（要求与来源逐字节比对），
故沿用 2026-09-12 起的 **annotation 修订通道**。

- `provenance/LOCAL-PATCHES.json`
  - 新增 `sliver-core` 命名空间补丁 **`sliver-vibe-docs-convention-recognition`**：3 个文件
    （`SKILL.md`、`references/project-intake.md`、`references/project-flow.md`），逐文件登记
    originalSha256 → patchedSha256。
  - `runtime-import` 命名空间条目 **`sliver-core-skill-md-projected-copy-boundary`**：
    按既有先例**只重录 `patchedSha256`**（`d0f1f1ac…` → `1e851ccb…`）并追加日期附注；
    `originalSha256` 保持 `35aebac3…`（= `SKILL-INVENTORY.json` 冻结值）——
    `build-canonical-catalog.ps1` 的 `Test-RegisteredRuntimeCopyPatch` 同时要求两者吻合，缺一即 throw。
- `provenance/PROVENANCE-INTEGRITY.json`
  - `snapshots[sliver-core].treeHash`：`3324b2ca…` → **`990b0c35e57561803e1825fd2102578bcc37042b921fba07b1eb466d5fd8b5b5`**
  - `locallyPatchedPaths`：35 → 37 条（`SKILL.md` 重录 patchedSha256；新增两条 references 登记）
  - `annotations` 追加第 23 条（scope = `snapshots[sliver-core].treeHash + locallyPatchedPaths`）
  - **实现先自证再写入**：以两棵未改动快照实算树摘要比对登记值——`vibe-coding-skills` 实算 `7e96f684fb8e…`
    = 登记值 ✅、`mattpocock-skills` 实算 `af1102d9849a…` = 登记值 ✅，两个都吻合后才用同一实现算 sliver-core 新值；
    两份台账的 JSON 也先做「解析→重排→逐字节比对」往返测试（两份均逐字节相同）才重写。

## 六、生成物与投影

| 项 | 结果 |
|---|---|
| `provenance/CANONICAL-CATALOG.json` | 重生成，`82 records`，exit 0 |
| `docs/CAPABILITY-INDEX.md` | 重生成，`82 records`，exit 0 |
| 共享投影重装 | `{"status":"INSTALLED","targetHost":"Shared","fileCount":444,"validated":true,"sourceRevision":"6d086991200045d89311b39179db5cae92fd0ddd"}`，exit 0 |
| 重装自检 | `{"status":"CHECK","upToDate":true,"installedFiles":443,"freshFiles":443,"differenceCount":0}`，exit 0 |

投影 `sourceRevision` 由原先滞后的 `033906bb…` 更新为当前 HEAD `6d08699…`。

## 七、验证

- `python -B governance/sliver-core/scripts/evaluate_execution_backbone.py governance/sliver-core`
  → `OK: static execution contract corpus validated (73 cases); … UI_D0=66957 bytes, bounded_D1_UI=74167 bytes, bounded_project_audit=60095 bytes`（exit 0）
- `pwsh scripts/build-canonical-catalog.ps1 -RepoRoot .` → `Generated … with 82 records`（exit 0）
- `pwsh scripts/build-capability-index.ps1 -RepositoryRoot .` → `Generated … (82 records)`（exit 0）
- `pwsh scripts/install-runtime-projection.ps1 -RepositoryRoot . -Force` → `INSTALLED`（444 文件，validated=true，exit 0）
- `pwsh scripts/install-runtime-projection.ps1 -RepositoryRoot . -Check` → `upToDate=true`、`differenceCount=0`（exit 0）
- `pwsh scripts/verify.ps1 -RepositoryRoot .` → **读数见下方「验证回填」**（本批最后一步）

### 验证回填

`pwsh scripts/verify.ps1 -RepositoryRoot .` → **`verify: 35/35 steps passed` + `all gates passed`（exit 0）**。

其中与本批直接相关的读数：

- `[PASS] 来源快照完整性 — vibe-coding-skills=546, mattpocock-skills=136, sliver-core=220`
- `[PASS] 导入副本与快照一致性 — files = 318（含 82 个已登记本地补丁）`
- `[PASS] 已登记补丁结构不变量 — patches = 90`
- `[PASS] 已登记补丁行数与实算一致 — scanned = 90; patches = 89; exempt = 1 (governance/sliver-core/SKILL.md[sliver-core-skill-md-projected-copy-boundary])`
- `[PASS] 控制面静态契约评测 — … UI_D0=66957 bytes, bounded_D1_UI=74167 bytes …`
- `[PASS] 文档数字与实测一致 — claims = 82 records = 82 runtime = 49 bundle = 442 installed = 444`

**首轮 34/35 的失败与处置（如实登记）**：唯一红项是「文档数字与实测一致」——
本批新增 1 份证据文使 `evidence/` 由 103 变 104，而 `docs/HANDOFF-NEXT.md` 的锚点未刷新。
第一次修补只改了该行**行尾**的叙述数（「当前 `evidence/` 实测 103」→104），仍判红：
该门禁的锚点正则匹配的是**行首**的 `存量：\`evidence/\` (\d+)…` 那一组数（`scripts/verify.ps1:1135`），
两处都刷新后回绿。这条正是该门禁「数字必须跟着刷新、抄错即红」的设计意图，不是误判。

## 八、CI 红与返工（2026-12-13）

推送后 `control-plane-gate` 的 **publish 候选总门判红，2 条 ENTRY FAIL**：

```
FAIL: test_runtime_validation_does_not_pollute_the_bundle (__main__.EndToEndMutationTests)
AssertionError: 1 != 0 : FAIL: portable runtime core contains Claude host entry: references/project-intake.md
ENTRY FAIL: /usr/bin/python3 -B scripts/evaluate_governance_mutations.py
ENTRY FAIL: /usr/bin/python3 -B scripts/test_validation_contracts.py
```

**根因（我引入的）**：`project-intake.md` 新增节第 5 条把根目录白名单写成
「`AGENTS.md`, `CLAUDE.md`, `文档索引.md`」。控制面的便携核心检查器
`validate_runtime_bundle.py` 里 `PORTABLE_CORE_HOST_MARKERS` 有一条
`"Claude host entry": re.compile(r"\bclaude\.md\b", re.IGNORECASE)` ——
**宿主入口文件名不得出现在便携核心正文里**（只能出现在 adapter 拥有的文件中）。

本地 `verify.ps1` 35 步全绿也拦不住它：这道检查在 `governance/sliver-core` 自己的
契约套件里（`test_validation_contracts.py` 的 `EndToEndMutationTests`），不在 35 步面上。

**修法**：把该条改写为不点名任何宿主文件名的等价规则 ——
`the project root keeps only the agent-instruction files the convention allows plus \`文档索引.md\``。
改完全树复核：控制面正文（`SKILL.md` / `references/` / `assets/`）对全部 6 条宿主标记
**0 命中**。

**复跑读数**：

- `python -B scripts/test_validation_contracts.py` → `Ran 124 tests … OK`（exit 0）
- `python -B scripts/evaluate_governance_mutations.py` → `OK: 72/72 static governance mutants killed with expected diagnostics`（exit 0）

**登记面同步**：`references/project-intake.md` 的 `patchedSha256` 重录为 `68417fa9…`，
`snapshots[sliver-core].treeHash` 由 `990b0c35…` 重录为 `1204d2c5…`，`annotations` 追加第 24 条。

**记下的教训**：改 `governance/sliver-core/**` 时，`verify.ps1` 的 35 步**不覆盖**
控制面自带的 python 契约套件；那套要用 `cd governance/sliver-core && python -B scripts/<name>.py`
单独跑。此前多个历史 run 的红也正是这两条 ENTRY ——本批证明它们对**真实回归**确实有效，
不是误报。

## 九、未处置与限制（如实登记）

1. **只让控制面「认」约定，未强制新项目「建」约定**：入口已加路由句，但「新项目立项先由产品层建
   `.vibe-docs.json`」仍是**入口判定**，没有机器化强制——若入口仍把立项交给控制面，而项目里又没有 manifest，
   `dev-docs/` 依旧是合法落点（这是有意的：控制面是「无约定时」的兜底，不是被废除）。
2. **`project-flow.md` 的 Truth-Document Order 仍是 `dev-docs/` 形状**（22 条）：该节标题句已写
   「adjusting names to local convention」，本批按最小改动原则未逐条映射到 `.vibe-docs.json` 的 role 名。
3. **无宿主级 fresh-session 证据**：未在新会话实测「带 `.vibe-docs.json` 的项目加载控制面后不再提议 `dev-docs/`」。
   该项维持 **UNVERIFIED**，不得据此声称行为已生效。
4. **本批不改预算、不加文件**：sliver-core 树 fileCount 仍为 220，D0 预算未上调，符合「零净增」法条。
