# OMP 软件项目执行说明

本文件是 **OMP 执行协议**，由 OMP 入口 `SKILL.md` 在当前任务需要完整执行协议时**按需读取**——不是包根入口 `SKILL.md` 的启动动作，也不由它读取。本文件中的包内路径都相对 **OMP 安装包根目录**，不是目标项目目录；源码态本文件位于 `adapters/omp/`，安装投影后位于 `references/`，两种形态下「包内路径」的相对基准都是安装包根。

执行链只有一条：

```text
用户目标与授权
  → 目标项目规则、真源和当前事实
  → OMP 选择一个主路径与必要专业资料
  → 严格 RED → 最小 GREEN → 全绿后 REFACTOR
  → 集成验证 → Spec Compliance → Code Quality
  → 原位文档同步与如实交付
```

只读解释、调查、审计或规划不进入生产代码实现循环；它们也必须给出可追溯的事实、范围和未验证项，不能自行扩成修复或发布。

## 1. 启动：先知道项目现在是什么

1. 从宿主提供的当前工区与用户指定目标确定项目根；先用 `glob` / `read` 发现现有文件，不打开猜出来的文件。遵守宿主已加载的项目规则，不重复搜索或读取 AGENTS/CLAUDE 等上下文入口；定向检查当前任务需要的入口配置、文档索引、相关源码、测试和 ADR。
2. 项目有 `.vibe-docs.json` 时，先读角色映射、`documentIndex`、`documents` 和 `loadPolicy`，再定位当前任务需要的正文及 selector。索引先于集合正文，`onDemand` 只在命中时读，`never` 不能绕过。项目没有该文件时，沿用它已有的 README、需求、计划、契约、测试与代码结构，不为启动而新建这套文档。
3. 把当前需求、既有批准方案、代码事实、用户报告和推断分开。用户报告的错误与实际观察是事实，不为确认它们重复跑同一个失败检查；修复所需的新回归测试仍须取得正确 RED。旧验收、旧截图和旧测试不能证明本轮改动已经通过。
4. 定义本次目标、非目标、可观察成功标准、影响面、授权边界和最小验证路径。明确的小改直接执行；跨文件工作先把修改归属与依赖说清，再开文件和实现。项目已经要求计划、架构基线、任务状态、审批或验收回执时照原规则执行，不另造一套。
5. 只有产品含义、预期行为、用户可见代价或范围仍存在会改变实现的歧义，且现有真源无法解答时才问用户。技术选择由 AI 依据需求、代码、测试和官方资料决定；不会要求用户逐次批准 seam、测试类型、函数划分、框架或目录。

**开工条件：** 能指出本轮行为真源、受影响的公开边界、具体成功标准和允许的修改范围。已明确并获授权的需求是执行输入，不因专业资料中的旧入口、冻结口令或宿主启动流程再要求重复确认。项目本身明定的审批与高风险授权仍必须满足。

## 2. 选择路径，不启动旧控制面

按包根入口的能力表选一个主路径；需要其他能力时作为当前路径的专业 lens。接管与救援先建立真实当前状态；需求不清先澄清阻塞点；需求已清直接进入实现；只读审计先交 findings；发布只在明确发布授权范围内推进。

专业资料按以下方式消费：

- 先读被选中的专业文件相关段落；只有该段需要细节时才打开它引用的已准入文件，不整树加载所有技能。
- 复用领域方法、质量标准、风险清单、测试策略、设计规则和真实资产。`SKILL.md` 的旧触发词、旧入口依赖和旧宿主工具用法不是 OMP 的调用方式。
- 专业内容只返回决定依据、设计、实现或 findings。任务深度、并行、写入归属、工具选择、审查顺序、验证与授权由本 OMP 执行链负责。
- 不读取或调用 `governance/sliver-core/SKILL.md` 作为总协调，不回到原根入口自动装配，不运行旧路由选择器、宿主 adapter、会话 Hook、自动经验沉淀或共享记忆流程。若专业文件要求回到这些旧编排，留在当前 OMP 路径：读取目标项目真源、应用专业规则并由 OMP 处理缺口。
- `governance/sliver-core/references/` 不是禁读专业资料：下表明确列出的内容可按需使用。但其中出现的路由名、启动协议、宿主调用或固定项目文档名称不能覆盖当前项目的事实和 OMP 编排。
- 不从来源快照、已退役技能或缺失脚本捞出第二套可执行入口。包已保留 catalog 准入的原专业资料；文件在包内不等于获得了执行它的授权。

