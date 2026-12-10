---
name: vibe-coding-skills
description: "统一的软件项目 AI 协作入口，覆盖任何规模的项目推进：立项与需求澄清、接管或救援既有项目、环境启动与报错排查、功能开发与重构、代码审计与安全审计、测试与验收、技术选型与架构、前端/UI 与设计系统、数据库与后端、部署发布与 Git 隐私保护、上下文交接，以及项目真源/AGENTS 等开发文档的建立与维护。当用户说「帮我看看」「下一步怎么走」「这个项目怎么接手」「有个报错」「帮我审计一下」「怎么写测试」「帮我选技术栈」「帮我把这个功能做出来」等时使用；先确认当前真相与授权，再选择一个项目路由，按需调用工程、产品、UI 与宿主适配能力，并以新鲜证据完成验证。Use when technical and non-technical users ask AI to plan, explain, audit, or advance a software project at any scope: idea/intake, startup, takeover, rescue, project guidance, local UI or behavior changes, bugs, tests, config, feature/change/refactor/review, architecture, frontend/backend/database/security, validation, Git/privacy, release/deploy, handoff, or AGENTS/dev-docs project truth."
---

# vibe-coding-skills

这是统一仓库的唯一项目级入口。

> **入口唯一性（重要）**：宿主技能列表中可能同时出现 `sliver-vibe-coding`（即 `governance/sliver-core/SKILL.md`）。
> 它是本入口内部读取的控制面协议，**不是并列入口，不得被单独选用**。
> 任何项目级请求一律走 `vibe-coding-skills`；该协议文件**只在启动动作第 3 步判为高风险时才被读取**，不得被单独选用，也不得被无条件预读。

## 启动动作（宿主加载本技能后立即执行，先于回答用户）

1. **取当前事实**：目标项目的规则入口（`AGENTS.md` 等）、目录结构、与本次请求直接相关的代码与既有测试。最小读取拿证据，**不预读本仓库的任何协议或投影**。
2. **判「本次是什么活」，并用一句话回复用户**：路径 / 验收方式 / 不碰的边界。常规任务到这一步就可以作答或动手。
3. **只有判为高风险时才加载控制面**。命中下列任一项才算高风险：授权与权限、支付与计费、数据迁移或删除、发布与部署、Hook 与规则文件、以及任何不可逆影响。命中才读取本技能目录下的 `governance/sliver-core/SKILL.md`（项目控制面协议，唯一拥有路由、任务深度、风险与验收的完整定义），并按它的 Startup Protocol 执行。
   **未命中高风险时不加载控制面**：不读 `governance/`、不跑路由投影、不选主路由、不做深度分档。低风险请求直接在第 2 步之后作答或动手。
4. **编排层是可选层**：控制面内部的编排面（路由投影、`D0`–`D3` 深度分档、Studio、Stage 契约）默认不启用；目标项目声明不启用时（见下方「编排层开关」），一律走第 2 步的常规路径。`governance/sliver-core/references/**` 的专业资料不受影响，仍可按需读取。
5. **装配归宿主适配层**：向目标项目安装门禁、Hook 等运行件属宿主生命周期，不由本入口执行。缺失时**输出一行装配计划并请示**，用户同意后才可执行；宿主适配入口声明不自动装配时，以适配层为准。任何装配都不得静默改写目标项目的 `git config`。未跑装配不得声明「门禁已生效」。
6. **编排层关闭时也要照常干活**：项目声明关闭后，即使某个请求因高风险加载了控制面，也只取它的风险与授权纪律，不跑路由投影、不做深度分档、不要 Stage 文档。

## 编排层开关

编排层（路由投影 / 深度分档 / Stage 契约）是被支持的**可选**模式，不是默认模式。目标项目在自己的 `AGENTS.md` 里写下面这一行即可关闭：

> 本项目不启用 sliver 编排层（路由投影 / 深度分档 / Stage 契约）；`governance/sliver-core/references/` 仍作为专业资料按需读取。

写了这句话，本入口对该项目只走「取事实 → 一句话判活 → 干活 → 新鲜验证」；`governance/sliver-core/references/**` 的 44 份专业资料照常可用。这是正式模式，不是绕过治理。

## 当前阶段

仓库处于闭环后受控运行阶段（2026-09-11）：82 条来源技能已登记，**49 条通过五道门禁进入 runtime**（447 文件）；自然语言触发（D2）与全链路路由（D3）已在宿主实测转绿；GitHub Actions CI 已全绿（verify.ps1 静态门禁 + 发布候选包装配）。三个源项目本体与归档 zip 均已删除（zip 经逐文件 sha256 与 CRC 全等校验后，owner 于 2026-09-12 裁决删除，不留冷存副本），仓库内 `sources/` 快照为唯一内容真源。宿主 trust、逐技能行为与 Hook fresh-session 冒烟未验证前，相关结论一律保持 `UNVERIFIED`。

## 控制面

项目级路由、任务深度、风险、授权、真源、测试和交付由 `governance/` 统一拥有（协议文件：`governance/sliver-core/SKILL.md`）。**它按启动动作第 3 步条件加载**：常规低风险请求不读它，也不因未读它而降低验收标准——「取新鲜证据、如实区分已验证与 `UNVERIFIED`」这条纪律在所有路径上都成立，这正是本入口最不可省的部分。内部技能只能返回能力结果、finding 或建议，不得自行改变主路由、任务深度或项目真源。

## 调用链

```text
用户目标
  -> 一个主路由
  -> 条件 lens / 一个或多个内部能力
  -> 统一验证与验收
```

宿主激活闸门、技能调用类型和运行时镜像是独立的适配层，不与项目级路由混为一谈。

