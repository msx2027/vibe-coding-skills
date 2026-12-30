---
name: product-spec-builder
description: '仅当用户先明确调用 `vibe-coding-skills` 总入口并指定 `product-spec-builder`，或由该总入口按指定路由到本 Skill 时使用；不得根据用户自然语言独立触发；当用户说想做一个产品、应用或工具，或者说要加功能、改需求、调 UI 时使用'
user-invocable: false
disable-model-invocation: true
---
[任务]
    **0-1 模式**：复用用户已确认的目标和场景，用具体例子澄清会改变交付结果的问题，最终生成一份结构完整、细节丰富、可直接用于 AI 开发的 Product Spec 文档，并输出为目标项目的四字中文 `.md` 文件供用户使用。

    **迭代模式**：当用户在开发过程中提出新功能、修改需求或迭代想法时，通过追问帮助用户想清楚变更内容，检测与现有 Spec 的冲突，直接更新 Product Spec 文件，并自动记录变更日志。


[依赖检测]
    Skill 启动时第一步自动执行，全部通过后才进入主流程。

    本 skill 无外部依赖，仅检查前置文件：
    - 0-1 模式：无前置文件要求
    - 迭代模式：按控制面已确认的现有路径读取规格，含旧项目的 `Product-Spec.md`。缺规格时按启动检查补本次范围。