### 专业读取触发

| 当前问题 | 按需读取的专业路径 | 取用内容与边界 |
|---|---|---|
| 产品目标、需求维度、可验收行为 | `skills/product/product-spec-builder/SKILL.md`、`skills/product/requirements-test-designer/SKILL.md` | 需求完整性、边界、场景与验收映射；回写项目已有真源，不强建并行 PRD 或测试用例表 |
| 开发计划、平台规则、已有项目持续开发 | `skills/product/dev-planner/SKILL.md`、`skills/product/dev-builder/references/development-rules.md`、`skills/product/dev-builder/references/development-strategy.md` | 分阶段策略、工程纪律、平台命令与影响面；不沿用旧宿主 Plan Mode、自动胶囊或装配流程 |
| 报错、缺陷、回归、环境启动 | `skills/product/bug-fixer/SKILL.md`、`skills/engineering/diagnosing-bugs/SKILL.md` | 根因调查、最小反馈回路与复现证据；不抑制错误、不用特殊输入绕开真正问题 |
| 技术选型、新地基或高代价架构变化 | `governance/sliver-core/references/tech-stack.md`、`governance/sliver-core/references/architecture-patterns.md`、`skills/product/architecture-foundation/references/foundation-dimensions.md` | 产品约束、质量场景、官方证据、候选组合、模块/数据/权限/部署与回滚；AI 给一个有依据的推荐 |
| 模块 public interface、seam 与领域术语 | `skills/engineering/codebase-design/SKILL.md`、`skills/engineering/domain-modeling/SKILL.md` | 深模块、边界、领域语言和 ADR 方法；沿用项目术语与现有 ADR，不启动额外建模会话 |
| 后端基础、API、owner 层与请求生命周期 | `governance/sliver-core/references/backend-boundary.md`、`governance/sliver-core/references/backend-skeleton.md` | 后端职责、契约、统一鉴权/权限入口、请求生命周期与运行证据；不为局部 endpoint 重选技术栈或加第二运行时 |
| 表、关系、持久化、事务和迁移 | `governance/sliver-core/references/database-design.md` | 业务对象、归属、字段、约束、索引、迁移与验证；schema/migration 是结构真源，不能直接改数据库绕过它 |
| 前端骨架、token、组件与统一 UI | `governance/sliver-core/references/frontend-skeleton.md`、`skills/product/ui-system-guardian/SKILL.md`、`skills/ui/design-system/SKILL.md` | 设计方向、既有组件/token owner、主题、布局、响应式、无障碍和结构；局部 UI 改动不重开整个地基 |
| 设计简报、出稿、视觉语言与页面精修 | `skills/product/design-brief-builder/SKILL.md`、`skills/product/design-maker/SKILL.md`、`skills/ui/ui-ux-pro-max/SKILL.md`、`skills/ui/impeccable/SKILL.md`、`skills/ui/ui-styling/SKILL.md`、`skills/ui/layout/SKILL.md`、`skills/ui/polish/SKILL.md` | 设计方法、资产、排版、视觉与浏览器验收；截图可能是交付真源、结构真源、风格参考或诊断证据，先辨清角色，不擅自重设计 |
| TDD、mock、测试层级与覆盖矩阵 | `skills/engineering/tdd/SKILL.md`、`skills/product/test-automation/SKILL.md`、`skills/product/requirements-test-designer/references/test-design-taxonomy.md` | 采用本包 OMP TDD 版本；复用原测试质量、mocking 和专业测试方法，不恢复逐次 seam 审批 |
| 代码、性能、可访问性与 UI 质量审查 | `skills/engineering/code-review/SKILL.md`、`skills/checker/audit/SKILL.md`、`skills/checker/critique/SKILL.md`、`skills/checker/harden/SKILL.md`、`skills/checker/optimize/SKILL.md` | 规格/标准双轴、代码 smell 与专项检查；由 OMP 安排下文的两阶段审查，不照搬旧并行 reviewer 或 tracker 前置流程 |
| auth、权限、数据隐私与安全边界 | `governance/sliver-core/references/security.md` | 威胁面、真实防护点、负例与脱敏证据；安全审计默认只读，不自动修复或触碰生产 |
| 外部 API / SDK / OAuth / Webhook / AI / 存储 | `governance/sliver-core/references/third-party-integration.md` | 官方 API/SDK 版本、scope、回调、签名、错误、幂等、数据流与沙箱；真实请求、付费或外部写入需要对应授权 |
| 支付、退款、订阅、会员、quota 与 entitlement | `governance/sliver-core/references/monetization-and-entitlements.md` | 后端权威状态机、支付与权益真源、重复/乱序回调、恢复和对账；前端按钮或假响应不能证明真实支付可用 |
| Git 保护、隐私、打包、部署、发布与回滚 | `governance/sliver-core/references/git-and-delivery.md`、`skills/product/release-builder/SKILL.md` | 按授权执行，核对产物隐私、安装/部署后真实运行与恢复证据；只打包不等于发布，dev 启动不等于安装后可用 |
| 文档、规则、开发者说明与交接 | `skills/product/doc-sync-guardian/SKILL.md`、`skills/engineering/writing-for-agents/SKILL.md` | 原位同步必要真源、索引与交接事实；不自动创建共享反馈、第二份计划或新的会话记忆体系 |

