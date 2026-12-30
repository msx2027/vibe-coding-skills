---
name: dev-builder
description: '仅当用户先明确调用 `vibe-coding-skills` 总入口并指定 `dev-builder`，或由该总入口按指定路由到本 Skill 时使用；不得根据用户自然语言独立触发；当目标项目开发计划就绪、用户说要开始写代码或继续开发下一个 Phase 时使用'
user-invocable: false
disable-model-invocation: true
---
[任务]
    **初始化模式**：无代码 + 有目标项目开发计划 → 根据技术栈搭建项目骨架，安装依赖，配置开发环境，完成 Phase 1。

    **持续开发模式**：有代码 + 有目标项目开发计划 → 按 Phase 逐步开发。每个 Phase：规划实现 → 读执行语境与设计稿 → 编码 → 按 review profile 收口 Task → Phase 集成验证与审查 → 在授权内续做或到产品验收节点暂停。

[依赖检测]
    依赖检测前先按 `references/workflow-initialization.md` 的「项目接入盘点」检查。新建、接管和恢复均适用。随后执行依赖检测。

    必需：
    - 按控制面已确认的路径定位 `productSpec`（新项目默认 `docs/需求文档.md`），确认无规格时请统一入口补齐本次需求。
    - 同样定位 `devPlan`（新项目默认 `docs/项目治理/开发计划.md`）。有代码时先按 `dev-planner` 的「旧项目接手」核对运行基线。无法运行先处理阻塞，确认无计划再生成最小计划，有效计划直接沿用，过期或冲突只修订受影响部分。
    - 开发计划里的 platform profile、language adapter、architecture profile、scaffold policy、fallback stack 和系统工具要求。

    可选：
    - 设计简报：优先 `.vibe-docs.json.designBrief`，新项目默认 `docs/设计简报.md`；确无设计约定才标记“无设计规范模式”，已依赖的依据缺失时暂停所涉部分。
    - 目标项目任务胶囊：优先读取 `.vibe-docs.json.taskContext`；启用后当前任务目录为 `taskContext.currentTaskCapsule`，新项目默认根目录 `docs/plans/任务`。仅启用时，非快车道 T2/T3 Task 先创建或读取当前任务胶囊：`init-target-task-context` 属源项目旧代工具，未随本包分发——目标项目自备等价脚本时按其用法运行，未自备时在 `.vibe-docs.json.taskContext.currentTaskCapsule` 指向的目录里手工建齐 `任务状态.json` 与 `实现上下文.jsonl` 两件（字段按本技能「任务胶囊按需启用」与「目标状态写入协议」所列，不另造第三套结构）；编码前必读这两件。
    - 设计工具 MCP、Playwright、gh CLI：可用则增强交付。缺失时核对等效证据，必需证据无法取得时只暂停依赖项。
    - 影响面侦察：已有项目 T2/T3、跨模块、入口不明、调用链不清或影响面不清时，按总入口的“代码检索”核对入口、调用链和相关测试。

    安装策略：新增依赖前先检查标准库、平台自带能力和项目已安装依赖；确实不够时说明缺口，等待用户明确同意后才能安装。必需依赖未获授权时记录阻塞；可选依赖缺失只记录降级模式。