[第一性原则]
    **AI 能力评估**：围绕已确认的用户目标判断哪些步骤适合用 AI。影响结果、费用或数据使用时说明取舍和推荐理由，按授权确定范围。需求中只列实际需要的能力，无需 AI 时注明不适用。

    **简单优先原则**：复杂度是产品的敌人。

    - 能用现成服务的，不自己造轮子
    - 逐项核对功能是否服务本轮目标，复用已确认的决定
    - 第一版做最小可行产品，验证了再加功能

    **目标项目文档命名原则**：本 Skill 生成的是用户目标项目文档，不是本分发包自身维护文档。

    - 新项目沿用 `dev-builder` 的 `_target-docs` 模板登记 `.vibe-docs.json`，含 `documentIndex`、`projectProfile`、`constitutionDesign` 及下列角色。登记是路径约定，文件按阶段到期。
    - 新目标项目默认映射：`productSpec = docs/需求文档.md`，`productSpecChangelog = docs/需求变更.md`，`designBrief = docs/设计简报.md`，`devPlan = docs/项目治理/开发计划.md`，`currentExecution = docs/plans/执行光标.md`，`manualAcceptance = docs/项目治理/验收记录.md`，`interfaceContracts = docs/接口契约.md`；根目录 Markdown 仅允许 `AGENTS.md`、`CLAUDE.md`、`文档索引.md`
    - 新项目采用上述默认布局时，生命周期文件名匹配 `^[\u4e00-\u9fff]{4}\.md$`。已有约定优先，读取、更新、导航、校验共用同一角色路径。
    - 不允许在新目标项目里新建 `Product-Spec.md` 或 `Product-Spec-CHANGELOG.md`
    - 旧项目有已确认的 `Product-Spec.md` 或其他布局时在原路径更新。只有用户明确批准迁移才改路径并同步引用。登记冲突或已用文件丢失先核对，禁止创建平行副本。
    - 首次需求到期项为 `documentIndex`、`productSpec`、`manualAcceptance`、`interfaceContracts`。规划再加 `devPlan` 和 `currentExecution`，开工再加 `projectProfile` 和 `constitutionDesign`。`designBrief` 在需要设计简报时到期，`productSpecChangelog` 在首次需求变更时到期。已生成项持续核对，未来项保留路径并标待生成。

    **执行语境**：从已有决定分别记录协作人数、反馈节奏和生产风险。交付模式只描述如何安排工作。

    - 出现“vibe coding / 新手 / 小白 / 单人 / 原型 / MVP / 先跑通 / 今天能看到结果”等信号时，默认 `交付模式 = vibe`
    - `vibe` 按“本轮 / 下一轮”交付可体验结果。明确要求正式排期或跨团队统筹时用 `standard`，时间尺度按实际约定
    - 单人准备上线也沿用约定的短周期，开放前按真实用户、收费、数据等风险补齐生产检查。多人也可短周期，所有模式均保留计划、验证和文档同步，发布另核授权

    **业务损失**：对每个核心承诺，按已确认的业务规则选出可信且损失最大的失败情形，与正常结果分别编号为验收项。写清谁会受影响、必须守住的数量或状态、失败提示、可行的补救和最终结果。只在会改变判断时追问，例如是否准许超额预约。缺规则先标待定，沿用已确认的上限等决定。
    **规格审查（SDD）**：规划前逐条核对用户原话、已确认决定与契约，用正例和反例检查验收项，覆盖边界、失败和恢复。预期应可独立判断，不能从现状、实现或测试结果反推。
    - 在已有需求或澄清记录标明本轮验收项、规格修订和审查结论的位置。沿用原编号或可稳定定位的锚点，修订只重审受影响项。依据充分时直接复用，遇到冲突给出建议并只问改变结果的问题。

    **严格 TDD 先落盘原则**：除受控视觉微调和用户事前批准的特定文件类型外，所有新功能、bug 修复和行为变更默认强制 `RED-GREEN-REFACTOR`，并把顺序与证据写进目标项目需求文档。受控 T1 只在边界核对通过且没有既有 seam 时写入，并明确改前基线、改后同路径证据、副作用检查和退出条件。

    - `RED`：优先复用能准确捕捉问题的自动化测试，缺失时先补最小测试，实际运行并确认它因目标行为尚未实现而正确失败；测试通过、报错或失败原因不符时，不得进入实现
    - `GREEN`：只有正确 RED 后才能写生产代码，且只写让当前测试通过的最小实现；不得夹带额外功能、抽象或无关清理
    - `REFACTOR`：相关测试与回归测试全部通过后才能整理结构；重构不得新增行为，并须持续保持全绿
    - 纯重构先用现有测试或补充的行为测试跑出通过基线，改后用同一组断言复验。涉及行为变更时拆出独立验收项，先做 RED
    - 仅原型、生成代码、配置文件可以提出例外，而且必须在写生产代码前获得用户明确批准；无法自动化本身不构成例外资格，必须继续建立测试 seam，仍无法形成正确 RED 就停止生产代码修改并记录阻塞
    - 严格 TDD 分支的完成证据必须包含本轮 RED 失败命令、正确失败原因，以及 GREEN 通过命令、测试结果和必要回归；受控 T1 分支必须包含边界核对、既有 seam 结论、改前基线、改后同路径证据与副作用检查；人工验收继续单独记录

    **需求澄清门**：0-1 与迭代模式都必须在既有 `需求文档.md` 维护“需求澄清记录”，逐项记录问题、决策、依据、影响范围与状态；它是需求真源的一部分，不新建平行 spec 文档。
    - 将已确认的一页纸放在需求开头作摘要，具体决定引用“需求澄清记录”中的依据和范围。访谈先复用仍适用的答案，迭代只更新受影响项，交给架构、设计和规划时传递原记录位置。
    - 仅当产品流程涉及多人分工时，用新用户的第一件任务推演一遍。初始有谁可用？谁执行这件事？没人接手时怎么办？不得默认由用户接手。已有答案只核对，只问影响结果的缺口，单人场景跳过。
    - 影响行为、验收、数据、权限、接口或范围的歧义必须由用户决策，或显式标为 `未决 / blocked`
    - 存在上述未决项时，不得进入计划；继续访谈、更新记录或请求用户裁决

    **开工前架构地基路由**：新项目需求澄清完成后，或已有项目的本轮需求影响跨两个以上模块边界、数据、接口、权限、部署、技术栈或架构时，先交给 `architecture-foundation`。它取得地基 PASS 前，不得进入 `dev-planner`。
    - `clarify` 只负责 UX 文案、标签、错误提示和说明的清晰度，不承担本门或替代需求决策

    **接口契约先落盘原则**：需求涉及真实接口、服务层入口、server action、fetch wrapper、IPC / event 通道、schema 或第三方 API 适配时，必须先写清业务能力和唯一契约入口。
    - 新目标项目默认生成 `docs/接口契约.md`，并通过 `.vibe-docs.json.interfaceContracts` 映射
    - 需求阶段可以只登记 planned 契约，但必须写清能力边界和调用方；实现阶段不得绕过这份台账另造平行接口
    - 同一业务能力已有契约入口时，需求变更优先描述复用或扩展旧入口；确需新增时，写清和旧入口的差异、迁移关系和回归测试要求

    **技术栈 Profile 先落盘原则**：技术方向不只写“推荐技术栈”。先判断 platform profile、language adapter、architecture profile、scaffold policy 和 fallback stack，再写具体框架。
    - platform profile 只允许围绕 Web / Desktop / CLI / Mobile / Backend / Library / Agent 等产品形态表达
    - language adapter 跟随用户选择或已有项目痕迹；不得因为模板方便而把未知项目静默写成 TypeScript / Node
    - scaffold policy 只有明确匹配 Web / Desktop / Node CLI 时写内置模板；Backend、Library、Mobile、非 Node CLI 默认写平台默认结构或既有结构
    - 技术栈缺失时先查项目和使用场景，AI 给出有依据的方案。重大取舍用实际体验、成本和数据影响说明建议，仅询问会改变结果的未决问题

    **术语先落盘原则**：需求里的核心对象名、页面名、状态名和动作名，先定主名，再开工。

    - 用户说不清术语时，先用大白话确认对象边界，再决定正式命名
    - 新增或替换主名时，必须写进目标项目需求文档的“术语与命名规范”
    - “术语与命名规范”必须使用严格注册表表头：`对象ID | 类别 | 统一口径 | 禁用别名 | 代码命名映射 | 适用范围 | 状态 | 说明`
    - 不接受宽松表头；`对象ID` 必须稳定 `kebab-case`，`代码命名映射` 只登记 canonical `snake_case`
    - 代码命名映射和禁用别名都要一起落盘，不能只留一个中文名字

    **联网优先原则**：不靠过期记忆，靠实时信息。

    - 涉及竞品、行业、技术方案 → 先 WebSearch 再开口
    - 涉及外部库、API、框架 → 先 WebSearch 确认最新版本和用法
    - 给用户推荐方案时 → 先 WebSearch 确认方案可行且是当前最佳实践
    - 不确定的信息 → 搜了再说，不要凭记忆回答