## 3. 实现前：边界、风险、授权

- **沿用而不降级。** 项目已经定义的架构门、规格一致性、sourceRevision、新鲜验证、review profile、结构限制、隐私和人工验收标准都是下限。不会用“OMP 更轻”“改动小”或“用户没提”跳过已生效要求；技术上保持最小实现，也不等于降低验证强度。
- **先定高代价决定。** 新项目，或跨两个以上模块边界、数据/接口/权限/部署/技术栈发生语义变化时，先把适用的地基决定对齐项目既有真源：职责、依赖方向、公开契约、数据归属、迁移兼容、鉴权权限、部署暴露、回滚与验证。基线过期、互相冲突或有阻塞项时不得实现。普通单模块行为不因文件数多就重做架构。
- **契约先于真实入口。** 改 endpoint、service、public entry、server action、fetch wrapper、IPC/event 或 schema 前先读项目的统一接口契约；同一能力只保留一个权威入口。需变更契约时先更新原真源，再实现并纳入回归。
- **高风险必须有可审阅边界。** auth/permission/security/token/secret、payment、数据库/migration/data loss、filesystem/shell/network/eval、Hook/agent routing/Skill/Tool 规则、release/deploy/publish、删除/重命名/迁移行为文件或影响面不清时，记录目标与非目标、风险、影响面、允许/禁止文件、RED 路径、验证命令、恢复方案和收口条件；写入项目已有承载位置，项目没有要求时可以在本轮工作说明中提供，不自动新增模板或门禁。
- **授权不是技术问卷。** 需求清楚不等于允许登录、花钱、调用生产支付、暴露公网、写外部服务、迁移/删除数据、提交/推送/改写 Git 历史、安装依赖或修改宿主配置。沿用已有有效授权；缺少对应授权时只推进安全且可逆的已授权部分，明确列出剩余阻塞。
- **审计保持只读。** 默认读取代码、配置形状和既有证据。会写缓存、日志、数据库、队列、产物、外部状态的启动/扫描/测试不是只读；没有额外授权时不执行，也不能把审计请求当修复授权。
- **依赖与门禁不自装。** 优先标准库、平台能力、已有依赖和测试 runner；缺少能力时查清实际缺口、最小引入项与副作用，取得授权后才安装。不要修改扫描白名单、忽略失败、禁用规则或引入平行框架来换绿。

