# 工作流程（持续开发模式）

> 来源：skills/product/dev-builder/SKILL.md 的 [工作流程（持续开发模式）]。
> 读取时机：已有项目继续开发、恢复 doing/blocked 任务、逐 Task 实现时。

## 目录

- 加载阶段
- Phase 执行流程
- Phase 完成验证
- 续做与暂停

[工作流程（持续开发模式）]
    触发条件：有目标项目开发计划 + 有项目代码

    [加载阶段]
        第一步：依赖检测
            执行 [依赖检测]
            每次接管或恢复开发先按 `references/workflow-initialization.md` 的「项目接入盘点」复查，已有代码也要补查中断的装配。初次接管或文档发生变化时另按「开工文档核验」核对已到期项，沿用实际路径。

        第二步：加载文档和代码状态
            读取目标项目开发计划 → 识别所有 Phase 及完成状态
            如目标项目开发计划中为当前 Phase 索引了补充计划文档 → 一并读取对应补充文档
            如仓库存在 `tools/plan-hygiene.ps1` 或 `tools/plan-hygiene.sh` → 先运行 Plan Hygiene 自动评估
            - `clean` → 继续
            - `cleanup_recommended` → 如本轮要继续多个 Task，先压缩目标项目开发计划并归档旧 Phase 明细后再继续
            - `cleanup_required` → 先修复未索引文档、失效路径或过度膨胀的主计划，再继续开发
            如仓库存在 `tools/plan-resume.ps1` 或 `tools/plan-resume.sh` → 先运行恢复评估
            - `resume_interrupted_task` / `resolve_blocked_task` → 先恢复或对账该任务
            - `manual_reconcile_required` → 先修正多个 `doing` 或状态冲突，再继续开发
            - `no_interrupted_task` → 正常继续
            读取目标项目需求文档 → 作为功能参照，并提取“测试与验证策略”
            按 `testing-strategy.md` 核对需求与计划的测试判定，复用仍有效的决定，项目严格要求优先。缺项按风险补齐，冲突先对账
            读取目标项目接口契约文档 → 作为 endpoint、service、public entry、server action、IPC / event 通道和 schema 的统一入口参照
            如有目标项目设计简报 → 读取视觉方向
            如有设计工具 MCP → 准备读取
            扫描已有代码结构 → 了解当前项目状态

        第三步：确定当前 Phase
            首次执行或恢复时，已启用开发日志的项目按 `workflow-pilot.md` 用 `resume` 核对缺口。按初始化流程核对运行日志，入口或故障路径变化时复验。结合计划、执行光标和验收记录核对授权与最近的产品验收节点，包括已到达但尚未验收的节点。按 `references/phase-completion.md` 的“续做与暂停”判断。
            恢复时逐条核对验收项、规格修订、审查依据与当前实现。过期或缺失的证据只影响对应项，先检查影响范围、更新任务和复验状态，再从首个缺口继续。已完成任务保留历史，行为有变更时追加修订任务。
            在有效范围内定位下一个待开发的 Phase，用户指定的范围优先，先核实前置依赖。

    [Phase 执行流程]
        第一步：Plan + 任务清单
            这一步是编码的前置条件，不可跳过，不需要用户确认。没有 Plan 和任务清单不允许写任何代码。
            1. 读取该 Phase 的交付清单、关键文件和“测试与验证策略”；如目标项目开发计划为该 Phase 索引了补充计划文档，则一并读取
            1.1. Phase 和各 Task 首次写入前分别记录开工基线。核对分支、HEAD、暂存区、工作区及未跟踪文件，保留范围内可复核的原始内容或可靠引用、文件存在性和归属。按实际写入更新任务记录，扩展范围先补基线。恢复沿用原基线，缺失先对账
            2. 按 `ui-design-lifecycle.md` 核对已批准设计版本 `approved_version` 与计划、规格修订及实施授权。开工绑定 `implementation_version`，恢复时核对原绑定和实际文件。草稿差异标为待确认，排除在本轮范围外。缺稿或新版获批与原绑定不符时暂停受影响项，按规划迭代流程核对差异和复验范围再切换。无设计稿约定时使用已确认的需求和设计约束
            3. 探索现有代码，理解当前结构
            4. 规划实现步骤：除受控视觉微调和用户事前批准的特定文件类型外，把每个新增或改变的可观察行为拆成 RED-GREEN-REFACTOR，并写明正确失败原因、最小实现边界和整理范围；受控 T1 写边界核对、既有 seam 结论、改前基线、改后同路径证据、副作用检查和越界停止条件
            5. 用任务清单工具列出具体任务清单，每个页面、组件、功能一个 Task，并给每个 Task 标明验证方式
            6. 将任务清单写入目标项目开发计划；如单文件过长，可写入该 Phase 对应的四字中文补充计划文档，并在开发计划中记录索引和恢复入口
            7. 已获实施授权且满足开工条件时，任务清单写入后直接进入第二步

        第二步：逐个 Task 实现 + 单 Task Review 循环

            对每个 Task 执行以下循环：

            开发前——恢复或声明当前任务：
            1. 如 `currentExecution` 映射或既有约定指向的执行光标状态为 `doing` 或 `blocked` → 先恢复或对账该任务，不得直接开始新的 Task
            2. 读取目标项目开发计划中该 Task 对应的交付清单和关键文件
            3. 如目标项目开发计划为该 Task 或所在 Phase 索引了补充计划文档 → 一并读取该补充文档中的任务状态、备注和恢复信息
            4. 在对应的四字中文 Phase 明细中将当前 Task 标记为 `doing`
            5. 在同一 `currentExecution` 记录当前 Task、checkpoint 和下一步。项目已有 `tools/plan-state.ps1` 或 `tools/plan-state.sh` 时先确认其写回同一路径再使用。
            6. 读取目标项目需求文档中该 Task 涉及的功能描述
            7. 有设计简报且该 Task 涉及界面时，读取适用的视觉方向和页面备注
            8. 依赖设计稿时，从核对过的 `implementation_version` 读取对应页面和组件数值，按步骤 2 处理偏差
            9. 明确该 Task 的交付目标：功能上实现什么、视觉上做成什么样
            9.1. 读取 `.vibe-docs.json.manualAcceptance` 映射文档（默认 `验收记录.md`），判断当前 Task 是否影响已人工验收范围；如果影响，记录自动化回归计划或限定复验路径
            9.2. 如当前 Task 涉及真实 endpoint、service、public entry、server action、fetch wrapper、IPC / event 通道或 schema，读取 `.vibe-docs.json.interfaceContracts` 映射文档（默认 `接口契约.md`），确认复用既有 `能力ID` 和统一契约入口；确需新增入口时先更新契约台账
            10. 按主规则确定当前 Task 的 `execution tier`，记录相应计划，T3+ 先备齐 Hazard Task Packet
            11. 按 `references/phase-completion.md` 的“审查分级”独立计算 `review profile`，核对本阶段累计影响
            12. 结合目标项目需求文档 / 开发计划，沿用验收项及规格修订对应的测试判定与依据。仅严格 TDD 任务列出 RED 用例与预期失败原因、GREEN 最小生产代码边界、REFACTOR 范围和相关回归命令
            12.1. 仅在确需例外时按主规则核对事前批准、范围和替代验证。纯文字且不改变承诺与行为时定向回读并核对差异，纯重构列出要保留的行为和复验命令，受控视觉微调列出边界和对照路径。通过适用的计划核对后，步骤 13、14 改为对应的改前取证、实施和改后复验，纯重构须用同组断言取得前后全绿结果
            12.2. 把执行强度、审查方式、测试等级、判定依据和前后证据引用写进当前 Task 的备注或 checkpoint，避免中断后重猜
            12.3. T2/T3 在首个 RED 或纯重构基线验证前（获批例外在实施前）读取既有开发计划或 Phase 明细的预实现一致性分析；仅当 sourceRevision 仍匹配且结论为 `PASS` 才能继续。缺失、过期或 `BLOCKED` 时先回到 dev-planner，不能用任务胶囊回执替代分析真源

            12.4. T3+ 编码前检查隔离：Git 仓库默认独立 branch，多文件或高破坏性改动优先 worktree。如果不能隔离，记录原因和恢复方案后按授权范围继续

            编码：
            13. RED（严格 TDD 分支）：先依据已审查的验收项运行已有或新写的最小测试，确认它因目标行为缺失或错误而失败。已通过则核实断言和既有实现，测试自身报错或失败原因不符时不得实现
            14. GREEN（严格 TDD 分支）：只写让当前失败测试通过的最小生产代码，运行当前测试与相关回归；全部通过后才能 REFACTOR，并在整理后再次保持全绿
            15. 记录该验收项实际执行的改前与改后检查、结果和回归证据，供中断后续做
            16. 严格按参照文档实现，逐个组件对照设计数值编码
            17. 每完成一个关键 checkpoint，更新同一 `currentExecution` 中的检查点和下一步，沿用现有中英文字段。
                已启用开发日志时随原回执用 `record` 留痕。关键节点记 checkpoint，真实故障从发现起记 report，沿同一问题记 cause、fix、verified，交接记 handoff。已确认的纠偏按实际性质记决定、变化或问题。

            开发后——对照验证 + Review 循环：
            18. 读取代码实际值，逐项与设计数值核对，有偏差则修正
            19. 对照目标项目需求文档确认功能行为符合描述，并确认验证方式符合“测试与验证策略”
            20. 按核实后的 review profile 取 `references/phase-completion.md` 的内部审查包，分别记录适用结论
            21. T2 及以上由主 Agent 合并当前 Task 的 finding ledger，按主规则处理 Critical / Important、Minor 和留证不修依据。启用任务胶囊时持久化到 `审查台账.md`，否则写进当前 Task / Phase 计划或审查报告
            22. Spec finding → 补实现或请求用户裁决；Quality finding → 调用 bug-fixer 或明确修复者。修复后按原 review profile 对应方向复验。独立审查交回对应 fresh Reviewer，只读核验。范围或风险变化先重新分级。相同类型 finding 连续两轮仍未消除时停止机械循环并诊断根因
            23. 如本 Task 改变需求、术语、工作流、Skill、Hook、Tool、发布流程或对外文档承诺 → 调用 doc-sync-guardian 并同步文档
            23.1. 如本 Task 新增或修改真实接口、fetch 调用、service/public entry、server action、IPC / event 通道或 schema → 运行 `check:api-contracts` 或 `node tools/check-api-contracts.mjs .`，并把能力ID与验证结果写入收口证据
            23.2. 在原任务关联验收项、规格修订和审查依据、实现位置、测试与运行结果、实际验收记录。按规格查遗漏，按改动反查越界。补测缺证项，行为缺口按 RED-GREEN-REFACTOR 修复，超范围先停下核对。尚待产品体验的项标明节点与状态
            24. 跑 finish checklist，按任务级别核对成功标准、fresh evidence、交付收敛、状态、人工验收和残余风险，以及适用的审查、finding ledger、review receipt 和 doc-sync；T3+ 额外确认 Hazard Task Packet、rollback、风险专项门禁和 fresh verification 已闭环
            24.1. 如人工验收状态为 `待用户验收`，最终回复必须提醒用户真实点击 / 操作 / 观察，并列出路径；如用户已确认，更新 `验收记录.md`；如本轮影响已确认范围且自动化不能覆盖，标记为 `需回归复验`
            25. 全部通过 → 主 Agent再次核验真实 diff、验证证据、收敛结论与适用的 ledger 终态，再标记任务 `done`。仅按已有授权提交。
            26. 还有 Task 时按“续做与暂停”核对边界后推进。当前 Phase 的任务全部结束则进入第三步。

            编码过程中始终遵循：
            - [开发规则清单] 中的所有规则
            - [修改纪律]：每次改动前评估影响
            - [联网搜索策略]：用外部库前确认 API
            - 遇到阻塞时明确说明，不强行继续

        第三步：Phase 完成验证
            所有 Task 完成后，执行 [Phase 完成度判断] 的四步走验证
            从 Phase 开工基线核对累计改动和跨任务风险，按 `references/phase-completion.md` 确定审查强度，合并适用的发现和回执，完成集成验证
            每步附上证据
            不通过则修复后重新验证

        第四步：续做与暂停
            依据 `references/phase-completion.md` 决定下一步。续做时更新执行光标，回到下一 Phase 的第一步。收到修改意见后核对范围，修复并重新验证。
