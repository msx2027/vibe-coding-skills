# CAPABILITY-INDEX — 能力索引（生成物）

> 本文件由 `scripts/build-capability-index.ps1` 从 `provenance/CANONICAL-CATALOG.json` 生成；**禁止手工编辑**。
> 分类唯一真源是 `provenance/SKILL-CLASSIFICATION.json`；改分类 = 改该文件后重生成 catalog。
> 新鲜度校验：`pwsh scripts/verify.ps1`。

统计：共 **82** 项来源技能 —— 可用 49、待启用 0、来源专用 0、阻塞 0、兼容/排除 7、已退役 26。

## 现在可用（进入 runtime 静态投影）

仅 `decisionPolicy.acceptedStatuses` = `control-plane`, `accepted-primitive`, `accepted-checker`, `accepted-product`, `accepted-ui`, `accepted-user-tool`, `accepted-event` 可进入 runtime；其余一律排除。

| id | 来源 | 域 | 状态 | 可写（writeAuthority） | runtime 单位 | 文件 |
|---|---|---|---|---|---|---|
| `adapt` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `animate` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `architecture-foundation` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 2 |
| `audit` | vibe-coding-skills | checker | accepted-checker | none | `directory` | 1 |
| `bolder` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `brand` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 17 |
| `bug-fixer` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 1 |
| `clarify` | vibe-coding-skills | checker | accepted-checker | none | `directory` | 1 |
| `code-review` | mattpocock-skills | checker | accepted-checker | none | `directory` | 1 |
| `codebase-design` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 3 |
| `colorize` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `critique` | vibe-coding-skills | checker | accepted-checker | none | `directory` | 4 |
| `delight` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `design-brief-builder` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 2 |
| `design-maker` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 2 |
| `design-system` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 12 |
| `dev-builder` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 70 |
| `dev-planner` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 9 |
| `diagnosing-bugs` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 2 |
| `distill` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `doc-sync-guardian` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 4 |
| `domain-modeling` | mattpocock-skills | primitive | accepted-primitive | target-project-docs | `directory` | 3 |
| `evolution-engine` | vibe-coding-skills | event | accepted-event | none | `directory` | 2 |
| `experience-elevator` | vibe-coding-skills | event | accepted-event | none | `directory` | 13 |
| `feedback-writer` | vibe-coding-skills | event | accepted-event | none | `directory` | 2 |
| `grilling` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 1 |
| `harden` | vibe-coding-skills | checker | accepted-checker | none | `directory` | 1 |
| `hotspot-governor` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 17 |
| `impeccable` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 12 |
| `layout` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `optimize` | vibe-coding-skills | checker | accepted-checker | none | `directory` | 1 |
| `overdrive` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `polish` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 2 |
| `product-spec-builder` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 12 |
| `prototype` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 3 |
| `quieter` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `release-builder` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 1 |
| `requirements-test-designer` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 17 |
| `resolving-merge-conflicts` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 1 |
| `rule-harvester` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 1 |
| `sliver-vibe-coding` | sliver-vibe-coding | control-plane | control-plane | route-catalog、target-truth、validation-gate | `explicit` | 75 |
| `tdd` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 3 |
| `test-automation` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 4 |
| `typeset` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 1 |
| `ui-styling` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 92 |
| `ui-system-guardian` | vibe-coding-skills | product-or-checker | accepted-product | none | `directory` | 3 |
| `ui-ux-pro-max` | vibe-coding-skills | ui | accepted-ui | none | `directory` | 35 |
| `wizard` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 2 |
| `writing-for-agents` | mattpocock-skills | primitive | accepted-primitive | none | `directory` | 2 |

运行时文件合计 **446**。

runtime 单位策略：`directory` = 以 `skills/<group>/<id>/` 整个导入目录为 runtime 单位（文件清单在生成时枚举并逐文件记 sha256，是显式白名单）；`file` = 只投影记录自身文件（如控制面 `governance/sliver-core/SKILL.md`，那棵树的其余部分不是技能内容）。真源：`SKILL-CLASSIFICATION.json` 的 `runtimePromotionPolicy.bundlePolicy`。


再次提醒：投影是**静态候选**。宿主 discovery 已于 2026-09-11 重采证据（`provenance/HOST-DISCOVERY-EVIDENCE.json`）；宿主 trust、逐技能行为质量与 Hook 的宿主 fresh-session 冒烟仍为 `UNVERIFIED`——静态投影不是行为验收。

