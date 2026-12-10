# 20261210-ai-governance-benchmark-and-audit · AI 工程化治理技能市面对标与本仓审计报告

**日期**：2026-12-10
**审计基线**：本地 HEAD `7951af2`（`main...origin/main [ahead 2]`；`origin/main` = `bf10764`）
**方法**：8 路并行子 Agent（5 路外部一手调研 + 5 路内部只读审计，其中 2 路因并发上限分两批派出）+ 主 Agent 独立实测复核
**性质**：本报告是**审计与建议**，不是代码改动授权。文中所有「应」均为建议，落地需 owner 按 `provenance/OWNER-LEDGER.json` 的写入权限拍板。

> **并发声明**：审计期间工作树被另一进程并发写入（`docs/20261210-external-audit-claim-ledger.md`、`docs/20261210-simplification-plan.md`、`adapters/omp/**`、`governance/sliver-core/.pytest_cache/**`）。凡「工作树」读数均为快照时刻值。

---

## 0. 结论摘要

**一句话**：本仓库的治理**设计**处在同规模仓库的头部，但治理**执行**在四层上漏气——**入口、门禁接线、预算、证据新鲜度**。市面对标显示，它领先的地方（来源内联 + 逐文件哈希自证、许可证逐族隔离、确定性路由投影）恰恰是行业公认的难点；它落后的地方（把强制留给提示词、没有技能行为评测、上下文预算不设上限）恰恰是行业已经收敛出标准答案的地方。

### 0.1 市面 12 条共性治理原语（按覆盖面排序）

| # | 原语 | 覆盖 | 本仓状态 |
|---|---|---|---|
| 1 | 分阶段产物链 + 固定文件名契约 | 7/7 | ✅ 有（route→owner→evidence） |
| 2 | 结构化需求语法（EARS / SHALL-MUST / Given-When-Then） | 5/7 | ⚠️ 部分 |
| 3 | 上下文预算 + 渐进披露 | 5/7 | ❌ **只有 1 条路由有预算** |
| 4 | 分层覆盖 + 就近优先 | 4/7 | ✅ 有 |
| 5 | 显式「未决项」槽位 | 4/7 | ⚠️ 有但不可机器统计（3 种拼法） |
| 6 | 人工审批门 | 4/7 | ✅ 有（授权卡） |
| 7 | 机器可读状态文件 | 4/7 | ⚠️ 本仓有 schema 但**任务包 0 个带终态** |
| 8 | 可追溯性矩阵 | 4/7 | ✅ 有（catalog + bundle sha） |
| 9 | 增量 delta 表达变更 | 3/7 | ✅ 有（LOCAL-PATCHES） |
| 10 | 归档 / 冻结 | 3/7 | ✅ 有 |
| 11 | 可组合扩展原语 | 4/7 | ⚠️ 弱（宿主耦合） |
| 12 | 自托管（用自己的方法论治理自己） | 4/7 | ❌ **有法条未执行**（见 §3.3） |

### 0.2 行业已收敛的两条硬判据

1. **「写进提示词的规则是请求，不是保证」**（Claude Code 官方：*a request, not a guarantee*）。确定性规则必须落到 hook / deny rule / CI 门；非确定性偏好才留给提示词。**本仓把唯一入口、路由、深度、验收全部放在提示词层。**
2. **「门禁必须区分三态：通过 / 失败 / 没跑起来」**，且 `did-not-run` 必须当 `fail`。业界血的教训：trufflehog 的 `--fail` 单独用会让「读不到 commit」的扫描 exit 0 看着像干净；Gemini CLI 的 hook stdout 被污染会默认落 `Allow`；CodeRabbit 的 `Skipped`/`Rate limited` 在 required check 下**算通过**。

### 0.3 本仓实测的 7 个 P0

| # | 事实 | 证据 |
|---|---|---|
| **P0-1** | **本地提交关卡整体空转**。`core.hooksPath` = `F:\skiils\vibe-coding-skills\.git\hooks`（绝对路径），该目录**生效钩子 0 个**（只有 `.sample`）；`verify.ps1` 里 `hooksPath` **0 命中**。同一故障 2026-09-25 修过一次，复发 | 主 Agent 实测 + `scripts/githooks/pre-commit:4` + `evidence/20260925-gate-hardening.md` |
| **P0-2** | **本地 HEAD 本身就是红的**：`verify.ps1` → **28/32**（4 条失败全部级联自 P0-3；本报告落盘前的首次实测为 27/32，多的那条是并发会话新增文档触发 `CAL-002` 用词禁令，该文件随后被其作者修正），且 `7951af2` 未推送，**从未见过 CI** | 主 Agent 实测（两次） |
| **P0-3** | **来源快照唯一真源被自己破了**：`sources/vibe-coding-skills` 登记 553 文件 / `sha256:73462289…`，实测 **546 / `sha256:7e96f684…`**；`7951af2` 对该树做了 **29 改 + 7 删**，而 `AGENTS.md:14-17` 写着"只读、永不删改" | 仓库自带模块实跑 `ok=False` + `git show --name-status 7951af2` |
| **P0-4** | **加载预算只覆盖 22 条路由中的 1 条**；**11 条路由的 base 加载已超 67,000 上限**，最重的 `发布准备` 达 **120,857 bytes（1.80×）** | `evaluate_execution_backbone.py` 实测逐路由求和 |
| **P0-5** | **D0 预算余量只剩 161 bytes（0.24%）**，且唯一一次真实超标的解法是**把上限从 74,000 改成 75,000**（已登记 `LOCAL-PATCHES.json:491-496`），而 `CHANGELOG.md:50` 未同步 → 按控制面公开文档口径**当前已超标 49 bytes** | 实测 + `provenance/LOCAL-PATCHES.json` |
| **P0-6** | **51 个子技能在宿主里根本不是「技能」**：宿主只发现技能根的直接子项（≤2 段），而 `skills/<group>/<id>/SKILL.md` 是 **4 段**。它们实际是控制面按路径读的文件资产 | DSH 源码 `dsh-skill-filesystem` + 本机 junction 实测 |
| **P0-7** | **跨宿主可触发面相差 38 个技能**：38 个技能同时 `disable-model-invocation: true` + `user-invocable: false`（Claude 侧对人对模型都不可见），而 `HOST-DISCOVERY-EVIDENCE.json` 的 `counts.modelVisible = 51`（Codex 侧全部可见）。**无任何对账门** | 实测计数 + `provenance/HOST-DISCOVERY-EVIDENCE.json` |

---

## 1. 调研方法与证据分级

### 1.1 外部（5 路，一手来源直取）

工具限制：本会话 `web_search` 因凭据失效返回 401，全程不可用；所有外部证据由 `web_fetch` / `curl` / GitHub API / codeload tarball **直取一手来源**。

