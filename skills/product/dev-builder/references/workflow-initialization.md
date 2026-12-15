# 工作流程（初始化模式）

> 来源：skills/product/dev-builder/SKILL.md 的 [工作流程（初始化模式）]。
> 读取时机：无代码新项目初始化、脚手架渲染、首次 commit/push 前。

[工作流程（初始化模式）]
    触发条件：有目标项目开发计划，无项目代码

    [启动阶段]
        第一步：依赖检测
            执行 [依赖检测]

        第二步：加载文档
            读取目标项目需求文档 → 提取产品概述、核心功能、测试与验证策略
            读取目标项目开发计划 → 提取技术栈表、Phase 1 内容、数据库表（如有）、测试与验证策略
            从正式规格提取第一条用户路径的验收项、规格修订、审查依据与反例。渲染模板时保留这些约定，用实际内容替换占位示例。骨架就绪后，每个新增业务行为先按主规则取得正确 RED 再实现，构建成功只证明构建结果。
            读取目标项目接口契约文档 → 提取 Phase 1 涉及的业务能力、统一契约入口和门禁要求
            如有目标项目设计简报 → 读取色彩方向、信息密度（配置 Tailwind 主题）
            如有设计工具 MCP → 读取 Phase 1 相关页面的设计数据

    [技术方案阶段]
        运用 [技术栈选择策略]
        根据目标项目开发计划的技术栈表确认方案
        WebSearch 验证框架版本和关键依赖兼容性
        复用已确认且验证仍有效的技术取舍。按“续做与暂停”核对实施授权，只有影响原决定的新情况才提问。

    [项目搭建阶段]
        先核对每项具体操作的授权。安装依赖、装配 Hook、改 Git 配置、创建远端仓库、提交和推送分别遵守原有授权要求。以下搭建与 Git 步骤只执行已授权项，必要操作缺授权时先暂停。
        沿用需求阶段确认的项目根。全新项目没有目录时才创建 <project-name>/。已有资料时保留原需求、计划、光标、接口、验收记录和自定义映射，禁止再套一层项目目录或用模板覆盖。
        命名：小写字母 + 数字 + 连字符。
        按 `language adapter` 配置对应运行时、依赖、环境变量和测试入口；只有 JS / TS Web、Desktop、Node CLI 模板路径默认配置 TypeScript strict mode，Web / Desktop 模板再配置 Tailwind。
        如项目类型为 Web / Desktop / Node CLI、是新项目，且 `scaffold policy = template`：
        1. 先选择对应模板：`next-feature-first / vite-feature-first / electron-next-feature-first / cli-feature-first`
        2. 按本技能「脚手架策略」在临时目录渲染后只补缺失文件。项目自备渲染器时先核对自动写入和装配行为，避免覆盖或越权。
        3. 由宿主适配层先运行 `node "<skills-root>/skills/event/experience-elevator/tools/init-target-runtime.mjs" "<target-root>" --skills-root "<skills-root>" --dry-run`，说明拟写入内容，装配获授权后改用 `--write`（刷新用 `--upgrade`），再用 `--check` 复查受管块及登记。对照预演前的内容单独核对用户原文。技能包根是含统一入口的目录。已有项目按控制面接管流程处理。
        4. 先确认模板自带的运行壳齐全：Vite 至少有 `index.html`；Electron 至少有 `tsconfig.electron.json` 与 `scripts/dev-electron.mjs`；Node CLI 至少有 `src/index.mjs` 和 smoke 入口
        5. Web / Desktop 模板确认自带 `src/shared/ui` 组件起点与 `check:ui-reuse` 脚本位，页面层从第一屏开始复用 UI 包；该脚本位指向的 UI 复用门禁属源项目旧代工具，未随本包分发——目标项目自备等价脚本时按其执行，未自备时由 `ui-system-guardian` 按同一清单人工核对，不得因为 package.json 里有这条脚本就声明门禁已生效；Node CLI 不创建 Web UI 包
        6. 确认映射的 `interfaceContracts` 与 `check:api-contracts` 脚本位存在，真实接口从第一版开始登记能力契约；`check-api-contracts` 执行器属源项目旧代工具、未随本包分发，项目自备等价脚本时跑到通过，未自备时人工核对「新增入口已先写进契约、同一业务能力只留一个统一入口」并留证据，不得因为脚本位存在就宣称契约已被机器校验
        7. 再在渲染结果上补项目特有依赖、样式和业务模块
        8. 如果这次改的是脚手架模板本身，收口前还要做模板冒烟：旧代脚手架自测脚本（`test-runtime-project-scaffold` 一族）属源项目旧代工具、未随本包分发，实测活树没有这些脚本文件，快照里有四份都不随发，因此由协作方自备等价冒烟——在临时目录手工合成一份骨架、按上第 2 步核对改名与占位符替换结果、`npm install` 后跑 `npm run build` 冒烟并留命令与输出证据；普通业务开发不默认跑这层高成本验证，不得口头声明「脚手架自测已通过」
        如项目类型为 Backend / Library / Mobile / 非 Node CLI，或 `scaffold policy = platform-default / existing-incremental`，不渲染现有 JS / TS 模板，按平台生态结构创建或沿用目录。
        如明确是已有项目迭代，则改走 `legacy-incremental`，不强套模板。

        开工文档核验（所有平台）：
        - 按实际代码和已确认的职责分工补齐 `projectProfile`、`constitutionDesign`，核对先前到期项及索引。新项目使用本包 `_target-docs` 对应模板，替换路径和示例，禁止用空模板代替正文。
        - 有映射时运行 `python -B "<skills-root>/governance/sliver-core/scripts/check_project_guardrails.py" "<target-root>" --mode bootstrap --docs-phase execute --json`。接管改用 `--mode adoption`。设计简报、需求变更已使用或到期时分别追加 `--require-role designBrief`、`--require-role productSpecChangelog`。
        - 无映射的既有项目按原约定检查真实文件和等价内容。逐项读回并核对，缺项或冲突先修正再复查，未执行标未验证，核实前暂停依赖项。

        Git 准备：
        1. 根目录 git init + 创建 .gitignore（排除规划文档、设计资源、环境变量、构建产物）
        2. 创建 `.githooks/pre-commit`，写入最小自动门禁逻辑
        3. 执行 `git config core.hooksPath .githooks`
        4. 从当前分发包运行 `node <skills-root>/skills/product/hotspot-governor/tools/install-hotspot-gate.mjs <target-root>` 安装或升级提交护栏——拷 `check-hotspots` 模块、按项目布局扩扫描根、未设 `core.hooksPath` 时置为 `tools/githooks`、幂等追加带标记的 pre-commit 段（提交前跑 `check-hotspots --strict --staged` 结构棘轮）并跑首检基线（含密钥护栏）；先核对渲染器实际执行结果，按授权补缺并复查。提交前校验 AGENTS.md / CLAUDE.md 受管块与真源同步属源项目旧代 `setup-target-hooks` 的文档门禁，未随本包分发：目标项目自备等价检查时按其执行，未自备时由协作方在交付前人工核对受管块版本与 checksum，不得把棘轮接线当成文档同步已完成
        4. 需要远程操作时检查 gh CLI 和认证状态，缺少工具按安装策略处理，未认证则引导用户完成 `gh auth login`
        5. 创建 GitHub **private** 仓库并关联远程
        6. 首次 commit + push

    [Phase 1 开发]
        进入 [持续开发模式] 的 Phase 执行流程，从 Phase 1 开始