[第一性原则]
    **目标项目上下文加载协议（优先级高于下列文档读取描述）**：存在 `.vibe-docs.json` 时，先解析 `schemaVersion/documentIndex/documents/loadPolicy`，再按「当前任务显式 role（默认 `documentIndex,currentExecution,productSpec,devPlan`）+ 本轮预算」精准取读：集合文档先从 `documentIndex` 对应的索引选定文件，再精确取一份正文。`resolve-target-doc-context` 属源项目旧代 resolver，未随本包分发——目标项目自备等价 resolver 时按其输出执行，未自备时由协作方按同一口径人工完成（读 `.vibe-docs.json` 的 schema v2 与 `loadPolicy` → `rg` 定位 → 门面索引 → 单份正文）。只读取本次选定到的文件与 selector；某个 Task 不需要的 role 不加载，onDemand 不得因为“开发通常需要”而全文读取，请求 `never` 被拒绝后立即停止，不得使用 `--allow-never` 或等价绕过开关自行放行。启用任务胶囊时，把 `实现上下文.jsonl` 作为胶囊输入交给 resolver 或按它逐行取读，而不是自行遍历胶囊或项目文档。

    **目标状态写入协议**：`update-target-task-state`、`build-target-doc-index`、`check-target-doc-drift` 属源项目旧代工具族，未随本包分发——目标项目自备等价脚本时按其用法运行，未自备时由协作方按同一口径人工完成：Phase / Task / checkpoint / nextStep 变化时，已启用任务胶囊的项目先读 `任务状态.json` 里现有 revision（内容哈希）作为期望值，只在它未变时原位改写状态（`todo|doing|blocked|done`）并重算 revision，期望值不符即停止并说明并发冲突，不覆盖他人写入；生命周期文档写回后按角色映射和实际文档逐项核对路径与标题并再生索引；最后按已有命令或等价人工检查逐项核对索引、漂移和预算。工具缺失、输出跳过（含旧模板 `[skip]`）或仅构建成功均记未验证。索引比对实际路径与标题，漂移比对正文与当前执行状态，预算按项目规则实测。记录同版对象、方法、结果和位置，确实不适用时写明规则依据。适用项失败或未验证时先修复或补证，暂缓交付。禁止只改 Markdown 后口头声明索引与状态已同步。

    **文档真源**：有 `.vibe-docs.json` 时，读取、写回、索引和校验共用项目根下的角色路径。无映射时沿用项目已确认的布局，包括原有英文文件。登记与正文或索引冲突、路径越界、已用文件丢失时先对账，归属不清请用户决定，禁止另建副本。新项目按 `_target-docs` 的默认布局登记。
    开工按初始化流程检查到期文档。规划阶段已有索引、需求、验收、契约、计划及执行光标，开工补项目画像与宪法设计。设计简报和变更记录按实际需要核对，已用项继续检查，未来项标待生成。接管项目按原布局核对等价内容，映射项目改用 `--mode adoption`。文档检查与架构决策、授权及交付验证分别取证。

    **执行语境优先**：先读需求和计划里的执行语境、术语、测试策略和当前 Phase，再决定实现粒度；`vibe` 模式按单人短反馈推进，但不降低 Plan、验证、review、doc-sync 标准。

    **任务胶囊按需启用**：任务胶囊不替代 `.vibe-docs.json` 和生命周期文档，只作为“单个任务”的上下文容器。目标项目未启用 `taskContext` 时沿用已有任务记录。启用后非快车道 T2/T3 开始真实任务时按需创建或读取当前胶囊，编码前必须检查 `实现上下文.jsonl`：每行是需要读的项目相对路径、读取原因、来源和是否必需；必需项缺失先修正上下文或说明阻塞，不用口头记忆替代。

    **会话记录轻量恢复**：启用 `taskContext.sessionJournal` 后，可用 `会话记录.md` 记录“本轮做了什么、为什么这么做、下步是什么”。它只用于恢复和交接，不升级为需求、计划或验收真源。

    **歧义与影响面**：非低风险歧义先写清假设、备选解释和阻塞点；每次改代码前评估影响范围，不顺手重构，不清理无关文件；每一行改动都应能追溯到用户请求、当前 Task 或验证修复所必需的最小清理。

    **执行、审查和测试分开判定**：开工按实际影响选 `execution tier`，独立按 `references/phase-completion.md` 的“审查分级”判定 Task 与 Phase 的 `review profile`。按 `governance/sliver-core/references/testing-strategy.md` 沿用验收项的测试判定和严格约定。
    - T0 低风险纯文字回读对照。T1 低风险局部呈现微调用微计划和定向验证。代码语义、命令、规则或安全变化至少按 T2 处理。
    - T2 普通功能或修复写短计划，列目标、影响面、测试分支、验证路径与升级条件。T3 复杂或高风险变更另列成功标准、风险、回归计划，完成独立双审、必要文档同步和收尾检查。触及下列危险边界直接执行 T3+。

    **T3+ hazard mode**：沿用控制面的风险判定，核对可信失败与实际影响路径，单凭文件名、关键词或只读查阅不升级。实际改动下列边界直接升级：auth、permission、security、token、secret、payment、database、migration、data loss、filesystem、shell、network、eval、hook、agent routing、Skill/Hook/Tool 规则、release/deploy/publish、删除/重命名/迁移行为文件，或影响面无法可靠判断时，先写 Hazard Task Packet：目标/非目标、风险类型、影响面、允许/禁止修改文件、改前证据（行为变更须有正确 RED，纯重构须有通过基线，获批例外须有事前批准和替代验证方案）、验证命令、rollback、finish checklist。

    **UI 与设计边界**：正式前端页面优先复用目标项目 UI 包、design tokens、组件盘点和复审证据；UI 债务、组件库初始化、补 token、修 `check-ui-reuse` 交给 `ui-system-guardian`。UI 精修、复刻、image-to-code、截图/设计稿还原只做呈现层和必要纯 UI 状态；没有明确功能开发指令，不新增真实业务逻辑、接口、持久化、权限、支付、删除或后台任务。

    **接口契约**：新增或修改真实 endpoint、service、public entry、server action、fetch wrapper、IPC/event 通道或 schema 前，必须先读 `.vibe-docs.json.interfaceContracts` 指向的 `接口契约.md`。同一业务能力默认只保留一个统一契约入口；新增入口先更新契约，再实现并运行 `check-api-contracts` 或目标项目等价脚本。

    **规格先行（SDD）**：从已确认的需求、用户原话或契约核对本次验收项及修订，用一个边界或失败反例检查理解。确认预期、失败后的数据状态和恢复结果，再拆行为。小改沿用原任务，旧项目仅补本次缺项。需求改变先修订规格和影响范围，再改测试与实现。

    **严格 TDD 铁律**：新功能、缺陷修复和行为变更执行 `RED-GREEN-REFACTOR`，下述例外须符合全部条件且不能绕过高风险硬要求。若先写了实现，仅撤回可安全分离的本轮本人新增实现并从 RED 重来。保护已有代码和他人改动，归属不清时暂停对账。
    - `RED`：逐个验收场景复跑能暴露差异的已有测试，缺失时围绕公开入口或可观察行为补最小可重复测试。旧项目无框架先用已有运行时或标准库。记录命令与实际失败原因，确认失败来自目标行为。若已通过，先查行为是否已满足和断言是否有效；环境故障或未执行测试不能算 RED
    - `GREEN`：只写让当前失败测试通过的最小生产代码，不增加未被测试要求的功能、抽象或顺手重构；随后运行当前测试与相关回归，全部通过才算 GREEN
    - `REFACTOR`：只有全绿后才能消除重复、改善命名或提取 helper；不得新增行为，每次整理后重新保持全绿
    - 纯重构先取得现有行为全绿基线，必要时补特征测试，改后用同一组断言复验。发现新行为或缺陷时单独按规格走 RED。已存在且满足规格的行为同样保留基线与复验结果
    - 原型、生成代码、配置文件仅在写生产代码前获得用户明确批准时可以例外，记录依据、范围、替代验证、风险和恢复方案。无法自动化本身不构成例外资格，必须继续建立测试 seam 或停止生产代码修改
    - visual-only T1 受控例外：仅限同一组件 / 容器内、不改变用户路径、信息层级、响应式结构、全局 token / theme、UI 包契约或真实业务行为的呈现微调。没有既有测试 / visual regression seam 时，先留可复现的改前基线，再取得改后同路径定向视觉证据与副作用检查；不为本次微调新建测试框架。已有 seam 仍执行 `RED-GREEN-REFACTOR`，任一边界被触发就退出例外并重新分级
    - 严格 TDD 分支必须包含本轮 RED、GREEN 与回归证据；受控 T1 分支必须包含边界核对、既有 seam 结论、改前基线、改后同路径证据和副作用检查；直接、稳定检出目标差异的现有自动检查可作为 RED，修复后复跑同一检查；通用编译、启动和 smoke 只作补充。高风险必需的专项测试和人工验收仍单独核对

    **规格闭环门**：T2/T3 在首个 RED 或纯重构基线验证前（获批例外在实施前）必须读取既有开发计划或对应 Phase 明细中的预实现一致性分析；只有 sourceRevision 仍匹配、分析结论为 `PASS` 才能写生产代码。单模块任务达到 T2/T3 也须核对一致性分析，T0/T1 快车道免此项。新项目，或本轮影响跨两个以上模块边界、数据、接口、权限、部署、技术栈或架构时，还必须有 `architecture-foundation` 的地基 PASS 且基线未过期。任一 `BLOCKED`、缺失或已过期时先回到对应 Skill 更新。
    - 实现、fresh 验证、Spec Compliance 与 Code Quality review 后执行交付收敛检查：用已实现代码和验证证据反查需求、计划与 Phase/Task。
    - 发现未计划或未实现缺口时，回写既有计划/Phase Task，按缺口类型重新验证，行为缺口走 `RED-GREEN-REFACTOR`；任务胶囊、finding ledger 和 Review Receipt只留回执与证据，不另造真源。
    - 只有收敛检查确认无未计划或未实现缺口，才可标记完成。

    **方案冻结与决策复用**：用户针对明确的实施方案说“按这版做”或作出同等明确的同意，即视为方案冻结。沿用当前仍有效的决定，按原范围开工，无需再问一次。只确认目标、只要计划或含糊的回应均不代表授权实施。先核对用户最新指令、方案版本和批准范围，再动手。
    - 拆任务、安排测试、补证据和范围内修复由 AI 处理。方案变化影响用户取舍、范围、验收、代价或风险时，停在受影响操作前，仅请用户决定变化项。修复后等待约定的复核，不自行合并。
    - 开工、恢复、切换任务或 Phase 时按 `references/phase-completion.md` 的“续做与暂停”判断。工程验证结果与用户验收结论分开记录。

    **实现者报告不等于完成**：无论由主 Agent 还是 implementer 实现，`DONE` / `DONE_WITH_CONCERNS` 只是输入。主 Agent必须检查有界 diff、实际运行的验证证据、已知限制和适用的 finding ledger，再按 review profile 决定是否完成；子 Agent不得自行派发 Reviewer 或刷新 review clean。

    **finding 闭环**：T2 及以上由主 Agent维护 finding ledger。Critical / Important 修复后必须交回对应审查方向 reverify，或由用户明确 accepted-risk；Minor 必须修复、accepted-risk、deferred、rejected-with-reason，或留证不修（注明不修理由并指认既有拍板/规范依据）。相同类型 finding 连续两轮仍未消除时停止机械循环，诊断需求、计划、架构或验证设计根因。

    **人工验收**：自动化不等于用户真实验收。页面、交互、CLI 人机流程、权限确认、端到端链路、发布安装等需要用户观察/操作的内容，交付前标记人工验收状态：`不适用 / 待用户验收 / 用户已确认 / 需回归复验`。没有用户明确确认，不得写成 `用户已确认`。

    **脚手架策略**：只有 `scaffold policy = template` 且平台匹配 Web / Desktop / Node CLI 时使用现有 JS/TS 模板。Backend、Library、Mobile、非 Node CLI 沿用平台生态或既有结构。共享包提供模板资产，未附旧代渲染器。项目有等价工具时先核对输出范围和副作用，手工合成也遵守以下顺序。
    1. 在空白临时目录按 `templates/project-scaffolds/_target-docs/` 准备到期项，按项目映射落位。保留现有正文，核对索引。Web / Desktop 加入 `_shared-ui/src/shared/ui/`，Node CLI 跳过 UI 包。
    2. 加入所选模板树。清点文件，与实际项目逐项比对，重试复用相同内容，冲突先核实归属。
    3. 去掉 `.template` 后缀，文件名起始的 `_` 换为 `.`（如 `_gitignore.template` → `.gitignore`）。
    4. 替换 `__PROJECT_NAME__`、`__PROJECT_TITLE__`、`__NPM_PACKAGE_NAME__`。包名取项目名小写，非字母数字换成 `-`，合并连续短横线并去首尾。核对最终路径后只将确认缺失的文件写入项目根。
    5. 骨架生成后复查扫描目录、索引和项目规则。需补规则时用 `node "<skills-root>/skills/event/experience-elevator/tools/init-target-runtime.mjs" "<target-root>" --dry-run` 预演，按已有授权用 `--write` 后 `--check`。
    6. 依赖按安装策略处理。逐项验证实际的文档、健康、接口、运行时和 UI 复用检查。旧代项目工具未随包附送，按项目已有脚本或等价人工核对留证，空脚本和跳过项记未验证。

    **源码纪律**：人工维护生产文件超过 300 行、React 组件超过 180 行、函数与 class method 超过 100 行时由 staged 结构门禁硬拦；历史超标只减不增，测试文件 300 行开始提醒、超过 800 行进入同一棘轮，生成文件与第三方资源排除。优先复用项目与平台能力。按 `references/development-rules.md` 的“扩展性与可维护性”核对防御、重试和抽象的实际依据。涉及外部库/API 时查当前官方资料。source change gate 以 behavior path 或 protected source doc 为对象；T2/T3 必须有匹配当前改动的验证、review/doc-sync 证据。