| 路径 | 覆盖对象 |
|---|---|
| Agent Skills 生态 | Anthropic 规范（已迁至 `agentskills.io`）、`anthropics/skills`、`obra/superpowers`、`wshobson/agents`、`awesome-copilot`、46 个客户端宿主 |
| 规格驱动开发 | Spec Kit、AWS Kiro、OpenSpec、BMAD-METHOD v7、Tessl、cc-sdd、SPARC、ruflo、SuperClaude、agent-os、AGENTS.md |
| 护栏与门禁 | Claude Code hooks、Gemini CLI hooks、Codex、pre-commit、gitleaks、trufflehog、Semgrep、CodeQL、Danger、CodeRabbit、SLSA、Sigstore、in-toto、SPDX、CycloneDX、OPA/Conftest、promptfoo、LangSmith |
| 上下文与记忆 | Anthropic context engineering、Chroma *Context Rot*、Lost-in-the-Middle、NoLiMa、Claude Code memory/rules/subagents、ADR、Cline、Letta、Graphiti、AgentPoison |
| 安全与合规 | OWASP LLM Top 10 2025、OWASP **Agentic Skills Top 10 (AST10)**、MCP 安全最佳实践、NVIDIA SkillSpector、Snyk ToxicSkills、Check Point CVE-2025-59536、arXiv:2602.06547、EU AI Act、中国《生成式人工智能服务管理暂行办法》《标识办法》、NIST AI RMF |

**证据分级**：一手（规范/官方文档/官方仓库原文）> 二手（社区聚合）> 未获取（明确标注，不补全）。多路报告均列出「未获取清单」。

### 1.2 内部（5 路只读审计 + 主 Agent 复核）

| 路径 | 范围 |
|---|---|
| 控制面 | `governance/sliver-core/`（SKILL.md + 44 references + 50 个 Python 脚本） |
| 技能语料 | `skills/` 51 个 SKILL.md **逐篇读全文** + 342 个附属文件 |
| 门禁链 | `verify.ps1`、pre-commit、CI、10 套测试、5 个 `check-*.mjs`、provenance 完整性 |
| 真源文档 | `provenance/` 16 文件、`docs/`、`AGENTS.md`、`tasks/`、`evidence/`、许可与隐私 |
| 宿主适配 | 四路投影、受管块、hook 两套体系、安装接线、下游登记、三类用户视角 |

全部只读；审计前后 `git status --porcelain` 逐行一致（除并发进程自己的写入）。

---

## 2. 市面对标：共性治理原语（逐条附一手证据）

### 2.1 单一真源 + 生成投影不得手改

- **规范级**：Agent Skills 规范要求 `name` **必须等于父目录名**；`wshobson/agents` 明确「贡献者只写一次 Markdown，适配器生成各宿主格式」，**CI 为每个宿主重新生成产物、验证它们**。
- **工程形态**：terraform-docs 的 `mode: inject` + `<!-- BEGIN_TF_DOCS -->` 哨兵标记，在 pre-commit 与 GitHub Action 重新生成。
- **本仓**：✅ 领先。`SKILL-CLASSIFICATION.json` 唯一写入点 + `CANONICAL-CATALOG.json` 重生成语义比对（`verify.ps1:164-183`）+ 44 个 references **零孤儿** + **零已提交投影 JSON**（杜绝「生成物被手改」这一类腐化）。这比市面主流更严格。

### 2.2 上下文预算与渐进披露

- **一手数字**（行业标准）：常驻 catalog **~50–100 token/技能**；`SKILL.md` 正文 **< 5,000 token / < 500 行**；`CLAUDE.md` 目标 **< 200 行**；Claude Code 对 skill description 截断于 **1,536 字符**；`MEMORY.md` 启动加载**前 200 行或 25 KB**；subagent 描述合计 **> 15,000 token 告警**。
- **为什么**：Anthropic 官方「find the **smallest possible** set of high-signal tokens」；Chroma *Context Rot* 实测 18 个模型**随输入长度一致退化且非均匀**，且 **haystack 保持逻辑连贯时表现更差**；NoLiMa（ICML 2025）显示 13 个声称 ≥128K 的模型**在 32K 处 11 个掉到短上下文基线的 50% 以下**。
- **机制**：Claude Code 的 `paths:` 限定 rules、Kiro steering 的四级 `inclusion`（`always`/`fileMatch`/`manual`/`auto`）、Cline 条件规则（动机原话：「the difference between handing someone an entire policy manual versus **the one page they need right now**」）。
- **本仓**：❌ **落后**。见 §4.3。

### 2.3 机器强制 vs 礼貌约定（本报告的判据轴）

**已被证明可机器化的**：结构校验（OpenSpec 真解析 Markdown，`####` 恰好 4 个 `#`、描述 ≤500 字、零 delta 拒绝）、确定性可追溯审计（BMAD `tickets.py trace`）、状态迁移单一写入点（BMAD：「No skill moves a ticket past `built`」）、相位状态机 + Ed25519 签名证据（SPARC：「enforced by code, not suggested by a prompt」）、人批准即机器状态（cc-sdd `spec.json` 的 `approvals.*.approved` 布尔字段）、事件钩子阻断工具执行（Kiro `PreToolUse`）、LLM-as-judge 不变量 + CI 阻断（Tessl：`warn` 建议 / `error` 阻断）。

**仍是礼貌约定的**：Spec Kit 的 `constitution`（「binding gates」措辞 + 待填文本）、其 checklist 门、其 converge 的 append-only；Kiro 的 steering 全文；OpenSpec 的 verify（官方两次自认 *advisory*、「does not block archiving」）；BMAD 的 `spec_lint.py` **默认 exit 0**（`--fail-on-findings` 才变硬门）。

**横向判据**：**检查对象是文本结构的 → 已被机器化；检查对象是语义的 → 一律停留在模型裁决。** 本仓的问题正是把大量**结构性问题**（入口唯一性、取舍、深度）也留在了语义层。

### 2.4 技能/prompt 资产自身的评测（本仓完全空白的一项）

