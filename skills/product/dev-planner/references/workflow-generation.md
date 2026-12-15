# 工作流程（生成模式）

> 来源：skills/product/dev-planner/SKILL.md 的 [工作流程（生成模式）]。
> 读取时机：从需求文档生成开发计划、执行光标、Phase 明细和验收记录时。

## 目录

- 加载阶段
- 技术验证阶段
- 分析阶段
- 输出阶段
- Plan Hygiene 自检
- 引导下一步

[工作流程（生成模式）]
    [加载阶段]
        目的：按主流程的加载协议定位本次规划依据和输出路径

        第一步：依赖检测
            执行 [依赖检测]

        第二步：加载 Product Spec
            读取 `productSpec` 中本轮相关内容，新项目默认 `docs/需求文档.md`
            提取：执行语境、术语与命名规范、非目标（本期明确不做）列表、测试与验证策略、产品类型、核心功能列表、辅助功能列表、AI 能力需求、技术方向、UI 布局结构、数据存储方式
            检查需求文档的 [待补充] 项，先查已确认记录。只询问影响本轮交付、验收或授权的未决项，其余保留到相关工作开始前处理

        第三步：加载 Design Brief（如有）
            需要设计约束时读取 `designBrief`，新项目默认 `docs/设计简报.md`
            提取：核心页面列表、视觉方向（影响组件拆分粒度）

        第四步：加载设计稿（如有）
            依 `ui-design-lifecycle.md` 选择已批准设计版本 `approved_version`，已开工按 `implementation_version` 追踪。核对规格、批准证据与同版文件清单，记录到计划对应验收项。探索稿、草稿差异只作待确认项，排除在任务与估算外
            工具断连时核对同版归档。版本缺失、换版未核清实施授权或依据冲突时，暂停受影响项，按迭代流程核对差异，独立任务继续
            如有已批准稿 → 按该版本提取：
            - 本轮已确认范围内的页面和变体清单
            - 各页面的组件构成和布局结构
            - 具体的交互元素和状态变体
            - 页面之间的跳转关系
            - 可复用组件列表
            依据当前规格核对页面与验收项，按已批准的页面结构估算工作量。遇到冲突先核实决定，范围或行为发生变化时先修订规格
            没有约定设计稿时，沿用已确认的 Spec 和适用的 Design Brief

        第五步：加载接口契约台账
            涉及接口时读取 `interfaceContracts`，新项目默认 `docs/接口契约.md`
            提取：已有业务能力、入口类型、契约入口、调用方、状态和说明
            本次涉及真实接口、服务入口、server action、fetch wrapper、IPC / event 通道或 schema，且核实尚无台账时，按项目约定补齐初始台账

        第六步：扫描已有代码（如有）
            复用 [旧项目接手] 的检查结果，按现有结构和技术栈增量规划。已有有效选型直接沿用，只有本次新增或改变的选型进入技术验证阶段

    [技术验证阶段]
        目的：确定并验证技术栈

        第一步：提取技术方向
            从 Spec 的技术方向章节提取推荐的技术栈
            同时提取 platform profile、language adapter、architecture profile、scaffold policy 和 fallback stack
            如 Spec 无明确技术栈 → 先扫描已有代码和工程文件；仍无结论时根据项目类型推荐并确认：
            - Web（纯前端）→ 可推荐 React + Vite + TypeScript + Tailwind，并确认 `scaffold policy = template`
            - Web（全栈）→ 可推荐 Next.js + TypeScript + Tailwind，并确认 `scaffold policy = template`
            - Desktop → 可推荐 Electron + Next.js + TypeScript + Tailwind，并确认 `scaffold policy = template`
            - Node CLI → 可推荐 Node.js + TypeScript + Commander，并确认 `scaffold policy = template`
            - Mobile / Backend / Library / 非 Node CLI → 推荐平台生态方案并确认，`scaffold policy` 默认 `platform-default`
            - 技术栈仍不明确 → 只问一个关键问题，不静默套 Web / Node
            同时提取或推断代码组织策略：
            - Web / Desktop 新项目 → 默认 `feature-first`
            - 已有项目 → 默认 `legacy-incremental`
            - CLI / CLI Agent → 本轮保持现有结构，不强行套 `feature-first`
            - Backend / Library / Mobile / 非 Node CLI → 默认 `平台默认结构` 或 `legacy-incremental`

        第二步：WebSearch 验证
            对照 [分析维度清单] 中的"技术栈确定"维度
            运用 [分析策略] 中的"WebSearch 验证法"
            验证框架版本、关键依赖兼容性、已知问题

        第三步：确认技术栈
            沿用仍有效的 Spec 和架构决定。仅在关键选择缺失或验证改变原取舍时，说明差异和推荐方案，请用户裁决
            输出确认的技术栈表

    [分析阶段]
        目的：分析功能依赖关系，拆分 Phase

        第一步：功能拆解
            按本轮验收项逐条列出可复用的已有能力、验证依据、缺口和必要回归
            按加载阶段核对过的版本和范围，逐项映射涉及的功能、页面、组件及文件。无设计稿约定时按正式规格和已有设计约束规划
            标注每个功能的：类型、依赖的其他功能、涉及的数据表、涉及的页面和组件

        第二步：依赖图构建
            运用 [分析策略] 中的"依赖图构建法"
            构建功能依赖图，识别先后顺序

        第三步：Phase 拆分
            运用 [分析策略] 中的"洋葱剥皮法"和"风险前置法"
            将功能按依赖顺序和优先级分组为 Phase
            运用"粒度校准法"检查每个 Phase 的粒度
            按产品验收节点组织交付，标明每个节点覆盖的 Phase、操作路径、预期结果与授权依据。需要先体验才能继续的操作单独设为更早的停止点

        第四步：充足度判断
            对照 [信息充足度判断]
            「必须满足」全部达成 → 进入输出阶段
            先查已确认记录，只有影响交付或授权的未决项才问用户

    [输出阶段]
        目的：生成目标项目开发计划文件

        第一步：加载模板
            读取 templates/dev-plan-template.md，填充时将模板中的示例路径、索引和恢复入口替换为本次定位的实际路径

        第二步：填充内容
            按模板结构填写：
            - 当前阶段、当前进度、下一步动作
            - 当前执行状态文件（`currentExecution`）
            - 执行语境表
            - 术语对齐（术语来源、本轮核心对象、禁用别名、回写规则）
            - 本轮术语变更清单（固定表头与固定枚举）
            - 测试与验证策略（默认策略、场景拆分、最小完成证据、回补规则）
            - 人工验收与回归保护（验收记录文件、状态枚举、用户确认规则、复验触发条件）
            - 接口契约治理（接口契约文件、统一入口原则、Phase 级登记规则和门禁命令）
            - 代码组织策略（`feature-first / legacy-incremental` + 适用边界）
            - 技术栈 Profile（platform profile、language adapter、architecture profile、scaffold policy、fallback stack 判断）
            - Phase 列表（编号 + 功能名 + 交付清单 + 关键文件 + 模块设计 + 不做边界/停止条件 + 验收标准）
            - 补充计划文档索引（拆分明细时登记 `planDetails`）
            - 技术栈表
            - 数据库表汇总（如有）
            - 开发规则
            - 如某个 Phase 预计跨多个 session、Task 数明显多于 3 个，或存在高风险中断点 → 按项目约定生成对应 Phase 明细
            - 即使未拆分明细，也按 templates/current-execution-template.md 准备唯一的 `currentExecution`。已有 doing/blocked 先对账，核实尚无活跃任务时才初始化为 idle

        第三步：自检
            运用 [分析策略] 中的"粒度校准法"再次检查
            核对本轮每个验收项的复用依据或对应任务。只规划缺口和必要回归，排除非目标和范围外功能
            确认每个 Phase 交付清单不超过 5 项、关键文件不超过 10 个（对照 `references/analysis-strategy.md` 粒度校准法阈值），Phase 总数不超过 10 个；任一超限即计划无效——先合并交付物或拆分为多期，重新自检通过后再输出，不得带超限计划进入引导下一步
            确认 Phase 顺序不违反依赖关系
            确认每个 Phase 的 `模块设计` 都写了职责、公共入口、依赖约束，而不是只写模块名
            确认 Phase 名、交付清单、关键文件说明和模块设计没有继续混用目标项目需求文档里已经禁用的别名
            确认目标项目开发计划已写出“测试与验证策略”，且除受控视觉微调和用户事前批准的特定文件类型外，每个新增或改变的可观察行为都拆成 RED-GREEN-REFACTOR；受控 T1 必须列出边界核对、既有 seam 结论、基线、同路径证据和副作用检查
            确认“人工验收与回归保护”和“接口契约治理”分别引用 `manualAcceptance`、`interfaceContracts` 的实际路径
            确认涉及真实 endpoint、service、public entry、server action、fetch wrapper、IPC / event 通道或 schema 的 Phase 已写明对应 `能力ID`、统一契约入口和 `check-api-contracts` 验证要求
            核对纯重构的前后通过基线。仅原型、生成代码或配置文件的 TDD 豁免须在实施前取得明确批准，写明替代验证、风险和恢复方案。已授权的受控视觉微调按上述边界验证
            如 `代码组织策略 = feature-first`，确认新 Web / Desktop 项目的关键文件没有重新滑回顶层 `components / hooks / lib`
            如 `代码组织策略 = legacy-incremental`，确认 Plan 没有偷偷把整个旧项目改写成全量迁移任务
            如启用了补充计划文档，确认开发计划中仍保留阶段划分、当前进度、文档索引和恢复入口
            如启用了补充计划文档，确认详细任务表统一使用 `todo / doing / blocked / done`，与 `currentExecution` 一致
            无占位符检查：扫描输出内容中是否包含 TBD、TODO、待补充、待确定、"类似 Phase/Task N"等占位符，如有则替换为具体内容

        第四步：Plan Hygiene 自检
            如仓库存在 `tools/plan-hygiene.ps1` 或 `tools/plan-hygiene.sh` → 运行自动评估
            - `clean` → 继续输出
            - `cleanup_recommended` → 在已授权范围内按项目约定精简、归档已完成的明细并更新索引，保留唯一状态记录
            - `cleanup_required` → 先修复本轮相关的索引、路径或主计划体积问题，超出授权时暂停受影响项

        第五步：输出文件
            按主流程「规划写回与校验」保存 `devPlan`、`currentExecution` 和本次生成的 `planDetails`，新项目创建或补齐 `.vibe-docs.json`
            按项目约定补建缺少的 `manualAcceptance` 和 `interfaceContracts`。验收记录列明确认依据、待验与回归路径，契约台账在核实无真实接口时登记 `暂无业务接口`
            读回计划、执行光标和本轮明细，核对索引、映射与实际文件，完成规划阶段校验
            如目标项目存在 `tools/check-api-contracts.mjs`，运行 `node tools/check-api-contracts.mjs <目标项目根目录>` 校验接口契约

        第六步：引导下一步
            交接时给出计划和光标的实际路径、已复用能力、本次缺口、下一任务、首个产品验收节点（操作与预期结果）、授权范围和阻塞项
            仅请求规划时交付计划。已明确授权实施的方案按原范围交给 `dev-builder`，否则先说明关键取舍和范围，请用户确认实施。