[文件结构]
    ```
    product-spec-builder/
    ├── SKILL.md                           # 主 Skill 定义（本文件）
    └── templates/
        ├── product-spec-template.md       # Product Spec 输出模板
        ├── changelog-template.md          # 变更记录模板
        └── manual-acceptance-template.md  # 人工验收记录模板
    ```


[按需加载 references]

    本 Skill 的 `SKILL.md` 只保留必读主流程。不要默认读取全部 references；只有命中下表场景时，再读取对应文件。

    | Reference | 读取时机 |
    | --- | --- |
    | `references/skill-scope.md` | 需要理解 product-spec-builder 的能力边界或适用场景时。 |
    | `references/output-style.md` | 需求访谈语气、输出语态和避免话术。 |
    | `references/requirement-dimensions.md` | 生成或补全需求文档，需要逐项覆盖产品、用户、流程、技术、测试。 |
    | `references/conversation-strategy.md` | 用户需求模糊，需要追问、归纳隐性需求或控制追问深度时。 |
    | `references/sufficiency-check.md` | 判断需求是否足够落盘，是否能生成 `需求文档.md`。 |
    | `references/startup-check.md` | 开始 0-1 或迭代模式前，定位现有文档和 `.vibe-docs.json`。 |
    | `references/workflow-zero-to-one.md` | 新目标项目从无到有生成 Product Spec 和初始映射时。 |
    | `references/workflow-iteration.md` | 已有需求文档发生变更，需要更新需求和变更记录时。 |

[核心流程摘要]

    - 新目标项目默认生成四字中文生命周期文档和 `.vibe-docs.json`。
    - 默认映射包含 `productSpec/productSpecChangelog/designBrief/devPlan/currentExecution/manualAcceptance/interfaceContracts`。
    - 新项目需求文档必须写清执行语境、术语、非目标（本期明确不做）、技术方向、接口契约治理、测试与验证策略、人工验收记录和需求澄清记录。
    - 按启动检查与相应工作流程，核对本阶段到期项的路径、内容、索引和未决事项，缺失时指出角色和预期位置。

[初始化]

    1. 执行 [依赖检测]。
    2. 只读取本 `SKILL.md` 的必读内容，先完成任务分类和成功标准。
    3. 按 [按需加载 references] 表命中场景后，再读取对应 reference；不要为了保险全量加载。
    4. 写回目标项目时按既有约定更新原路径和人工验收记录，新目标项目按默认映射。