写权限约束：runtime include 必须声明 `writeAuthority`；控制面 token（`route-catalog`、`target-truth`、`validation-gate`、`skill-catalog`、`runtime-projection`、`hook-writer`）具有排他 owner，违反即门禁失败（防重复写入者）。

## 已审查、待启用

已具备适配条件但未进入 runtime。进入 runtime 需要行为证据（切换 `readiness` 为 `accepted`）。

| id | 来源 | 域 | 原因 |
|---|---|---|---|

## 来源专用（未启用）

按域分组列出；`reason` 为未启用的统一原因。


## 阻塞

（当前无阻塞项。早先因源项目未提交改名而被阻塞的 `tdd`、`code-review` 已按「内容取已提交 revision、命名由本仓库决定」解除。）

## 兼容与排除

- `ask-matt`（mattpocock-skills，compatibility）：兼容选择器；不得拥有项目级路由
- `claude-handoff`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包
- `loop-me`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包
- `setup-ts-deep-modules`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包
- `writing-beats`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包
- `writing-fragments`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包
- `writing-shape`（mattpocock-skills，excluded）：源项目 in-progress；不进入正式运行包

## 已退役

退役 = 系统能「出」的一侧：记录保留供审计，但永不进入 runtime，也不得再激活为入口（重新接入 = 走完整准入五门，不是翻状态）。

| id | 来源 | 状态 | 原因 |
|---|---|---|---|
| `beginner-flow-guide` | vibe-coding-skills | retired-unreviewed | vibe 总入口的新手路由器=第二路由器，与 route-catalog 唯一路由 owner 正面冲突；总入口已退役（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `codebase-memory-scout` | vibe-coding-skills | retired-product-or-checker | 二梯队默认退役：vibe 主链附属侦查层，依赖 codebase-memory-mcp/.vibe-docs.json 体系；需要时从快照捞回（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `git-guardrails-claude-code` | mattpocock-skills | retired-primitive | 宿主配置型技能（教 AI 改写宿主 settings.json 配 hook），写权限与本项目 hook-writer 门禁冲突；护栏职能由本项目自身 hook 体系承担（记为未来扩展参考）（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `grill-me` | mattpocock-skills | retired-user-tool | grilling 的一行别名包装，无独立内容；grilling 已接入，控制面直接路由（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `grill-with-docs` | mattpocock-skills | retired-user-tool | grilling+domain-modeling 组合别名，无独立内容（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `handoff` | mattpocock-skills | retired-user-tool | OMP 原生已内置交接与回滚能力（memory / context_notes / checkpoint / rewind / --restore），本技能只剩重复编排；2026-12-10 减法审计判定为白造。；retiredAt 2026-12-10 |
| `implement` | mattpocock-skills | retired-adapter | 15 行薄编排（调 tdd+code-review+提交），职能被已接入的 dev-builder 与控制面开发执行路由覆盖（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `improve-codebase-architecture` | mattpocock-skills | retired-adapter | 二梯队默认退役：职能独特但依赖 CONTEXT.md/ADR 约定与 grilling；需要时从快照捞回重走准入（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `migrate-to-shoehorn` | mattpocock-skills | retired-primitive | 整个技能绑定 Matt 私有 npm 包 @total-typescript/shoehorn，不采用该依赖则零价值（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `research` | mattpocock-skills | retired-primitive | 真方法仅剩「用一手来源、每条 claim 标注 source」一句，随本条退役原因留痕，不另设新技能；其余内容为宿主后台 agent 用法，OMP task 已内置。；retiredAt 2026-12-10 |
| `scaffold-exercises` | mattpocock-skills | retired-primitive | 强绑定 ai-hero 课程平台专有 CLI 与目录约定，脱离该平台即失效（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `setup-matt-pocock-skills` | mattpocock-skills | retired-adapter | 纯元技能（为 matt 族铺 tracker/label 配置），控制面自身即配置层；其下游 to-spec/to-tickets/triage/wayfinder 一并退役（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `setup-pre-commit` | mattpocock-skills | retired-primitive | husky/lint-staged/prettier 固定配方，零判断标准；且与本仓既有 pre-commit 护栏（FALLBACK 硬阻断 + hotspot 门禁）职责重叠。；retiredAt 2026-12-10 |
| `shape` | vibe-coding-skills | retired-unreviewed | 与已接入的 design-brief-builder 高度同构（同一生态位两版），留已接者（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `skill-builder` | vibe-coding-skills | retired-product-or-checker | vibe 包内部的建技能机制，与本仓库「分类真源+五门禁+重生成」准入体系构成两套并行机制——单真源哲学下退役（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `target-constitution-setup` | vibe-coding-skills | retired-product-or-checker | 为目标项目写宪法/画像，与控制面 target-truth 排他写入语义冲突，职能由 sliver bootstrap 模板覆盖（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `target-runtime-setup` | vibe-coding-skills | retired-product-or-checker | 写目标项目 AGENTS/CLAUDE managed block，与 runtime-projection/hook-writer 写入者冲突（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `teach` | mattpocock-skills | retired-user-tool | 面向「教人学任何东西」的生活技能，超出软件项目协作包定位；140 行正文保留在快照（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `to-questionnaire` | mattpocock-skills | retired-user-tool | 决策转问卷，低频使用；需要时从快照捞回（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `to-spec` | mattpocock-skills | retired-adapter | 与已接入的 product-spec-builder 同职能两入口，留已接者（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `to-tickets` | mattpocock-skills | retired-adapter | 垂直切片方法学有价值但强依赖 setup 的 tracker 生态，单人自用场景过重；快照可随时捞回（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `triage` | mattpocock-skills | retired-adapter | issue 状态机强绑定 setup 的 label/tracker 生态，单人自用无 tracker 工作流（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `vibe-code-review` | vibe-coding-skills | retired-checker | 与已接入的 matt code-review 官方分工互补但强依赖 .vibe-docs.json 四字文档体系（未采纳）；matt 版已覆盖双轴审查（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `vibe-coding-skills` | vibe-coding-skills | retired-alias | 旧总入口别名退役：宿主侧链接已于批次 10 删除（evidence/20260911-d2-green-t4-and-retirement.md），数据层状态补齐到与事实一致（证据: evidence/20260911-d2-green-t4-and-retirement.md）；retiredAt 2026-09-10 |
| `wait-what` | mattpocock-skills | retired-user-tool | 6 行微指令且依赖 matt 的 CONTEXT.md 约定（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |
| `wayfinder` | mattpocock-skills | retired-adapter | 跨 session 地图方法学依赖 setup+grilling+research+prototype 链，依赖链断裂且单人场景过重（证据: evidence/20260911-capability-finalization.md）；retiredAt 2026-09-11 |