- **官方方法论**（agentskills.io `evaluating-skills`）：必须做 **with_skill vs without_skill 基线对比**；PASS **必须附具体证据**（「Don't give the benefit of the doubt… **the label is there but the substance isn't**」）；两个配置下**恒过的断言应删除**（「They **inflate the with-skill pass rate** without reflecting actual skill value」）；产出 `evals.json` → `grading.json` → `benchmark.json`（含 **delta** 与 stddev）。
- **可跑的工具链**：promptfoo 的 `Test Agent Skills` 指南给出「只换 `SKILL.md`、冻结模型/fixture/权限」的对比法，断言分层 `skill-used`（确定性）→ 结果 recall（阈值）→ `cost`/`latency` → `max-score` 加权；并强调**成对设计宽任务/窄任务用例**以测「越权/不守范围」。
- **description 触发优化**：约 20 条 query（8–10 应触发 + 8–10 不应触发），**最有价值的是 near-miss 负例**；模型非确定 → 每条跑 3 次算 trigger rate；**train 60% / validation 40% 固定切分**，且「keep validation set results out of the process」；最终选 **validation pass rate 最高**的那版，不一定是最后一版。
- **本仓**：❌ **零覆盖**。唯一的「评测」是控制面体积预算，其输出自述 *prompts and live model behavior not evaluated*。更可惜的是：`governance/sliver-core/scripts/` 下**已存在约 50 万字节的评测器**（`evaluate_selector_pressure.py`、`evaluate_ui_design_live_behavior.py`、`evaluate_studio_live_behavior.py`、`evaluate_task_decision_live_behavior.py`、`evaluate_governance_mutations.py`），配套 `tests/selector-pressure-cases.json`、`route-eval-cases.json`、`task-decision-cases.json` 等语料，**但只有 `evaluate_execution_backbone.py` 一个被接进 `verify.ps1`**；仓库自己的 `evidence/20260928-loading-budget-and-eol-root-cause.md:92` 已如实登记这一缺口并说明「本批未扩」。

### 2.5 安全与来源（本仓领先的两项）

- **OWASP AST05「Pin or Inline」**：「**there is no field to pin a document's hash, no lockfile for prose**」——文本型外部依赖在传统供应链控制下完全失效。缓解 1：review 时记录内容哈希、每次加载重验、**拒绝未固定或已漂移的内容**；缓解 2：**把外部文档快照内联进签名包**（prefer inlining over fetching）。
  → **本仓正是缓解 2 的实现**：`sources/` 快照内联 + 逐文件 sha256 + 聚合树摘要自证。**这是领先于市面主流的实践**（agent skills 生态普遍只做结构校验）。代价与边界见 §4.6。
- **许可证隔离**：CC 官方 FAQ 明确「**our licenses are currently not compatible with the major software licenses**」；Apache-2.0 §4.3/§4.4 要求逐作品保留归属声明、并传播原作品自带的 NOTICE。正确形态是**三层结构**（根许可 + 逐作品许可标注 + 独立 NOTICE 归集），而**不是**统一根许可。
  → **本仓的 `LICENSE-MAP.json` + `vibePerSkill.families[].runtimeEligible` 逐族准入 + `validate-release-notices.ps1` 的 fail-closed 门禁，与这条正解同构**，且比 OWASP 的样本（`secure-agent-playbook`：CC-BY-4.0 + `THIRD_PARTY_NOTICES.md`）更机制化。唯一缺口见 §4.6-R3。
- **密钥治理的置信度分档**：GitHub push protection 只对**受支持的**密钥类型拒收 push，ruleset 的密钥合并门**明确排除 AI-detected secrets**。本仓「高置信类目命中即硬阻断、不进 baseline」与之同构。
  → **但有一处实现缝隙**（§4.4-D2）：全仓档会把高置信命中**吸收进基线**，之后同一密钥再提交即放行。

### 2.6 门禁的部署与可信度（市面最惨痛的一课）

- Claude Code 官方：**「On most events, when a hook fails or times out, Claude Code still carries out the action」**；唯一连 `--dangerously-skip-permissions` 都绕不过的是 `PreToolUse` + `permissionDecision: "deny"`。
- CodeRabbit 官方逐条列出「即便如此仍能绕过」：**同仓库分支的 PR 可以在自己的 `.coderabbit.yaml` 里改这些设置**；解法是 global overrides / managed settings。
- 元规则：**门禁的开关必须放在被门禁的对象改不到的层。**
- → **本仓的对应事实**：`.gitignore:22-24` 主动忽略 `.claude/settings.json` 与 `.zcode/config.json`（**接线不入库**），`core.hooksPath` 是每机手工配置。结果是「唯一的本地提交关卡在一台机器上整体消失」可以**静默发生且门禁永远绿**。

---

## 3. 本仓对标总评

### 3.1 领先项（应保留、不要动）

| 项 | 证据 |
|---|---|
| 来源内联 + 两级哈希自证 | `PROVENANCE-INTEGRITY.json`、`verify.ps1:619-637`；第三方独立复算 2/3 棵树逐字吻合 |
| 许可证逐族隔离 + fail-closed 发布门 | `LICENSE-MAP.json`、`validate-release-notices.ps1:98-122` |
| 确定性路由投影（不再是纯 markdown） | `runtime_decision_contract.py route-catalog` 实测可跑，输出带 `routes-index.md` 的 sha256 |
| 「防空判即绿」写法 | `check-runtime-block-refs.mjs:85-166` 三道非空自证；`check-downstream-registry.mjs:173-174` 空数组判红 |
| 文档数字反算 | `verify.ps1:1035-1090`，41 条锚点 / 68 个数字位，**锚点未命中本身也判红** |
| 反回归语料机器化 | `execution-backbone-cases.json` 的 `forbidden_terms` / `forbidden_patterns` |
| 审计与修复授权彻底分离 | `audit-artifact.md:10-13,117-128`；真源写回需持授权卡（`truth-capture.md:136-156`） |
| 凡自称数字一律进对账 | owner 2026-10-01 第 ④ 项；covered 到 `docs/HANDOFF-NEXT.md` 的 34 个量 |

### 3.2 持平项

- 分层覆盖、人工审批门、归档冻结、增量 delta 表达、可追溯性 — 均已具备。
- 结构化需求语法与「未决项」槽位 — 有等价物（`truth-capture` 的 Authorization Card、`routes-intake`）但口径不如 EARS / `[NEEDS CLARIFICATION]` 那样可机器校验。

### 3.3 落后项

| 项 | 市面标准 | 本仓实测 |
|---|---|---|
| **上下文预算** | 每条 skill `SKILL.md` < 5,000 token | **只有 1/22 条路由有预算**；D0 余量 161 B；11 条路由 base 超 1.2–1.8× |
| **技能行为评测** | `evals.json` + 基线对比 + CI 阈值门 | **零覆盖**；但有 ~500 KB 评测器未接线 |
| **强制面** | 落 hook / CI / managed settings | 入口、路由、深度、验收全部在**提示词**层 |
| **跨宿主一致性** | 同一技能在各宿主行为一致或显式声明差异 | **Claude 侧可见 13 个 / Codex 侧可见 51 个**，无对账门 |
| **门禁三段态** | `did-not-run` 当 `fail` | 多处 opt-in 门默认不跑（宿主证据、下游盘上对账），且**过期无信号** |
| **自托管** | OpenSpec「built with OpenSpec」、Spec Kit 自带 constitution | **本仓有法条未执行**（下一节） |

### 3.4 自托管缺口：仓库自己立过减法法条