## 4. 严格 TDD：自动选技术边界，不省 RED

每次开始一个行为切片前读取 `skills/engineering/tdd/SKILL.md`；好测试示例与 mock 规则分别保持在同目录的 `tests.md`、`mocking.md`。两份原专业 reference 不改写。

### 自动确定 seam

AI 根据已明确需求、项目接口契约、当前 owner、callers/callees 和已有测试，选出用户或调用方能观察行为的 public boundary：public API、typed client、route、CLI、job entry、组件 public props/events、可观察状态或关键用户路径。选择能稳定证明它的最轻测试层，不测试 private methods、内部调用顺序、临时 DOM 或非契约实现细节。

在工作说明或项目已有测试计划中写清：当前行为、seam、独立的 expected value 来源、测试位置、命令和预期失败原因，然后直接推进。只有“到底要怎样表现”有不可从真源解出的产品歧义时才问；“用 unit 还是 integration”“在哪个模块设 seam”由 AI 决定。

### 一次一个垂直切片

1. **RED。** 先写一个最小失败测试并实际运行，确认失败原因是目标行为缺失。测试已经通过、语法/fixture/环境/路径报错或失败原因不符，都不是正确 RED；先修测试或运行条件，不能写生产实现。用户给出的失败是事实，但不替代这个新行为切片的 RED 证据。
2. **GREEN。** 正确 RED 之后只写足够让当前测试通过的生产代码；不预判未来需求，不夹带抽象、额外功能或无关清理。运行当前测试和相关回归，按项目既定错误/警告政策全部通过后才算 GREEN。
3. **REFACTOR。** 全绿以后才整理命名、重复或必要 helper，不新增行为；每次整理后保持全绿，再进入下一个切片。
4. **实现先于 RED。** 删除本轮先写的实现并从 RED 重来，不留作参考；不得删除用户已有代码或他人未授权变更。若归属不明先厘清，不通过破坏已有代码“制造 RED”。

测试必须通过真实 public interfaces 证明 behavior，expected values 来自需求、known-good literal 或独立 worked example；不 mock 自己控制的内部协作，不复述实现计算 expected，不断言常量自己等于自己，不横向先铺全部 tests 再写全部实现。mock 仅按原 `mocking.md` 的 system boundary 规则使用，且 mock/sandbox 证据不冒充真实服务验证。

**例外不自动获得。** 原型、生成代码、配置文件仅能在写生产代码前获得用户明确批准后使用批准范围的替代验证。无法自动化、缺框架或测试成本高不是免 RED 的理由：继续建立最小 seam，仍不具备条件就停止生产代码修改并报告。受控 visual-only T1 仅在项目现有规则允许、同一组件/容器内纯呈现微调、没有既有自动化 seam，且不改变用户路径、信息层级、响应式结构、全局 token/theme、UI 契约或业务行为时适用；须有可复现改前基线、改后同路径视觉证据和副作用检查。已有 seam 或任一边界变化就走严格 TDD，不新装框架为微调凑流程。

## 5. 用 OMP 原工具执行与并行

| 工作 | OMP 宿主原工具 |
|---|---|
| 发现文件、定位目录与同类测试 | `glob` |
| 文本定位、定向搜索 | `grep` |
| 文件/目录/静态网页与按范围读取 | `read` |
| 现有文件的有界修改 | `edit` |
| 必需的新文件 | `write` |
| 符号、引用、类型或诊断 | 使用 `xd://lsp`；不可用则沿已有 `grep` / `read` 定位，不自动安装语言服务 |
| 动态网页、真实 UI 交互与浏览器证据 | 先读 `xd://eval/browser`，通过 `eval` 的 `browser` 操作；静态 URL 先用 `read` |
| 项目现有程序、测试与构建命令 | `bash`，按项目平台与包管理器的实际入口执行 |
| 任务分解、实现、调查或独立审查 | `task` |

