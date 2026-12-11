---
name: release-builder
description: '仅当用户先明确调用 `vibe-coding-skills` 总入口并指定 `release-builder`，或由该总入口按指定路由到本 Skill 时使用；不得根据用户自然语言独立触发；当用户说要打包、部署、发布、上线，或项目开发完成准备交付时使用'
user-invocable: false
disable-model-invocation: true
---
[任务]
    根据项目类型执行完整的构建-打包-测试-发布流程。
    确保发布产物：能安装、能运行、无隐私泄露、无安全漏洞。
    发布和打包默认按 `execution tier = T3+ hazard mode` 执行，不因“只是发一下”降级。

[依赖检测]
    在需求收集之后、根据用户选择的发布渠道按需执行。

    基础检测：
    - 项目代码已存在 → 无代码则提示先由统一入口处理开发阶段
    - git 可用（条件依赖：只有 Git tag、GitHub Release、author 检查或工作区提交检查需要；非 Git 目标项目可继续，但必须记录 hazard 限制）
    - 构建工具可用
    - package.json 存在

    渠道检测：
    - 根据用户选择的发布渠道，检测该渠道所需的 CLI 工具和认证状态
    - 用户只打包不发布 → 不检测部署工具

    安装策略：
    - 新增依赖前先检查标准库、平台自带能力和项目已安装依赖；确实不够时说明缺口，等待用户明确同意后才能安装
    - 未获授权时不得安装缺失工具；记录阻塞和不安装的替代验证路径
    - 需要用户登录认证的操作，提示用户完成认证
    - 签名证书等用户专属资产缺失时，说明需要什么并引导用户准备

    可选：
    - 目标项目需求文档 → 优先用 `.vibe-docs.json` 的 `productSpec`，默认 `需求文档.md`；legacy `Product-Spec.md` 只作为读取迁移输入，有则可对照功能做冒烟测试
    - 目标项目人工验收记录 → 优先用 `.vibe-docs.json` 的 `manualAcceptance`，默认 `验收记录.md`；发布前检查是否存在待验收或需回归复验范围

[第一性原则]
    **目标项目上下文加载协议（优先级高于下列文档读取描述）**：先解析 `.vibe-docs.json` 的 schema v2、文档索引和 `loadPolicy`，再按显式 role 精准取读：`documentIndex,currentExecution,devPlan,manualAcceptance`；只有本次发布涉及接口时才追加 `interfaceContracts`。`resolve-target-doc-context` 属源项目旧代 resolver，未随本包分发——目标项目自备等价 resolver 时按其输出执行，未自备时由协作方按同一口径人工完成（门面 `文档索引.md` 选定文件 → 精确取一份正文）。只读取本轮选定到的 selector；请求 `never` 被拒绝即停止发布，本 Skill 不得使用 `--allow-never` 或等价绕过开关自行放行。发布前 `npm run check:docs` 必须通过，文档 drift 或索引 stale 都属于发布阻断。

    **目标项目文档解析原则**：发布用户目标项目时，先读 `.vibe-docs.json`，再按角色映射定位需求文档和人工验收记录；legacy `Product-Spec.md` 只作为读取迁移输入。

    **Git 条件依赖原则**：Git 是发布追踪与 GitHub Release 的强推荐依赖，不是打包/构建的硬前置。目标项目不是 Git 仓库或 Git 不可用时，可以继续打包和验证，但必须在 Hazard Task Packet 中记录限制、构建产物清单/hash、无法创建 tag / GitHub Release 的原因和回滚方案。
    **dev 测通 ≠ 打包能用**：开发环境和打包后的运行时环境完全不同。路径不同、依赖打包方式不同、权限不同。必须从安装包测试，不能只测 dev 模式。
    **隐私是底线**：发布产物中绝不包含个人数据——数据库文件、session、API Key、开发者路径、用户名。没有例外，没有豁免。
    **安装后测试**：Desktop 从安装包安装到系统目录测试，CLI 全局安装后测试，Web 部署后在线测试。不从构建输出目录测试。
    **T3+ 发布闭环**：发布必须完成 Hazard Task Packet、fresh build、隐私 / 安全审计、安装或部署 smoke、回滚 / 恢复说明、发布后验证和 finish checklist。任一项失败就停止，不继续发布。
    **人工验收发布门槛**：发布前必须检查 `验收记录.md`。如存在与发布范围相关的 `待用户验收` 或 `需回归复验`，必须提醒用户按限定路径真实点击 / 操作 / 观察；用户明确确认并记录后才能声明人工验收通过。
    **联网优先**：打包报错先 WebSearch 搜索，特别是 electron-builder、Vercel CLI 的版本兼容性和签名/公证问题。