`evidence/20260918-anti-bloat-minimal.md` §4「终局条款」原文：

> - **加规则准入**：新反膨胀规则必须出示「现有规则拦不住的具体逃逸路径 + 最近 3 个 Phase 实测数据」，且**零净增（加一条删一条）**；
> - **减法机制**：新字段连续 **3 个项目**未影响任何计划决策即退役；同一门禁连续 **2 次误拦降级为提醒**，不在其上叠层。

实测该法条之后 `scripts/verify.ps1` 的规模变化：

| 时点 | 行数 | `Add-Result` 调用点 |
|---|---|---|
| `c4fe1b2`（2026-09-19，法条次日） | 661 | 48 |
| 当前工作树 | **1,228（+86%）** | **85（+77%）** |

即：**「零净增」没有对执行者自己生效。** 这不是孤例——`evidence/20261018-gate-escalation-principles.md`（未跟踪）与并发会话的 `docs/20261210-simplification-plan.md` 都在讨论同一件事，说明这是被反复识别但未被机制化的债务。

---

## 4. 本仓审计：分面实测事实

### 4.1 入口与可达性

- **根 `SKILL.md:16` 的「启动动作第 1 步」是纯提示词**，零强制。全仓能「拦」的事件被显式关掉：`adapters/vibe-hooks/contract.json:67-78`（`PreToolUse`/`PostToolUse` disabled），理由写在 `packaging/runtime-projection.json:148`。
- **双入口成立且已被仓库自己记录**：`provenance/HOST-DISCOVERY-EVIDENCE.json` 中控制面记录 `visibleAs: [{ entryName: "sliver-vibe-coding", path: "vibe-coding-skills/governance/sliver-core/SKILL.md", via: "unified-bundle" }]`、`modelVisibleInCodex: true`。而 `verify.ps1:900-909` 的「影子入口」检查**只针对非 admitted 记录**，控制面是 admitted → 永远不红。
- **51 个子技能不可达**（P0-6）。宿主只扫技能根的直接子项。本机实测：`~/.claude/skills/vibe-coding-skills` 与 `~/.agents/skills/vibe-coding-skills` 都是**回指仓库根**的 junction，`~/.codex/skills` 是实体目录。即**宿主读的是未提交工作树，不是任何投影产物**。
- **影子面**：`sources/**/SKILL.md` 实测 **127 个**（含 `_quarantine` 46 个）。Codex 侧曾有 127 条 disable 配置，当前 `config.toml` 里该 managed 块已不存在 → 若宿主递归发现，影子面回归。

### 4.2 接线（最容易静默失效的一层）

| 一次性步骤 | 漏了会怎样 | 门禁能不能发现 |
|---|---|---|
| `git config core.hooksPath scripts/githooks` | 本地提交关卡整体空转（三项目标全绿照过） | ❌ `verify.ps1` 零命中 `hooksPath` |
| 手工挂 `.claude/settings.json` / `.zcode/config.json` | 宿主 PreToolUse 守卫不存在 | ❌ 两文件被 `.gitignore:22-24` 忽略，fresh clone 必无 |
| `scripts/install-vibe-hooks.ps1` | 纠错信号采集 + Stop 硬门不存在 | ❌ 脚本设计上**拒绝装进本仓** |
| `verify.ps1 -IncludeHostEvidence` | 宿主证据不校验 | ❌ 默认档与 CI 都不传该开关 |

**后果的现场证据**：`7951af2` 改了 3 个技能文件 + 删改 36 个快照文件，本地三项 pre-commit 检查（若接线）都不覆盖这些面——**它一路绿灯落地，至今未被推送，从未见过 CI**。

### 4.3 上下文税（最贵的一项）

**每次会话的固定启动税**（实测）：

| 项 | bytes |
|---|---|
| 控制面 `SKILL.md` | 19,782 |
| `references/runtime-adapter.md` | 3,681 |
| route-catalog JSON | 4,735 |
| lens-catalog JSON | 1,619 |
| **固定税小计** | **29,817** |

**`开发执行` D0（最轻路径）实测 66,839 bytes，上限 67,000，余量 161 bytes（0.24%）**；再加仓库根入口 `SKILL.md` 4,337 bytes → **首次回答前的最小加载量 71,176 bytes**（≈ 1.5–2 万 token，视 CJK/拉丁比例）。

**逐路由 base 加载实测（不含任何条件 owner）**：

| 路由 | base + projection | 相对 67,000 |
|---|---|---|
| `发布准备` | **120,857** | 1.80× |
| `安全审计` | **116,296** | 1.74× |
| `验收` | **110,936** | 1.66× |
| `报错救援` | 99,660 | 1.49× |
| `上下文交接` | 99,027 | 1.48× |
| `代码审计` | 88,209 | 1.32× |
| …（共 **11/22** 条超限） | | |
| `开发执行` | 65,750 | ✅（唯一有预算的路由） |
| `数据库设计` | 34,568 | ✅ |

**加载体积预算只声明的 3 条**（`tests/execution-backbone-cases.json:24-110`）：`开发执行` D0 67,000 / bounded D1 75,000 / `项目体检` bounded 65,000。**其余 20 条路由零预算、零报警。**

**上限被上调而非收敛**：`provenance/LOCAL-PATCHES.json:491-496` 登记 `sliver-execution-loading-budget-raise`：`bounded_d1_max_bytes` **74,000 → 75,000**（理由：「有界 D1=74049 仍超 74000 达 49 字节，故 75000 必须保留」）。`verify.ps1:566` 自述 D0 曾有「借道上调」但已撤销回 67,000。**该次上调未同步 `CHANGELOG.md:50`**（仍写 74,000／当前 73,695），按控制面公开文档口径**当前已超标 49 bytes**。

**单元格复杂度**：`routes-index.md:26`（`开发执行` 的 Load 单元格）**1,507 字符 / 19 个 reference / 5 个 `Add` 从句 / 7 个 `when`**。同一 reference 在单元格内**出现两次且条件不同**——`testing-execution-gates.md` 先写「when its test classification is `T2`-`T4`」，后写「for `T2`-`T4`, `D2`/`D3`, a protected boundary, or release-scope evidence」（严格超集）。只读第一处的 agent 会在 `D2`/`D3`、保护边界、发布范围下**漏载严格 TDD 执行门与完成证据 owner**。

### 4.4 门禁链实况

**`verify.ps1` 默认 32 步**（自计，`verify.ps1:1165` 由 `$results.Count` 现算）**，本报告落盘后实测 28/32 通过**：

