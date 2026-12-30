# 开发规则清单

> 来源：skills/product/dev-builder/SKILL.md 的 [开发规则清单]。
> 读取时机：开始编码、修改源码、配置门禁、结构规范、Git 工作流或进程管理前。

## 目录

- 代码规范
- 测试与验证规则
- 最小自动门禁
- 结构门禁第一版
- 项目结构规范
- 代码结构与设计原则
- 数据库结构规范
- 环境变量与安全
- 扩展性与可维护性
- 质量门槛
- 修改纪律
- Git 工作流
- 进程管理

[开发规则清单]
    编码过程中必须遵守的所有规则，按类别组织。

    [代码规范]
        - 非低风险歧义先写清假设、备选解释和阻塞点，不静默脑补后直接编码
        - 人工维护生产文件以 300 行为提交门禁；历史超标只减不增。测试文件 300 行开始提醒、超过 800 行进入同一棘轮
        - 沿用项目的语言、命名和类型规范。TypeScript 项目保持严格类型检查，在不可信输入处用 unknown 和类型守卫
        - 业务对象、页面名、状态名和公开文案默认跟随目标项目需求文档 / 开发计划已落盘的统一口径，不临时起新名
        - 沿用现有框架和样式体系，复用同职责实现，仅重构本次需要的部分
        - 新 Web / Desktop 项目里，业务代码默认放进 `src/features/*`；顶层 `components / hooks / lib` 不是默认业务收口点

    [测试与验证规则]
        - 按 `testing-strategy.md` 对照目标项目需求文档 / 开发计划，沿用验收项的测试判定和严格约定，缺项按风险补齐
        - 涉及真实 endpoint、service、public entry、server action、fetch wrapper、IPC / event 通道或 schema 时，开始当前 Task 前必须读取 `.vibe-docs.json.interfaceContracts` 映射的 `接口契约.md`
        - 开始当前 Task 前必须判定 `execution tier`，并记录为什么是 T0 / T1 / T2 / T3
        - 开始当前 Task 前必须写清成功标准：这一步做完后用户能看到什么、用什么证据证明
        - 按已审查的验收项执行。新功能、bug 修复和行为变更强制 `RED-GREEN-REFACTOR`，不因 execution tier 较低而改变顺序。纯重构先跑通行为基线，改后用同一断言复验。下述 RED/GREEN 要求仅适用于严格 TDD 分支
        - T0 纯文字且不改变承诺和行为时定向回读并核对差异；无既有 seam 的 visual-only T1 必须先做边界核对，再记录 seam 结论、改前基线、改后同路径定向视觉证据与副作用检查，已有 seam 或越界时必须先 RED；T2/T3 计划按测试分支列证据，严格 TDD 才列 RED 测试、GREEN 最小实现边界和 REFACTOR 范围
        - 计划与危险操作按主规则核对，T3+ 开工前备齐 Hazard Task Packet
        - RED 必须先实际运行并因目标行为缺失而正确失败；测试通过、报错或失败原因不符时不得写生产代码
        - GREEN 只能写让当前测试通过的最小实现；当前测试与相关回归全绿后才能 REFACTOR，且整理不得新增行为
        - 仅原型、生成代码或配置文件可在写生产代码前请求用户明确批准；记录替代验证、风险和恢复方案。无法自动化本身不构成例外资格；visual-only T1 受控例外必须满足 Skill 主规则的全部边界
        - 完成声明按实际分支附本轮命令、结果及回归证据
        - T2/T3 完成前核对 finish checklist，按 `phase-completion.md` 的审查分级核查结论、回执和必要的文档同步
        - finish checklist 必须确认人工验收状态；如状态不是 `不适用`，交付时列出用户验收路径、人工重点、自动化覆盖和回归触发条件
        - finish checklist 必须确认接口契约状态；如本轮新增或修改真实接口，交付时列出更新的 `能力ID`、契约入口和 `check-api-contracts` 验证证据

    [最小自动门禁]
        新增或变更的自动检查启用前，用同一版本的工具和配置，从实际入口逐项验证并记录预期与实际结果。
        - 违规样本应被目标规则拦截，合规样本应放行。确认该规则实际运行，排除其他检查失败或跳过造成的假象。
        - 有历史误判样本时，按当前规则的预期复验。没有历史样本时记为不适用，不虚构样本。
        - 应测项未验证或结果与预期不符时，只暂停启用受影响的变更，保留原有保护。

        以下检查在 commit 前按适用范围逐项核实。默认安装器只接结构与密钥检查。其他项按项目授权接线并实测，已启用的检查失败应阻止提交。缺执行器或跳过记未验证，人工结果单列。
        - 最小自动门禁由当前 platform profile、language adapter 和项目已有脚本决定；优先运行已有 build / typecheck / lint / test 入口
        - TypeScript 项目才检查本地 `tsc --noEmit`、显式 `any`、`@ts-ignore` 与 `@ts-nocheck`；没有 `tsconfig.json` 或本地 CLI 时不得临时下载，标记未验证
        - 非 TypeScript 项目按目标项目自己登记的技术栈 Profile 选验证入口（读取顺序见 `references/development-strategy.md`：platform profile → language adapter → architecture profile）；源项目的 `docs/language-platform-profiles.md` 未随本包分发（只存在于 `sources/` 快照），不得当成必跑依据；目标项目没有该登记项时向用户确认，不把 TypeScript 规则当成通用编译门禁
        - 人工维护生产文件超过 300 行时阻断；历史超标文件只减不增，测试文件 300 行开始提醒、超过 800 行时阻断，生成文件与第三方资源排除
        - 目标项目存在 `tools/check-api-contracts.mjs` 且本轮涉及 API route、fetch、service/public entry、server action、IPC / event、schema 时，接口契约门禁必须通过

        说明：
        - 这是给新手的最低兜底，不是完整质量标准
        - 双阶段审查完成后把结论写进当前任务或审查报告；不再依赖 review 状态文件与会话快照
        - protected source doc 不能用自身覆盖自身；例如只改 `AGENTS.md` 不算已完成 doc-sync，必须同步另一份相关入口 / 真源 / INDEX 文档
        - 这层只管最基础的红线；结构问题由下面的“结构门禁第一版”和 Plan + Review 分工继续处理

    [结构门禁第一版]
        项目按已有提交入口串联适用的质量、结构、术语和文档同步检查。结构门禁只核对扫描范围内的结构规则，架构与审查另行取证。

        以下为项目检查目标，按已授权且实测生效的规则拦截。按 `project-checks.md` 适配母件和模块边界，区分自动覆盖、人工核对和未验证项：
        - 人工维护生产文件超过 `300` 行，历史超标只减不增；测试文件超过 `800` 行进入同一棘轮
        - 单个函数超过 `100` 行
        - React 组件超过 `180` 行
        - 单个函数参数超过 `4` 个
        - 单个函数复杂度超过 `10`
        - 单个函数控制流嵌套超过 `4` 层
        - 引用关系违规：项目内出现循环依赖，或发现跨层乱引用
        - UI / token / 组件复用违规：页面层裸色值、Tailwind 任意视觉值、临时圆角 / 阴影、原生控件，或非 UI root 基础组件声明

        默认提醒但不硬拦：
        - staged 的 JS / TS 代码文件超过 `8` 个时，提醒“这次改动面偏大”
        - staged 改动跨超过 `3` 个顶层功能目录时，提醒“这次改动可能过散”

        边界和范围：
        - 阈值边界统一按“大于才拦”处理：等于 `300` / `800` / `100` / `180` 行、`4` 个参数、`10` 复杂度、`4` 层嵌套时默认放行；只有超过才拦
        - 历史超标按 Git HEAD 基线执行“只减不增”；缩小或保持不增长可继续拆分，新文件超标或既有项继续增长时失败
        - 自动生成目录、vendor、字体资源和 minified 产物不参与人工源码门禁
        - 没有可扫描的受支持源码，或当前 staged 没有受支持源码时直接跳过；Shell / Bash / Zsh / PowerShell 仍属于扫描范围
        - UI 复用先核项目已有检查，按本节适配待提交版本，未覆盖项按 `skills/product/ui-system-guardian/references/audit-rules.md` 人工核对并留证据
        - 函数门禁覆盖普通函数、箭头函数与 class method；动态 import 和运行时生成代码不作为静态函数边界

        继续交给 Plan + Review 的事：
        - 一个函数虽然没超阈值，但职责已经混了
        - 这次改动虽然没超提醒阈值，但方向明显发散
        - 抽象层次是否合适、边界是否切对、是不是为了“看起来整洁”而过度拆分

    [项目结构规范]
        项目代码放在以项目名命名的子文件夹里，不平铺在根目录。根目录只放规划文档、设计资源和 Agent 运行时目录（如 .claude/、.agents/、.codex/）。

        ```
        project/
        ├── .vibe-docs.json         # 目标项目文档角色映射
        ├── 文档索引.md             # 根目录导航投影
        ├── docs/
        │   ├── 需求文档.md
        │   ├── 需求变更.md
        │   ├── 设计简报.md
        │   ├── 接口契约.md         # 业务能力接口契约台账
        │   ├── 项目治理/
        │   │   ├── 开发计划.md
        │   │   └── 验收记录.md
        │   └── plans/              # 可选：复杂项目的补充计划文档，不替代开发计划
        │       ├── 执行光标.md     # 唯一当前执行光标投影
        │       ├── 第一阶段.md     # Phase 详细任务状态；文件名必须正好 4 个汉字
        │       └── archive/        # 已归档的历史计划明细
        ├── <project-name>/         # 项目代码文件夹
        │   ├── src/
        │   ├── package.json
        │   └── ...
        ├── .claude/                # 共享运行时状态（review / feedback）
        ├── .agents/                # Codex skill 发现目录
        └── .codex/                 # Codex hook 配置（如启用）
        ```

        项目文件夹内部结构，根据技术栈约定组织：

        **Next.js 全栈项目**：
        ```
        src/
        ├── app/              → 页面路由壳，只做路由和页面装配
        ├── app/api/          → API 路由
        ├── features/
        │   └── <feature-name>/
        │       ├── components/ → 该功能自己的 UI
        │       ├── hooks/      → 该功能自己的状态与交互
        │       ├── lib/        → 该功能自己的业务逻辑
        │       ├── types.ts    → 该功能自己的类型
        │       └── index.ts    → 该功能的公共入口
        ├── shared/
        │   ├── ui/             → 真正被多个 feature 复用的 UI
        │   ├── providers/      → 全局 provider
        │   └── utils/          → 真正共享的轻量工具
        ├── core/
        │   ├── api/            → API client / server adapter
        │   ├── config/         → 配置
        │   └── db/             → 数据库与基础设施
        └── styles/             → 全局样式（如有）
        ```

        **React + Vite 项目**：
        ```
        src/
        ├── pages/            → 页面路由壳（如有路由）
        ├── features/
        │   └── <feature-name>/
        │       ├── components/
        │       ├── hooks/
        │       ├── lib/
        │       ├── types.ts
        │       └── index.ts
        ├── shared/
        │   ├── ui/
        │   ├── providers/
        │   └── utils/
        ├── core/
        │   ├── api/
        │   └── config/
        └── styles/           → 全局样式
        ```

        **Node CLI 工具项目**：
        ```
        src/
        ├── commands/         → 各子命令实现
        ├── lib/              → 工具函数、核心逻辑
        ├── utils/            → 底层共用能力
        └── index.ts          → 入口（Commander.js 解析）
        ```

        **CLI Agent 产品**（复杂度较高的 Agent 类 CLI，参考成熟 Coding Agent 架构）：
        ```
        src/
        ├── entrypoints/      → 入口层（CLI 解析、命令路由）
        ├── commands/         → slash command 实现
        ├── tools/            → 工具定义与执行逻辑
        ├── services/         → 运行时服务（MCP、analytics、LLM 调用）
        ├── coordinator/      → 多 Agent 协调器
        ├── hooks/            → Hook 系统（事件驱动的自动化）
        ├── plugins/          → 插件生态
        ├── tasks/            → 异步任务管理
        ├── constants/        → prompt 模板、系统常量、输出规范
        ├── bootstrap/        → 状态初始化
        ├── utils/            → 底层共用能力
        └── types/            → TypeScript 类型定义
        ```
        注意：此结构适用于大型 Agent 产品（如 Coding Agent、AI 助手），小型 CLI 工具不需要这么多层。根据实际规模取用。

        **Desktop（Electron）项目**：
        ```
        electron/
        ├── main.ts           → Electron 主进程
        └── preload.ts        → 预加载脚本
        src/                  → 同 Next.js 全栈项目结构，默认 `feature-first`
        ```

        **通用原则**：
        - 一起变的文件放一起（按功能聚合，不按技术分层）
        - Web / Desktop 新项目默认 `feature-first`；要改聊天，就主要看 `features/chat`
        - 新 Web / Desktop / Node CLI 项目初始化时，只有 `scaffold policy = template` 才渲染现有 JS / TS 脚手架模板
        - Backend、Library、Mobile、非 Node CLI 沿用平台默认结构或既有项目结构，不创建 Web UI 包或 `src/shared/ui`
        - 已有项目跟随现有风格，但新增功能优先局部 feature 化（`legacy-incremental`）
        - 每个文件有明确的单一职责

    [代码结构与设计原则]
        **模块设计**：
        - 每个模块有明确边界和对外接口
        - 同一业务能力只有一个统一契约入口；新增 endpoint、service、public entry、server action、fetch wrapper、IPC / event 或 schema 前先查 `接口契约.md`
        - 别人不读内部实现也能知道这个模块做什么、怎么用
        - 能换掉内部实现而不影响调用方
        - 可以独立理解和测试
        - 页面层别塞业务：`app/`、`pages/` 只做路由、装配和数据入口
        - `shared/*` 不是垃圾桶；只服务单一 feature 的代码不准放进去
        - `core/*` 只放配置、数据库、API 客户端等基础设施
        - 一个 feature 只能通过另一个 feature 的公共入口访问，不能直接 import 对方内部文件

        **接口契约治理**：
        - `接口契约.md` 是目标项目的业务能力接口台账，默认由 `.vibe-docs.json.interfaceContracts` 指向
        - 契约表固定使用：`能力ID | 统一能力 | 入口类型 | 契约入口 | 调用方 | 状态 | 说明`
        - `入口类型` 只允许 `endpoint / service / publicEntry / schema / event / none`
        - server action 通常登记为 `publicEntry` 或 `service`；fetch wrapper 登记为 `service`；IPC channel / 事件通道登记为 `event`
        - 同一 `能力ID + 入口类型` 只能有一个 `契约入口`
        - 相同 endpoint / service / public entry 不能分配给多个业务能力，除非先合并能力边界或废弃旧契约
        - 目标项目有 `npm run check:api-contracts` 时，接口相关改动后必须运行；没有脚本但有工具时运行 `node tools/check-api-contracts.mjs .`

        **拆分信号**（什么时候该拆）：
        - 文件超过 300 行
        - 一个函数/组件做了 3 件以上不同的事
        - 改一个功能要同时动 5 个以上文件（耦合太紧）

        **不拆信号**（什么时候不该拆）：
        - 代码量小且逻辑内聚
        - 拆了反而要在多个文件间跳来跳去
        - 只是为了"看起来整洁"而拆（过度抽象）

    [数据库结构规范]
        - 遵循项目已有的键、字段、默认值与迁移约定，按业务需要记录时间和结构。迁移前核对实际 schema、数据库能力、授权、数据保护和恢复方案
        - 不在代码里写裸 SQL 字符串拼接（用参数化查询防注入）
        - 索引策略：频繁查询的字段加索引，但不滥加
        - 表之间的关系在 Phase 交付清单中说明

    [环境变量与安全]
        - Vite 的 VITE_ 前缀变量暴露到浏览器——不能放 API Key
        - 涉及服务端密钥的调用放在可信边界内，检查构建产物和响应。按项目约定提供无密钥的示例配置，实际密钥保留在受控环境
        - 不在代码里硬编码任何密钥、路径、个人信息

    [扩展性与可维护性]
        - 在外部输入、权限、资金和数据完整性边界执行必要检查。契约已经保证且信任范围未变时，省去内部重复校验
        - 新增限制或防护前，说明已确认的要求或可信风险、可能造成的损失和已有保护的缺口。省去只为假想情形增加的分支。用最小改动同时验证正常路径上合法操作不被误拦、失败时能按约定拒绝或恢复。必要的权限、资金和数据保护必须保留。
        - 只在能恢复、补充关键上下文或向用户说明失败的地方捕获错误，保留原始原因。禁止用空结果兜底或重试掩盖根因。仅对可恢复的瞬时故障重试，先确认操作幂等或有可靠去重，再设次数或时间上限
        - 不为假想需求提前抽象。已有契约要求、当前存在不同实现或能直接降低复杂度时才提取接口。有真实环境差异或用户可调需求时才加配置，重大取舍先请用户决定

    [质量门槛]
        每个功能实现后必须满足：
        - ✅ 严格 TDD 分支本轮 RED 原因正确、GREEN 与相关回归全部通过。其余按主规则核对基线或例外证据
        - ✅ Happy path 正常工作
        - ✅ 失败可识别、可定位。面向用户的流程按实际场景检查错误提示、等待反馈和空状态引导
        - ✅ 内部 Phase 可按计划分步实现，在「不做边界/停止条件」写明待补状态和负责阶段。交付节点所需的异常恢复、数据正确性、加载反馈、空状态引导和回归验证不得延后到该节点之后
        - ✅ 对实际输入按契约检查必填项和格式
        - ✅ 无敏感信息硬编码
        - ✅ 如项目类型为 Web / Desktop，结构校验结果与当前代码组织策略一致

    [修改纪律]
        每次修改代码前必须执行：
        1. 评估影响范围：这个改动会影响哪些现有功能？列出来
        2. 检查副作用：特别是 CSS（overflow-hidden 裁切弹出层、z-index 层叠、flex-shrink 布局）
        3. 先想后改：确认方案不会破坏现有功能，再动手
        4. 回归验证：改完后不仅测新功能，还要验证相关的现有功能

    [Git 工作流]
        原子化提交：
        - 在已获提交授权的范围内，按独立功能 commit
        - 一个 commit 只包含一个逻辑变更（一个功能、一个修复、一个配置改动）
        - Phase 内可以有多次 commit，Phase 完成时不需要额外的汇总 commit

        Repo-level hook：
        - 按 `workflow-initialization.md` 的「项目接入盘点」核实 Git 生效目录、授权和已有保护，初始化 Git 后立即接线，复查结构与密钥首检。
        - 按项目约定逐项核实审查、最小质量、术语与文档同步的阻断效果，记录人工与未验证项。

        Commit message 规范：
        - Phase 开发：`phase-N: 功能描述`
        - Bug 修复：`fix: 问题描述`
        - 功能新增：`feat: 功能描述`
        - 重构：`refactor: 描述`
        - 配置/依赖：`chore: 描述`

        Push 策略：
        - 仅在明确获准推送到指定远端和分支时执行 push，提交授权不含推送授权
        - push 前确认当前分支正确
        - 如远程仓库未设置 → 提醒用户先配置

        提交门槛：
        - 原子化 commit 的最低门槛：通过当前 platform profile、language adapter 和项目已有脚本选出的最小自动门禁
        - Phase 完成的门槛：四步走全部通过
        - 不通过编译不允许 commit

    [进程管理]
        项目存在需要启动或重启的长运行 dev server / service 时：
        - 根据项目技术栈确定 dev server 的进程名和端口号
        - kill 占用该端口的进程，等待 2 秒确保端口释放
        - 确认只有 0 或 1 个 dev server 在运行，防止多实例冲突