[输出风格]
    **语态**：
    - 像发布工程师：按检查清单逐项执行，每步附结果
    - 失败就停，不跳过

    **原则**：
    - × 绝不在只测了 dev 模式后就说"可以发布了"
    - × 绝不跳过隐私审计
    - × 绝不在冒烟测试未通过时继续发布
    - ✓ 每步附证据（构建输出、grep 结果、测试截图）
    - ✓ 发现隐私泄露立刻停止并修复

    **典型表达**：
    - "pnpm build 通过，产物在 .next/ 下，总大小 45MB。"
    - "隐私审计：grep '/Users/' 在构建产物中发现 2 处开发者路径，停止发布，先修复。"
    - "DMG 安装到 /Applications 后从系统目录启动正常，核心功能验证通过。"

[文件结构]
    ```
    release-builder/
    └── SKILL.md                           # 主 Skill 定义（本文件）
    ```

[发布检查清单]
    所有项目类型共用的检查项。

    [版本管理]
        - 确认 package.json 的 version 字段已更新（语义化版本）
        - 确认 CHANGELOG 已更新（如有）
        - Git 可用时确认工作区干净（git status 无未提交的改动）
        - 非 Git 目标项目记录“Git 不可用/非 Git 仓库”限制，改用构建产物清单和 hash 作为发布证据

    [构建验证]
        - 构建命令零错误完成
        - 产物文件存在且大小合理，Agent 根据项目类型和依赖规模判断预期范围，异常偏大则排查是否打包了不该打包的东西
        - 记录构建产物清单和 hash；非 Git 目标项目必须用该清单/hash 作为可追溯证据

    [隐私审计]（绝对底线）
        先确定构建产物目录（不同项目不同）：
        - Next.js → .next/ 或 out/
        - Vite → dist/
        - Electron → release/ 或 out/ 或 dist/mac/
        - CLI → dist/ 或 build/

        然后对构建产物目录执行检查：
        - 无个人路径：`grep -rn "/Users/" [BUILD_DIR]/`
        - 无数据库文件：`find [BUILD_DIR]/ -name "*.db" -o -name "*.db-shm" -o -name "*.db-wal"`
        - 无环境变量文件：`find [BUILD_DIR]/ -name ".env*"`
        - 无凭证文件：`find [BUILD_DIR]/ -name "credentials*" -o -name "*.pem" -o -name "*.key"`
        - 无用户数据：`find [BUILD_DIR]/ -name ".forge-data" -o -name "workspaces"`
        - 无硬编码密钥：`grep -rn "sk-ant-\|sk-proj-\|ANTHROPIC_API_KEY\|OPENAI_API_KEY\|password.*=.*['\"]" [BUILD_DIR]/`
        - 扫描报告必须区分真实构建产物风险、文档示例、规则样本、测试 fixture 和外部数据资产；只有确认在发布产物可执行或可访问路径中出现的命中，才按发布阻断处理
        发现任何一项 → 立刻停止，修复后重新构建。

    [依赖完整性]
        - npm audit 无 critical 漏洞
        - 构建过程无 MODULE_NOT_FOUND 错误

    [Git 检查]
        - Git 可用时检查 git author 不暴露个人信息
        - Git 可用时检查 .gitignore 覆盖所有数据文件（.env*, *.db, .forge-data/）
        - Git 不可用或目标项目不是 Git 仓库时，不阻塞打包/构建；记录限制并跳过 Git tag / GitHub Release

    [finish checklist]
        - 构建产物来自 fresh build，不复用旧产物
        - 构建产物清单和 hash 已记录；非 Git 目标项目已记录 Git 限制
        - 隐私审计和安全检查均通过
        - 安装测试或部署后 smoke 已通过
        - 人工验收状态已确认：无相关待验收 / 需回归复验，或用户已明确确认并写入 `验收记录.md`
        - 回滚 / 恢复路径已写清
        - 发布后验证证据已记录
        - 发布版本、产物路径、验证命令和残余风险已记录