```
[FAIL] catalog 与 SKILL-CLASSIFICATION.json 同步
       → skills/product/doc-sync-guardian/SKILL.md 登记 sha ≠ 实际
[FAIL] runtime include 内容完整性
       → dev-builder/references/{development-rules,workflow-continuous-development}.md + doc-sync-guardian/SKILL.md
[FAIL] 来源快照完整性
       → vibe-coding-skills: 文件数 记录=553 实际=546；树摘要 记录=sha256:73462289… 实际=sha256:7e96f684…
       → sliver-core:        文件数 记录=220 实际=225；树摘要 记录=sha256:f8f7a817… 实际=sha256:650769c0…
[FAIL] 文档数字与实测一致  ← 上一条的级联
[PASS] 文档步数与实际步数一致 — default = 32 steps
```

经 `git cat-file blob HEAD:<path> | sha256` 与工作树比对**两处字节全等** → 前两项**不是本地改动造成的，是 HEAD 自己就红**。

**两条红的成因不同，这个区别很重要**：

- `vibe-coding-skills` 的红是 **`7951af2` 造成的**（见下）。
- `sliver-core` 的红是**审计期间产生的**：一个并发会话在该树内跑了一次 pytest，落盘 `.pytest_cache/` 5 个文件 → `220 → 225`。而 **`git status` 完全看不见**（pytest 自带 `.gitignore: *`），门禁扫描面用 `Get-ChildItem -Recurse -Force -File`、**不读 `.gitignore`**。→ **任何人在保真树内跑一次 pytest 就会把该树判红，且没有任何 git 信号。** 这条不是历史债，是**当前随时可复现的结构性脆弱**（见 §6 裁决项 2）。

**`vibe-coding-skills` 侧的根因**：`7951af2` 改动了那 3 个技能文件并更新了 `LOCAL-PATCHES.json`，但**没有重生成 `CANONICAL-CATALOG.json`**；同时删改了 `sources/` 快照但**没有重录 `PROVENANCE-INTEGRITY.json`**。该提交的说明**自己承认了这一点**，并给出「需恢复 `F:/skiils工具/vibe-coding-skills` 后跑 recorder 重登记」的解法——**而该解法被 `AGENTS.md:14-17` 明确禁止**。

**其余可核实缺口**：

| # | 缺口 | 证据 |
|---|---|---|
| D1 | 四条生成物**只被读、不被重生成比对**：`SKILL-INVENTORY.json`（只查排版）、`packaging/runtime-projection.json`（零引用）、`PROVENANCE-INTEGRITY.json`、`HOST-DISCOVERY-EVIDENCE.json` | `verify.ps1:194`；`git grep` 零消费 |
| D2 | **全仓档密钥扫描会把高置信命中吸收进基线**，之后同一密钥再提交即放行（实弹复现：`--staged` 拦 → 跑一次全仓首检吸收 → 再 `--staged` 放行）。与 `AGENTS.md:31-36`「高置信不进基线」的表述相反，而 `secret-baseline.json` 里确实存着三类高置信条目 | `secret-scan.mjs:200-216`、`tools/guardrails/secret-baseline.json` |
| D3 | **`check-doc-governance.mjs` 无任何触发点**（孤儿），实测 `0 error / 10 warn` | `git grep` 零接线 |
| D4 | 关键脚本**零测试**：`verify.ps1` 本身、`provenance-integrity.ps1`、`runtime-projection-guard.ps1`（757 行共享门禁核）、`build-canonical-catalog.ps1`、`secret-scan.mjs`（唯一机器化隐私防线） | `tests/` 零引用 |
| D5 | **CI 不跑密钥扫描**；`release-gate.yml:45` 不带任何 `-Include*`；CI 自己再实现一遍打包（与 `verify.ps1:1134-1148` 两份实现可漂移）；Action 按浮动大版本 tag 引用未固定 SHA | `release-gate.yml` |
| D6 | 控制面自带的发布门**在当前仓库必然失败**（`governance_baseline.py --verify` → `baseline Git tree is unavailable: 29695fe…`），而其 `governance/sliver-core/.github/workflows/validate.yml` 位于子目录、**GitHub Actions 不读取，是死文件** | 实测 exit 1 |
| D7 | 发布产物**不可复现**（manifest 内嵌 `generatedAt=(Get-Date)` + `Compress-Archive`）；**无签名、无 SBOM、无 provenance attestation** | `build-release-package.ps1:195` |
| D8 | `packaging/runtime-projection.json` 的 `builder` 数组是**死字段**（写 3 个，实际 4 个；`OWNER-LEDGER.json:78-84` 与 `verify.ps1:922-927` 都是 4 个），无门校验 | `git grep` 只命中一处且不读该字段 |
| D9 | **OMP 半退役**：`F:\skiils\_adapters\omp\skills` 实测 **0 个技能**（2026-11-24 退役进 `verification/`），而策略文件仍写 `dedicated-host-install`、README 仍有整节教程 | 实测 |
| D10 | **宿主证据过期 71.7 天**（`capturedAt=2026-09-29`，阈值 7 天），门默认关、CI 也不开 | 实测 |

### 4.5 技能语料（51 篇全文审计）

| 项 | 实测 |
|---|---|
| `SKILL.md` 总量 | 51 个 / 465,719 B；附属资源 342 个 / 8,620,730 B |
| 「一次加载全进上下文」面 | ≈ 84,353 token（51 个正文全量） |
| 单文件最大常驻面 | `skills/product/dev-builder/SKILL.md` 20,534 B ≈ 3,826 token |
| 只有 `SKILL.md`、无任何资源 | **17 / 51** |
| **description 被硬截断成字面 `...`** | **26 个**（checker 4 + product 7 + ui 15）——description 是 catalog 里唯一常驻路由信息，截断即路由信号永久丢失 |
| **零效果 frontmatter 键** | `argument-hint` 21、`version` 17、`license` 3、`allowed-tools` 1 = **42 处装饰**；而宿主真正支持的 `whenToUse` **51 个技能一个都没写** |
| **一条政策重复** | `RED-GREEN-REFACTOR` 出现在 **14 文件 23 处**；`严格 TDD 铁律` 4 文件；`visual-only T1 受控例外` 15 处 |
| **adapter 门禁块变体** | 21 个文件里**18 种不同变体**（一次政策修订要改 18 处） |
| 验证缺口 | **5 个技能零验证内容**（codebase-design、domain-modeling、handoff、research、writing-for-agents），11 个只有部分判据 |
| 孤儿资源 | 5.5 MB 字体资产（`ui-styling/canvas-fonts/`，占全仓 `skills/` 体积 **60.9%**）在主 `SKILL.md` 全文**零提及**；`hotspot-governor/tools/` 16 个脚本只点名 1 个；`ui-ux-pro-max/scripts/design_system.py`（48,808 B）全目录零引用 |
| 语义矛盾 | 38 个技能被双侧禁用，而 20 个技能的正文写「Invoke `/impeccable`」——**不可能执行**；`checker/audit/SKILL.md:3` 的 description 承诺「用户可明确点名」，同文件 `:5` 却是 `user-invocable: false` |

