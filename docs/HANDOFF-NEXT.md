# HANDOFF-NEXT — 交接必读：vibe-coding-skills 目标准完成手册

> 这是**唯一**的交接入口（取代并覆盖本文件的历史版本）。`docs/archive/HANDOFF.md` 是历史留档（2026-09-12 移入 docs/archive/），冲突时以本文为准。
> 本文自包含：新会话读完即可接手，不需要任何对话历史。**「完成」的定义在第 1 节；第 9 节是已收口的历史任务清单（9.1–9.10 全部【已完成】或【已被超越】，不要再按它推进）；第 8 节是未验证清单，读它是为了不越界声明，不是待办。** 接手请从第 2 节的一分钟现状与第 13 节的起点检查清单开始。
> 2026-09-18 路径同步：磁盘根目录 `F:\skiils工具` 已改名 `F:\skiils`（同批 `Agent项目`→`Agent`）；本文全部路径已批量替换为新根，历史批次记录中的旧路径以当时磁盘实况为准，不必回改。

---

## 1. 最终目标（Definition of Done）

**目标**：`vibe-coding-skills` 可以被用户直接用起来 —— 用户只说自然语言，不需要知道任何内部名词。

**完成 = 下面 6 条全部可验证通过**：

| # | 验收项 | 判定方式（必须是新鲜证据） |
|---|---|---|
| D1 | **单一入口**：宿主里由我们负责的技能**只有一个** | 宿主技能根里只有 `vibe-coding-skills` 一个我们的目录；无重复/旧入口 |
| D2 | **自然语言能触发**：用户用中文说一句真实需求，宿主会加载我们的入口 | 全新会话实测（见 9.2），有可复现的命令与输出留存为证据 |
| D3 | **能自动路由到对应能力**：入口按控制面选到正确路由，并实际用上对应技能 | 同上会话中可观察到「选了哪个路由 / 调用了哪个 provider」；不是推断 |
| D4 | **门禁验证** | `verify.ps1`（默认 38 步，2026-12-13 口径；全开 41 步）。三项可选检查按实际运行结果记录。下游登记面：登记 4 根、排除前缀 1 个（`provenance/DOWNSTREAMS.json`，2026-10-02 建）；历史 **fresh clone** 验证覆盖 `autocrlf` true/false × pwsh/PS5.1 |
| D5 | **无回归** | 路由绑定、投影、NOTICE、来源快照完整性、保真树换行、控制面静态契约评测全部保持通过 |
| D6 | **诚实** | 未验证项明确标注 `UNVERIFIED`，不用推断代替证据；不声称宿主 trust / Hook 已生效 |

**注意**：D2/D3 曾是最大未知。2026-09-11 两轮实测后 **D2/D3 均已转绿**：owner 批准更新宿主全局路由块后，
纯中文需求首个动作即调用统一入口，并走通「控制面 → 项目体检路由 → provider → owner」全链路。
证据：`evidence/20260911-trigger-behavior-and-entry-fix.md`、`evidence/20260911-d2-green-t4-and-retirement.md`。

---

## 2. 一分钟现状（数字快照）

- 仓库位于 `F:/skiils/vibe-coding-skills`。2026-12-13 交接时，开发流程改造在 `main` 本地工作区，尚未提交或推送。接手时用 `git status -sb` 和 `git log -1` 核对当前版本。
- 远端：`https://github.com/msx2027/vibe-coding-skills`（**public**，2026-09-28 经 `gh repo view` 核实；此前本行误记为 private——仓库公开，任何写入前按公开仓库的隐私标准自查）；`origin` 已挂，push 即触发 release-gate CI
- 源项目：**本体与归档 zip 均已删除**（快照与 zip 校验通过后，zip 由 owner 于 2026-09-12 裁决删除，不留冷存副本）；`sources/` 快照为唯一内容真源与唯一可对账副本
> **本节只保留当前读数**（数字快照）。原先塞在本节里的逐批「为什么加这道门」变更沿革、批次回填、
> 下游普查与「查实不修」登记等过程记录，已**原样移入文末附录 A**（文字未改写、未删减，只搬家；本节＋附录 A 合计即原文全部文字）。
- 门禁：`verify.ps1` 默认 **38 步**（全开 41 步）；逐批新增了哪道门、为什么加，见文末**附录 A**。
- 受管块（`target-runtime`）的版本轨迹与下游各根刷新读数、四路复核后的批次回填与待拍板项、「查实不修」清单：见文末**附录 A**。
- 分类：**82 条记录**，能力定编收口（2026-09-11）：**49 条 runtime 已接入**（控制面 1 + matt 10 + vibe 38）/**26 条 retired**/**7 条排除或兼容**；runtime bundle 共 **450** 文件（catalog 重算）
- 路由：22 条主路由 / 31 个 operation / **8 个 lens**（`lens-catalog` 实测）
- 路由绑定：**38/38**（每条已接入技能在路由 owner 里唯一命中，门禁步骤 `3b)` 强制）
- 控制面包：**75 文件**（9 core_files + 44 references + 22 assets）
- 宿主（本机）：共享根 `F:\skiils\_adapters\shared\skills`（`~/.claude/skills`、`~/.agents/skills`、`~/.omp/agent/skills` **三处都是它的 junction**）**70 项**（2026-12-10 实测：69 个链接 + 1 个实体目录；143 条为 2026-10-01 口径、112 条为 2026-09-11 定编批口径，均已作废）。**本机宿主是真正的投影安装位**：共享根里的 `vibe-coding-skills` 实测在 2026-12-10 为**实体目录，444 文件、带 `shared-projection-manifest.json`**，顶层仅 `governance/` · `skills/` · `SKILL.md` · manifest——**不是**回指仓库根的 junction（2026-12-10 之前是那种形态，当日改为精选投影，并实测自查 `upToDate=true`、448/448 零差异；旧口径「穿透 1882 个文件＝仓库工作树本体」随之作废）。故「改完仓库要重装投影才在宿主生效」这条**在本机成立**，自查命令见第 12 节。2026-12-10 投影形态复核：把安装根指向一个实体目录跑 `install-runtime-projection.ps1 -Force`，得到 当时的 444 文件（DRY-RUN 与 INSTALLED 双跑均 `validated=true`；装后 `doc-sync-guardian/SKILL.md` 哈希与仓内全等、`references/caliber-ledger.md` 在场、被删的那条死依赖不在场——即内容已是最新，此前挂在交接文档里的「宿主内容待再刷」是误判，已作废）。同一次核查还暴露一条真实危险：拿默认根 `-InstallRoot ~/.claude/skills` 跑 `-Force`，安装位正是那条回指仓库的 junction，原脚本的下一步就是 `Remove-Item -Recurse`——放行等于删掉仓库本体连同未提交工作树；当场拦住它的是「目标必须带本仓库投影 manifest 标记」这道既有门，同批另补一道重解析点门（`Assert-PhysicalDirectory`，判 `Attributes -band ReparsePoint`，安装与卸载两路都过），使这类位置在任何 manifest 状态下都 fail-closed。本次隔离构建的 `vibe-coding-skills` **465 文件**。口径说明：**450** = catalog 登记的 runtime bundle 文件数（逐文件 sha256 门禁对象）；**465** = 部署态 = 450 + 13 件项目接入工具及配套文件 + 根入口 `SKILL.md` + `shared-projection-manifest.json`（仅存在于安装位）。两数并存不是漂移；自 2026-09-28 起这两个数连同投影实测总数由「文档数字与实测一致」步重算强制，历史值 420/422（2026-09-12 口径）与 README 历史值 432（2026-09-18 口径）已作废
- 宿主触发实测（2026-09-11）：纯中文需求首动作即调用入口；「立项」路由全链路冒烟通过（问题库/模板接管新手访谈）；Codex 注入含根入口 + 控制面 + 38 个技能嵌套条目
- Hook 状态（2026-09-11 治理对齐批口径）：**纠错信号采集面已启用**（SessionStart 只读待消化提醒 / UserPromptSubmit 纠错采集 / runner `-Mode Digest` 消化标记）；沉淀消费技能（三件套）未接入，不声称完整沉淀闭环；治理门禁事件（PreToolUse/PostToolUse/Stop）保持禁用归控制面；宿主 fresh-session 冒烟无仓库内留痕物，维持 `UNVERIFIED`
- 存量：`evidence/` 104、`tasks/` 43、`scripts/` 43（另有 1 个子目录）、`tests/` 25（2026-10-01 逐个 `find -maxdepth 1 -type f` 实测，本行三个旧数 44／38／24 全为过期值；2026-10-02 受管块自扫批按同一口径复测得 90／42／38／9——新增 1 份证据文、1 个自扫门与 2 个测试文件；同日 D4 批再增 1 份证据文使 `evidence/` 到 91；同日下游登记批增 1 份证据文（`evidence/20261002-template-face-and-downstream-registry.md`）、1 个登记门（`scripts/check-downstream-registry.mjs`）与 1 个单测文件（`tests/test-check-downstream-registry.mjs`），`tasks/` 不变；2026-12-11 Linux 大小写敏感批增 1 份证据文（`evidence/20261211-linux-case-sensitive-doc-gates.md`）使 `evidence/` 到 95；同日基线不可得状态统一批新增 `evidence/20261211-unavailable-baseline-normalization.md`；同日路由描述证伪探针批新增 `evidence/20261212-route-description-falsification-probe.md`；同日退役登记消费方批新增 `evidence/20261212-retirement-registry-consumer-and-route-disambiguation.md`；同日 live 新会话路由探针批新增 `evidence/20261212-live-fresh-session-route-probe.md`；同日 bug-fixer 触发面收窄批新增 `evidence/20261212-bugfixer-diagnosis-trigger-boundary.md`；同日 diagnosing-bugs 触发面收窄批新增 `evidence/20261212-diagnosing-bugs-trigger-narrowing.md`；同日重复采样与析取措辞修复批新增 `evidence/20261212-repeated-sampling-and-disjunction-fix.md`；同日发布候选总门红/绿语义分离批新增 `evidence/20261212-release-candidate-gate-verdict-split.md`、判定器 `scripts/ci-release-candidate-verdict.mjs` 与其红测 `scripts/ci-release-candidate-verdict.test.mjs`（`scripts/` 到 42）；同日控制面文档约定承认批新增 `evidence/20261212-vibe-docs-convention-recognition.md`，当前 `evidence/` 实测 104。2026-12-13 新增开发流程规则与模板 `tests/test-development-flow.mjs`、场景模拟 `tests/test-development-journeys.py`、提交快照回归 `tests/test-commit-snapshot.mjs` 和工作流试点 `tests/test-workflow.mjs`。**这一行自 2026-10-01 收口批起已进「文档数字与实测一致」步的锚点集**（owner 第 ④ 项：自称实测的数字一律进对账，不再靠人记），该步共 49 条锚点、82 个预期数字位，重算来源是 **34 个不同量**：catalog 记录数、runtime 已接入数、bundle 文件数、退役数、排除/兼容数、宿主中性投影实测总数、三方来源快照实测文件数×3、三方来源登记数×3、三方来源已接入数×3、控制面来源的 bundle 文件数、Codex 投影实测数、Claude 投影实测数（中英双份锚点；本行早先写的「七类」是按话题合并的粗描述，不是可复算枚举，已作废）、口径账本执行器单测例数、死引用棘轮单测例数、受管块自扫单测例数、受管块降级契约测试例数、下游登记门单测例数、下游登记根数与排除前缀数（五套单测各由 `node --test` 汇总行的 `tests N` 现取，根数与排除前缀数由结构档读数行现取，取不到一律抛——把「没跑到」写成「实测 0」是第二类假数）、四个存量目录各自的文件数、`scripts/` 的子目录数、本步自身的锚点数／预期数字位数／不同量数／变量名去重数（后四条把「本步有几条锚点」这**第四个副本**也收进对账：口径改为读本脚本 `$PSCommandPath` 的 `$docNumberRules` 现算，此后加一条锚点不必再追改文档，命中形状与预期不符即抛）。**「34」与「30」都要带去重键**：按 `Expect` 里的来源表达式去重得 34，按 PowerShell 变量名去重得 30——两组差 4 的真因是一个变量名挂多份实测数：`$projectionTotals` 一个变量挂 Codex／Claude 两份（−1）、`$docDirCounts` 一个哈希表挂四个目录的文件数（−3），故取表达式口径作「不同量」的正解、变量名口径只作对账的第二组数；两组数都可复算，见 evidence §4c 末条与本批 §8）

### 开发流程改造进度（2026-12-13）