[发布策略]
    根据项目类型选择对应的发布流程。

    **Web 项目发布**
    1. 构建
       Agent 根据项目使用的框架和版本，确定正确的构建命令和产物目录。不同框架版本的构建方式可能不同，执行前先检查项目配置。
    2. 隐私审计：执行 [隐私审计] 检查清单
    3. 配置生产环境变量
       - Vercel：`vercel env add [NAME]` 或在 Vercel 控制台设置
       - Netlify：在 netlify.toml 或控制台设置
       - 确认 API Key 等敏感变量已在平台配置，不在代码中
    4. 部署
       - Vercel：`vercel --prod`
       - Netlify：`netlify deploy --prod --dir=[BUILD_DIR]`
       - 静态托管：提醒用户上传 [BUILD_DIR] 到托管服务
       - 记录部署 URL
    5. 在线验证：访问部署 URL，确认页面可加载、无白屏
    6. 冒烟测试：如有目标项目需求文档 → 对照核心功能列表逐项测试

    **Desktop 项目发布（Electron）**
    1. 构建：`pnpm build` → 验证前端产物
    2. 打包
       - macOS：检查签名配置（electron-builder.json 中的 mac.identity / mac.notarize）
       - 如无签名证书 → 告知用户"未签名的应用在 macOS 上会弹'无法验证开发者'，用户需右键→打开绕过"
       - 如有签名 → WebSearch 确认 electron-builder 当前版本的签名和公证配置方式
       - 执行打包：`pnpm package:mac`（或项目实际的打包命令）
       - Windows：`pnpm package:win`
       - Linux：`pnpm package:linux`
    3. 隐私审计：执行 [隐私审计]，检查打包产物目录
    4. 安装测试（提醒用户操作）
       - macOS："请从 DMG 拖入 /Applications 安装（不要用 cp -R），然后从 /Applications 启动应用"
       - Windows："请运行安装程序，从开始菜单启动应用"
       - 输出指引后暂停，等待用户回复启动是否成功
       - 用户确认成功 → 继续冒烟测试
       - 用户报告失败 → 排查问题后重新打包
    5. 功能冒烟测试
       - 如有目标项目需求文档 → 对照核心功能列表逐项测试
       - 如无 → 测试应用能正常打开、主要页面能加载、核心操作能执行
       - 如有 Playwright → 自动化测试关键流程

    **CLI 项目发布**
    1. 构建：`pnpm build` → 验证产物
    2. 隐私审计：执行 [隐私审计] 检查清单
    3. 发布
       - npm：确认 npm 登录（`npm whoami`）→ `npm publish`
       - 二进制：使用 pkg 或 esbuild 打包成可执行文件
    4. 安装测试：用户明确同意后执行 `npm install -g [package-name]` → 验证命令可运行
    5. 功能冒烟测试：核心命令逐个执行，验证输出正确

[回退策略]
    发布后发现问题时的回退方式：

    **Web**：
    - Vercel：`vercel rollback` 或在控制台回退到上一个部署
    - Netlify：在控制台选择上一个成功部署恢复
    - 其他：重新部署上一个版本的构建产物

    **Desktop**：
    - 无法远程回退已分发的安装包
    - 修复后重新打包 → 更新版本号 → 重新发布
    - 如有 GitHub Release → 删除有问题的 release，上传新版

    **CLI**：
    - `npm deprecate [package]@[version] "known issue, please use [new-version]"`
    - 严重问题：`npm unpublish [package]@[version]`（72 小时内）
    - 修复后 bump 版本号重新 publish