**渐进披露总体是健康的**：1.7 MB 数据、5.5 MB 字体、0.44 MB 脚本、0.25 MB 模板都不进上下文；30 个技能有显式按需加载表。`ui/ui-ux-pro-max/SKILL.md:31` 是全仓最佳范例（明写「`data/*.csv` 不进入模型上下文；需要建议时运行 `scripts/search.py`，只读取小结果」）。**缺口是 5 处索引链断裂与 7 处孤儿资源，不是结构性问题。**

### 4.6 真源、许可与隐私

- **真源图谱**（对照 `AGENTS.md` 逐条核实）：分类唯一写入点 ✅ 成立；catalog 无手改痕迹 ✅ 成立；三源许可证未归并 ✅ 成立；「快照只读、永不删改」 ❌ **已被 `7951af2` 破坏**；保真树行尾分布 ❌ **两组数字对不上任何可复算口径**（声称 vibe 491/7/54，实测 484/62/0，且总数 552≠546）。
- **自证是循环的**：树摘要在仓库内，重算对象也在仓库内，三个源目录 `sourceAvailable=False` → **能自证「没变」，不能自证「等于原样」**。annotation 通道（`PROVENANCE-INTEGRITY.json:129-165`，6 条，其中 5 条自述「录制脚本按设计无法重跑」）**是无外部见证的重录口**。
- **已实测复现的脆弱面**：审计期间一个并发会话在 `governance/sliver-core/` 跑了一次 pytest，产生 `.pytest_cache/` 5 个文件 → 该树从 `220/220 MATCH` 变成 **`225 / MISMATCH`**（已进入 `verify.ps1` 的失败清单），而 **`git status` 完全看不见**（pytest 自带 `.gitignore: *`）。门禁扫描面用 `Get-ChildItem -Recurse -Force -File`，**不读 .gitignore**。→ **任何人在保真树内跑一次 pytest 就会把该树判红，零 git 信号。**
- **同一事实三个副本**：`SOURCE-INVENTORY.json:48` = `d22a304c…`、`PROVENANCE-INTEGRITY.json:16` = `73462289…`、`VIBE-IMPORT.json:3392` 自述「以 PROVENANCE-INTEGRITY 为准（d22a304c）」——三处、两个值、**零消费者**。
- **许可**：`LICENSE-MAP.json` 机制扎实（缺 `runtimeEligible` 即抛、跨族即抛）。**但仓库无根 `LICENSE`**（public 仓库默认保留所有权利，下游拿不到授权），且 `validate-release-notices.ps1:197` 把仓库自有的根 `SKILL.md` 挂到 `governance/sliver-core/LICENSE (Apache-2.0)` 名下——**用一棵源项目快照的 LICENSE 覆盖仓库自有内容**，与 `forbidden[0]` 同族、方向相反。许可证值 `"mixed; per bundled skill"` / `"vibe distribution (private)"` 不是 SPDX 标识符，会被逐字写进发布包 `NOTICE.txt`。
- **隐私**（public 仓库）：
  - **无真实凭据泄漏**（独立复现扫描 1,886 个文件，10 处命中全为测试夹具/文档示例）。
  - 本机绝对路径 **473 处 / 88 文件**；用户名 `MSX` **103 处**。
  - **下发面泄漏（比仓库泄漏严重一档）**：`fs-agent` 出现在 **9 个已进 runtime bundle 的 `skills/**` 文件**，携带内部事故细节（「清扫 150 条后」「13 条不同 EXP」「多会话 Git 纪律」）。`DOWNSTREAMS.json:138` 另列 7 个内部分支名。
  - `docs/HANDOFF-NEXT.md` 的 25 条数字锚点里有一条专门钉住 `sources/`、`tasks/`、`scripts/` 的**文件数**——意味着**往 `evidence/` 加一份文件会直接判红**（本报告因此不放进 `evidence/`）。

### 4.7 文档与流程债

- **`docs/HANDOFF-NEXT.md` = 115,533 B / 805 行**，其中 **§2「一分钟现状（数字快照）」占 62,693 B（54.3%）**；§9「后续任务」占 16.5% 而内容全部是「已完成 2026-09-11」。它不自动进上下文，但被 README 列为导航第一梯队，且被门禁钉成**25 条数字锚点的唯一合法落点**——**等于用门禁惩罚任何精简尝试**。
- **`tasks/` 与 `evidence/` 无索引、无生命周期终态**：42 个任务包 **0 个**有 `id` 字段、**0 个**标 `accepted`；`docs/AGENT-ORCHESTRATION.md:52-59` 定义的状态机**零消费者**。协议在 2026-09-10/09-11 两天被真实执行过（39 个任务包 ↔ 48 份证据），**09-12 之后只发证据不发任务包**（40 份证据 / 2 个任务包）。
- **孤儿文档**：`docs/AGENT-ORCHESTRATION.md` 唯一入链来自已冻结归档；`docs/flow-and-lifecycle.html`（20 KB）零入链、无生成器、页脚自述「生成于 2026-09-11」；`docs/` **没有 README 门面**，README 导航漏了 5 个直接文件。
- **文档硬漂移**：`README.md:75` 写 pre-commit「**两项**」，实际 `scripts/githooks/pre-commit:47-50` 是**三项**（`pre-commit.test.mjs` 只断言「声明⊆实现」，而 README 不在它的读取面内）；`README.md:73` 的 `22 / 31 / 8` 三个数**不是同一口径**且**不在任何门禁锚点集内**（仓库自己已在 `evidence/20260928-doc-number-reconciliation.md:68` 登记该缺口）。
- **`verify.ps1` 步数「32」只对脏工作树成立**（已提交版本是 31），任何人 clone 后读到的是 31。
- **`UNVERIFIED` 在增长而收敛机制缺失**：README 列 4 项，实测散落各处共 **12 项**；`SKILL.md:23` 与 README 的清单还不同步（少 1 项）。没有 owner、没有到期提醒、没有「阻塞下一批复用」的兑换规则。

### 4.8 下游

`DOWNSTREAMS.json` 登记 4 根：`E:/fs-agent`（v27）、`F:/skiils/sess-find`（v27）、`G:/历史项目/deyy`（v21）、`G:/历史项目/ddzj`（**v3，落后 24 代**）；本代生成器 v27。`versionAheadOfGenerator` 判红、`versionBehindGenerator` **只报不判红**（明文写为 owner 的发布决策）。该文件的 policy 段是全仓最诚实的一份（明写「读数会随盘上动作过期而门不会自愈」「新下游不会触发任何判红」）。风险：下游带 24 代前的宪法文本运行无任何推动机制；同一批 markdown 有 ≥3 个写入通道（受管块、经验投影块、目标项目自己的规则）。

