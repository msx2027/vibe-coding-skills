---
name: vibe-coding-skills-omp
description: "OMP 独立的软件项目协作入口：从需求、接管、修复和开发，到测试、审查、UI、架构、安全、集成、发布与交接；按目标项目真源和最小读取执行，不把旧宿主总协调带回本入口。"
---

# vibe-coding-skills-omp

这是 **OMP 的独立项目协作入口**。它覆盖原软件项目技能的完整能力范围，但执行编排归 OMP：先取目标项目事实，再选择一条明确路径，按需加载已准入的专业资料，完成实现、验证、双阶段审查和交付收口。

本入口只做路由：先按下方「能力路径选择」判断主路径，**不预读执行协议**。只有当前任务需要完整执行协议、跨阶段边界或旧控制面资料时，才按需读取执行协议文件——源码态为 `adapters/omp/execution.md`，安装投影后为 `references/omp-execution.md`（映射见 `packaging/runtime-projection.json` 的 `hosts.omp.overlayFiles`）；简单只读审查、点验、单文件修复不需要它。它**不加载旧的总协调入口** `governance/sliver-core/SKILL.md`，也不执行旧根入口的自动装配、门禁安装、共享会话写入或宿主编排；旧控制面下的专业 reference 只在当前路径明确需要时作为参考资料读取，不能反过来成为 OMP 的路由器、写入者或宿主生命周期。

**为什么本入口可以覆盖根入口的自动装配**：装配属**宿主生命周期**，不属于控制面排他拥有的 route / depth / risk / truth / 验证规则五项（边界见 `adapters/README.md`）。根入口 `SKILL.md` 的装配步已声明「装配归属宿主适配层，适配层声明不自动装配时以适配层为准」，故本入口的禁止与根入口不矛盾，是同一分权的另一侧。

## OMP 启动契约

1. **先找真源，再行动。** 以当前用户目标和授权为边界，遵守宿主已经加载的项目规则，不重复搜读 AGENTS/CLAUDE 等上下文入口。定向读取 README、配置、`.vibe-docs.json`（如有）和文档索引；只按当前任务角色精准读取需求、执行计划、接口契约、验收记录、任务上下文和相关代码。已有需求清楚时直接执行，不把技术选择反复交给用户。
2. **只问产品含义。** AI 负责技术栈、模块、测试层级、seam、实现路径和验证边界；只有产品行为、用户可见结果、范围或不可逆后果含义不清且现有真源无法解开时才提问。技术不确定性先通过现有代码、测试、配置、官方资料和专业技能消解。
3. **保持严格 TDD。** 新功能、缺陷修复、重构和行为变更遵循 `skills/engineering/tdd/SKILL.md` 的 RED → GREEN → REFACTOR；先得到原因正确的失败，再写最小生产代码，全部变绿后才整理。测试质量、mock、反模式和相对 reference 仍由该技能目录的 `tests.md`、`mocking.md` 提供。
4. **不自动扩张环境。** 复用目标项目已有命令、依赖、门禁、组件、测试框架和文档结构；不会自动安装依赖、门禁、Hook、脚手架或新的测试平台。缺工具时记录降级或阻塞，需要安装、登录、签名、部署、付费、数据迁移或其他外部副作用时先取得对应授权。
5. **证据才能收口。** 记录实际执行的命令、输入范围、测试 RED/GREEN、回归、运行时入口、安全负例、审查 findings、未验证项和人工验收状态。绿的单元测试不能替代真实入口验证；未实测就写“未验证”，不写“安全”“可发布”或“已完成”。
6. **不写共享反馈或记忆。** 纠正、推理过程、会话摘要和临时协调只留在当前 OMP 会话或目标项目明确要求的真源中；不向共享反馈、跨会话记忆、宿主日志或其他 Agent 的上下文写入额外副本。

## 能力路径选择

OMP 先选一个主路径，再挂载必要的专业 lens；不得并行创造第二份需求、计划、架构、测试或验收真源。