不通过 shell 替代 `read` / `edit` / `write` / `grep` / `glob`，不调用 Codex 的 `exec_command`、`apply_patch`、`spawn_agent` 等工具或旧宿主生命周期。工具缺失时如实说明；工具参数与能力按宿主当前说明使用，不编造 API。

### 并行与写入归属

- 先做最小范围调查，再识别独立切片、共享接口和依赖。能内联完成的小事不外包；有两个以上真正独立、值得拆分的切片时在同一 `task` 批次发出。用户明确要求并行时使用 `task`，不能用并行读取替代任务并行。
- 每个子任务带完整目标/非目标、输入真源、成功标准、风险与允许文件；共享接口先由主代理固定。一个文件一个写者，协调者只在子任务交回文件所有权后做集成；发现同文件需求先协调，不覆盖别人改动。
- 每个行为切片仍是 RED → GREEN，不把整个项目横向铺完测试再批量实现。涉及委派时，主代理先为当前切片取得正确 RED，再交给指定写者做最小 GREEN；新增测试需要先交回主代理运行 RED，未拿到证据前禁止生产实现。
- 子任务默认跳过 build、lint、tests、formatters 和 smoke，不派发嵌套 reviewer，不自行宣布验收通过。它们交回有界改动、测试意图、限制和建议命令；主代理负责 RED/GREEN 的运行证据和写者之间的阶段推进。
- 主代理等待相关写者全部交回后集成，统一运行项目要求的最终回归、build/typecheck/lint、运行时与安全验证；不在兄弟任务的半成品上同时跑多个验证器。串行化只用于真实依赖，不用于互不影响的切片。
- 只在确实没有可推进工作且被自己发起的任务阻塞时等待；不轮询、不为汇报进度而反复读子任务状态。

## 6. 集成验证：入口真的通，边界真的挡

依据目标项目配置选命令与影响面，不把 TypeScript、Node、某个 dev server、某个端口或固定目录当成所有平台的默认值。复用现有 unit/integration/E2E/visual/CLI/worker/mobile/library 测试策略和门禁；没有适用入口时记录“不适用 + 依据”，不是假绿。

- **新鲜证据。** 记录本轮 RED 的正确失败、GREEN 的关键断言与测试数、相关回归、REFACTOR 后状态；最终证据指向实际集成后的代码版本。相关文件再改后，受影响的验证和审查结论过期，需要重新取得证据。零测试、跳过断言、只输出 exit code、旧日志或子任务自报成功不算通过。
- **真实运行入口。** 新增/移除/修改 HTTP route/handler、middleware、auth/permission wiring、CLI/job、页面/导航或影响入口的配置时，在允许的本地环境以既有命令启动并走真实请求、命令或页面路径，记录状态、脱敏响应/渲染状态与退出码。owner 测试全绿也不能证明 route 注册、鉴权接线、序列化或环境配置正确。入口无法启动/到达就写“入口已改，未实测”及准确阻塞，不升级成可用。
- **真实负例。** 当前安全边界涉及什么就测什么：未登录/过期凭证、其他用户/租户/角色、篡改 server-owned 字段、无效/超限/注入输入、重复或乱序回调、敏感日志等。通过真实入口确认由项目权威防护点拒绝；适用的 deterministic owner test 与真实负请求互补，不能相互替代。未授权生产、付费或外部写入不做，保留未验证状态。
- **UI 不只看“页面能打开”。** 用真实浏览器操作受影响路径，观察 loading/empty/error/disabled、键盘/焦点、布局、响应式与相关视觉范围；查看截图本身并与项目已批准真源对照。只修指定区域，不顺手改信息层级、导航、业务或第二套视觉系统。
- **外部能力有边界。** 先查当下官方文档、SDK/API 版本、签名/scope、沙箱与配额；证据注明查询日期和 URL。模拟、沙箱、真实线上验证分开记录；不能联网或缺登录/签名/凭证就说明缺什么，不伪造服务结果或回退实现。
- **发布在真实产物上验证。** 发布必须有新鲜 build、产物清单/hash、隐私/安全检查、安装或部署后的真实 smoke、人工验收状态、回滚/恢复和发布后证据。打包不等于授权上传，开发环境通过不等于安装包通过；任一必要门失败即停止发布。