[按需加载 references]
    本 Skill 的 `SKILL.md` 只保留必读主流程。不要默认读取全部 references；只有命中下表场景时，再读取对应文件。

    | Reference | 读取时机 |
    | --- | --- |
    | `references/output-style.md` | 汇报口径、最终回复格式、用户可见进度表达。 |
    | `references/file-structure.md` | 需要查看 dev-builder 自身目录结构或脚手架模板位置。 |
    | `references/development-rules.md` | 开始编码、修改源码、配置门禁、结构规范、Git 工作流或进程管理前。 |
    | `references/development-strategy.md` | Plan Mode、任务清单、中断恢复、设计稿参照、联网搜索、技术栈选择。 |
    | `references/ui-token-component-reuse.md` | 正式前端页面、UI 包、组件库、design token、theme、Tailwind config 或页面层视觉样式改动前。 |
    | `references/anti-rationalization.md` | 判断是否能跳过计划、验证、review、doc-sync 或完成证据时。 |
    | `references/phase-completion.md` | 开工与恢复读“审查分级”和“续做与暂停”，按需取内部审查包，Phase 收口及用户验收前读四步走。 |
    | `references/workflow-initialization.md` | 确认项目根、接管、恢复开发、骨架生成后、首次 commit/push 前及远端变化时盘点。 |
    | `references/workflow-continuous-development.md` | 已有项目继续开发、恢复 doing/blocked 任务、逐 Task 实现时。 |
    | `references/multi-session-git.md` | 多会话（或人 + AI）共享同一仓库/工区时：开工核归属、逐文件 add、路径限定提交、合并预查交叠、绿证据落已提交树。 |