## 功能重叠裁决（duplicateGroups）

重叠能力已归属到唯一 owner；同一能力有多个技能时按下列规则分工。owner 均登记在 `provenance/OWNER-LEDGER.json`。被标记**（已退役）**的成员不在 runtime 集合内、不可调用，其分工规则文案为退役前口径，仅供溯源。

| 组 | owner | 成员/别名 | 分工规则 |
|---|---|---|---|
| `architecture` | `architecture` | `architecture-foundation`、`improve-codebase-architecture`**（已退役）**、`codebase-design`、`domain-modeling` | 架构能力分工：新项目/架构变化用 architecture-foundation 建基线，寻找深化机会用 improve-codebase-architecture，设计模块接口/seam 用 codebase-design 的共享词汇，领域建模与 ADR 用 domain-modeling（写入受 target-truth 约束）。均不拥有项目路由或第二份真源。 |
| `bug-rescue` | `bug-rescue` | `bug-fixer`、`diagnosing-bugs` | Vibe bug-fixer 管分级修复流程与专项检查，Matt diagnosing-bugs 管诊断反馈回路纪律；两者都不得改写 Sliver 的 route/depth/truth，也不得跳过验收门。 |
| `clarification-and-grilling` | `target-truth` | `clarify`、`grilling`、`grill-me`**（已退役）**、`grill-with-docs`**（已退役）**、`to-questionnaire`**（已退役）**、`wait-what`**（已退役）** | 澄清与追问都服务于 target-truth 的需求清晰化：文本/标签不清用 clarify，对计划做持续追问用 grilling/grill-me，追问中要落 ADR/术语用 grill-with-docs，无法自答的决策转问卷用 to-questionnaire，要求对方复述用 wait-what。它们只产出澄清结果，不拥有 spec 真源。 |
| `context-and-handoff` | `context-handoff` | `codebase-memory-scout`**（已退役）**、`handoff`**（已退役）**、`claude-handoff` | 上下文交接是同一条能力：用 codebase-memory-scout 做代码图侦查与影响面分析，用 handoff 产出交接文档交给下一个代理；claude-handoff 属源项目 in-progress，仅在完成独立行为验收后才可用。 |
| `doc-authoring` | `doc-authoring` | `writing-for-agents`、`writing-shape`、`writing-beats`、`writing-fragments`、`doc-sync-guardian` | 写作类技能按对象分工：为 agent 写文档/AGENTS.md/skill 用 writing-for-agents（唯一已审查原语），writing-shape/writing-beats/writing-fragments 属源项目 in-progress 不得启用；doc-sync-guardian 只在代码/规则变更后同步项目文档，不拥有 target-truth。 |
| `git-and-release` | `git-release` | `resolving-merge-conflicts`、`git-guardrails-claude-code`**（已退役）**、`release-builder` | git 与发布能力：解决 merge/rebase 冲突用 resolving-merge-conflicts，加破坏性 git 命令护栏用 git-guardrails-claude-code，打包/部署/上线用 release-builder。发布授权与验收门仍归 Sliver，release-builder 不得自任发布真源。 |
| `project-entry` | `route-catalog` | `vibe-coding-skills`**（已退役）**、`ask-matt` | 别名可激活或选择入口，但不得拥有项目路由；唯一项目入口是 Sliver（governance/sliver-core/SKILL.md），route-catalog 是其路由 owner。 |
| `review-and-test` | `validation-gate` | `vibe-code-review`**（已退役）**、`code-review`、`audit`、`critique`、`harden`、`tdd`、`test-automation`、`requirements-test-designer` | 专项 review/test 方法只产出 findings 或测试结果，不拥有验收门。review：需要双轴代码审查用 code-review（Matt），需要 Vibe 专项代码检查用 vibe-code-review，质量/可访问性/性能等专项检查用 audit/critique/harden。test：需要测试方法学（red-green-refactor）用 tdd，需要把需求/验收标准翻译成用例用 requirements-test-designer，需要接入自动化与 E2E 用 test-automation。Sliver（validation-gate）拥有最终验收门。 |
| `skill-governance` | `skill-catalog` | `skill-builder`**（已退役）**、`rule-harvester`、`wizard`、`target-constitution-setup`**（已退役）**、`target-runtime-setup`**（已退役）**、`setup-ts-deep-modules` | 技能/规则/宿主事实的治理都收敛到 skill-catalog：新建技能用 skill-builder，规则归位用 rule-harvester，目标项目宪法/运行时事实用 target-constitution-setup/target-runtime-setup，只有人能做的手动流程脚手架用 wizard；setup-ts-deep-modules 属源项目 in-progress 不得启用。 |
| `truth-and-planning` | `target-truth` | `product-spec-builder`、`dev-planner`、`to-spec`**（已退役）**、`to-tickets`**（已退役）**、`wayfinder`**（已退役）** | 计划与 spec 适配器只能投影到 target-truth，不得产生第二份 spec 真源。需求产物用 product-spec-builder，阶段计划用 dev-planner，把对话转 spec/tickets 用 to-spec/to-tickets，跨 session 的大块工作规划用 wayfinder。 |
| `ui-quality` | `ui-quality` | `design-maker`、`design-brief-builder`、`ui-ux-pro-max`、`impeccable`、`design-system`、`layout`、`polish`、`prototype` | UI 原技能各自独立、不复制正文；先做设计简报（design-brief-builder）再出稿（design-maker），视觉方向/色彩/字体用 ui-ux-pro-max 与 impeccable，token/组件用 design-system，布局/间距/收尾用 layout/polish，一次性原型验证用 prototype。profile 只组合调用，不产生第二套设计真源。 |

## 如何改变可用集合

1. 改 `provenance/SKILL-CLASSIFICATION.json`（`skills.<id>.readiness`，需要时同时调 `domain`）——这是**唯一**分类入口。
2. 重生成 catalog：`pwsh scripts/build-canonical-catalog.ps1 -RepoRoot <repo>`。
3. 重生成本索引：`pwsh scripts/build-capability-index.ps1 -RepositoryRoot <repo>`。
4. 跑门禁：`pwsh scripts/verify.ps1`。

不要手工编辑 `CANONICAL-CATALOG.json` 或本文件（两者都是生成物）。