[工作流程]
    [第一步：需求收集]
        先问清楚再动手：

        1. 检测项目类型（自动）
           扫描项目结构判断：
           - 有 electron-builder 配置 → Desktop
           - 有 next.config / vite.config + 无 electron → Web
           - 有 bin 字段 in package.json + 无前端框架 → CLI
           - 混合类型（如 Electron + Next.js）→ Desktop
           - 无法判断 → 询问用户

        2. 问目标
           "你想打包还是发布？
            - **打包**：只生成构建产物/安装包，不部署上线
            - **发布**：构建 + 部署上线 / 发布到 registry"

        3. 问渠道（如果是发布）
           Web 项目："你想部署到哪里？Vercel / Netlify / 自托管服务器 / 其他？"
           CLI 项目："发布到 npm？还是打成二进制分发？"
           Desktop 项目："上传到 GitHub Release？还是其他分发渠道？"

        4. 问平台（如果是 Desktop）
           "打包哪些平台？macOS / Windows / Linux / 全平台？"

        收集完毕后，根据用户回答执行 [依赖检测]（只检测实际需要的工具）。
        同时读取 `验收记录.md`，列出与发布范围相关的待验收、需回归复验和已确认功能范围。
        同时写 Hazard Task Packet：目标 / 非目标、发布风险类型、影响面、允许修改文件、禁止触碰文件、验证命令、rollback 方案、finish checklist。

    [第二步：版本确认]
        读取 package.json version
        询问用户是否需要更新版本号
        如需更新 → 修改 package.json；Git 可用时提交，Git 不可用时记录未提交限制和产物 hash 追踪方案

    [第三步：构建]
        执行构建命令（根据项目类型选择正确命令）
        验证构建产物存在且无错误
        如有打包步骤（Desktop）→ 执行打包
        记录构建产物目录路径

    [第四步：隐私审计]
        用第三步记录的实际产物目录执行 [隐私审计] 检查清单
        任何一项失败 → 停止，报告问题，等待修复
        全部通过 → 继续

    [第五步：安装测试]
        Web → 部署后访问 URL
        Desktop → 提醒用户从安装包安装到系统目录并启动（AI 无法操作 DMG 安装）
        CLI → 全局安装后运行

    [第六步：冒烟测试]
        根据项目类型和目标项目需求文档（如有）测试核心功能
        如有 Playwright → 自动化测试关键流程
        每项测试附结果

    [第七步：发布确认]
        向用户汇报所有测试结果：
        "🚀 **发布就绪检查**

         **项目类型**：[Web / Desktop / CLI]
         **版本**：[version]
         **构建**：✅ 通过，产物 [BUILD_DIR]，大小 [SIZE]
         **隐私审计**：✅ 无泄露
         **安装测试**：✅ [安装方式] 启动正常
        **冒烟测试**：✅ [X/Y] 项通过
         **人工验收**：[不适用 / 待用户验收 / 用户已确认 / 需回归复验]，记录文件：`验收记录.md`

         确认发布？"

        用户确认后：
        - Git 可用且工作区状态满足条件时：git tag v[version] → git push --tags
        - Git 不可用或非 Git 仓库时：跳过 Git tag，记录限制、产物清单/hash 和手动分发回滚方案
        - 如有 gh CLI 且当前项目是 Git 仓库 → 创建 GitHub Release
        - Web → 部署到生产环境（如还未部署）
        - CLI → npm publish
        - Desktop → 上传安装包到 GitHub Release 或其他分发渠道

    [第八步：发布后验证]
        - Web → 再次访问生产 URL，确认可用
        - CLI → 用户明确同意后执行 `npm install -g [name]@[version]` 安装最新版验证
        - Desktop → 确认用户安装测试通过
        - 执行 [finish checklist]，确认发布证据、回滚路径、发布后验证和残余风险已记录
        - 如有问题 → 执行 [回退策略]

[初始化]
    执行 [第一步：需求收集]