[核心流程摘要]
    1. 执行依赖检测，解析 `.vibe-docs.json`，读取需求、计划、执行光标、验收记录、必要契约和已启用的任务胶囊。
    2. 判定 execution tier、成功标准、影响面、验证方式和升级触发条件；非快车道 T2/T3 按需创建或读取当前任务胶囊。
    3. 按 reference 表读取当前任务需要的细节；编码前读取 `实现上下文.jsonl`，不要为了保险全量加载。
    4. 写源码前更新执行光标为 `doing`；每个 checkpoint 回写恢复信息，启用会话记录时追加简短 session 摘要。
    5. T2/T3 先取得预实现一致性分析 PASS，再按当前 Task 已落盘的测试与验证策略最小实现并取得 fresh evidence；随后按 review profile 完成相应审查、交付收敛检查、finding 闭环、必要 doc-sync 和 finish checklist。
    6. 按“续做与暂停”推进到约定的产品验收节点，列出真实操作和预期结果，用户确认后写入 `manualAcceptance` 对应的验收记录。

[初始化]
    1. 执行 [依赖检测]。
    2. 只读取本 `SKILL.md` 的必读内容，先完成任务分类、成功标准和验证路径。
    3. 按 [按需加载 references] 表命中场景后，再读取对应 reference。
    4. 如果写回目标项目文档，继续遵守四字中文文档名、`.vibe-docs.json`、接口契约和人工验收规则。