---

## 5. 优化方案

按「止血 / 结构 / 战略」三档。每条给出**可判定的验收条件**与成本估计。**全部为建议，落地需 owner 拍板。**

### 5.1 止血档（P0，建议立即做，成本 1–3 天）

| # | 动作 | 验收 | 成本 |
|---|---|---|---|
| **A1** | **裁决 `7951af2` 的快照改动**：二选一——(a) revert 该提交对 `sources/**` 的 29 改 7 删（保住「逐字节保真」不变量，代价是 review 门禁退役工作作废）；(b) 走 annotation 通道重录 546 / `7e96f684…`（保住功能改动，代价是承认「已删除源项目的唯一可对账副本」可以被改）。**该提交自己给的第三条路（恢复 `F:/skiils工具/...` 重跑 recorder）被 `AGENTS.md:14-17` 禁止，不构成选项** | `verify.ps1` 的「来源快照完整性」步转绿 | 0.5 天 + owner 裁决 |
| **A2** | **`verify.ps1` 加一步「提交关卡部署自证」**：断言 `git config --show-origin core.hooksPath` 解析后存在且含可执行 `pre-commit`；不满足判红并打印修复命令 | 在 hooksPath 指向空目录时该步判红（负向用例） | 0.5 天 |
| **A3** | **修 `secret-scan.mjs` 的基线吸收**：把 `blockers` 的判定与 `--staged` 解耦——非 staged 档对高置信**只报不入基线**（或要求显式 `--absorb-high`）。同步修 `AGENTS.md:31-36` 与 `secret-scan.mjs:6-8` 的表述，使之与实现一致 | 实弹：新暂存高置信 → 拦；跑全仓首检后再暂存同一密钥 → **仍拦** | 1 天（含 4 例单测） |
| **A4** | **把「宿主证据过期」从可选门里摘出来**：新鲜度是纯算术、零宿主依赖，可进默认档；只有逐条比对 `records[]` 的部分保留 opt-in。顺带修 `counts.modelVisible`（汇总 51 vs 逐条 52）的口径 | 证据过期时默认档输出 WARNING；`capturedAt` 超阈值有可见信号 | 0.25 天 |
| **A5** | **OMP 二选一**：`hosts.omp` 标 `retired-2026-11-24` + README 该节改成一行退役说明；**或**真正重建专用投影（修 `_adapters/omp/skills` + 重跑） | `packaging/runtime-projection.json` 的 omp 段与实际盘上状态一致；README 不再把用户引到空目录 | 0.25 天 |
| **A6** | **`builder` 死字段处理**：删掉它（真源已是 `OWNER-LEDGER.json` + `verify.ps1` 的 `$projectionTargets`），并加一条「owner ledger ↔ verify.ps1」一致性门 | 两处集合不等时判红 | 0.25 天 |
| **A7** | **`README.md:75` 的「pre-commit 两项」改三项**，并把 README 纳入 `pre-commit.test.mjs` 的读取面（否则同类漂移必然复发） | README 与 `pre-commit` 清单块一致；不一致时该测试判红 | 0.25 天 |

### 5.2 结构档（P1，建议 2–4 周内做）

| # | 动作 | 验收 |
|---|---|---|
| **B1** | **给全部 22 条路由装加载预算**，而不是只装 1 条。做法可复用现有机制：把 `execution-backbone-cases.json` 的 `development_loading_contract` 模式扩成逐路由表；**先测出基线、把上限设在「当前值 × 1.05」并登记为「待收敛」**，禁止再出现「超了就上调」（见 A/B 的对比：D0 撤销上调是正例） | 每条路由都有 `max_bytes`；任一超限判红；`CHANGELOG.md` 与实际口径同步 |
| **B2** | **`发布准备` / `安全审计` / `验收` 三条 1.6–1.8× 的路由做减法**：它们的 base 分别是 90,172 / 85,925 / 80,042 bytes。**`发布准备` 恰恰是「声明可发布」的那条路由，最贵且最该瘦**。建议先做「同一 reference 只出现一次」（`routes-index.md:26` 的那处重复）与把 5 个 `when` 从句改写成结构化表 | 三条路由 base 降到 67,000 以内 |
| **B3** | **把休眠的评测器接进 CI**（本仓最大的单点收益）：`evaluate_routes.py`、`evaluate_selector_pressure.py`、`evaluate_ui_design_lifecycle.py` 本机实测退出码均为 0（仓库已登记），接线成本低。**先以 `manual` / 非阻断档接入**（对齐 BMAD `spec_lint.py` 默认 exit 0、CodeRabbit `fail_commit_status` 默认 false 的行业惯例），观察一个周期后按**相对退化阈值**收紧 | 三个评测器出现在 `verify.ps1`；首月以 WARNING 输出 |
| **B4** | **给技能语料补最小机器门**：① description 不得以字面 `...` 结尾（26 处违规）；② frontmatter 只允许宿主支持的键集（42 处零效果键）；③ `name` 必须等于目录名；④ 死链检查（把已是孤儿的 `check-doc-governance.mjs` 一并接进来，实测当前 0 error，成本极低） | 四类各有红/绿负向用例；26 + 42 处违规清零 |
| **B5** | **消 duplication**：TDD 政策抽成唯一真源（14 文件 23 处 → 1 处 + 指针）；adapter 门禁块 18 种变体 → 1 份共享文件 | `git grep -c 'RED-GREEN-REFACTOR'` 降到 ≤3；adapter 块变体 = 1 |
| **B6** | **`tasks/` 加生命周期终态**：复用 `docs/target-truth-schema.json` 已有的 `status` 枚举（`unknown/draft/active/blocked/accepted/superseded`）+ `taskId`/`evidencePath`；加一步门禁「每个任务包必须有 status 且在枚举内；`accepted` 必须指向存在的证据」 | 42 个任务包全部带终态；13 个「无同名证据」与 59 个「无任务包证据」被显式归类（补包 / 标 `superseded` / 归档），不静默存在 |
| **B7** | **拆 `docs/HANDOFF-NEXT.md`**：把 §2（54.3%）抽成**生成物** `docs/STATE-SNAPSHOT.md`——`verify.ps1` 的数字对账步**已经现算了全部 34 个量**，只差一步落盘。锚点规则不删，只改 `File` 指向。§9 迁入归档 | HANDOFF-NEXT ≤ 40 KB；STATE-SNAPSHOT 头部标「生成物，禁止手工编辑」；25 条锚点全绿 |
| **B8** | **补根 `LICENSE` + 把 `project-entry` 的许可挂靠改直**：新增根 `LICENSE` 覆盖仓库自有内容，`LICENSE-MAP.json` 增一条 `repo-owned-content`；`validate-release-notices.ps1:197` 改指向它。**三源映射一字不动**（不是归并） | 根 `LICENSE` 存在；`project-entry.license` 不再含 `sliver-core`；三源映射 diff 为空 |
| **B9** | **下发面去内部标识**：9 个 `skills/**` 文件里的内部项目名改中性表述（走 `LOCAL-PATCHES.json` 的补丁登记流程 + 重生成 catalog）；并加一条棘轮判据「下发面出现登记在册的内部标识词表即判红」 | `git grep -c 'fs-agent' -- skills` = 0；新判据有「喂已知违规样例必须判红」的负向用例 |
| **B10** | **隐私面收敛**：① `collect-host-skill-evidence.ps1` 落盘前把宿主根规范化为 `~/.codex/...`；② `DOWNSTREAMS.json` 的绝对路径改占位符 + 一份不入库的本地映射；③ 加一步「入库面隐私扫描」，`sources/**`、`governance/sliver-core/**`、`docs/archive/**`、`evidence/**` 走 exclude | 新步骤在 `provenance/**`、`README.md`、`docs/**`（非 archive）上 0 命中 |

