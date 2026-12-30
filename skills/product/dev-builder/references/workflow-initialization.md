# 工作流程（初始化模式）

> 来源：skills/product/dev-builder/SKILL.md 的 [工作流程（初始化模式）]。
> 项目根确认后即读「项目接入盘点」。只有搭建骨架需要开发计划，盘点适用于所有平台、空目录和已有代码的项目。

## 项目接入盘点

1. **先查现状**。仅讨论想法时无需安装。确定目标项目根后，在写需求等资料前运行 `node "<skills-root>/scripts/check-project-startup.mjs" "<target-root>" --host codex`。按实际宿主换成 `claude`、`zcode` 或 `none`（无适用宿主），明确覆盖三个宿主才用 `all`。目录尚不存在时，按授权创建空目录后即查。接管、新会话恢复开发、脚手架生成后、首次暂存和提交前、远端变化时复查。相同状态的同轮盘点可复用。
2. **一次说明缺项与范围**。退出 0 仅表示基础静态项齐备，1 有缺口，2 检查异常。核实物理根、Git 工区、分支、HEAD、未提交改动及已有管理器。列出缺项、已有授权、拟写文件、Git 配置和宿主事件及记录范围。沿用已有授权连续执行，只对缺的授权集中询问。只读任务停在盘点。新项目获准后先接好基础保护，再写业务文件、真实配置或首次暂存。失效、冲突或缺授权时说明影响并暂停依赖项。
3. **保护项目边界**。确认独立 Git 根；借用父仓库、外部钩子目录或已有管理器时先核对归属和项目整合方案。获准建仓后在确认的根运行 `git init`。按项目约定合并 `.gitignore`，核实环境文件、私有资料、宿主记录及产物的排除范围与已跟踪状态。首次启用会话钩子前核实排除 `.claude/feedback/` 和 `.vibe-coding-skills/vibe-hook-state/`。盘点抽查常用环境文件与适用的会话记录。脚手架带有排除规则时，与项目已有规则逐项合并再复查。宿主生成的配置可能含本机绝对路径，首次暂存前核准共享范围。副本目录的 `.gitignore` 只排除安装器生成的本机文件。若 `trackedCopies` 列出已跟踪的副本，先核实项目约定和索引处理授权。
4. **本地提交保护**。核实 Node、有效 `core.hooksPath` 和既有钩子。装配及所需 Git 配置均获明确授权时运行 `node "<skills-root>/skills/product/hotspot-governor/tools/install-hotspot-gate.mjs" "<target-root>" --local-only`，再换成 `--check` 复查。默认接入结构和密钥检查，空白仓库按需设置 `tools/githooks`。首检失败先处理命中或检查异常并复跑。按「最小自动门禁」用隔离样例验证真实提交。
5. **项目规则**。用 `node "<skills-root>/skills/event/experience-elevator/tools/init-target-runtime.mjs" "<target-root>" --skills-root "<skills-root>" --dry-run` 预演，授权后用 `--write`（升级用 `--upgrade`），再用 `--check` 核对 AGENTS.md、CLAUDE.md 受管块及 .vibe-runtime.json，保留用户原文。技能包根是含统一入口的目录。
6. **会话钩子**。核准宿主、事件与记录范围。用 `pwsh -NoProfile -File "<skills-root>/scripts/install-vibe-hooks.ps1" -TargetRoot "<target-root>" -HostAdapter codex -DryRun` 预演，按实际宿主替换参数，获准后去掉预演开关，再加 `-Check` 查回执的 status 和逐宿主缺项。重装先核对已有注册与清单。Codex 注册 SessionStart、UserPromptSubmit，Claude 和 ZCode 另有 Stop。Codex 分别核对项目信任和钩子信任，由用户决定是否信任。支持 `hooks/list` 时只读核对来源、事件、启用和信任状态。新会话实测加载和相应事件；自动记录还须核实 `.vibe-docs.json` 的 `experienceGovernance` 登记与台账校验，未启用时单列。
7. **项目专项**。技术栈和约定明确后，首个相关改动前按 `project-checks.md` 复用项目工具，逐项核实构建、类型、测试、接口、UI 复用、模块边界、术语、审查与文档同步。项目选用文档归位或口径账本时，分别核准规则、初始内容与接线，再从技能包运行 `node "<skills-root>/scripts/init-doc-governance.mjs" "<target-root>"` 或 `node "<skills-root>/scripts/init-caliber-ledger.mjs" "<target-root>"`。首提前记录每项自动实测、人工核对、未验证或不适用。命令名、跳过和构建成功均不足以证明专项通过。
8. **复查变化**。脚手架生成后立即复查新目录是否纳入扫描，按授权补缺并实测。关联或变更远端后、首次推送前复查 Semgrep。已有关联的 GitHub 项目同样处理，获准启用线上检查后重跑本地安装命令并去掉 `--local-only`，复核已有工作流和触发分支。推送到 main/master、拉取请求、手动或定时触发后查首次适用的实际运行。建远端、提交和推送各按具体任务授权执行。获准新建 GitHub 仓库时先核对 gh 工具和认证状态，默认创建私有仓库。

**开发日志**。每次盘点看 `workflow`，据当前工作区的批准记录核实启用范围。默认关闭，目录存在或已排除均不授予记录权限。已启用时按 `workflow-pilot.md` 核对整个目录的排除与未跟踪状态。`UNVERIFIED` 先查原因，`EMPTY` 核实是否首次使用，`PRESENT` 仍须查完整性，`INTERRUPTED` 或 `MISSING` 先查中断或缺失。首次需求确认后及接管、恢复时用 `resume` 核对最后记录和缺口。未获准或记录受阻时沿用原回执，说明缺口。

## 新建骨架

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
        3. 按「项目接入盘点」复查生成结果、扫描目录和接线。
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

    [运行日志验证：所有适用平台，首个业务功能前]
        - 骨架可运行后立即验证。接管或恢复时先核已有证据，按本次范围补缺。优先复用项目或平台的诊断输出。无需独立运行的库可通过调用方验证，确实不适用时记录依据。
        - 从真实入口实跑一条正常路径和一次隔离可控失败，核对时间、动作、失败位置和错误原因，跨进程时能关联同一次操作。用无敏感内容的标记验证脱敏，记录版本、复现步骤、查看位置和结果。缺证据记未验证，补齐再进入依赖该能力的业务开发。
        - Web 查页面与请求错误，Desktop 查主进程、渲染进程和进程间通信，CLI 查标准错误和退出码并确认标准输出可用，Backend 沿用 backend-skeleton.md 的正常请求和错误日志验证，移动端查设备诊断。只测实际适用边界。

    [Phase 1 开发]
        进入 [持续开发模式] 的 Phase 执行流程，从 Phase 1 开始