| 用户目标或项目事实 | OMP 主路径 | 按需读取的已准入资料 |
|---|---|---|
| 想法、需求、范围、验收标准不清 | 需求与产品真源 | `skills/product/product-spec-builder/SKILL.md`、`skills/product/requirements-test-designer/SKILL.md` |
| 接手既有项目、影响面不明、上下文断裂 | 接管与影响面 | 目标项目现有文档、测试、Git 历史与运行时入口 |
| 开始开发、持续开发、重构或配置行为 | 工程实现 | `skills/product/dev-builder/SKILL.md`、`skills/product/dev-planner/SKILL.md`、`skills/engineering/tdd/SKILL.md` |
| 报错、回归、缺陷或线上问题 | Bug 诊断与修复 | `skills/product/bug-fixer/SKILL.md`、`skills/engineering/diagnosing-bugs/SKILL.md`、`skills/engineering/tdd/SKILL.md` |
| 跨模块、数据、接口、权限、部署或技术栈变化 | 架构与边界 | `skills/product/architecture-foundation/SKILL.md`、`skills/engineering/codebase-design/SKILL.md`、`skills/engineering/domain-modeling/SKILL.md` |
| 后端、API、数据库、迁移或服务边界 | 后端与数据 | `governance/sliver-core/references/backend-boundary.md`、`governance/sliver-core/references/backend-skeleton.md`、`governance/sliver-core/references/database-design.md` |
| 页面、组件、设计系统、可访问性或视觉回归 | 前端与 UI | `governance/sliver-core/references/frontend-skeleton.md`、`skills/product/ui-system-guardian/SKILL.md`、`skills/ui/ui-ux-pro-max/SKILL.md`、`skills/ui/design-system/SKILL.md`、`skills/ui/ui-styling/SKILL.md`、`skills/ui/layout/SKILL.md`、`skills/ui/polish/SKILL.md` |
| 测试设计、自动化、E2E、smoke 或回归 | 测试与验收 | `skills/engineering/tdd/SKILL.md`、`skills/product/test-automation/SKILL.md`、`skills/product/requirements-test-designer/SKILL.md` |
| 审查、质量、性能、可访问性或安全 | 审查与加固 | `skills/engineering/code-review/SKILL.md`、`skills/checker/audit/SKILL.md`、`skills/checker/critique/SKILL.md`、`skills/checker/harden/SKILL.md`、`skills/checker/optimize/SKILL.md`、`governance/sliver-core/references/security.md` |
| OAuth、SDK、Webhook、AI、存储、支付或其他外部服务 | 外部集成 | `governance/sliver-core/references/third-party-integration.md`、`governance/sliver-core/references/monetization-and-entitlements.md` |
| 打包、部署、上线、回滚、Git 或隐私 | 发布与交付 | `skills/product/release-builder/SKILL.md`、`governance/sliver-core/references/git-and-delivery.md` |
| 文档同步、开发者说明或跨 Agent 交接 | 文档与交接 | `skills/product/doc-sync-guardian/SKILL.md`、`skills/engineering/writing-for-agents/SKILL.md` |

这些资料只提供专业方法和领域事实；它们不拥有 OMP 路由、任务分解、并行调度、会话记忆、宿主安装或最终收口。专业资料与宿主编排明确分离。

## OMP 工具边界

- 文件发现用宿主原生 `glob`，文本定位用宿主原生 `grep`，精确读取用宿主原生 `read`，修改用宿主原生 `edit`，新文件用宿主原生 `write`。
- 语言服务使用 `xd://lsp`，浏览器通过 `eval` 的 `browser` 使用；先读对应工具说明。工具不可用就如实标记未验证，不编造不存在的顶层工具。
- 独立任务使用 OMP 的 `task` 工具并行；任务必须给出完整目标、非目标、成功标准和输入真源。每个文件只有一个写者；共享接口先由协调者定义，子任务完成后由协调者集成。
- 不调用 Codex 工具，不把 Codex 的 session、agents、Hook 或编排协议带入 OMP；其他宿主的入口仍保持不变。