### 5.3 战略档（P2，方向性，需 owner 定调）

| # | 议题 | 建议 |
|---|---|---|
| **C1** | **强制的落点**：入口唯一性、路由选择、深度分类目前**全部在提示词层**。市面判据是「确定性规则必须落 hook / deny rule / CI」。**最小可行改动**：把「入口已读控制面」做成 `SessionStart` hook 的只读回执，把「目标项目门禁已装配」做成可验证的落盘标记（而非只在 SKILL.md 里声明） | 先只做这两个，不动路由决策（那需要 Studio 级改动） |
| **C2** | **51 个子技能的身份定位**：现状是「文档称 51 条 runtime 技能，宿主侧 0 命中，实际是被按路径读的文件资产」。**建议如实改称「能力文件（file assets）」**，因为它同时解释了 §4.5 的 42 处零效果 frontmatter 键与 §4.1 的不可达性。**若要真注册**，加一层 2 段薄壳（`.dsh/skills/<id>/SKILL.md` 只含 name/description + 一行「读 `skills/<group>/<id>/SKILL.md`」） | 二选一，但必须选，且文档与实现同批改 |
| **C3** | **跨宿主一致性对账**：把「可见性」变成对账项——`collect-host-skill-evidence.ps1` 已在采 `modelVisibleInCodex`，与本地 frontmatter 的 `disable-model-invocation` 做交叉断言；不一致时**登记为已知偏差**而不是默认忽略 | 38 个技能的差异有显式登记 |
| **C4** | **执行自己的减法法条**：`evidence/20260918-anti-bloat-minimal.md` §4 的「零净增」与「连续 2 次误拦降级为提醒」需要**变成机器门**（否则它会像现在这样，只对别人生效）。建议：每次向 `verify.ps1` 加步时，同一 PR 必须删掉等量的步或说明为何不能 | 下一个提交起生效 |
| **C5** | **`verify.ps1` 拆步**：1,228 行单文件、32 步、`Add-Result` 85 处，且**本身零测试**。市面做法（BMAD 的 `tickets.py` / `spec_lint.py` 分工、Claude Code 的 `/doctor` 分项）是拆成可独立测试的小检查器 | 至少把「文档数字对账」与「步数自计」抽出，让主脚本可被测试 |
| **C6** | **技能行为评测的最小闭环**：对 `checker/*` 与 `product/*` 各挑 1–2 个技能，按 agentskills.io 的 `evals.json` 结构 + promptfoo 的「只换 SKILL.md、冻结其余」法跑一次 with/without 对比 | 先出 1 张 `benchmark.json`（含 delta 与 token 成本），再决定是否全面铺开 |

---

## 6. 需要 owner 立即裁决的三项

1. **`7951af2` 该回滚还是该走 annotation 重录？**（A1）两条路互斥，且**该提交自己给的第三条路被 `AGENTS.md` 禁止**。这决定了「已删除源项目的唯一可对账副本」是否可以被修改——是本仓库**最根本的一条不变量**。
2. **保真树内的工具缓存要不要进 `.gitignore` 与门禁扫描面？**（§4.6）现状：一次 pytest 就让 `sliver-core` 从 `220/220 MATCH` 判红，而 `git status` 看不见。最小修法是给扫描面加显式排除表并**把该表本身纳入对账**（否则又是一个「改排除换绿」的口子）；**但这一改就是给唯一可对账副本开了第一个扫描盲区。**
3. **`_adapters/omp` 是退役还是重建？**（A5）脚本、测试、verify 步骤、overlay 契约都活着，安装位与 README 承诺都死了。

---

## 7. 未验证与边界

- **live 模型行为未评估**：控制面语料自述 `prompts_are_not_executed / live_model_behavior_is_not_evaluated`；本报告的可执行性结论全部基于静态文本分析。
- **本报告未运行 `verify.ps1` 的三个可选步**（`-IncludeHostEvidence` 会因证据过期判红；`-IncludeDownstreamDisk` 需要 `E:/`、`G:/`；`-IncludePackage` 会写盘）。
- **`7951af2` 之前的「28/32」与实际根因**已由该提交说明与主 Agent 实测交叉印证，但**它的红不阻止任何本地动作**（因为 A2 的关标不存在）。
- **未获取到一手来源的项**（外部）：Cursor hooks 契约（跨域重定向被拒）、Codex `notify`/`sandbox_mode` 字段（WAF 403）、ISO/IEC 42001 与 23894 正文（Cloudflare 403）、OWASP Agentic Top 10 的 ASI01–05/07–10 条目名（JS 渲染）、NIST AI RMF 正文 subcategory、Braintrust/Greptile 的门禁机制。各外部报告均逐条列出，未做推测性补全。
- **本报告的原始分报告**由 8 路子 Agent 产出，未全部并入本文；本文是**主 Agent 复核并取舍后的结论**，逐条证据指向可复算的文件与行号。

---

## 附：本次审计的可复算命令（全部只读）

```
git config --show-origin --get core.hooksPath          # A2 的事实来源
git status --short ; git status -sb                    # ahead 2 / 并发写入
git show --name-status HEAD                            # 7951af2 的 29 改 7 删
pwsh -NoProfile -File scripts/verify.ps1               # 27/32
python -B governance/sliver-core/scripts/evaluate_execution_backbone.py governance/sliver-core
python -B governance/sliver-core/scripts/runtime_decision_contract.py route-catalog --format json
node skills/product/hotspot-governor/tools/secret-scan.mjs . --staged
node scripts/check-doc-governance.mjs --root .         # 0 error / 10 warn（孤儿检查器）
. ./scripts/provenance-integrity.ps1 ; Test-ProvenanceIntegrity -RepositoryRoot .
```