- **6B 已完成单项目本地接入，继续试用。** 主 Agent 在关键节点维护 `state.json` 和 `log.md`。新 Agent 在没有原对话的情况下，核对了 1 条交接和 3 条设计决定，找到了待决事项和下一步。原文移行、正文与示例同文、旧证据失配均已补回归。验收时 `scripts/verify.ps1 -IncludePackage` 通过 39/39 项，其中开发流程 64 项、业务场景 12 项、提交回归 3 项。见 [试点操作说明](../SKILL.md#续做和单项目复盘6a-隔离样例6b-单项目试点) 和 [回归用例](../tests/test-workflow.mjs)。
- **下次先复盘试点。** 进入真实开发后，核对跨模型交接能否沿用已确认决定，检查长期记录有无遗漏，追踪实际返工从发现、修复到复验的证据。以上三项待实测。
- **6C 暂缓。** 积累真实案例后，先向用户汇报单项目发现。经用户选定项目并同意后，再汇总脱敏问题，提出公共 Skills 的最小改动和对应回归用例，方案获批后实施。

---

## 3. 总背景

### 3.1 这是什么

把三个**只读**来源项目统一成一个项目级入口，同时保留各自必要的分发边界：

| 来源 | 归档 zip 终态 | 角色 | 状态 |
|---|---|---|---|
| `sliver-vibe-coding` | zip 已删除（owner 裁决 2026-09-12） | 控制面：路由、任务深度、风险、授权、真源、测试、验收 | 已快照导入 `governance/sliver-core/`（220 文件） |
| `vibe-coding-skills` | zip 已删除（owner 裁决 2026-09-12） | 产品/UI/专项 checker | 已快照（553 文件），46 条登记 |
| `mattpocock-skills` | zip 已删除（owner 裁决 2026-09-12） | 工程原语（TDD、调试、领域建模、模块设计、review） | 已快照（136 文件），35 条登记 |

**源项目本体已于 2026-09-11 归档后删除**（三个 zip 逐文件 sha256 + CRC 全等校验通过，见
`evidence/20260911-source-archive-and-ci.md`）。归档 zip 亦已由 owner 于 2026-09-12 裁决删除，不留冷存副本；
**仓库内 `sources/` 快照是唯一内容真源**（`governance/sliver-core/` + `sources/vibe-coding-skills` +
`sources/mattpocock-skills`，逐文件 sha256 由 `verify.ps1` 步骤 3 强制自证）。

### 3.2 四个唯一 Owner（`provenance/OWNER-LEDGER.json`）

| Owner | 真源 | 拥有 |
|---|---|---|
| `route-catalog` | `governance/sliver-core/references/routes-index.md` | 主路由、operation、lens、reference 加载映射（**排他**） |
| `skill-catalog` | `provenance/CANONICAL-CATALOG.json` | 技能 id、来源、调用类型、runtime 文件清单 |
| `target-truth` | `docs/target-truth-schema.json` | 目标项目的需求/计划/术语/验收/写权限 |
| `runtime-projection` | `packaging/runtime-projection.json` + builder | 生成 Codex/Claude 运行包的规则 |

### 3.3 分层

```text
项目治理控制面（Sliver：路由/深度/风险/授权/真源/验收）
  ├─ 工程原语（Matt）
  ├─ 产品/UI/专项 checker（Vibe）
  └─ 宿主适配（Codex / Claude / 插件 / Hook / 镜像）
```

内部能力只能**返回结果或 finding**，不得成为第二个项目级路由器。

### 3.4 迁移阶段与实际位置

`docs/archive/MIGRATION-PLAN.md`（历史基线，2026-09-12 移入 docs/archive/）定义阶段 0–5。实际进度：

| 阶段 | 状态 |
|---|---|
| 0 冻结取证 | ✅ 完成（三源快照逐字节一致，82 技能已分类） |
| 1 控制面 | ✅ 基本完成（唯一入口、catalog、schema、投影、allowlist、revision、回滚点齐备） |
| 2 工程原语 | ✅ 完成（tdd/code-review/codebase-design/diagnosing-bugs/domain-modeling 已接入；7 个 adapter-candidate 未接） |
| 3 宿主适配 | ✅ 完成（中性安装、D2/D3 实测转绿、Hook 纠错信号采集已启用 + Digest 消化标记；trust 与 Hook fresh-session 冒烟仍 UNVERIFIED） |
| 4 产品/UI/第三方 | ✅ 主体完成（Vibe 46 条已接 33：checker 4 + product 13 + ui 16；剩 13 条按 §14 原因留待后续） |
| 5 灰度退役 | ✅ 完成（源仓库链接 64 个全部退役：4 重名 + 29 双重曝光 + 35 能力定编批；35 技能裁决 = **13 接入 / 22 退役**，三源链接清零，共享根 176→112；见 §9.9 与 `evidence/20260911-capability-finalization.md`） |

---

## 4. 当前架构（真源 → 生成物 → 门禁 → 投影 → 安装）

```text
真源（人写）
  provenance/SKILL-CLASSIFICATION.json   分类 + 裁决 + runtimePromotionPolicy + routeBinding
  provenance/LICENSE-MAP.json            许可证台账（9 族，逐族 runtimeEligible）
  provenance/LOCAL-PATCHES.json          本地补丁登记（未登记偏差即漂移）
  provenance/OWNER-LEDGER.json           owner 机器可读记录
  provenance/HOST-DISCOVERY-EVIDENCE.json 逐技能宿主证据（2026-09-11 治理对齐批重采：path 精确归属，52 admitted 全部经统一包可见；39 为定编前历史值）
  .gitattributes                         保真树 -text + scripts/** eol=lf

生成物（禁止手工编辑）
  provenance/CANONICAL-CATALOG.json      （82 条；bundlePolicy + 每条 bundle.files 逐文件 sha256）
  docs/CAPABILITY-INDEX.md
  provenance/PROVENANCE-INTEGRITY.json

门禁（scripts/verify.ps1，单入口；默认 38 步，可选步另计；12/13/15/17/19/20/21/24/25/26/29 步为历史口径）
  1 catalog 同步 · 1a 入库生成物为 pwsh 7 排版（2026-09-28 新增） · 1b runtime include 内容完整性 · 1c 导入副本一致性 · 1d 保真树换行 · 1e 控制面静态契约评测（2026-09-28 新增）
  2 capability index 新鲜度 · 3 来源快照完整性 · 3b 路由绑定 · 4 NOTICE
  5 Vibe Hook 适配器安全契约（采集面 + Digest）
  5c collector 路径归属单测 · 5d 提交关卡清单自检（2026-12-10 起同一步并含部署自证与 README 项数对账） · 5d-1 密钥面全仓扫描（2026-12-10 新增） · 5d-2 治理单测 4 套共 156 例（2026-12-10 新增；2026-12-11 文档治理套件 18→20，加大小写敏感回归 2 例） · 开发流程规则与模板 · 提交快照回归 · 开发流程场景模拟 · 5e 口径账本执行器单测 · 5f 口径账本断言（本包自食） · 5g 技能正文死引用棘轮（2026-10-01 新增后三项）
  6 Codex/Claude/宿主中性投影 · 5b 宿主证据门（-IncludeHostEvidence，2026-09-11 新增）
  6b 文档数字与实测一致 · 6c 文档治理与归档候选（2026-12-10 新增） · 8 文档步数与实际步数一致（2026-09-28 新增）
  7 发布包（-IncludePackage）

投影（runtime-projection）
  scripts/build-codex-runtime-projection.ps1    → 468 文件
  scripts/build-claude-runtime-projection.ps1   → 466 文件
  scripts/build-shared-runtime-projection.ps1   → 465 文件（宿主中性，无 overlay）
  scripts/runtime-projection-guard.ps1          共享门禁/计划/overlay/主体实现（唯一；三 writer 共用 Invoke-RuntimeProjection）
  packaging/runtime-projection.json             策略描述

安装
  scripts/install-runtime-projection.ps1        宿主投递入口（默认 -TargetHost Shared 宿主中性）
```

### 4.1 三种 bundle 单位（`catalog.bundlePolicy`）

| 单位 | 用于 | 说明 |
|---|---|---|
| `directory` | 7 个技能 | 枚举导入目录，排除 `agents/`、`.git`；逐文件 sha |
| `file` | （历史） | 单文件 |
| `explicit` | 控制面 | 由 `bundlePathsFrom` 指向 Sliver 自己的 `runtime-manifest.json`（`core_files` + `core_trees`），**清单只有一份** |

`forbiddenSegments`（同时是投影禁止列表）：`sources`、`.agents`、`.claude`、`.codex`、`hooks`、
`codex-hooks`、`generated-mirrors`、`vibe-coding-skills`、`ask-matt`。

### 4.2 宿主 overlay 契约（本批修正的核心）

Sliver 的 `governance/sliver-core/packaging/runtime-manifest.json` 用 `targets.<host>.overlay_files` 声明「哪个适配文件装到哪个路径」，
落点是**相对运行时 bundle 根**（Sliver 自己 SKILL.md 所在目录）。在 Sliver 自己的包里 bundle 根 == 技能根；
**本仓库把控制面嵌在 `governance/sliver-core/` 下，两者不再重合**，因此 overlay 目标必须重定位进控制面根。

| 宿主 | Sliver 声明 | 我们的最终落点 |
|---|---|---|
| codex | `agents/openai.yaml` | 投影根 `agents/openai.yaml`（插件元数据，宿主按技能根读，**例外不重定位**） |
| codex | `references/studio-codex.md` | `governance/sliver-core/references/studio-codex.md` |
| codex | `references/execution-liveness-host.md` | `governance/sliver-core/references/execution-liveness-host.md` |
| claude-code | `references/runtime-adapter.md`（**覆盖核心同名槽位**） | `governance/sliver-core/references/runtime-adapter.md` |
| claude-code | `assets/project-claude/CLAUDE.md` | `governance/sliver-core/assets/project-claude/CLAUDE.md` |

哈希实证：Claude 投影槽位 = Claude 专用版 `4ec051aed83a`；Codex 投影槽位 = 核心中性版 `4c7b5db64a83`（正确，因为 Codex 不覆盖该槽位）。

---

## 5. 已完成的批次（时间顺序）

| 批次 | 提交 | 做了什么 | 证据 |
|---|---|---|---|
| 1 | `3e14dd3` `1f3c7dc` | 首批 4 个 Vibe 检查器物理导入 + 门禁策略化（逐族 `runtimeEligible`） | `evidence/20260910-vibe-checker-promotion.md` |
| 2 | `8e30d2f` `00451d6` `f1bb034` | 换行可复现性修复（`.gitattributes` 保真树，383 blob 重登记，0 内容漂移） | `evidence/20260910-line-ending-reproducibility.md` |
| 3 | `4fe6951` `33ebb79` `3b360ad` | runtime 单位升级为「目录忠实」（bundlePolicy + 逐文件 sha + 反例） | `evidence/20260910-directory-faithful-runtime-unit.md` |
| 4 | `8e91e72` | **控制面 runtime 闭包**：入口首次真的能在 bundle 里跑（16 → 65 文件） | `evidence/20260910-control-plane-runtime-closure.md` |
| 5 | `955577e` | 记录「Load 列不能放技能路径」这一实测约束 | `tasks/20260910-control-plane-runtime-closure-and-route-binding.md` |
| 6 | `091b6f2` | **路由绑定**：7/7 唯一命中 + 门禁 `3b)` + 7 个反例实测 | `evidence/20260910-route-binding.md` |
| 7 | `ca998d8` `559d7fc` `2ea9fc1` `48f7ab1` `527b1bc` | 目标审计 → 文档纠错 → **安装入口 + 宿主实证** → **退役旧入口** → **overlay 落点修正** | `evidence/20260910-host-install-and-discovery.md` |
| 8 | `4fe8f43` `cb05fb1` `1155d8a` | **T1 选项 A 实施**：宿主中性投影（共享主体抽进 guard，三 writer 薄壳）+ 安装默认 Shared + 门禁 13 步 + DryRun 副作用修复 | `evidence/20260911-host-neutral-shared-projection.md` |
| 9 | `507a07f` | **T2 触发行为实测 + T3 入口修复**：D3 链路全通、紧急检查点通过（包内文件可读可执行）；D2 卡在宿主全局路由块（owner 决定）；入口加「启动动作」第一跳 | `evidence/20260911-trigger-behavior-and-entry-fix.md` |
| 10 | `e224c03` | **owner 确认批**：全局路由块更新（两文件）→ D2 复测转绿（纯中文首动作即调入口，全链路到体检报告）→ T4 接入 tdd/code-review（绑定 9/9）→ 4 个重名链接退役（共享根 180→176，包 96 文件） | `evidence/20260911-d2-green-t4-and-retirement.md` |
| 11 | `6161ddc`..`7c33764` | 闭环批 + T6 解锁：27+2 能力接入（39 条/399 文件）、D2/D3 转绿留档、Hook 契约 v2 解锁 | `evidence/20260911-loop-closure-batch.md`、`evidence/20260911-t6-hook-unlock.md` |
| 12 | 本批 | **治理对齐批**：AGENTS.md 决策写入规则修正、README/SKILL 阶段刷新、Hook 正名（采集面）+ Digest 消化状态机、宿主证据门（verify 5b）+ collector 伪影修复、retired readiness + 退役工具 + `vibe-coding-skills` 别名试点退役、遗留链接清点（64 条） | `evidence/20260911-governance-alignment.md` |
| 13 | 本批 | **能力定批评次**：35 技能全部定编（10+3 接入 / 22 退役），event 分组 + 事件三件套轻量接入，三源链接清零（共享根 147→112），投影 422 文件 | `evidence/20260911-capability-finalization.md` |
| 14 | 本批 | **终态收尾批**：三源项目归档并删除本体（`_archive/` 三个 zip 全等校验）、AGENTS.md/HANDOFF 规则文本对齐「源已归档」事实、SOURCE-INVENTORY/BASELINE 补归档终态、挂远端 `msx2027/vibe-coding-skills` 并首次真跑 CI、遗留清单四项收尾（collector 单测 / verify 5b readiness 校验 / OWNER-LEDGER 对齐 / 有界 D1 路径裁决） | `evidence/20260911-source-archive-and-ci.md`、`evidence/20260911-matt-source-dirty-state.md` |

---

## 6. 已拍定的决策（**不要推翻，也不要重新论证**）

| # | 决策 | 理由 / 出处 |
|---|---|---|
| 1 | **单目录形态**：7 个技能不做成独立顶层技能 | 用户明确选择（「不要」），目标是「一个根目录、所有 Agent 共读」 |
| 2 | **Codex 递归暴露嵌套 `SKILL.md` 不修改** | 用户明确指示。代价：Codex 会把包内 9 个 `SKILL.md` 都列出；改名会破坏与来源格式/catalog 路径的一致性 |
| 3 | **旧入口已退役**（8 个：旧控制面 + 7 专项） | 用户批准。共享根 188 → 180 |
| 4 | **选择 A**：共享根装**宿主中性**包（不带任何宿主专属 overlay） | 用户拍定。理由：一个槽位文件无法同时满足两个宿主；Codex 本就不覆盖该槽位，中性版对它才正确。**已实施（2026-09-11，`4fe8f43`+`cb05fb1`，见 `evidence/20260911-host-neutral-shared-projection.md`）** |
| 5 | `assets/` 纳入控制面包（22 文件） | 按 Sliver 自己的 `core_trees`；之前手写清单漏了它们 |
| 6 | 控制面清单**不手写**，从 Sliver 的 manifest 读 | 避免两份清单漂移 |
| 7 | 只接入 4 个 Vibe checker（不是 13 个） | 其余 9 个属 `vibe-original-*` 族：私有分发包、无逐技能许可证文本 |
| 8 | 路由绑定写在 `references/engineering-execution.md` 的 `## Internal Capability Providers` 小节 | 路由表 `Load` 列受 `LOADED_OWNER_IDS`（10 个抽象 owner 类别）校验，塞不进技能路径；该 owner 被 Load 命中 9 次 |
| 9 | 调 Sliver 自带 Python 工具**必须带 `-B`** | 否则生成 `__pycache__` 污染保真树 |
| 10 | 宿主安装走「一个技能目录 + junction 共享根」 | 实测 Claude 与 Codex 都从该根读，装一次两边可见 |

---

## 7. 当前宿主状态（精确）

### 7.1 布局

- `~/.claude/skills` 是**junction** → `F:\skiils\_adapters\shared\skills`（宿主技能根，176 条【历史时点 2026-09-10；2026-09-12 实测 112 条，见 §13 检查清单】；2026-09-11 退役 4 个重名链接，见 `evidence/20260911-d2-green-t4-and-retirement.md`）
- 我们的包：`.../shared/skills/vibe-coding-skills`，**401 文件**【历史时点；2026-09-12 实测 422 文件 / 52 技能，含控制面】
- `~/.codex/skills` 只有 `.system`（Codex 通过 junction 根读取同一目录）
- 已退役的 8 个旧条目**不在**这个根里了；它们的源仓库仍在原处（可回滚，见 `evidence/20260910-host-install-and-discovery.md` 第 8 节表格）

### 7.2 发现性实测（A/B，方法见 9.2）

| 宿主 | 最初 | 装我们的包后 | 退役旧条目后 |
|---|---|---|---|
| Claude | 169 | 170 | **162**（=169−8+1） |
| Codex | 203 | 212 | **204**（=203−8+9） |

### 7.3 宿主证据（已重采，2026-09-11）

`provenance/HOST-DISCOVERY-EVIDENCE.json` 已由治理对齐批重采并修复采集器：
归属判定从「目录名扫描」改为 **catalog path 精确匹配**（修复了 `vibe-code-review` 因目录名相同被记成
Matt 版已装、以及控制面被记 not-installed 两个伪影）。当前口径：52 条 admitted 全部经统一包
model-visible（`visibleVia=unified-bundle`）；顶层目录态另记录遗留链接暴露（`installedInSharedRoot`）。
历史版本（capturedAt 2026-09-10T11:39 / 19:32）只入 git 历史，不要再引用。

---

## 8. 未验证清单（不要越界声明）

- 宿主 **trust** —— `UNVERIFIED`；Hook：**纠错信号采集面已启用**（SessionStart 待消化提醒 + UserPromptSubmit 采集 + `-Mode Digest` 消化标记，见 9.6/9.8），但宿主 fresh-session 冒烟无仓库内留痕物，维持 `UNVERIFIED`；治理门禁事件有意禁用
- ~~纯自然语言自动触发（D2）：未达成~~ **已转绿（2026-09-11）**：owner 批准更新宿主全局路由块后，纯中文需求首动作即调用统一入口（证据见第 1 节注与 `evidence/20260911-d2-green-t4-and-retirement.md`）
- ~~`-p` 会话中技能**描述**是否进入模型决策上下文~~ **已转绿（2026-09-11，§9.10）**：
  `codex debug prompt-input` 完整输出显示包内 53 条技能描述逐条进入模型可见输入（YAML 引号转义归一后 53/53 全等；
  根入口 description 674 字符未被截断）。证据：`evidence/20260911-codex-skill-description-context.md`
- ~~发布 CI **从未在真实 GitHub runner 跑过**（本地已等价复现 fresh clone 情形）~~ **已转绿（2026-09-11）**：
  仓库已挂远端 `msx2027/vibe-coding-skills`（**public**，2026-12-10 用 `gh repo view` 复核实测），`.github/workflows/release-gate.yml` 已真实运行；
  运行链接与结论见 `evidence/20260911-source-archive-and-ci.md`。CI 按设计**不带 `-IncludeHostEvidence`**（无宿主环境）
- 宿主侧对 `assets/` 模板的实际使用 —— 未验证（`agents/openai.yaml` 只属宿主专属投影，共享根已不含）

---

## 9. 后续任务（按优先级，goal 推进顺序）

### 9.1 T1【已完成 2026-09-11】**实施选项 A：宿主中性安装**

已实施：中立 builder `build-shared-runtime-projection.ps1` + 安装默认 `Shared` + 门禁第 6 步扩为三投影。
验收全过（无宿主专属文件、槽位 = 核心中性版哈希一致、共享根重装成功、verify 13/13、fresh clone 四组合 13/13）。
证据：`evidence/20260911-host-neutral-shared-projection.md`。实现要点留档：

- 共享主体抽成 guard 模块的 `Invoke-RuntimeProjection`（参数：plan 差异、manifest 名、schema、输出根、
  overlay 目标、hostAdapter、结果附加字段），三个 writer 都是薄壳；没有第三个复制版 builder。
- 实施中发现并修复：带 `-Force` 的 DryRun 会删掉旧安装（`cb05fb1`）——DryRun 现在只读。

### 9.2 T2【已完成 2026-09-11】**触发行为验证**（D2/D3 的唯一证据来源）

实测结论（全部 stream-json 观察证据，见 `evidence/20260911-trigger-behavior-and-entry-fix.md`）：
- **D3 全通**：显式引用入口后，宿主注入 SKILL.md + base directory；模型读控制面 SKILL.md、中性 runtime-adapter.md、
  执行 `runtime_decision_contract.py route-catalog`、选中主路由「项目体检」、查投影、加载 owner（routes-intake.md）并实际体检。
- **紧急检查点通过**：宿主能读、能执行包内非 SKILL.md 文件（单目录形态成立，不需要停下来重新决策）。
- **D2 未达成**：纯中文需求不自动触发。根因 ①宿主全局内存 `~/.claude/CLAUDE.md` 旧路由块主动把工程需求引向
  独立 `tdd`/`code-review` 等条目（仓库外，owner 决定）；②共享根仍有 4 个竞争性旧顶层技能
  （退役须等 T4 把 tdd/code-review 接入后配套做，防能力回退）；③薄壳入口缺第一跳指针（已修，见 9.3）。
- Codex 侧可用性复测：204 条目含我们根入口 + 控制面 + 7 个嵌套条目（`sliver-vibe-coding` 名字出现 = 决策 #2 已知代价）。

### 9.3 T3【已完成 2026-09-11】**按 T2 的结果修触发**

- ✅ 已修（`507a07f`）：入口 SKILL.md 增加「启动动作」——第一条指令指向 `governance/sliver-core/SKILL.md` 的
  Startup Protocol，并禁止跳过控制面直接作答。对「技能已被引用」的一切路径生效。
- ✅ 已闭环（`evidence/20260911-codex-skill-description-context.md`）：入口 description 已符合触发面最佳实践
  （中英文触发语句都在）；原先无法验证的「`-p` 会话里描述是否在决策时可见」已用 `codex debug prompt-input` 实测转绿
  （53/53 全等，见 §9.10），因此维持现有 description，不做无依据改写。
- ⏸️ owner 决定项：更新 `~/.claude/CLAUDE.md`（及镜像 `C:\Users\MSX\AGENTS.md`）的「Skills 路由规则」块，
  把统一入口 `vibe-coding-skills` 立为项目级请求的第一路由——这是 D2 转绿的关键一步（建议文案已给 owner）。

### 9.4 T4【已完成 2026-09-11】**阶段 2 收尾**：`tdd` / `code-review`

已接入（`e224c03`，见 `evidence/20260911-d2-green-t4-and-retirement.md`）：从 `9fe7e7a3` 快照逐字节导入
`skills/engineering/`、writeAuthority=none、绑定表 9/9、NOTICE 过、门禁 13/13 + fresh clone 四组合全过。
「宿主行为 smoke」阻塞由统一入口链路实测解除。共享根 4 个重名链接已退役（源仓库未动，回滚命令在证据里）。
注意：共享根其余 ~~~66 个~~~ **64 个**源仓库链接**未动**（阶段 5 口径待 owner 定；精确清点见 9.7）。

### 9.5 T5 ~~阶段 4 批次~~【已被闭环批超越 2026-09-11】

本节的原口径（"4 条已接入 / 18 条待接 / 24 条被许可证挡住"）已被闭环批（`8c800d7`）推翻：
owner 对 `vibe-original-*` 族做了自用豁免后，一批接入 27 条，Vibe 现共 33 条已接入。
剩余 13 条的留待原因见第 14 节；后续新批次以第 14 节为准，不要再按本节旧数字推进。

### 9.6 T6【已完成 2026-09-11；口径已在治理对齐批精确化】**Hook 解锁**（纠错信号采集启用；治理门禁保持禁用）

owner 授权「解锁，做全套安全门」后完成（`6311bc9`，见 `evidence/20260911-t6-hook-unlock.md`）：
- 启用面：SessionStart（只读**待消化**提醒）+ UserPromptSubmit（纠错信号采集，白名单内追加）；治理门禁事件禁用（exit 3）
- 六项门槛全 PASS：许可证（owner 自用豁免）、快照 revision、宿主发现性（重采）、事件顺序/并发
  （含幂等过期、junction 逃逸负面用例）、写白名单（规范化先行 + reparse 祖先守卫封顶 TargetRoot）+ 回滚、
  独立子代理审查两轮（APPROVE-WITH-FINDINGS，P1 已闭合）
- **口径修正（2026-09-11 治理对齐批）**：T6 的"解锁"指**采集面**。当时证据文件里"真实会话冒烟（两次）"
  在仓库内外均无留痕物（安装器按设计拒绝装进本仓库，产物外置不可复核），按 AGENTS.md 验收规则
  `freshSessionSmoke` 维持 `UNVERIFIED`；"经验沉淀闭环"的说法收缩为"纠错信号采集已启用"。
- 遗留（部分已在 9.8 补上）：沉淀消费三技能（experience-elevator / evolution-engine / feedback-writer）
  的技能级接入仍待后续批次；消化动作现可由 runner `-Mode Digest` 做状态标记（见 9.8）

### 9.7 T7【部分完成 2026-09-11】**收尾清理**

- ✅ `provenance/HOST-DISCOVERY-EVIDENCE.json` 已重采（~~60 模型可见 / 14 仅安装 / 8 应缺席~~ 本批 T7 时点数字；治理对齐批已按 path 精确归属再次重采为 **39 / 25 / 8 / 10**，见 7.3，以新数字为准）
- ✅ 本批文档一致性：交接文档数字、能力索引、 packaging 策略同步
- ⏸️ `_smoke/` 清理：等 owner 真人测试通过后统一删（探测脚手架可能复用）
  - 处置注记（2026-09-12）：`global-config-backup-20260911/`（宿主全局 CLAUDE.md/AGENTS.md 改前备份）与 `probe-t2/cc-config/.claude.json`（宿主配置副本，无凭据串）随本目录一并清理即可；三个退役/卸载回滚凭据已先行迁入 `evidence/`（20260911-retire-29/35-rollback、20260910-r0-junction-removal），清理不影响可回滚性
- ⏸️ 新接入技能 frontmatter 描述里的旧入口名（`vibe-coding-skills`）：委派不受影响；改名需动导入保真机制，暂缓
- ✅ 共享根其余 ~~~66 个~~ **64 个**源仓库链接退役：阶段 5 **已完成 2026-09-11**（29 双重曝光 + 35 能力定编批），
  三源链接清零、共享根 176→112；回滚记录 `evidence/20260911-retire-{29,35}-rollback.json`（2026-09-12 迁入）；本次复核见 §9.10
- ⏸️ 退役后**正文残留引用**：已接入技能/文档正文仍有 25 处指向已退役能力的引用（13 文件），待 owner 定 A/B/C（见 §9.10）
- 若 T2 推翻了形态决策，回头更新第 6 节决策日志（标注被推翻的原因）

### 9.8 GA【已完成 2026-09-11】**治理对齐批**（6 子 Agent 交叉复核后的五项修复）

owner 批准的五个优先级修复，全部完成并通过 `verify.ps1 -IncludeHostEvidence -IncludePackage` 14/14（见 `evidence/20260911-governance-alignment.md`）：

- **F1 口径对齐**：AGENTS.md 决策唯一写入点改为 `SKILL-CLASSIFICATION.json`（catalog 明确为只能再生的投影）；
  README/SKILL.md 阶段刷新到闭环后；verify 头注释、能力索引模板、packaging hook 段全部精确化；本文档 6 处内部矛盾清理。
- **F2 T6 正名 + 消化状态机**：契约加 `enablementScope`/`digestion`；runner 新增 `-Mode Digest`
  （40 位十六进制 dedupKey 严格校验后写 `<dedupKey>.digested` 标记；SessionStart 只报 `PENDING=` 未消化数）；
  测试补 Digest/恶意 dedupKey/幂等用例。
- **F3 纸面门变脚本门**：collector 归属判定改 catalog path 精确匹配（修复控制面 not-installed 与
  `vibe-code-review` 重名两个伪影，新增 `visibleVia`/`sharedRootEntryKind` 字段）；
  verify 新增 `-IncludeHostEvidence` 宿主证据门（证据新鲜度 + admitted 不得 not-installed + 统一包影子入口检测）。
- **F4 退役状态化**：`alias|retired → retired-alias` 策略行；`scripts/retire-capability.ps1`
  （fail-closed：缺策略行即拒；文本手术编辑 + 重生成 + 绑定校验）；试点退役 `vibe-coding-skills` 别名；
  `scripts/audit-host-legacy-links.ps1` 清点共享根：**64 个源仓库链接**（退役口径待 owner）、83 个与本项目无关链接（不动）、28 个普通目录。
- **F5 CI/remote 准备**：gh CLI 已认证（msx2027，repo+workflow scope）；远端仓库的创建/推送是外发动作，
  由 owner 决定名称与可见性后执行：
  ```powershell
  gh repo create <owner>/<name> --private --source . --remote origin --push
  # push 后 .github/workflows/release-gate.yml 即在每次 push/PR 自动跑 verify.ps1（注意 CI 无宿主环境，勿加 -IncludeHostEvidence）
  ```
  > **2026-12-10 复核注**：上面这条命令是**当时拟用的形态**——实际落地时创建的是 **public** 仓库
  > （`msx2027/vibe-coding-skills`，2026-12-10 用 `gh repo view` 复核实测，见第 2 节 :33 与本表第 3 项）。
  > **可见性由 owner 决定，本行不作断言**；写这条注是因为接手者必须知道实际状态是 public——
  > 本仓 `evidence/` 与部分文档含内部项目名与真实密钥形态字面量（后者由密钥扫描按行号指纹断言，
  > 见第 12 节），**public 与 private 下的暴露面不同**，相关决定不能默认沿用旧口径。

GA 批后遗留（按优先级）：

| # | 遗留项 | 状态 | 证据/追踪 |
|---|---|---|---|
| 1 | 沉淀消费三技能迁移批次 | ✅ **已完成** | 三条已入 runtime 且分类账实测 `accepted-event`（`experience-elevator` / `evolution-engine` / `feedback-writer`）；2026-12-10 复核纠正——此前记「⏸️ 未动」是过期口径（§9 至此全部收口） |
| 2 | 64 个源仓库链接退役口径 | ✅ **已完成** | 三源链接清零（回滚记录 `evidence/20260911-retire-{29,35}-rollback.json`） |
| 3 | 挂远端让 CI 真跑 | ✅ **已完成** | `msx2027/vibe-coding-skills`（**public**，2026-12-10 复核实测），运行链接见 `evidence/20260911-source-archive-and-ci.md` |
| 4a | OWNER-LEDGER 结构性议题 | ✅ **已对齐** | Sliver 实体已登记、裁决 owner 落点已补、skill-catalog path 已指向 `SKILL-CLASSIFICATION.json` |
| 4b | SOURCE-INVENTORY 状态停格 | ✅ **已对齐** | 补「归档终态」记录，与 AGENTS.md 口径一致 |
| 4c | LOCAL-PATCHES owner 字段悬空 | ✅ **已对齐** | owner 字段改为 "provenance-integrity"（ledger 已含） |
| 5 | collector 无单元测试 | ✅ **已补** | `tests/test-collector-path-resolution.ps1`（path 归属 + 布尔恒真回归） |
| 6 | verify 5b 不比对 readiness 漂移 | ✅ **已补** | 新增 `readiness` 字段内容级校验（admitted 必须 `accepted-*`，retired 必须 `retired-*`） |
| 7 | 有界 D1 路径不加载 engineering-execution.md | ✅ **已裁决** | 该路径为「独立技能显式调用」专用，不加载路由表是设计意图；已在 `references/engineering-execution.md` 加注释说明 |

**未改变边界**：
- 宿主 trust —— `UNVERIFIED`
- 逐技能行为质量 —— `UNVERIFIED`（用一次验一次）
- Hook fresh-session 冒烟 —— `UNVERIFIED`（无仓库内留痕物）
- ~~`-p` 会话中技能描述是否进入模型决策上下文~~ **已转绿（2026-09-11）**：53/53 逐条全等，见 §9.10；
  证据 `evidence/20260911-codex-skill-description-context.md`
终审新增 P3：`packaging/runtime-projection.json` 的 `hostDiscovery` 段已加"历史时点快照"标注（描述的是退役前的
sliver 顶层条目时代）；`contract.json` status id 字面含 "sedimentation"（有意保留，改 id 需同步历史证据引用面）。

### 9.9 D1【已完成 2026-09-11】**owner 拍板：退役 29 个双重曝光链接 + 源项目终态路线**

owner 审计后拍板：29 个「已接入统一包但旧链接还在」的链接全部退役；vibe-coding-skills 为
**owner 本人开发**；matt 的 4 个脏文件是 owner 本人胡乱改的，不需要保留；AGENTS.md 规则文本可随事实修改
（源项目实际删除时再改写）。已执行：
- 29 个链接退役（`os.rmdir`，安全断言：必须为指向三源的 reparse 链接）；共享根 176 → **147**
- 回滚记录：`evidence/20260911-retire-29-rollback.json`（name → linkType → target，逐条可重建；2026-09-12 自 gitignore 区迁入入库证据目录）
- 重采宿主证据：52 条 admitted 仍全部经统一包 model-visible（零能力丢失；39 为定编前历史值）；门禁当时 14/14（现 17/17，口径见 §2）
- 剩余 35 个链接 = 35 个未接入技能的现役服务，待 owner 按下方路线第 2 步逐个「接入或退役」

**源项目终态路线（owner 已批终态 = 只保留 vibe-coding-skills 一个文件夹）**：
1. ✅ 29 链接退役（D1 批）
2. ✅ 35 技能全部定编（能力定批评次：13 接入 + 22 退役，裁决表见 `evidence/20260911-capability-finalization.md`）
   → 剩余 35 个源链接已全部退役（回滚记录 `evidence/20260911-retire-35-rollback.json`，2026-09-12 迁入），**三源链接清零**，投影重装 422 文件
3. ✅ 三源项目归档 + 规则文本对齐（本批）：三个源项目 zip 冷存 `F:\skiils\_archive\`
   （逐文件 sha256 + CRC 全等校验通过），**本地源目录已删除**〔该批 zip 后由 owner 于 2026-09-12 裁决删除，不留冷存副本；此处按当时事实留痕，现行终态见 §1 与「已删除的源项目不是工作对象」边界〕；AGENTS.md「不修改源项目」改写为
   「源已归档、`sources/` 快照为唯一内容真源」；HANDOFF §10 两条边界按新事实改写。
   归档前状态证据：`evidence/20260911-matt-source-dirty-state.md`（matt 4 个脏文件如实记录）；
   批次证据：`evidence/20260911-source-archive-and-ci.md`。
   `sources/` 仓库内快照**永远保留**（未来接入唯一内容源，import 脚本只读快照，
   `import-vibe-skills.ps1`、`import-matt-source.ps1`）。

### 9.10 V【已完成 2026-09-11】**owner 追问复核：技能描述可见性 + 35 项退役现状**

owner 提出两件事：①验证 `-p` 会话里技能描述是否进入模型决策上下文；②确认剩余 35 个源仓库链接
「确无价值」后清理。复核结果如下（全部为本次新鲜证据）：

**① 描述可见性 —— 已转绿**

- 命令：仓库根 `codex debug prompt-input '验证技能描述是否进入模型上下文'`（codex-cli 0.154.0）
- `### Available skills` 共 **194 条**，其中本包 **53 条** = 根入口 1 + 控制面 1 + `skills/` 51，
  与 CANONICAL-CATALOG 的「52 runtime + 1 控制面」一致
- 逐条与宿主 SKILL.md frontmatter `description` 比对：**YAML 引号转义归一后 53/53 全等、0 处不等**；
  根入口 description **674 字符完整出现**（源 676），不存在截断
- **推翻首版记录**：早前「每条描述被截断到 30–40 字、宿主有长度限制」的判断来自被截断的工具结果文件
  （32,826 字节，JSON 中途断开），不是宿主行为
- 证据：`evidence/20260911-codex-skill-description-context.md`；原始输出 `_smoke/codex-prompt-input-20260911.json`；
  派生对账 `_smoke/codex-skill-description-compare-20260911.json`

**② 35 项退役现状 —— 已执行，但「35 个全都无价值」的前提不成立**

- 事实澄清：35 个链接对应的能力**并非全部无价值**。能力定批评次已把 35 个技能裁决为
  **13 个接入（10 个批次 A + 事件三件套）+ 22 个退役**；链接无论如何都要清零，因为三源项目本体已归档删除，
  留着就是死链接（不影响已接入能力，但那 13 个能力的来源已转为统一包内副本）。
- 本次复核（新鲜证据）：共享根 112 条 = 83 链接 + 29 目录，**断链 0、指向三源仓库的链接 0**；
  `verify.ps1 -IncludeHostEvidence -IncludePackage` **14/14 全过**（本机重跑）。
- 22 个退役技能的理由分类（逐条带证据指针在 `provenance/SKILL-CLASSIFICATION.json` 的 `reasonsById`）：
  matt adapter/流程层 7（implement、to-spec、to-tickets、triage、wayfinder、improve-codebase-architecture、
  setup-matt-pocock-skills）、matt 小工具 5（grill-me、grill-with-docs、teach、to-questionnaire、wait-what）、
  matt 原语 3（git-guardrails-claude-code、migrate-to-shoehorn、scaffold-exercises）、
  vibe 产品/checker 4（skill-builder、target-constitution-setup、target-runtime-setup、codebase-memory-scout）、
  vibe 未审查 2（beginner-flow-guide、shape）、vibe checker 1（vibe-code-review）。
  需要时可从 `sources/` 快照捞回。

**③ 本次新发现（已按 owner 决定执行 A，2026-09-11 完成）**

退役只清了共享根链接，**已接入技能/文档正文里仍留有 25 处指向已退役能力的引用**（13 个文件）：

| 残留类型 | 例 | 处数 |
|---|---|---|
| 指向包内不存在的路径/命令 | `bug-fixer` 依赖清单的 `skills/beginner-flow-guide/SKILL.md`；`code-review` 的 `/setup-matt-pocock-skills`；`diagnosing-bugs` 的 `/improve-codebase-architecture`；`evolution-engine` 的 `skill-builder`；`dev-builder` 的 `target-runtime-setup` | 5 |
| 软引用（多带 `rg` 降级话术） | 6 文件 13 处 `codebase-memory-scout`（bug-fixer、dev-builder、dev-planner、hotspot-governor、test-automation、architecture-foundation） | 13 |
| 模板 owner 字段 | dev-builder 脚手架 `_vibe-docs.json.template` / `文档索引.md.template` 的 `owner: target-constitution-setup`（3 文件 5 处） | 5 |
| 文档陈旧清单 | `skills/README.md` 的「正式接入 / 明确未接入」两段（已被本轮修正） | 2（本轮已修） |

owner 选择 **A**（登记本地补丁 + 逐条改写 + 门禁复跑），已实施完成：

- 处理 **12 文件 23 处**（另 2 处 `skills/README.md` 已在上批修掉）；替换口径：
  `improve-codebase-architecture` → `codebase-design`（已接入）；`setup-matt-pocock-skills` → 向用户确认 tracker 约定；
  `skill-builder` → 本仓登记流程；`target-constitution-setup` / `target-runtime-setup` → 控制面接管（owner 记 `sliver-vibe-coding`）；
  `codebase-memory-scout` → 「影响面侦察（`rg` / 可用的代码图工具）」；`skills/beginner-flow-guide/SKILL.md` 死路径整行删除
- **补丁模型扩成两个命名空间**（`provenance/LOCAL-PATCHES.json`）：原有「快照树补丁」+ 新增
  `snapshot = runtime-import`（一等副本偏离来源快照，同时登记 `originalSha256` 与 `patchedSha256`，完全可逆）
- **门禁同步收紧而非放宽**：`verify.ps1` 1c 与 `build-canonical-catalog.ps1` 两处副本自洽校验改为
  「未登记即失败、登记需双哈希吻合、登记过期也失败」；并新增步骤 **1c-2「导入副本与快照一致性（Matt）」**，
  补上 Matt 侧此前缺失的逐文件副本覆盖（用 `SKILL-INVENTORY.json` 按 `(source, sha256)` 还原源项目路径）
- 验证：`verify -IncludeHostEvidence -IncludePackage` = **15/15**（本机）；**4 条反例**（已登记文件再改 / 未登记文件改动 /
  登记过期 / Matt 侧未登记改动）全部按设计失败并逐字节还原；修后扫描 579 文件，**残留悬空引用 0 处**；
  共享根重装 422 文件（`validated=true`）后宿主包内复扫同样 0 命中
- 证据：`evidence/20260911-retired-reference-cleanup.md`
- 注意：`sources/**` 与 `provenance/SKILL-INVENTORY.json` **未被修改**（内容真源与来源事实快照保持原样）；
  重跑导入脚本会用快照覆盖补丁副本，届时门禁按 `patchedSha256` 不符失败，这是有意的 fail-closed

---

## 10. 不可突破的边界

- **仓库内 `sources/` 快照永不删除、永不改写**——它是唯一内容真源，也是未来接入的唯一来源
  （导入脚本 `import-vibe-skills.ps1` / `import-matt-source.ps1` / `import-sliver-core.ps1` 只读它）
- **已删除的源项目不是工作对象**（归档 zip 已由 owner 于 2026-09-12 删除，不留冷存副本）：不得从任何外部副本/缓存/备份解包回去当来源、不得在其上做迁移
- **共享根里与本项目无关的 83 个链接和 28 个目录不要动**；本项目相关的源仓库链接已于 2026-09-11 全部退役
  （三源链接清零，回滚记录 `evidence/20260911-retire-{29,35}-rollback.json`）
- 本仓库**自持，不依靠任何外部仓库**：不产出外部 issue，不等外部确认；差异只作事实记录
- **不手工编辑生成物**；改分类/裁决只改 `provenance/SKILL-CLASSIFICATION.json`
- 不把 Vibe 的 `.claude/`/`.agents/`/`.codex/` 镜像当源码或运行时内容
- 不把混合第三方许可证并成根许可证；不改许可证族策略去迁就某个技能
- 修改 vendored 内容必须先登记 `LOCAL-PATCHES.json`（含 `originalSha256`）→ 再 `record-provenance-integrity.ps1`
- 路由绑定只能有一个 owner（`classification.routeBinding.ownerFiles`）；不得在 `routes-index.md` 的 `Load` 列、
  根 `SKILL.md`、README 或适配器里平行再写一份
- 保真树必须保持 `.gitattributes` 的 `-text`；**不得**把 sha 比对改成 eol 归一化
- 测试脚手架只放 `<repo>/_smoke/`；不覆盖宿主既有技能
- 没有新鲜验证不得声明完成、可发布、宿主已强制生效

---

## 11. 踩坑清单（照抄省时间）

1. **heredoc 会吞反斜杠** → 用正斜杠或 `DirectorySeparatorChar`；Python 里路径别以 `\` 结尾再接引号
2. **`@()` 经 if/函数返回值会解包成标量** → 函数返回的集合在调用处统一 `@()` 包裹
3. **`[ordered]@{}` 没有 `ContainsKey`** → 用普通 `@{}`
4. **`Sort-Object` 是 culture 排序** → 用 `[System.StringComparer]::Ordinal`
5. **含中文的 `.ps1` 必须 UTF-8 BOM**（`write` 工具写的没有，事后补）→ 否则 PS 5.1 按 GBK 解码
6. **调 Sliver 的 Python 工具必须带 `-B`** → 否则 `__pycache__` 污染保真树
7. **`Join-Path $a 'x/' + $b` 会把 `+` 当字面参数** → 写成 `Join-Path $a ('x/' + $b)`
8. **投影禁止 `sources` 段** → 要提升技能必须先物理导入到 `skills/` 一等位置
9. **NOTICE 门禁读逐族 `runtimeEligible`**，不硬编码 Vibe 标志
10. **`core.autocrlf=true`**：提交会警告换行改写 → **每次提交后重跑门禁**
11. **宿主布局**：`~/.claude/skills` 是 junction → 共享根；Codex 读同一根；**删 junction 只能用 `os.rmdir`**（`shutil.rmtree` 会报错，`cmd rmdir` 在中文路径下失败）
12. **`codex debug prompt-input` 输出里换行是转义的两字符** → 解析前先还原
13. **`disable-model-invocation: true` 的技能不出现在模型可见清单**；Codex 似乎不认这个字段
14. **可能存在并行写入者** → 动手前先 `git status`
15. **`ConvertFrom-Json` 会把单元素数组解包成标量** → 遍历统一 `@()` 包裹
16. **新增 `accepted` 的 Vibe 技能顺序**：改 classification（含 `sourceDir`、`writeAuthority`）→ `import-vibe-skills.ps1` → 重生成 catalog/index → 门禁
17. **`git ls-files --eol` 格式**：`i/<eol>` `w/<eol>` `attr/<attr>` 用**空格对齐** + 一个 TAB + 路径；只按 TAB 切会**每行跳过 → 门禁假通过**；比较前剥掉 `i/`、`w/` 前缀；必须加「解析行数 == 输入行数」自检
18. **保真树换行**：`sources/**`、`skills/**`、`governance/sliver-core/**` 由 `.gitattributes` 固定 `-text`
19. **大范围 blob 改写必须附等价证明**：逐文件测「工作树字节未变 / 索引==工作树 / 归一化后相同」
20. **runtime 单位是目录**：技能目录内新增/删除/修改任何文件都必须重生成 catalog 并提交（否则 catalog 同步与内容完整性门禁失败）
21. **本机绿不是证据，fresh clone 才是**：生成器里的多行字面字符串会让生成物继承脚本源码换行 → fresh clone 才暴露
22. **路由表的 `Load` 列不是文件清单**：`LOADED_OWNER_IDS` 是 10 个抽象 owner 类别；`"skill"` 在该脚本里出现 0 次；塞技能路径会 `raise`
23. **改 vendored 内容的正确姿势**：登记 `LOCAL-PATCHES.json` → 跑 `record-provenance-integrity.ps1`（它**接受**已登记补丁：快照须等于 `patchedSha256`、来源须仍等于 `originalSha256`）；顺序反了会被拒
24. **改 vendored 文件要保住原换行**：逐字节插入后 `git diff --stat` 应只显示新增行、**0 删除**
25. **PowerShell stdout 编码随「重定向到文件」与「管道捕获」而变**（文件里 GBK、管道像 UTF-8）→ 机器可读 JSON 的判定字段用 ASCII（`status`），中文只放 Detail
26. **比较两种 shell 的步骤数必须传相同参数**：`-IncludePackage` 与否差一步（11 vs 12）
27. **overlay 落点必然要重定位**：Sliver 的 overlay 目标相对「运行时 bundle 根」，我们把控制面嵌在 `governance/sliver-core/` 下，两者不重合；不重定位就等于**没覆盖槽位**（`references/runtime-adapter.md` 的教训）
28. **验证要看「谁真正读那个文件」**：只比对输出目录里同名文件的哈希是不够的 —— 必须确认它落在**协议实际解析的路径**上（我因此错过一次）
29. **安装脚本要 fail-closed**：拒绝覆盖非本仓库标记的目录；装完用 builder 的 `Validate` 复核**已安装目录**，不只看源
30. **共享根不能承载宿主专属适配**：一个槽位文件放不了两个宿主的内容（Claude 专用版与核心中性版差 58 行，且 Codex 不覆盖该槽位）→ 共享根用中性版
31. **`[string]` 套在布尔表达式上会把条件变成恒真**：`[string]$x.EndsWith(...)` 转换的是**整个方法调用结果**，布尔被转成 `"True"/"False"` 字符串，而非空字符串在 PowerShell 里是真值 → 条件永远成立（GA 批 collector 真实踩过：82 条记录全部误匹配 231 条目）。判定必须先赋给布尔变量再进 if
32. **同一份数据别让两种匹配规则并存**：目录名匹配会认领重名技能（vibe `code-review` ↔ Matt `code-review`），宿主归属判定一律用 catalog path 精确匹配（GA 批已改，见 `collect-host-skill-evidence.ps1`）
33. **`apply_patch` 编辑保真树文件有两个字节副作用**（2026-09-11 退役引用清理批实测）：①新增/替换的行按 **LF** 写入，
    混进 CRLF 文件（如 `skills/engineering/*`，实测 `crlf=86 lf=1`）；②可能**吃掉文件末尾的空行**（实测
    `workflow-initialization.md` 尾部从 2 个换行变 1 个）。所以改完必须逐文件核对：CRLF/LF 计数、尾部换行数、
    以及 `git diff --stat` 是否**只有预期行**；发现混行就按原风格归一（读文本 → 统一 CRLF → 写回无 BOM 字节）
34. **副本补丁是两个命名空间，不要混用**：`snapshot = <快照名>` 是快照树补丁（path 相对快照根）；
    一等副本（`skills/**`）必须用 `snapshot = runtime-import`（path 相对仓库根，另带 `snapshotPath`）。
    副本路径写进快照命名空间会被快照校验误读成「快照本身应等于 patchedSha256」而直接失败
35. **Matt 侧副本检查依赖 `SKILL-INVENTORY.json` 的 `(source, sha256)` 唯一命中**来还原源项目路径
    （Matt 的 `skills/engineering`、`skills/productivity` 与目的地分组不同名，不能按路径猜）；
    命中 0 或 >1 条都按失败处理，不允许静默跳过
36. **保真树换行类改动必须先 `git add` 再跑门禁**（2026-09-28 换行归一批实测）：门禁 1d)「保真树换行可复现性」
    比的是 **git 索引 vs 工作树**，只改工作树会得到 `20/21` 与 220 个 `i/crlf != w/lf`——这不是转换失败，是暂存没做。
    同理，树摘要必须在**内容最终定型之后**再算：本批在撤销一个预算数字前后量到两个不同摘要
37. **整树批量改动会把不相干的门禁一并点亮，开工前先把基线补齐**（同上批实测）：换行让 220 个文件全部进入暂存区，
    密钥扫描因此按「新内容」重扫两个早已入库的文件，报阻断 6——根因是 `tools/guardrails/secret-baseline.json`
    入库时为空、全仓首检从未跑过。此类批次先跑一次 `node skills/product/hotspot-governor/tools/secret-scan.mjs .`
    把存量吸收进基线，再动文件；否则会在改动中途被隐私门挡住，还得回头分辨真假凭据

---

## 12. 入口速查

```
真源
  provenance/SKILL-CLASSIFICATION.json   分类 + 裁决 + runtimePromotionPolicy + routeBinding
  provenance/LICENSE-MAP.json            许可证台账（9 族）
  provenance/LOCAL-PATCHES.json          本地补丁登记
  provenance/OWNER-LEDGER.json           owner 机器可读
  .gitattributes                         保真树 -text（提交字节 == 来源字节）
生成物（禁止手工编辑）
  provenance/CANONICAL-CATALOG.json / docs/CAPABILITY-INDEX.md / provenance/PROVENANCE-INTEGRITY.json
门禁
  scripts/verify.ps1                     单入口（默认 38 步；-IncludeHostEvidence / -IncludeDownstreamDisk / -IncludePackage 各 +1，全开 41 步）
  scripts/runtime-projection-guard.ps1   共享投影门禁 + 计划 + overlay 实现（唯一）
  scripts/validate-release-notices.ps1   NOTICE（逐族策略）
  scripts/validate-route-bindings.ps1    路由绑定（唯一命中 / 不得第二入口）
  scripts/build-canonical-catalog.ps1    分类 → catalog（bundlePolicy + bundlePathsFrom fail-closed）
退役 / 宿主清点
  scripts/retire-capability.ps1          单技能退役（fail-closed；翻 readiness + 重生成 + 绑定校验）
  scripts/audit-host-legacy-links.ps1    共享根顶层条目清点（只读；阶段 5 口径输入）
导入 / 投递
  scripts/import-vibe-skills.ps1         Vibe 技能物理导入（唯一路径）
  scripts/import-{matt-source,sliver-core,vibe-source}.ps1  来源快照导入
  scripts/install-runtime-projection.ps1 宿主投递（-DryRun / -Force / -Uninstall）
宿主 smoke（消耗真实额度，不接入 verify）
  scripts/smoke-host-skill-discovery.ps1
  scripts/collect-host-skill-evidence.ps1
```

常用命令：

```powershell
# 一键全套门禁（提交后必须重跑）
pwsh -NoProfile -File 'scripts/verify.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -IncludePackage

# 宿主投递（干跑 / 安装 / 卸载）
pwsh -NoProfile -File 'scripts/install-runtime-projection.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -DryRun
pwsh -NoProfile -File 'scripts/install-runtime-projection.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -Force
pwsh -NoProfile -File 'scripts/install-runtime-projection.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -Uninstall

# ⚠ 宿主读的是【已装的精选投影】，不是仓库本体（2026-12-10 起）
#    改过 SKILL.md / governance/** / skills/** 之后，宿主仍会读到旧副本，而 verify 照样全绿。
#    自查（只读，不写目标；exit 0=一致 / 1=已漂移并列出差异 / 2=未安装）：
#      pwsh -NoProfile -File 'scripts/install-runtime-projection.ps1' -TargetHost Shared -RepositoryRoot 'F:\skiils\vibe-coding-skills' -Check
#    刷新（幂等，重跑即生效）：
#      pwsh -NoProfile -File 'scripts/install-runtime-projection.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -Force
#    判据是逐文件 outputSha256。**不要**拿 manifestSha256 比——它把 git revision 一并哈希，
#    同一内容换一次提交就会变，用它比会天天误报（2026-12-10 实测）。
#    为什么不再直接挂仓库根：那是本机此前的偏差形态，会把 sources/** 三棵保真快照（含源项目原始技能，
#    其中含已退役条目）一并暴露给宿主，影子入口判据实测判红（2026-12-10 全开档）。
#    安装形态 = 精选包：SKILL.md + governance/** + 仅已准入记录的 bundle files；无 sources/**。

# 改 vendored 内容（顺序不能反）
# 1. 改 governance/sliver-core/**  2. 登记 LOCAL-PATCHES.json（originalSha256 + patchedSha256）
pwsh -NoProfile -File 'scripts/record-provenance-integrity.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills'
pwsh -NoProfile -File 'scripts/build-canonical-catalog.ps1' -RepoRoot 'F:\skiils\vibe-coding-skills'

# 新增 runtime 技能后的路由绑定（门禁 3b 会强制）
pwsh -NoProfile -File 'scripts/validate-route-bindings.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills'

# 唯一可信的验收方式
git clone <repo> <新目录>; cd <新目录>; pwsh -NoProfile -File 'scripts/verify.ps1' -IncludePackage
```

---

## 13. 新会话起点检查清单

```powershell
cd F:/skiils/vibe-coding-skills
git log --oneline -3                      # 终态收尾批（2026-09-11）之后的提交
git status --porcelain                    # 应为空
pwsh -NoProfile -File 'scripts/verify.ps1' -RepositoryRoot 'F:\skiils\vibe-coding-skills' -IncludeHostEvidence -IncludeDownstreamDisk -IncludePackage
                                          # 应为 41/41（默认 38 步 + 宿主证据 + 下游盘上对账 + 包装配；2026-12-13 口径，15/17 与 12/13、29/31 均为历史口径）
ls 'F:/skiils/_adapters/shared/skills' | wc -l     # 应为 70（2026-12-10 实测：69 个链接 + 1 个实体目录〔本仓投影〕；143 为 2026-10-01 口径、141 为 2026-09-18 口径、112 为 2026-09-11 定编批口径，均已作废）
ls -d 'F:/skiils/sliver-vibe-coding' 'F:/skiils/vibe-coding-skills' 'F:/skiils/mattpocock-skills'
                                          # 应全部 not found（源项目已归档删除）
ls 'F:/skiils/_archive'               # 【已作废】归档 zip 由 owner 于 2026-09-12 裁决删除，不再检查；来源唯一对账副本 = 仓库内快照 + PROVENANCE-INTEGRITY.json
```

然后按顺序：T1–T7 与 GA 批均已完成。后续入口：**9.8 末尾的遗留清单**（沉淀消费三技能批次 →
OWNER-LEDGER/E1 有界路径剩余议题）；源项目归档、CI 上线、64 链接退役、D2/D3 转绿均已完成（见批次表）；
新增能力接入照 §11 #16 的顺序。

---

## 14. 能力构成现状（82 条的构成）

| 来源 | 登记 | 已接入 | 说明 |
|---|---|---|---|
| sliver-vibe-coding | 1 | **1** | 控制面（22 主路由 + 8 lens 是 `references/*.md`，非独立技能） |
| vibe-coding-skills | 46 | **33** | 2026-09-11 闭环批后：checker 4 + product 13（含 dev-builder 编码主手）+ ui 16 已接入；13 个留待后续（Hook 驱动 3、MCP 依赖 2、语义未审 3、真源重叠 2、职能重叠 1、边缘 1、别名 1 已于 GA 批退役）；许可证族经 owner 豁免（自用） |
| mattpocock-skills | 35 | **5** | 4 个原语 + code-review（checker）已接入（2026-09-11）；10 个 source-only-primitive；7 个 adapter-candidate；6 个 excluded（源项目 in-progress）；6 个 user-tool；1 compat |

```text
技能集合   82/82     全量登记（旧口径 82/83 的差 1 为翻译维护技能，已归入排除面）
功能裁决   11/11 簇  已完成（duplicateGroups）
交付runtime 49/82    49 条记录 / 450 bundle 文件（控制面 1 + Matt 10 + Vibe 38；部署态 465 = +根入口+manifest+13 件项目接入文件）
路由绑定   51/51     admitted 技能全部唯一命中（validate-route-bindings）
许可证策略 9 族全显式 4 族 runtimeEligible=true、5 族 false
交付宿主   1 个入口   Claude 已确认（+1）；Codex 会额外列出包内 9 个 SKILL.md（用户决定不改）
行为验证   D2/D3 已实测转绿（2026-09-11，见 9.2 与 evidence/20260911-*）
退役       23 条 retired-*（2026-09-11 能力定批评次）+ 64 个源仓库链接已清零
```

---

## 附录 A：门禁与下游变更沿革（2026-09 起）

> 本附录由 2026-12-10 文档重构从「2. 一分钟现状（数字快照）」整段移出：**原文未改写、未删减，只搬家**。
> 内容为过程与理由——门禁逐批变更沿革（含「为什么加这道门」的全过程）、受管块版本轨迹与下游复算经过、
> 四路复核后的待拍板项与回填、下游存量普查与两个分发面缺口、C 批末轮加固与「查实不修」登记、
> 受管块生成器与快照原文分叉的查实。需要**当前读数**请回第 2 节。

- 门禁：`verify.ps1` 默认 **38 步**（2026-12-13 新增开发规则和模板、四类场景模拟、提交快照回归三步，35→38。2026-10-02 下游登记批新增「下游登记对账（结构档）」「下游登记对账单测」两步使 29→31——受管块从 v23 一路改到 v27，每批都靠一次性磁盘普查才知道「谁装了、停在第几代」，而读数只活在证据文里（evidence/20261002-runtime-registry-mirror.md §7），下一批又回到零 Known：这就是下游侧的口径漂移。本批按 owner 拍板「建，按路径登记」把下游清单落成 `provenance/DOWNSTREAMS.json` 并接成门：结构档常驻（登记缺失／畸形／空清单／版本高于本生成器／登记的标记正则与入口清单和生成器不同源，一律判红），盘上档独立成可选步 `-IncludeDownstreamDisk`（CI 是 ubuntu-latest，没有 E:/ 与 G:/ 盘根；把它塞进常驻步要么让 CI 永久红，要么「盘够不到就当没有下游」——后者正是本批在拆的「空判即绿」）；同批把脚手架模板 `.template` 收进死引用棘轮默认面（扫描面 162→217 个文件，55 份模板里实测 1 处硬命中，收口后 0 命中）、堵上棘轮自己两处「空判即绿」（不存在的 `--scope` 被静默跳过、面存在却零可扫文件仍 exit 0，两者现一律 exit 2）与一处下发面漏洞（基线里出现 `.template` 条目即判红——下发件不许用登记换绿，与受管块自扫门同一条口径），并修掉 `文档索引.md.template` 那句把旧代工具当本包工具写实的正文（口径沿用 dev-builder SKILL.md:31，LOCAL-PATCHES 重录 sha 与 6 行）。上一步 2026-10-02 受管块自扫批新增「受管块正文自扫」「受管块正文自扫单测」「受管块降级硬拦契约测试」三步使 26→29——受管块正文是生成器里的模板字符串，不在棘轮的 `.md` 扫描面内，v24/v25 两代连续把本包不下发的脚本名写进下发件而本包 26 步全绿照过，谎报只能落到别人仓库被别人那道门撞上；本批让块自己扫自己（新判据 R6 补上占位符一层写法这个盲区），并把「陈旧副本把新块写回旧文本」的方向也钉成硬拦；2026-10-01 口径账本批新增「口径账本执行器单测」「口径账本断言（本包自食）」「技能正文死引用棘轮」「技能正文死引用棘轮单测」四步使 21→25——同一事实的多副本此前没有任何常驻断言，2026-09-30 统一改名批只能事后人工全仓审计且当场漏掉 `AGENTS.md` 一处；而负责防漂移的技能自己下发着快照里才有的脚本，21 步老门一律看不见；收口批再增「已登记补丁行数与实算一致」一步使 25→26——`provenance/LOCAL-PATCHES.json` 的 `linesChanged` 在全仓 `.ps1`／`.mjs`／`.py` 里零消费者，44 项三种口径并存（30 记加删之和／9 只记新增／5 两者都不是），一旦被取数就给出错答案，本批按 owner 第 ④ 项统一为「对来源快照原文的 added+deleted」并机械强制（重录 24 项；`snapshotPath == path` 的那条活树不可复算，门禁计入 exempt 并把条目名打印在读数里，不当成通过）。这四步分工：执行器四类断言的行为契约（37 单测，缺锚必须判畸形而非恒绿；交叉复核补上的三种「无声摘门」同样判红——include 面命中 0 文件而目录存在、键名写错如 `mirror` 少个 s、条目只有 truth 而既无 mirrors 又无 scans）、本包吃自己的工具（`tools/caliber-ledger.json` 四条常驻断言：唯一称呼／现行措辞「源项目」／状态目录名／源项目归档终态）、死引用棘轮（新增未登记命中即阻断，基线登记过期同样判红；首批存量 25 处已在同日 B 批全部收口、基线归零，见 evidence/20261001-skill-body-dead-command-cleanup.md——**收的是棘轮当时可见面**（R1 包根占位符／R2 依赖块／R3 裸脚本名三判据），同批复测新查实的三层更深问题当时不在棘轮眼下且未动、本批按 owner 第 ②③ 项全部收口：4 份 `package.json.template` 里 7 个活树零命中的死脚本位（旧代渲染器拷 33 个目标项目工具而本包只发模板资产；本批改为「工具在则跑、缺则打 `[skip]` 且 exit 0」的条件执行体，`check:hotspots` 保持硬拦因该工具可由 `install-hotspot-gate.mjs` 现取，三条退出码路径实测：缺件跳过／在且失败 exit 1 并 fail-fast／在且通过 exit 0）、51 行改名前扁平路径（**真改名遗留 17 条**，补上分类目录后全部命中活树、0 条缺文件；第 18 条是从目标项目路径中间截出的正则子串伪影，见 evidence §4c；本批由新判据 R4 判红并按唯一解改写 **16 个文件／50 处**（14 个文件此前与快照零偏离、本批首次登记，2 个落在既有登记名下随批更新哈希），复跑残留 0。此处口径随本批重算并写明：早先本文贴的「53 个文件／71 处」没有留下可复算来源，现按「HEAD 版与工作树版逐文件对比 `skills/<技能名>`（技能名从盘上现取，51 个）出现次数」这一条口径重算得 16／50，两数都可复算。残留的最后一处不是脚本也不是文档目标，而是**目录形态**的写法（`skills/ui-ux-pro-max/data/`、`skills/ui-styling/canvas-fonts`）——当时 R4 要求 token 带扩展名，这类「正文把目录在哪儿写成指令」的声明整个从眼下漏过，且漏的那两条恰好就在本批改写面内；本批把 R4 扩到目录形态（首段必须字面是 `skills`，且左邻不是路径字符，所以 `.vibe-coding-skills/vibe-hooks/`、快照 `sources/vibe-coding-skills/tools/`、外链 `…/skills/tree/…` 三条复算时真踩过的子串伪影都不算本包声明），两条随之收口）、文档资产面 4 组真死指（早先记 3 组，第 ④ 组「计划真源两头都不成立」由第三路复核查实升格；该面数字经**七路**复核（§4f 第六、七路专打在 §4e 新写文本上，又查出 7 条本批自己写下的口径漏洞——`dirname` 读法漏写共享尾巴、§5-2 裸名面只给结果没给可执行口径、「18 个来源」没带去重键、路别归属贴不稳），真正的病不是「跑不出数」而是「同一段口径有三种都自洽的读法」——三种读法各自都可复现（40／91／79、33／83／71、28／59／47），定稿取「`skills/` 下任一目录」并把口径写死到四要素、28 条死指逐条列名；本文（§4d）对其中一组的「不可复现」判定与它写下的汉字字符集读数（面 136／238、死指多 2 条）**随后被第五路否证**，真因是本批复算脚本的正则经 `node -e`／heredoc 传参时背斜杠被吃掉、`\p{Script=Han}` 退化成字面字符且 `.` 变成任意字符——**脚本不报错却悄悄换了口径**；实测应为面 147／345／295、三种读法的死指各**恰好多 13 条**（早先那个 13 是对的）。由此落三条规矩：①每次复算打印 `re.source`；②「本批跑不出来」与「不可复现」是两句话，前者只描述一次尝试，不足以后者否证；③数与判定都要可对账——口径连同去重键与共享尾巴一起写、「已修」的句子必须 grep 得到、跑不清来源就写「本文写的」而不硬贴路别标签。见 evidence §4d/§4e/§4f/§5-3；本批四组逐条收口——dev-builder 的评审协议落点改指活树三处、`docs/language-platform-profiles.md` 两处改为指向 platform profile → language adapter → architecture profile 的读取顺序、feedback-writer 的四个模板引用改为正文内联格式、doc-sync-guardian 的旧代命名免责句与 dev-planner 口径统一），且 §5-2 那条 grep 的口径当时**未闭**（它要求路径以 `skills/` 开头，同类但写成裸技能名的形态实测 5 族／24 行落在面外，其中 2 行跨技能，「17 条」只是带前缀子集的总数）——本批由新增的 R4（`skills/` 起头路径按字面必须存在）与 R5（裸技能名＋已知内层子路径＝省略了分类前缀的本包承诺）补闭）、棘轮自身的单测（58 例：R1／R2／R3／R4／R5 各自的红与绿、包根占位符四种写法都认、快照里有不计入本包可执行面、未登记新增与登记过期两个计数不得混标、基线畸形给成品诊断而非裸堆栈、R4 把唯一解写进诊断（「照抄的写法打不开」）、R4 目录形态的红与绿各一条＋「目录形态不误吞目标项目与外链」一条（夹具就是复算时真踩过的三条伪影：运行时目录前缀、快照路径、GitHub 外链）、R5 不吞目标项目产物（与技能基名同名的地面外路径按放行并计入可见计数，明确不用会自己扩面的「动态全量子项名」口径）、R1 与 R4 对同一条包根占位符路径不重复报、中文段路径整行不判，原「.md 与 .cjs 盲区如实钉住不判」改为「判／不判」的正控制各钉一条（裸 `.cjs` 现判 R3、`.md` 只在声明本包路径时判 R4），另钉一条「子代理 scratch 目录不进扫描面且读数封闭」——同一命令在有副本与无副本两种时刻必须逐字同数，交叉复核做过突变验证：删宿主命令豁免、把 cjs 加进扩展名集合、把 .qoder 从跳过表摘掉，三形各打红对应用例；本批再增 18 例——新判据 R6：**所有面**（盘上正文与虚拟面同判，路 A 复核前只判虚拟面是一处「盘上盲区」，实测 162 个文件 0 命中、扩面零存量；本批把 `.template` 收进默认面后按同一命令复测为 217 个文件 0 命中，见 evidence/20261002-template-face-and-downstream-registry.md）里的包根占位符路径必须至少有一个真实展开，且展开不得落在不下发的面（首段是 `sources`／`node_modules` 这类跳过目录即判红，通配 `<分类>` 只能展开到跳过目录同样判红——「落点在保真快照里」不等于「本包有」，与头注那条边界同源），R1／R4 的正则跨不过 `<…>` 段，块里 `skills/<技能>/SKILL.md` 这种一层写法此前对门完全不可见，`--virtual-md` 缺参与内容缺失与面名重名、`--virtual-only` 无面一律 exit 2，「登记过期」改为**按面判**（限定面不报别面过期、全量面照报，双向各钉一条），虚拟面自身的 R3 与存量登记各钉一条，R1 同样补上这条排除（路 A 复核实测包根占位符指向 `sources/…` 时 existsSync 为真、门报绿，与头注「快照里有 ≠ 本包有」矛盾；现首段落进跳过面即判红，且与 R6 不重复报）；面判定本身要先解析再比首段（路 B 复核实测：只比 `split('/')[0]` 的字面时 `<skills-root>/./sources/…`、`<skills-root>/skills/../sources/…`、`<skills-root>/tools/../sources/…`、`<skills-root>/SOURCES/…`（Windows 大小写不敏感，那条路径真能打开）四种写法全部放行，折叠后它们落的是同一个不下发的快照面；现 R1／R6 共用 `skipFace()` 做「丢 `.`、按 `..` 回退、比小写」，四形各钉一条红例＋一条「折叠后落回真实下发面（`skills/../tools/real-tool.mjs`）必须放行」的对照例；本批模板面再增 6 例——`.template` 里的裸死脚本名必判 R3、把该条登记进基线仍判红且点名「下发面」、正文面的登记仍按存量放行（对照例证明「下发面不吃豁免」不是把基线整体作废）、`--scope` 指向不存在的面一律 exit 2 且不得打印「命中 0 处」、面存在但零可扫文件判 exit 2、零盘面文件时虚拟面照判 exit 1（证明 `--virtual-only` 支路没被空面摘掉）；四形突变各打恰好 1 例红（把下发面豁免检查从 `if (deliveryRegistrations.length > 0)` 改成 `if (false)` 才见效——先前一版写成 `[] && …` 是 no-op 突变，读数 58／58 全绿差点被记成「用例没牙」，教训：突变必须先证明改动真落地））、受管块自扫自身的单测（14 例：门扫的是渲染结果——`--print-body` 逐字等于 `getConstitutionBody()`；两条突变各打红（裸脚本名必 R3、一层写法必 R6）；`--root` 指向无棘轮目录判 exit 2（旧口径「非零」不合格：借 node 的 MODULE_NOT_FOUND 出的 exit 1 与本门宣布的「有死引」同码，读数会把「没装配」读成「判过了」）；生成器渲染抛异常判 2 且不打印任何扫描读数；跑完既不在本包工作树留下发件副本、也不在系统临时目录留 `vibe-block-scan-*` 残包（这条改为对临时目录做集合深比较，因为原断言只查仓库根，摘掉 `rmSync` 也照绿——本批另钉一例「把 `rmSync` 换成 `void workDir` 必须真留下 1 个残包」来证明该断言有牙）；路 A＋路 B 复核后补的四类「门自己会恒绿」各钉一例——正文退化（空串／缺 `## Agent 宪法` 标题／`### ` 规则面塌到下限 6 以下，下限取「实测 v27 渲染 11 面的一半」，只防渲染塌掉不逐节钉死）三种形态一律判红 2 且不得打印「命中 0 处」冒充足扫，扫描面退化（丢 `--virtual-only` 或 `--virtual-md`）判红 2，**写盘与渲染脱钩**（路 B 查出的第三条空判：把 `writeFileSync` 突变成写空串／写 `payload.slice(0, 20)`／写另一份正文，前两道自证全过、棘轮照打「命中 0 处」）现由写盘回读拦下，三形各判红 2；**下发面不吃基线豁免**（同一句谎报无登记时棘轮 exit 1，给它登记进 `scripts/skill-reference-baseline.json` 后棘轮自己 exit 0，本门仍判红 2——头注那句「落点规矩」此前只是纸面，现已是机器）；`--print-body` 支路也须过正文自证（此前它早于自证执行，对着空正文 exit 0 等于用「没扫」兑换一个 0）；以上各组都带一个「同一夹具只差退化方向」的对照例证明红不是夹具自己坏了；突变改的是隔离迷你包里的门副本源码行，不动真树）、降级硬拦自身的契约测试（24 例：整份 AGENTS.md 按 UTF-8 计量、超限整批停写、共享包独立初始化和刷新、版本混用与中断检查、双语光标恢复、损坏包阻断，已装块版本更高即 conflict 且 `nextContent` 逐字等于盘上原文；真实形态（正文更长但 marker 自证完整）由降级守卫拦下而非 checksum 抢先；低版本与非整数版本仍走 update；手改内容仍归 checksum 分支；`--write` 整笔事务不落盘；`--check` 不再给出「等着升级」的 pending 读数；同一夹具只差版本方向的对照例证明「不写」不是夹具自己坏了——把守卫条件改成永不成立后 6／15 例判红；本批 D4 组四条钉的是同一个函数的第二个谎：某个入口判定失败时，`desiredRegistryFromPlans` 过去把该文件写成 version=本代＋checksum=""（上一轮的真 checksum 被抹成空串、判定失败的那条被整条删掉），`--check` 还会把它打印成「runtime registry changed」，等于向目标项目承诺一份永远装不出来的登记；现改为照抄已装记录（块条目与 `experienceProjection.outputs` 同理，后者被删条目会让 `--check` 把「这个文件读不了」读成「投影登记面漂移」这个二次误诊——**只发生在读数面**：`--write` 有失败即整笔不落盘，实测两形都 exit 2 且盘上登记逐字节不变，路 A 复核第 3 条据此否证了本批初稿写的「落到别人盘上」），照抄的同时在 registry 计划的 `reason` 里点名「沿用上一轮：`<文件>` 本轮判定失败未核对」（路 A 复核第 4 条：修完谎之后失败面读数是 `[PASS] none (runtime registry current)`，等于把一个谎换成一个静默盲区；代价是过期值不自愈、也没有门替人看这句点名），摘掉这道护栏后 D4 三条各判红（M1 实测 3／15）、只摘投影 outputs 那条时仅第 4 例判红（M2 实测 1／15）、把点名串置空则第 1、4 例的点名断言判红而两条「不得出现点名」的对照仍绿（M3 实测 2／15））、下游登记门自身的单测（71 例：两档的退出码分工逐条钉死——登记表缺失／JSON 畸形／未知开关／**带值开关（`--repo`／`--registry`）不给值**／`block.generator` 指不到盘上文件，一律 exit 2 且不得打印 ✓（「门没跑成」与「判过了」不能同码；带值开关静默回落默认包根＝查了另一本账还报绿）；结构档判红分支各一例（不碰盘，故 CI 上也有牙）：空 `downstreams`、空 `entries`、登记版本高于本生成器、登记的标记正则与生成器不同源、**只对上生成器那条正则的子串**（子串放宽等于放宽判据，畸形标记行也算「对上了」）、**去掉开头 `^` 锚定**、**缺命名组**（不钉这条则盘上档当场崩出去，崩的退码会被误读成判红）、`versionConstant` 指向另一份整数导出（生成器里同时存在两个版本口径）、`entryFiles` 与 `TARGET_FILES` 不符、`versionConstant` 改名、同根重复登记、**同一根里同一入口重复登记**、**条目没有 `file`**、**缺 `kind`**（后三条是路 C 点名的「判据有牙但从没被用例咬过」）、排除前缀盖住已登记的根、排除项无理由、前缀缺尾斜杠、**前缀重复登记**、**排除前缀写成相对路径**（与 root 同一条口径）、**排除项不写 `mutable`**（稳定面与易逝面不分开，闭合等式不知道该算谁）、**登记面读数与登记表自身不符**（这条不需要盘）、**`census.readings` 自相矛盾**（候选文件数 < 带块文件数＝两个数不是同一次普查来的）、**`-maxdepth` 浅于 `scan.depth`**（闭合比的是两个不同大小的面）、checksum 形状错、普查命令不含标记串与**只含半截标记串**（标记串由登记的标记正则取出、门脚本里不留第二份字面，另钉「门源码不含该串」与「取不出标记串就判红、不静默放弃这一项判定」）、`census.readings` 缺字段、`scan.depth` 越界与 `skipDirs` 空、根路径带尾斜杠、**根写成相对路径**（按路径登记是设计前提，换 cwd 就换义）、入口写成绝对路径或含 `..` 上跳；盘上档全部用合成夹具（`mkdtempSync`＋假生成器，绝不碰 E:/ 与 G:/，故 CI 上也能跑）钉住登记过期、版本谎（同版本号换正文）、根不存在、登记入口缺失、根内冒出未登记的块、一份文件两处起始标记、标记里 `file=` 与登记名不符、`.vibe-runtime.json` 说谎（按根只报一条，不随入口份数翻倍）、**易逝排除面里出现 `.vibe-runtime.json`**（那是活的协作现场不是工作副本，不能藏在排除面里；这条不靠计数，专治「工作副本减到零就自己绿」）、排除前缀已消失、排除前缀排除空气、排除面版本高于本代、**走树读不动即 exit 2「扫描不完整」**（断链目录实测：此前那个 `break` 会丢掉栈上其余目录还照报绿）、闭合等式三条（**只绑稳定面**＝登记面＋git 跟踪的夹具面；「易逝面增减不动闭合」正对照一条——旧设计把 worktree 分身绑进常数，owner 开不开分身都会让本包红，实测同一会话内 20→18 份；「稳定面闭合破裂」判红；「普查总数读数只作对照、不参与判定」——等式不绑总数，绑的是登记面⊎稳定排除面）；另钉「夹具全一致时盘上档绿」的正对照（证明上面那些红不是夹具自己跑不起来）、「落后本代只报不判红」、「结构档不碰盘」、「本门只读不写：跑完真实登记表 sha256 分毫不动」各一条；突变在加固后的终版（441 行）上重跑，共**十一形**：M1–M8 各打恰好 1 例红（M1 同源核对／M2 入口清单／M3 版本高于本代／M4 空清单／M5 登记过期／M6 排除空气／M7 稳定面闭合／M8 缺表从 exit 2 降级为绿），M9 打 2 例（`versionConstant` 那道护栏加固后拆成「源码里取不到那一行」与「取到的整数≠导入得到的本代版本」两条红，摘掉整条护栏自然两条各判一次——一条护栏两条红不是重复报同一件事，两个夹具问的是两种不同的谎），M10／M11 各打 1 例（钉的是「来源字段畸形时派生判据不许再跑」：`block.entryFiles` 写成字符串此前会连带给登记里每个入口各报一条红，真实登记 8 份入口＝一个类型错报出 9 条），每形先断言替换唯一命中且 sha 已变、再跑、跑完按 sha256 复原，未落地即该形读数作废；**例数这条本行先前停在 41**（加固中途的读数），§7 记的初版是 36，两路对抗复核把崩溃串味、子串放宽、走树 `break`、易逝面绑死常数四类逐条钉上后到 56，同日第二轮复核又查出「`block.entryFiles`／`scan.skipDirs` 写成字符串或对象时门直接崩出去、而崩的退码是 1＝本门的『判红』」两处串味、「盘上档走树里第三处同样会崩」、「`excluded` 删空在常驻 CI 上是绿的（只有非默认的盘上档才抓得到）」、「登记根不存在时把没核对的根算进『实对 N 根』」与「一个根缺失连报三条红」，补到 67，再按路 C 点名的四条「判据有牙但从没被用例咬过」的红分支（缺 `kind`／条目没有 `file`／同根入口重复登记／排除前缀重复登记）补到终态 **71**——停住旧值这件事两次都不是靠人发现的，是「文档数字与实测一致」这一步当场判红抓出来的（第一次登记=41 实测=56，第二次登记=56 实测=67），正是这条门存在的理由；逐条复核登记见 evidence/20261002-template-face-and-downstream-registry.md §11）；详见 evidence/20261002-template-face-and-downstream-registry.md（本行早先在此挂的是 `20261001-caliber-ledger-and-dead-reference-ratchet.md`——那是上一批的账本／棘轮证据文，下游登记门的证据文是本批这份，指错了地方）；2026-09-28 数字对账批新增「文档数字与实测一致」与「文档步数与实际步数一致」两步使 17→19；同日规范化运行时批再增「入库生成物为 pwsh 7 排版」一步使 19→20——生成物只许用 PowerShell 7 落盘，5.1 排版体积近乎翻倍而语义比对抓不到，实测 158,273 字节对 289,370 字节；同日体积预算批再增「控制面静态契约评测」一步使 20→21——`governance/sliver-core/scripts/evaluate_execution_backbone.py` 是开发执行 D0 / 有界 D1 加载体积预算的唯一 owner，却从未被任何关卡调用（verify.ps1 与 CI 都没有 python 步骤），2026-09-10 导入后无人复查；实测超标主因是这棵树以 CRLF 落盘（同一内容 LF 副本 D0=66839 合规），真实内容增长只有 SKILL.md +67 字节，详见 evidence/20260928-loading-budget-and-eol-root-cause.md；**同日换行归一批已把 `governance/sliver-core` 全部 220 个保真文件由 CRLF 恢复为 LF**（内容零差异，2,525,899→2,474,202 字节，树摘要 35a40ec4b9aa0381→f8f7a8171a30ddd3，`d0_max_bytes` 撤销回源项目原值 67000 实测 66,839 合规、`bounded_d1_max_bytes` 保留 75000 因实测 74,049 仍超 49；该树自带 110 条 python 契约测试在统一 UTF-8 环境下 failures 17→2，残留 2 条同因基线 Git 对象 `29695fe0…` 随源项目删除不可得、与换行无关，故该套件仍不可接入 CI；数字与落地清单见 evidence/20260928-eol-lf-rehearsal.md 与 evidence/20260928-eol-lf-landing.md）；此前 12/13/15/17/19/20/21/24/25/26 均为历史口径——步数自数字对账批起由末步自计核对，写错即红；**同日附带修正把该自计门的锚点从 README 两处扩到「README 两处 + 交接文档全部『默认 N 步』与『全开 N 步』」**，命中数为 0 同样判红；扩锚点的原因是当场查出交接文档另有两处停在 2026-09-12 的 15/17 口径（入口速查与新会话起点清单），而原门抓不到；同批裁定**另两棵保真树不跟改行尾**（`sources/**` 与 `skills/**` 保持源项目原样，收益为零而代价是不可逆的快照失真，实测依据见 evidence/20260928-eol-lf-landing.md §8-1，规则已写入根 `AGENTS.md`「保真树行尾规则」一节））；`-IncludeHostEvidence`（宿主证据门）、`-IncludeDownstreamDisk`（下游登记盘上对账）与 `-IncludePackage`（发布包）各加 1 步（全开 **41** 步；**这个「全开」2026-10-02 起才算实测**——路 C 复核查出末步过去写死 `默认 + 2`、并逐条硬点名两个开关，再加第 3 个可选步时该步照绿而文档停在 31；现口径是「本脚本里独立成行的 `if ($Include…) {` 个数」，自扫实测 3 个，本次真跑了几个由同名开关现算）
- 受管块（`target-runtime`）：版本号 **23 → 24 → 25 → 26 → 27**，下游 `E:\fs-agent` **块面已刷到 27、块 `--check` 三项全 `[PASS] none`**（`F:\skiils\sess-find` 同批 23→27，两份门面 checksum 与 fs-agent 逐字相同：AGENTS `3480e4e4…`／CLAUDE `7c756103…`；该仓把两份门面与 `.vibe-runtime.json` 写进 `.gitignore` 第 6/7/8 行，故其工作树无涉；2026-10-02 owner 令
  「现在改＋刷 v24」，逐项读数见 `evidence/20261001-skill-body-dead-command-cleanup.md` §10）。**26→27** 是本批自扫门接线后的第一跳：块里两处把刷新写成裸脚本名
  （`重新运行 init-target-runtime.mjs`），本包棘轮放行（该脚本确实随包分发），但**目标项目按那句打不开**——它自己仓里没有这个路径，而下游门正是按裸名判的，
  fs-agent 随跳报出 2 条「基线登记已过期」并据此删条目（entries 30→28）；同跳把「光标不足时才让 resolver 增加显式 role」换成「项目自备的等价取读工具」。
  **注意口径**：当年写的「复验全绿」只覆盖**本批触碰面**（块、账本、门面、死引门）；2026-10-02 日间复查，
  该仓另有 **2 盏与本包无关的红灯仍在**（`hotspots:test` 两条断言、`check-doc-index` 且其 HEAD 自带该红，见 §10-11 第 4–5 条），
  **【2026-10-02 夜间复算：`check-doc-index` 这盏已由他们自己熄灭】**——`node tools/check-doc-index.mjs` 实测 exit 0、
  读数为「文档治理三查通过：12 份登记文档指纹一致，归位无越界」；据此上文那句「其 HEAD 自带该红」与 §10-11 第 5 条
  「HEAD 的 manifest 指向一份在任何提交里都不存在的账本内容」**只对其当时的 HEAD 成立，不得再当现态引用**（本批未复算那 138 笔历史哈希，
  因为现树已自洽、再算只证明过去）。`hotspots:test` 那两条**本批未复算**（属其自有测试面，本包无授权也无从代跑）。
  所以「fs-agent 全绿」这句在 2026-10-02 夜间仍然**不成立、也不要再引用**——但红的原因已经从「两盏」变成「至多一盏未复算」。
  两跳的分工要分清：
  **23→24** 是 owner 第 ① 项（C 批）——原句「UI / token 复用**硬拦以** \`check-ui-reuse.mjs\` 与 \`ui-system-guardian\`
  **为执行口径**」（本包不下发该脚本，它只存在于 `sources/` 快照）属谎报；**24→25** 是落地当天被下游门禁逼出来的自我纠正——
  v24 把那句改写成路径形态 `tools/check-ui-reuse.mjs`，形状一换就换了下游客的判据（v23 裸名走 R3、已被它基线收下；
  v24 路径走 R1＝未登记新增），fs-agent `check-doc-script-refs.mjs` 当场 exit 1 报 4 条（2 条未登记＋2 条基线过期）。
  **第 ① 项没治错病，只是把谎报换成了死路径**；v25 的收口是**块内不再出现任何本包不下发的脚本名或路径**，
  改写成「项目已自备的把真实路径登记到本块之外的项目规则区再按该路径跑；未自备不得声称『已安装』或『已扫描』」，
  并把这条理由写进句中防止后人加回去。由此落一条落点规矩：**下发件（受管块、脚手架模板）不写本包不下发的脚本路径**——
  它落在下游仓库的死引门禁面上，本包棘轮只扫 `skills/**` 正文、看不见注入后果；技能正文里的「常见位置」写法保留，
  因为那是给代理就地读的提示、不进他人文档面。
  真树那五处缺陷（`EXP-257`，按字段路径记）已按 §9-① 演练表逐项改掉并复算：两处 `confirmationMaterial` 删除、
  凭据 `CONF-20260930-001` 追加进全局 `consumedConfirmations`（3 → 4）、`confirmationHash` 换成 canonical 重算值
  `sha256:b77b5d52…`（旧值 `7e8d23af…` 现算复验确等于对材料串本身取 sha256）、trajectory 升档行收成裸形态，
  以及复核当场补的第五处——**`EXP-257.count` 4 → 0**（升档时机器路径本就归零，见 `experience-ledger-core.mjs:703`；
  不修则 L1→L2 阈值 5 会把它报成「再命中 1 次可升」而它 L1 阶段真实命中 0；`assertValidCount` 只验非负，**无门可抓**）。
  `check-experience-ledger.mjs` → `ok:true`，`--write` → 三文件 `written`，复跑 `--check` → `changes 0 / failures 0`，
  marker 当时为 `version=25`（AGENTS `fea15f36…`／CLAUDE `44591e1d…`；**该数字是这一跳的落点读数，不是现态**——块面现已刷到 27，见本节首行）。**配对读数要用真实存在过的字面**：
  `为执行口径` 每份 v23 **1 次** → v25 **0 次**、`check-ui-reuse` v23/v24 各 1 次 → v25 **0 次**、新句「未自备时不得声称」各 1 次
  （此前各处写的「旧『硬拦执行口径』0 次」是**空判**——那五个字任何版本都没有，0 恒真，已在本包与证据里逐处订正）。
  下游侧另删了它 2 条已失效的基线豁免（`tools/doc-script-ref-baseline.json`，其门禁原文要求删；
  **该数登记过四回，按时间序记**：动手前 HEAD 38 → 我删 2 条得 36 → 他线 01:11 又往 HEAD 加了 2 条 → **本批落点 40 − 2 ＝ 38**
  → 他线 `8c496440` 再删那 2 条 `a5-rerun-walkthrough.mjs` 例外 → 现 **36**（R3 33／R1 3）；
  本批一度写成「37 → 36」属误记，事故经过与拦下方法见证据文 §10-10 第 1 条，第四跳见 §10-11 第 3 条）。
  **一次差点发生的越界**：我的基线副本改在旧 HEAD 上，他线新登记那 2 条例外在我副本里缺席，照原样提交等于替他们删掉；
  是靠**逐条 set-diff HEAD 与工作树的 `entries`** 查出来的（`git diff --numstat` 只给 `0/32`，看不出少的是谁的）。
  落一条硬口径：**在共享仓上改任何「登记类 JSON 数组」之前，先把工作树副本与当前 HEAD 逐条比对，再决定重放还是新建**。
  ~~**fs-agent 内 6 项改动未提交**~~（**2026-10-02 日间复查：已由他线三笔入库**——`85a820bf`「刷新宪法受管块至v25并落账经验治理518」
  一次收齐 6 件、`17e6fe0b`（他线 UI 笔）又改写了其中 `.vibe-docs.json` 与 `文档索引.md`、`8c496440` 删基线那 2 条 a5 例外；
  本包从未在该仓跑过 `git commit`（owner 未授权），但该归属**属间接证据**：fs-agent 本地 `user.name = msx2027` 与本包 `MC0823` 不同，
  可身份不证明什么，靠的是提交正文自述其在途工作＋6 个他线 worktree＋reflog。**HEAD 侧逐字段对账全在场**：两份 marker 仍 `version=25`、
  账本 HEAD 里 `EXP-257.count = 0`、`confirmationMaterial` 0 处、`consumedConfirmations` 4 条含 `CONF-20260930-001`、`revision 518`／`experiences 135`；
  读数与命令见证据文 §10-11 第 1–2 条）。
  **该账本正在被并发写入**：本批复验时它的
  `revision` 已从 512 自行涨到 **517**、`experiences` 新增 `EXP-330…333`（另一路复核在更早窗口读到 515），此后又跳到 525／142，
  所以凡涉及该文件的数**一律按字段路径＋复算命令读，不把任何 `revision` 值当锚点**；**可用锚点是「HEAD 侧字段路径读数」，工作树读数一律只登记命令**；他线在途内容
  （`EXP-077.count = 4`、新事件 `1cd50a2e-placeholder`）本次逐条复验仍在场、未被回退。
  其 `verify-project --fast` 的既有红灯 `hotspots:test`（他线 commit `dbfd5c30` 新增
  `tools/check-style-families.mjs` 的 `parseArgs` 未登记进豁免名单）**2026-10-02 复查仍红，且失败断言是 2 条不是 1 条**（单跑
  `node --test tools/check-hotspots-policy.test.mjs` → `✖ parseArgs 豁免名单必须与仓库实际定义处精确相等`
  ＋ `✖ 重复 helper 报告应忽略已核实的同名误报并保留真实候选`；`grep -n check-style-families tools/hotspot-policy.mjs` 零命中），
  修法归该线，本包不代裁。
  下游 HEAD 在本批中途前进了两笔（`060d2464` 01:11、`c03a5589` 01:32），当时有 **2 盏与本批无关的红灯**，
  复查后一盏自解、一盏仍在，并新亮第三盏：
  ① `check-doc-script-refs.mjs` 由 exit 1 变 **exit 0**（本次计数：命中 48／未登记 0／基线存量 48；放行面计数会随他线在途文档动，
  只登记命令）——两条「基线登记已过期」指着 `a5-rerun-walkthrough.mjs` 的例外，那是他线按 owner 的 C 案为**隔离工区**登记的
  （该脚本只存在于被 gitignore 的 `.workbuddy/`，主工区看得见、隔离工区看不见），其登记理由原文自带「合回主线时须删除该条」，
  而这次合并就是合回；**本包当时不代删的判断已被事后证实**（我们担心的正是「删了会把隔离工区弄红」，而他们 02:23 自己删了——
  见下面那条 hazard 的现状态），最终由他们自己在 `8c496440` 销账。
  证据链见证据文 §10-10 第 2 条、§10-11 第 4 与第 6 条。**由此得的口径**：同一份基线服务两种工区可见性，「过期即红」就变成按工区随机亮灭的噪声。
  **这条 hazard 的现状态（2026-10-02 更新，不再写「等拍」）**：他们已用「删掉那 2 条例外」把**主工区一侧**收了（`8c496440`），
  代价是红搬到**隔离工区一侧**——实测 `E:\fs-agent-worktrees\fsa\099-knife1` 里 `.workbuddy` 整个不存在、
  `docs/项目治理/验收记录.md` 仍含该 token 1 次、其基线仍含 3 处，故该线一合回 `8c496440` 同一条死引会改判「未登记新增」而变红
  （前提三点实测、结论属前瞻推论，未在他们工区实跑门）。本包不代做分档，只登记状态迁移。
  ② **新红灯 `check-doc-index.mjs` exit 1**（**时点读数：2026-10-02 夜间复跑同一命令已 exit 0，「12 份登记文档指纹一致」——下面整段是对当时那个 HEAD 的分析，不是现态**），且**成因不是我第一版写的「他们提交后账本又被并发写入涨了 6 条」——复算否证了它**：
  六个近期提交（`85a820bf`／`17e6fe0b`／`19bcd7f4`／`46fe18c4`／`8c496440`／`HEAD`）里的账本 blob sha **全是同一个 `73c42cea2d3f`**，
  而 HEAD 的 manifest 记 `b9a321cf4757／~55136`；扩到全部历史（`git rev-list` 得 **138 笔**）逐笔哈希，**等于该值的 0 笔**——
  **HEAD 的 manifest 指向一份在任何提交里都不存在的账本内容**；`85a820bf` 当时自洽（blob＝manifest＝`73c42cea`／54754）。
  即 `17e6fe0b` 把一次 `--fix` 的结果录成了「工作树里那份从未入库的账本」的哈希，却没提交账本内容——
  **把他们那笔 HEAD 干净签出来也是红的**，不依赖工作树状态。属「登记面与内容面在提交那一刻被拆开」，与本包一直防的「同一事实多副本失步」同类，
  只是发生在下游。**本包不代跑 `--fix`**：① 活写入者未停，`--fix` 只把红推后几分钟而它改的是他人入库面（本包在那儿无授权）；
  ② `--fix` 只能对齐工作树，**HEAD 自相矛盾要由他们重录 manifest 或把账本一并提交才能消**。见证据文 §10-11 第 5 与第 7 条。
  **另落四条交接口径**（这已是本批第 3 次被「登记值在两次复验之间自己移动」咬到：`revision 512→517`、
  下游索引门在自己 `--fix` 之后红两次、本次这句「6 项未提交」过期）：
  ① 「未提交／已提交／全绿／条目数／计数」这类**状态类陈述必须带复查时间＋复算命令**，不得当事实长期引用；
  ② **共享仓上「谁改了哪个文件」必须按文件逐笔核**（`git show --stat` ＋ 按提交面取 blob sha），不能只看提交标题——
  本包第一版就是把那两个文件的结果态记错了笔、并把第三盏红的成因写浅了一层；
  ③ 凡有活写入者的文件，**HEAD 侧字段路径读数才是锚点，工作树读数不是**；
  ④ 他人提交正文里**自述的修法要在代码面复核**——`8c496440` 自称「缺陷①（棘轮按文件系统判存在性）修复落地后」才销账，
  而判据文件最后改动仍是本包接线批那两笔、现行逻辑不看脚本是否在盘上（`check-doc-script-refs.mjs:166-178`），
  **变绿实际来自删条目**；由此 §10-10 第 3 条那条 hazard 的状态改为「主工区一侧已被他们以删例外收口，隔离工区一侧未收，
  合回即换成它那侧红」（实测三读数＋一条前瞻推论，见证据文 §10-11 第 6 条）。
- 本轮四路复核后**新增的待拍板项**（读数全部在证据文 §10-7／§10-8／§10-9／§10-10／§10-11，此处只列「要不要做、代价是什么」）：
  ① **受管块文本里还剩三处同类谎报**【已实施 2026-10-02，owner 令「第二件 123 都要实施」第 ③ 项；实测清掉 **6 处**，多出的 3 处是新门 R3 当场逼出的「诚实提及」，按落点规矩同样不能留名；读数与逐条改写见 evidence/20261002-managed-block-self-scan-gate.md §5】（`:253` 声称技能在 `<skills-root>/.agents/skills/…` 或 `<skills-root>/skills/<skill>/SKILL.md`，
  两种形态本包都不存在，真实布局是 `skills/<分类>/<技能>/`；`:255` 声称 never 文档要过 resolver 的 `--allow-never` 硬门，
  而 `resolve-target-doc-context.mjs` 只在 `sources/` 快照里、本包不下发；`:264` 的 `check-hotspots.mjs` 未写「项目自备」也未写真实位置）。
  修＝**版本 25 → 26 ＋ 再刷一轮下游**（已按此执行；下游那盏与本包无关的 HEAD 文档索引红**不由本批处理**、刷完仍在，归属见 §10-11 第 5 条）（下游那份账本有并发写入者，每刷一轮都要重跑它的文档索引 `--fix`；
  且 2026-10-02 实测**他们的 HEAD 文档索引门本来就红**——manifest 记着从未入库的账本哈希，见证据文 §10-11 第 5 条，
  所以刷 v26 之前得由他们先把那一致性收掉，否则刷完也分不清哪盏红是谁的）。
  【2026-10-02 v27 实刷回填：这条前瞻推论**没成立**。没等他们收就刷了 v27，按门归属逐盏复算分得清——
  其 `check-doc-script-refs.mjs` exit 0（未登记 0、并据其自报删掉 2 条过期登记，entries 30→28）、块 `--check` 三项 `[PASS] none`，
  仍红的只有 `check-doc-index.mjs` 的**一条**「指纹过期：docs/项目治理/经验治理.md」，而该文件本批从未触碰（其工作树在途改动），
  AGENTS.md／CLAUDE.md 不在它的过期清单里。逐条读数见 evidence/20261002-managed-block-self-scan-gate.md §5、§8。】
  ② **本包没有任何门检查受管块文本**【已实施 2026-10-02，第 ① 项：门为 `scripts/check-runtime-block-refs.mjs`，接线为本包默认档步骤 5i/5j，非恒绿由 v25 突变实测】（本行原先在这条后面挂着「棘轮的扫描面只收 `.md`（`endsWith('.md')` 那一步）——所以块正文与模板正文都不在眼下」，**那半句已作废**：块正文由 5i/5j 当虚拟面过同一套判据，模板面已于同日第 ⑥ 项由本批收进棘轮默认面（`/\.(md|template)$/`，见下条与本批证据文 §1-3），棘轮头注把 `tools/…` 形态划给下游门这条口径不变），
  所以谎报只能落到别人仓库、被别人那道门撞上才暴露——本批已经为此付过一整轮 v24→v25 返工。候选收口：加一步「块文本自扫」，
  把渲染出的块当虚拟 `.md` 过同一套死引判据，让谎报在**下发前**红（代价：新门＋可能一次批量块文本整改）。
  ③ **`EXP-257` 是 L1 却不在 L1 registry**：补齐要替他人项目拟一条 `ruleText`、把 `landing` 指向 registry、重录 registry checksum
  与 `l1RegistryAnchor.sourceHash`、再刷两份门面的投影块。本批只把它的 schema 修合法，**没替别人写规则**。
  ④ **本包的账本写路径动不了真实下游账本**（只读面绿：`check-experience-ledger.mjs:84-93` 会读清扫日志并传参；
  写面红：`elevateExperience`／`assertConfirmation` 签名没有 `sweptExperienceIds`，内部裸调 `validateGovernedLedger`），
  fs-agent 靠本地补丁才能自动升档。收口＝贯穿该参数＋补契约测试（动核心写路径，故待拍）。
  ⑤ **`planFile` 缺降级硬拦**【已实施 2026-10-02，第 ② 项：接线为默认档步骤 5k，契约测试 15 例——同日 D4 批再加 4 例钉同一函数的 registry 谎】：陈旧副本可把新块写回旧文本且与正常升级同形（已实测 `version 25 -> 23` 三条 pending，
  `--write` 会把 `check-ui-reuse.mjs` 写回他人门面并**卡住它的 pre-commit**）；同批候选还有「块内刷新指令一律带 `<skills-root>` 前缀」——本批已在块内给出可跑命令的那条落实（结构阈值真源现写 `node <skills-root>/skills/product/hotspot-governor/tools/check-hotspots.mjs <目标项目根> --strict`，下游门 R2 不判跨仓前缀、实测其只判裸名）。
  ⑥ **脚手架模板面有硬命中，却不在任何门眼下**【已实施 2026-10-02 本批，owner 拍板「接进门禁＋修那 1 处」】：本包会写进别人仓库的面共 11 族，
  当时常驻断言只覆盖两族（受管块、`skills/**.md` 盘面）。未接面里实测**唯一真红**的是文档模板：
  `node scripts/check-skill-references.mjs --root . --virtual-only --virtual-md '_target-docs/文档索引.md.template' skills/product/dev-builder/templates/project-scaffolds/_target-docs/文档索引.md.template`
  → `✗ …:3 死引·R3 未登记新增：`build-target-doc-index.mjs``（该名字只存在于 `sources/` 保真快照，本包不下发），
  而这一句会随模板拷进**每一个**新项目——与受管块 v24/v25 两代谎报同形，只是还没被任何关卡看见。
  **收口落地**：`.template` 已进棘轮默认面（面收集由 `f.endsWith('.md')` 改为 `/\.(md|template)$/u`，扫描面 162→**217** 个文件），
  那 1 处命中按 `dev-builder/SKILL.md:31` 的口径改写并重录 `LOCAL-PATCHES` 行数与哈希；同批堵上棘轮自己两处「空判即绿」
  （不存在的 `--scope` 被静默跳过、面存在却零可扫文件仍 exit 0，两者现一律 exit 2）与一处下发面漏洞（基线里出现 `.template` 条目即判红——下发件不许用登记换绿）。
  代价照实：新门 0 步（复用既有 5g「技能正文死引用棘轮」与 5h「棘轮单测」，只扩面）、6b 锚点不加（棘轮例数那条锚点本来就在）、棘轮单测 52→**58** 例。
  **面数口径随本批写死**（路 B 复核第 11 条：早先那句「63 份虚拟面／地面外 75 处」没有留命令，naive 复算只有 55，
  两数无法对账）：现按「活树里 `*.template` 文件的个数」计，`find skills -type f -name '*.template' | wc -l` 实测 **55**
  （全在 `skills/product/dev-builder/templates/` 下）；这 55 份已随本批进默认面。本包另会经安装脚本写进目标项目的 `.ps1`／`.json` 面不在这 55 内，
  **仍未接任何门**——它要靠运行安装脚本才成型，不在活树里，故此处只报可复算的那一半；owner 2026-10-02 第 ③ 项裁的是「证据文／docs 面不进常驻门禁」，不含这一族，别把它当成已拍板。
  读数与另两族的收益排序见 evidence/20261002-runtime-registry-mirror.md §7。
  另**如实登记两处不修的下游面**：该账本在 fs-agent 的 `pre-commit` 10 条检查里**没有一条是它的校验器**（改坏与回退都不会红）；
  其 `EXP-257` 的确认哈希换成 canonical 口径后**不再绑定用户那句原话**，证明力降级，下一次在它仓里提交时必须写明这次重推导（详见 §10-7 第 4 条）
  ——**这半条已于 2026-10-02 由下游自己满足并销账**：`85a820bf` 正文写了「确认哈希按新格式重算、命中计数清零重计」，见 §10-11 第 9 条；
  哈希不再绑定原话这件事本身**仍是不可逆的降级，继续如实挂着**。
- 下游存量普查＋两个分发面缺口（**两个缺口均已 2026-10-02 同日拍板并落地**，读数见证据文 §10-5／§10-6；下面保留的是当时的普查数与判据演化，逐条状态见本节末）：按 `.vibe-runtime.json`
  在 `E:`／`G:`／`F:` 三盘做**深度 ≤3 的有界普查**（不是全盘穷举）共命中 4 个受管根，除 fs-agent 已刷到 25 外：
  `F:\skiils\sess-find` 停在 **23** 且那句谎报**仍在**（`AGENTS.md:88`，`check-ui-reuse` 两份各 1 次），
  `G:\历史项目\deyy` 停在 **21** 同样谎报仍在（`AGENTS.md:87`，2026-09-04 后无提交），`G:\历史项目\ddzj` 停在 **3**
  （早于此条款，两个字面均 0 次，不涉谎报）。建议：`sess-find` 在活跃使用，按同一收口刷到 25；两个「历史项目」是归档面，
  刷新＝给归档交付写新时间戳而收益为零，倾向不动。
  **【L139-143 是 2026-10-01 的普查读数，2026-10-02 已过期，现态以这条为准】**：两个活跃根均已随本批实刷到 **27**
  （`E:\fs-agent` 与 `F:\skiils\sess-find`；复算命令 `node tools/init-target-runtime.mjs <目标根> --skills-root F:\skiils\vibe-coding-skills --check`，
  两仓各三项 `[PASS] none`，`.vibe-runtime.json` 的 `runtimeBlocks.AGENTS.md.version` 都是 `27`、checksum 同为 `3480e4e4c803…`），
  两个「历史项目」归档面按 owner 既有裁定仍未动。缺口一（没有下游清单、没有任何门看分发状态）**在这条回填的时点仍未修**：
  上面的现态是本轮人工复算出来的，不是门禁读出来的——「谁停在哪个版本」这件事当时不在任何关卡视野内。
  **本段作废的正是这半句**：同日下游登记批把它接成了门，见本节末「缺口一」条与 evidence/20261002-template-face-and-downstream-registry.md。
  **【2026-10-02 同日再普查，把上面这条的深度口径换掉，并把命令写死】**（路 B 复核第 7 条：本段早先那版没留命令，
  「7 个受管根」在另一种读法下是 14 个，43% 也跟着变，属「同一段口径有两种都自洽的读法」的老病，此处按老规矩两数都给）：
  普查命令＝`find /e /f /g -maxdepth 6 -type f \( -name AGENTS.md -o -name CLAUDE.md \)`（Git Bash，深度按 `find` 自己的计数、挂载点算第 0 层）
  ＋逐个 grep 受管块起始标记。实测 146 个入口文件命中、其中 **28 个文件＝14 个受管根**带标记：
  `E:\fs-agent`（27，深度 2）、`E:\fs-agent-worktrees\**` **7 个分身**（深度 3，5 份 23＋2 份 25）、
  `F:\skiils\sess-find`（27）、`G:\历史项目\ddzj`（3）、`G:\历史项目\deyy`（21）各深度 3，
  `G:\历史项目\vibe\examples\golden-path\**` 3 份（21，深度 6）。
  两种读法：**prune 掉 worktrees 分身是 7 个根**（上一版本段说的就是这个），**不 prune 是 14 个**。
  于是「上一轮深度 ≤3／≤4 漏 3／7＝43%」只在 prune 口径下成立；按真分母 14，深度 ≤3 漏的是 golden-path 那 3 个＝**21%**，
  而 worktrees 那 7 个一直都在深度 3、任何一轮都没漏过。停在 27 的是 fs-agent 与 sess-find 两个，
  停在 21 的是 deyy 加那 3 个 golden-path 夹具，停在 3 的是 ddzj。
  deyy 的 v21 块第 87 行仍锁着 `check-ui-reuse` 那句谎报（块 checksum 自洽，手改不掉，只能刷新）。
  登记表本身读不出「是哪个 skills 副本刷的」（只有 `generatedBy`／`source` 两个常量字段，无绝对路径／无 commit／无生成器版本），
  且 `updatedAt` 在内容未变时原样保留、可被无损手改——**它是声明值，不能当真源**。逐条读数与复算命令见
  evidence/20261002-runtime-registry-mirror.md §7。
  缺口一：**本包没有「下游清单」，也没有任何门检查哪些根停在哪个版本**——上表只能靠人工磁盘普查得到，
  普查面又受深度与目录命名限制；「向全下游复制承诺」的受管块，其分发状态本身不在任何门禁视野内。
  原写的可选收口「加 `provenance/DOWNSTREAMS.json`＋一步门禁」**已于同日下游登记批落地**（owner 拍板「建，按路径登记」）：
  登记 4 根／8 份入口的块版本与 checksum，门禁 `scripts/check-downstream-registry.mjs` 分两档（结构档进常驻步 5l／5m，
  盘上档挂 `-IncludeDownstreamDisk`，因 CI 是 ubuntu 没有这几个盘根）。原候选里那条「**最近实跑时间**」**没有做**，
  也不是漏了：实跑时间是本包生成器自己写下的声明值（上面两条刚论证过 `updatedAt` 可被无损手改），把它登记进门禁
  等于把「谁说的」冒充成「门查过」；本门只登记盘上标记行读得出的 version 与 checksum。
  落地之后仍留着两条代价：新下游不会被门自动发现（只能重跑 `census.command` 那条人工普查）、按绝对路径登记
  意味着换机器或挪项目必须先改登记。逐条见 evidence/20261002-template-face-and-downstream-registry.md §9。
  本批普查给这条补了**第三条反例**（前两条：golden-path 的登记表被 git 跟踪、扫描深度决定漏多少）：
  14 个受管根里有 **7 个是 `E:\fs-agent-worktrees\**` 的 git worktree 分身**——同一份工作内容的副本，
  按路径登记会把它们当成 7 个独立下游（版本还各不相同：5 份 23＋2 份 25），把它们排除在外又要写清「排除规则」这条新口径；
  所以「按路径登记」还是「按路径＋是否分身／是否夹具」登记，是这条候选的前置问题，不是实现细节。
  缺口二：**fs-agent 里还有第二个块写入者**——`.vibe-coding-skills\experience-tools\init-target-runtime.mjs:53`
  仍是 `"23"`，且它是真文件副本（`realpath` 自证非软链非 junction）、自带两处该项目自己的 swept 契约补丁，
  其 `README.md` 明写同步义务归该项目。后果：谁跑那份副本的 `--write`，两份门面就**降级回 v23 的谎报**，
  而 `--check` 只会把它显示成一条普通的 `version 25 -> 23` pending，与正常升级完全同形。
  本包侧可收口的通用防线是给 `planFile` 加**降级硬拦**（块版本高于常量时判 `conflict` 而非 `pending update`），
  但那是动下发件核心判定＋要补契约测试的新授权面，登记待拍——**2026-10-02 owner 令第 ② 项已实施**：方向判据落进 `planFile`、接线为默认档步骤 5k，那份陈旧副本再跑 `--write` 给出的是 conflict 而非 pending（实测见 evidence/20261002-managed-block-self-scan-gate.md §4）；副本本体仍归该项目维护，本包不代改他人仓内文件。
- 复核加固与「查实不修」登记（C 批末轮）：新步 `1c-4` 自己有两个**空判即绿**的洞，本批已接线并实测——
  ① 重复登记**只收集不上报**（`$duplicates` 累加却不进判据，门对它宣称防的事是盲的）；接线后**当场**抓出两条
  既有重复登记（`skills/product/design-maker/SKILL.md`／`skills/ui/polish/SKILL.md` 各被两个 patch id 逐字重复记账），
  删掉消费者实际不生效的较早一条，`runtime-import` 文件条目 76→**74**、全仓 84→**82**，行为零变化；
  ② 登记文件缺失或命名空间扫到 0 条目时**返回通过**——现两处一律判红并新增 `scanned` 计数。
  脚手架 19 个条件执行位补 `try/catch` **透传子进程退出码**（实跑四路径 0/0/3/1，原写法在「在件 exit 3」处给 1，
  且父进程多吐一坨 V8 包装栈）。另有 5 条**真实但不在授权面内**的洞只登记不修，逐条含复现口径见
  `evidence/20261001-skill-body-dead-command-cleanup.md` §9-复核查实但本批不修：R4 目录形态判据会误判**目标项目自己的**
  `skills/` 路径（现靠「只扫本包正文」间接躲过）；受管块那句让下游去对的 `audit-rules.md` 实测**没有「导航」与「列表行」
  两类规则**（grep 零命中；v24 与 v25 同病，v25 只去掉了脚本名，没动这两类）；`.template` 整体不在棘轮扫描面内（本批 ② 的缺陷形态重犯零可见性）；
  `check:health`／`build` 在零工具时全 `[skip]` 仍 exit 0（绿而什么都没验，是②修法的自带代价）；
  `secret-scan.mjs` 把不存在的根当参数时**不报错反而就地建目录写空基线**（本批误跑出 `--help/tools/guardrails/`
  一棵树，已删、未入库；修它＝动唯一隐私防线，只登记）。
- 新查实（**未修，待 owner 单独拍板**）：**受管块生成器与快照原文的分叉没有来源级对账**。同一个文件
  `skills/event/experience-elevator/tools/init-target-runtime.mjs`（870 行）相对快照原文
  `sources/vibe-coding-skills/tools/init-target-runtime.mjs`（827 行）已分叉 **63 行**，而：
  ① 步 `1c`「导入副本与快照一致性」遍历的是 `provenance/VIBE-IMPORTS.json` 的 **318** 个条目
  （38 个 import，其中 `.mjs` 只有 **3** 个），对该文件**零命中**；② `LOCAL-PATCHES.json` 两套命名空间都装不下它
  ——快照命名空间的对象是 `sources/**` 树内文件（现有一条 `tools/init-target-runtime.mjs` 登记的
  `patchedSha256 = 6536deae…` 实测等于**快照里那份**的哈希，与活树副本无关），而 `runtime-import` 命名空间
  只认 VIBE-IMPORTS 里出现的偏差，登记了却没被消费会当场判「本地补丁登记未对应任何…」红
  （`scripts/verify.ps1:322-328`）。后果：那 63 行分叉**没有任何门解释它为什么可以不同**，
  唯一记录是 `RUNTIME-NOTES.md` 里一句「含两处部署 delta」。
  **本条原先的定性写重了，此处订正**：原文写「生成器本体不在任何登记与比对面内」「三次契约级改动都没有机器凭据」——
  不实。它的 sha256 由 `provenance/CANONICAL-CATALOG.json` 的 `bundle.files` 逐文件钉住，步 `1b` 覆盖全部 accepted 记录的 bundle 文件；
  2026-10-02 改 `:53`／`:278` 后步 1b 当场判 `skills/event/experience-elevator/tools/init-target-runtime.mjs
  (sha 与登记不一致)` 红、逼出 catalog 再生，就是它**在**比对面内的实证（读数见证据文 §10-3）。
  缺的不是「改动有没有门管」，而是「改动与快照原文的分叉有没有来源账」。
  两条修法（(A) 给 VIBE-IMPORTS 如实追加「2026-09-23 bundle 工具随迁」记录；(B) 另起一层「活树可执行文件 ↔
  快照原文」按基名对账门）都等于新增一套映射，本批不擅自加门，理由与复现口径见同一证据文 §9 末条。