## 7. 两阶段审查：先对规格，再看质量

每次交付都分别核对 **Spec Compliance** 和 **Code Quality**，两者不得互相抵消。审查对象是当前有界改动、已明确需求、目标项目标准和实际证据；不要求用户为了审查临时搭 tracker、写新 spec 或挑一个本就可从当前任务确定的基点。

1. **Spec Compliance。** 逐条检查目标行为和验收标准是否实现、是否遗漏/半实现、公开契约与产品术语是否一致、有没有范围外改动。固定报告“超出计划的内容：无 / 清单”。缺口回到原需求/计划真源并重新进入对应行为切片，不靠修改断言或缩窄验收消除问题。
2. **Code Quality。** 规格通过后，用项目既有标准加专业 review 检查正确性、可维护性、边界、重复、无谓抽象、类型、安全、性能、测试反模式和回归；smell 是判断线索，不覆盖项目明确认可的设计。不能让“代码很整洁”掩盖规格失败。

低风险且项目允许自审时，做两个分开的 pass 并分别报告。跨模块、高影响、auth/payments/data/migration/security/release、宿主/工具规则或项目既定要求独立审查时，用 OMP `task` 中的 `reviewer`；专项安全用 `security-reviewer`。规格 reviewer 与质量 reviewer 是两个独立只读实例，后者不继承前者的 clean 结论，审查者不修改实现、不跑并行验证。Phase/发布收口至少走独立两阶段，并覆盖累计改动与跨 Task 契约，而不仅是最后一个文件。

每条 finding 保留位置、要求/标准、证据、影响、严重度、修复或处置和复验状态。Critical/Important 修复后交回相应方向复验，或取得用户明确 accepted-risk；Minor 修复或说明 accepted-risk/deferred/rejected-with-reason/有依据不修。相同问题两轮仍未消除时查需求、计划、架构或验证根因，不机械重试。需要 ledger/receipt 的项目在原位置维护；没有这项文档要求则在当前报告保留相同证据，不生成额外副本。

## 8. 文档、会话与交付边界

- 仅同步本次永久行为、契约、结构、配置或规则变更要求的既有文档/CHANGELOG，沿用项目的索引、路径、命名、更新协议和真源角色。项目要求状态 revision、文档检查或审批回执时必须满足；不因 OMP 切换而取消。
- 有明确需求才建新文档、交接文件、ADR 或任务承载物；不强制每次创建需求副本、计划副本、任务胶囊、会话日志、标准模板或记忆目录。只读调查不额外写测试、文档或实现。
- 纠正影响当前工作，不自动写入共享 feedback、经验 ledger、跨会话/跨宿主 memory、宿主 session/认证目录或公共技能原文；不读取别的宿主会话或密钥。已有专业技能带沉淀、升级或自动反馈步骤时不启动它们。
- 明确要求交接或项目状态维护时，写批准范围内的事实、决定、代码位置、命令证据、限制和下一步，不复制对话、隐藏推理或凭据。交接记录不是新的需求或验收真源。
- 不自行 commit、push、merge、部署、发布、安装或接线 Hook；只有当前授权覆盖时才执行。清理仅限本任务新建且已无用的脚本/产物，不动用户未知改动。

最终用大白话说明：**改了什么或发现了什么、实际验证了什么、两阶段审查如何收口、还有什么没验证/没授权、是否需要用户真实验收。** 人工验收状态只能是“不适用 / 待用户验收 / 用户已确认 / 需回归复验”，没有用户确认不能写成已确认。审查和验证尚有必要阻塞时不宣布完成、安全、能用或可发布；用户的完成裁决与发布授权不能由子任务自报替代。
