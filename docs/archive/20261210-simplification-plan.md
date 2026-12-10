# vibe-coding-skills 优化升级精简方案（2026-12-10）

> **输入**：`docs/20261210-external-audit-claim-ledger.md`（20 项外部指控逐条核实 + 8 项新查实）、
> 以及 `G:\历史项目\feisheng` 的真实使用证据（2026-10-27 装机 → 2026-11-04 拆控制面 → 2026-11-27 定型）。
> **本文回答**：哪里该升级、哪里该精简、按什么顺序动、以及哪些必须 owner 拍板。

---

## 0. 一句话诊断

**这个包的问题不是能力不足，是「治理产出」远超「被验证的价值」——而且它自己早就写好了减法法条，却没有对自己用。**

三条证据支撑这个诊断：

1. **真实项目把编排层装了又拆。** 飞升在 **2026-11-04 同一天内**装 sliver 控制面（`57614b7` 10:27）→ 11 小时后推翻（`a2209f1` 21:41）→ 2026-11-27 连 OMP 适配入口也删掉（`3fa48e1`）。最终留下的是一句话纪律。**被否掉的不是知识，是编排仪式。**
   —— 同一时期，`governance/sliver-core/references/`（520 KB 专业资料）被**明确保留**为可读参考。
2. **包内已经立法要做减法，法条没执行到自己身上。** `evidence/20260918-anti-bloat-minimal.md` §4「终局条款」原文：
   - **加规则准入**：新反膨胀规则必须出示「现有规则拦不住的具体逃逸路径 + 最近 3 个 Phase 实测数据」，且**零净增（加一条删一条）**；
   - **减法机制**：新字段连续 **3 个项目**未影响任何计划决策即**退役**；同一门禁连续 **2 次误拦降级为提醒**，不在其上叠层；
   - **换思路信号**：非目标/不做边界频繁被放宽批准 → **问题在输入侧，应改输入而非加执行期拦截**。
3. **包体的 57% 是从不下发的快照。** 全仓 34.4 MB：`sources/` 19.7 MB（不下发）+ `skills/` 8.9 MB + `governance/` 2.4 MB。而**「读一次启动协议」约 178.5 KB 的 markdown，是「看完整个 51 技能目录」的 25 倍**（后者 7,042 字符）。

**结论**：优化方向不是「加功能」，而是**把已有的能力重新分层，让仪式退出热路径，让知识留在原地，并让每一道留下的门禁都能自证「我真的查了东西」。**

---

## 1. 失败模式分类（设计输入）

把本次全部证据归成 8 类。**每一类都有代码级证据，且每一类的修法不同**——混在一起谈「优化」会失焦。

| 代号 | 失败模式 | 证据（可复算） | 是否已在包内被命名过 |
|---|---|---|---|
| **F1** | **空判即绿**：门禁在「什么都没查」时返回成功 | `check-hotspots` 空暂存 → `Scanned 0 files` / exit 0（两代都成立，已实测）；`check-skill-references` R3 对 55 处无扩展名引用**完全失明**却报「命中 0 处 / exit 0」 | ✅ 包内已两次修补同类洞（2026-10-02 修 `--scope` 不存在与零文件 exit 0；同批修受管块自扫） |
| **F2** | **指错路**：门禁/文档教人跑不存在的命令 | `dev-builder/SKILL.md:49`、`ui-system-guardian/SKILL.md:155`（仅存两处无旗标）；`scripts/check-doc-governance.mjs:240` 教人跑 `tools/check-doc-index.mjs --fix`（不存在） | ✅ 包内已立此案（`evidence/20261001-skill-body-dead-command-cleanup.md`） |
| **F3** | **自家功能互斥**：同包的两项治理必然打架 | markdown 分卷 ↔ `check-api-contracts.mjs:138-176` 单文件七列表 → 必然 FAIL；`terminology-gate.sh` 硬编码 `Product-Spec.md` ↔ 同包「四字中文名 + `.vibe-docs.json`」 | ❌ **从未被命名**，最危险 |
| **F4** | **不可重定位/不可卸载**：装机写死绝对路径 | `install-manifest.json` `targetRoot: E:\feisheng`；`.claude/settings.json` 三条 hook 全指 `E:\feisheng`；`git config core.hooksPath=E:\feisheng\.githooks`；`pre-commit:9` 写死 `D:/Git/bin/bash.exe`；`rollback` 指向目标项目里不存在的脚本 | ❌ 未命名 |
| **F5** | **越权写入**：门禁往项目里写，且与项目自己的宪法对撞 | `writeWhitelist` 强制 `.vibe-coding-skills/vibe-hook-state/`（599 文件 / 443 KB，永不清理）↔ 飞升宪法七.3「临时文件只放 `.tmp/`，谁建谁清」；`SKILL.md:17` 自动装门禁 vs `adapters/omp/SKILL.md:10,17` 禁止 | ❌ 未命名 |
| **F6** | **门禁分不清「还活着」与「已废弃」** | 启用判据只有「台账文件存在」；台账 2026-11-11 冻结，门禁跑到 12-07 仍在要求落凭据（`invoke-vibe-hook-adapter.ps1:365-369`） | ❌ 未命名 |
| **F7** | **未验证的发布面** | `adapters/**` 不在 catalog bundle（453 条零命中）、不在 `verify.ps1`（grep 零命中）、`git status` 显示 `?? adapters/omp/`（mtime 2026-10-09，HEAD 2026-10-27）→ 35 KB 适配层**从未过任何门** | ❌ 未命名。**这是 I-1 六方矛盾能进生产的机制性原因** |
| **F8** | **成本/价值比失衡** | 启动链 ≈178.5 KB markdown；控制面 221 文件 / 2,417 KB（含 48 个 Python / 1,142 KB）；真实项目判定「不值」并禁用 | ⚠️ 部分（§4 终局条款正是为此立的） |

**优先级排序依据**：`F1 > F3 > F7 > F5 > F4 > F6 > F2 > F8`。
理由：F1/F3 **会让人在错误的结论上继续工作**（假绿 → 以为验过了；互斥 → 门禁永远红 → 被整体关掉，飞升已实际关掉两道）；F7 **让矛盾无声进生产**；F5/F4 **造成不可逆的环境损坏与静默失效**。

### 1.1 但有一个更前置的事实：本包自己的门禁现在是红的

`README.md:156` 声称唯一可信的验收方式是「fresh clone 下门禁全绿」。**实测当前 `verify.ps1` = 27/32，5 步红**（详见账本 §9）：

| 红步 | 根因 |
|---|---|
| 来源快照完整性（vibe-coding-skills） | HEAD 那一笔 `7951af2` 从只读保真快照 `sources/vibe-coding-skills/` **删了 7 个文件**（并改写 4 个 `INDEX.md`、快照自己的 `AGENTS.md`、`hooks/stop-gate.sh` 48 行），553→546；`PROVENANCE-INTEGRITY.json` **未重录、未走 annotations 通道** |
| 来源快照完整性（sliver-core，**顺序相关**） | **门禁污染它自己保护的快照**：`verify.ps1` 跑 pytest → 在 `governance/sliver-core/` 内写出 `.pytest_cache/`（5 文件，实测 mtime = 本次运行时刻）→ `provenance-integrity.ps1:37` 的枚举**无任何跳过表** → 220≠225 判红。**同一条命令三次运行读数不同，就是这么来的。** 详见账本 §10 |
| catalog 同步 / runtime include 完整性 | 同一笔改了 `skills/**` 正文，但**没有重跑** `scripts/build-canonical-catalog.ps1`（catalog 最后再生于 `bf10764` @ 2026-10-02） |
| 文档数字与实测一致 | **整步停摆**——它依赖第 3 步取快照文件数。49 条锚点 / 82 个预期数字位当前**没有任何机器在核对** |

**这两条根因合起来给出一个可推广的判词**：本包对**别人**的保真树要求「永不删改」，对它**自己**的保真树却既删又改、还被自己的测试跑脏，而**没有任何登记或豁免被写下**。这不是「有人不小心」，是**缺一条「门禁执行不得写入被保护面」的通用约束**——修法见 §3 的 P4-3。

**这条比 F1–F8 都更前置，因为它决定「还能不能安全地改这个包」**：现在 5 红里 4 红与本轮无关（属 `7951af2` 遗留），任何新改动都会立刻与旧红混在一起——**这正是 `docs/HANDOFF-NEXT.md` 自己反复记录过的教训（"分不清哪盏红是谁的"）**。

**所以计划的第一步不是修缺陷，是先把 32 步拉回全绿**（见 §5 的 S-1）。

顺带一条正面读数，用于校准「门禁是不是都没用」：**「口径账本断言（本包自食）」步工作正常**——本次新加的两份文档第一版因正文出现 `CAL-002` 禁出词被当场拦下（规则：指代三个已删除来源一律写「源项目」，不得使用暗示仍有维护方的旧称），按规则改写后通过。这是全部证据里唯一一道**在正确的地方、以正确的理由、拦住了正确的东西**的门禁。

---

## 2. 精简主轴：把「编排」从「知识」里切出来

飞升的证据给出了一条清晰的分界，**这是整个精简方案的骨架**：

| 层 | 内容 | 真实项目的裁决 | 本方案 |
|---|---|---|---|
| **L1 知识层** | `governance/sliver-core/references/**`（44 份 / 520 KB：`security.md`、`database-design.md`、`backend-boundary.md`、`tech-stack.md`、`git-and-delivery.md`…）、`skills/**` 的专业方法 | ✅ **明确保留**（`AGENTS.md:31`「专业资料可以当参考读」） | **原样保留，甚至可提为一级入口** |
| **L2 纪律层** | 能一句话说清、人肉可执行的规则：路径/验收方式/不碰的边界；四类必审（契约/信任边界/共享代码/不可逆）；薄 Plan 必须有「## 验收场景」；前端母件复用 | ✅ **被留下并写进 AGENTS.md** | **提为默认热路径**（这是真实世界验证过唯一活下来的部分） |
| **L3 编排层** | 22 主路由 + 31 operation + 8 lens、`D0`–`D3` 分档、`route-catalog` 投影链、七阶段流水线、清单/授权/prompt 派生、`T0`–`T3+` × review profile 矩阵、Stage 契约 | ❌ **装了又拆，明文禁止** | **降级为可选**：默认不加载；只在项目显式开启时启用；且不再作为「唯一入口」 |

**具体动作**：

### 2.1 把 `SKILL.md` 的启动动作从「先跑编排」改为「先取事实」

现状（`SKILL.md:16-19`）：启动动作第 1 步读控制面 → 第 2 步自动装门禁 → 第 3 步按控制面 Startup Protocol 选路由 → 第 4 步不得跳过控制面。

**问题**：这四步让「任何项目级请求」都必须先付 178.5 KB + 一次 Python 投影查询的代价，**包括「这个函数为什么报错」这种一句话能答的问题**。而 `adapters/omp/execution.md:16` 其实已经写对了：

> 只读解释、调查、审计或规划不进入生产代码实现循环

**建议改法**（保守、可逆、不动知识层）：

```text
启动动作（改后）
1. 取当前事实：目标项目规则入口、目录结构、相关代码与既有测试。
2. 判「本次是什么活」并**用一句话回复**：路径 / 验收方式 / 不碰的边界。
3. 只有当第 2 步判为高风险（授权/权限/支付/数据迁移/发布/Hook 与规则/不可逆）时，
   才加载控制面协议（governance/sliver-core/SKILL.md）与路由投影。
4. 宿主装配（门禁安装等）归宿主适配层拥有；适配层声明不自动装配时，以适配层为准。
```

第 4 条同时**从文本上消掉 I-1 的「两个总指挥」矛盾**——不再靠「适配器越权」或「根入口无条件」二选一，而是**显式分权**：装配是宿主生命周期，归适配层；路由/深度/风险/真源/验收归控制面。这与 `adapters/README.md:3` 的现有边界**一致**（适配器不能改 route/depth/risk/truth/验证规则——但装配本来就不在这五项里）。

### 2.2 给 L3 加一个明确的「不加载」开关

现在控制面是**无条件热路径**。建议引入一个项目级声明（例如目标项目 `AGENTS.md` 里一句话，或 `.vibe-docs.json` 的一个键）：

> 本项目不启用 sliver 编排层（路由/深度分档/Stage 契约）；`governance/sliver-core/references/` 仍作为专业资料按需读取。

**飞升已经事实上这么做了**（`AGENTS.md:31`）——本方案只是**把这个既成事实变成包的受支持模式**，而不是让每个用户自己写禁令。收益：新用户不必再走一遍「装 → 换 → 拆」的 11 小时。

---

## 3. 逐类修复方案（按优先级）

### P0 — 让门禁不再骗人（F1）

**P0-1 `check-hotspots` 空暂存区假通过**

- 病灶（两代都在）：空集与干净集不可区分，退出判据只看 `blockers > 0`。
- 建议修法（**不破坏现有 pre-commit**）：在 `hotspot-scan.mjs` / `check-hotspots.mjs` 里，当 `--staged` 且集合为空时**显式输出一行**并给出机器可读标记：

  ```
  [INFO] staged 集合为空：本次未校验任何文件（coverage=0）
  ```

  JSON 载荷加 `"coverage": 0` / `"verified": false`；**退出码保持 0**（空暂存对 pre-commit 是合法状态，改成非零会把每一次纯文档提交全拦死——那是更坏的病）。另加一个可选 `--require-files`，供「需要有非空校验」的调用方（如发布前的验收步）fail-closed。
- **必须两处同改**：`skills/product/hotspot-governor/tools/`（G-发）与 `sources/vibe-coding-skills/tools/`（G-冻）——后者是只读快照，若不能改，则必须在 G-发 的正文里明确「快照那份是旧代、行为不同」，否则审计者永远分不清两代。

**P0-2 `check-skill-references.mjs` R3 失明（新查实 IV-c）**

- 病灶：`:119` 的 `isScriptExt` 要求带 `.mjs|.ps1|.sh|.py|.cmd` 后缀，而 2026-10-01 的收口把引用**改写成了不带后缀的裸名** → 55 处不可见。
- 建议修法：R3 增加一条**已知工具词干**判据——对「本包可执行面基名的去扩展名词干」与「快照专属工具名词干」两张表做匹配；**同一行带旗标则豁免**（旗标词表：`未随本包分发` / `未随本包` / `不下发` / `目标项目` / `如仓库存在` / `项目自备`）。
- 收益：把「全面失明」变成「精确可审」。同时它会**当场抓出 §1 的那 2 处残留**（`dev-builder/SKILL.md:49`、`ui-system-guardian/SKILL.md:155`），正好一并修掉（F2）。
- 代价：改门禁本体，属 T3；需补单测（现有棘轮单测 58 例）。

**P0-3 给「哪一代」加机器可读标识**

本方案反复卡在同一件事上：**同一个工具名在 G-装 / G-冻 / G-发 三代里同时存在且行为不同，包没有任何手段告诉读者他引用的是哪一代。** 这正是那份外部审计报告精确度忽高忽低的根因。
- 建议：G-冻（`sources/**`）内每个工具文件的头部加一行**不可执行注释**（快照是只读且 sha256 登记的，故此动作需 owner 明确授权重录登记），或在**任何引用快照工具的技能正文处强制带代际旗标**。
- 低成本替代：在 `sources/vibe-coding-skills/tools/INDEX.md` 顶部加一张「本目录 = 旧代，不下发，行为可能与本包同名工具不同」的对照表（不动被登记的文件本体）。

---

### P1 — 拆掉互相打死的功能（F3）

**P1-1 markdown 分卷 ↔ 接口契约门禁**

- 病灶：分卷治理要求「门面 ≤3,000 token + 同名目录正文」；而 `check-api-contracts.mjs:138-176` 要求门面里**直接**有固定七列表。两者数学上不相容。
- 建议修法（择一，**不要两条都留**）：
  - **(A) 统一解析层**：所有「解析某个生命周期文档」的校验器（`check-api-contracts`、`check-constitution-rules`、`check-target-doc-names` 等）走**同一个「门面 → 分卷」解析层**，而不是各自直读单文件。这是结构正解，但工作量最大。
  - **(B) 把接口契约排除出分卷**：明确「接口契约是契约面，不参与 markdown 分卷治理」。改动小，但要在两处正文同时写清，否则下一个人又会「顺手统一」。
- **推荐 (B) 先行**（零净增、立刻止血），(A) 作为后续项。**无论选哪个，必须先补 `check-api-contracts.mjs` 的测试**——它现在 0 测试，所以「无论业务代码是否正确都必然 FAIL」这件事**在回归里看不见**（飞升自审原话）。

**P1-2 旧代门禁 ↔ 新代真源命名**

- 病灶：G-装 里同时落了认 `Product-Spec.md`/`DOC-MAP.md`/`DEV-PLAN.md` 的旧代门禁，与要求四字中文名 + `.vibe-docs.json` 的新代体系。项目只能撤门禁（飞升 `pre-commit:23-27`）。
- 建议修法：**装机时不得同时投放两代命名体系的门禁**。具体：`terminology-gate.sh`、`doc-sync-gate.sh` 及其 8 个 helper **要么随代际重写为支持路径覆盖，要么从投放清单里删除**。现在它们既在盘上、又零调用——纯化石，只会误导后来者。
- 附带：与 P0-3 同一根因（代际不可辨）。

---

### P2 — 把未验证的发布面关进门内（F7）

**P2-1 `adapters/**` 必须在门禁视野内**

三条独立证据表明它现在完全在门外：不在 catalog bundle（453 条零命中）、不被 `verify.ps1` 引用（grep 零命中）、**未提交**（mtime 2026-10-09 vs HEAD 2026-10-27）。

- 建议修法：
  1. 把 `adapters/**` 纳入 catalog bundle（或至少纳入死引用棘轮与结构校验的扫描面）；
  2. `verify.ps1` 增加「适配层与根入口/控制面的**文本一致性**」断言——至少覆盖「是否自动装配」这一条（即 I-1 那组矛盾）；这类断言不难写：把 `SKILL.md` 的装配句与 `adapters/omp/SKILL.md` 的禁止句做成一对锚点，任一改动即需同时改另一处。
  3. 先把未提交的 `adapters/**` 与三个 OMP 相关文件**提交或明确丢弃**——现在这个状态意味着「宿主读的是未审工作树」（共享根是回指仓库的 junction，见账本 §5-V3）。

**P2-2 修 `adapters/omp/SKILL.md` 的死路径**

- `:10` 让模型「先读取本包的 `references/omp-execution.md`」——**仓库里不存在**（真身 `adapters/omp/execution.md`；`references/omp-execution.md` 只在投影后成立，见 `packaging/runtime-projection.json:67`）。
- **已退役的 2026-11-24 投影版反而写对了**（`F:\skiils\_adapters\omp\verification\retired-vibe-coding-skills-omp-2026-11-24\SKILL.md`）：

  > 本入口只做路由：先按下方「能力路径选择」判断主路径，**不预读 `references/omp-execution.md`**。只有当前任务需要完整执行协议…才按需读取该文件；简单只读审查、点验、单文件修复不需要它。

- **建议：把仓库版按退役版改回来**（同时改写「必须预读」为「按需预读」）。这是**版本回退到更好的那版**，不是新设计。
- 同时修 `adapters/omp/execution.md:3` 的「由包根 `SKILL.md` 启动后读取」——包根 `SKILL.md` 全篇不提 OMP。

---

### P3 — 装机可重定位、可卸载（F4）

**P3-1 消灭绝对路径**

| 位置 | 现状 | 建议 |
|---|---|---|
| 三个 hook 命令 | `E:\feisheng\...\invoke-vibe-hook-adapter.ps1` | 用 `$CLAUDE_PROJECT_DIR` 相对化（本包快照 `sources/vibe-coding-skills/settings.json` **本来就是这么写的**——是装机态退化成了绝对路径） |
| `git config core.hooksPath` | `E:\feisheng\.githooks` | 写相对值 `.githooks`（git 支持相对 hooksPath） |
| `install-manifest.json` | `targetRoot: E:\feisheng` | 记**相对值 + 装机时解析结果**，并提供重定位子命令 |
| `pre-commit:9` | `D:/Git/bin/bash.exe` | 由 tracked setup 脚本解析，或改为 `command -v bash` |

**P3-2 装完必须能自证「我现在到底在不在跑」**

- 加一个 `--verify` 子命令，输出：hook 注册位置是否存在、`core.hooksPath` 是否可达、每个事件最后一次实际执行时间、状态目录体积。
- 依据：飞升的整套 hook **静默失效**（`core.hooksPath` 悬空 → git 不执行任何 hook），而**没有人收到任何提示**，直到有人注意到提交信息变英文了。

**P3-3 卸载指令必须可执行**

- 现状：`install-manifest.json` 的 `rollback` 指向 `scripts/install-vibe-hooks.ps1`，**该脚本不在目标项目里**。
- 建议：把卸载脚本随安装一起投放到目标项目，或在 manifest 里写**绝对可解析的包内路径 + 版本**。

**P3-4 状态目录按宿主命名空间化 + 有上限**

- 现状：599 文件 / 443 KB 落在一个未分宿主的目录里，Claude Code 与 omp/Codex 的会话数据混放，谁覆盖谁不可判。
- 建议：`vibe-hook-state/<host>/`，并设「保留期 / 条数上限」，超限自动修剪。
- **并且必须解决与项目宪法的对撞**：要么把状态默认写到宿主侧或系统临时目录，要么在装机时**在目标 `.gitignore` 写入带注释的登记**并说明为什么它违反项目的 `.tmp/` 纪律。**现状是包的单方规则压过了项目自己的宪法**，这是最难靠人肉纪律兜住的一类摩擦。

---

### P4 — 门禁必须能自证存活（F6）

**P4-1 修 Stop 门禁的 fail-open 噪音环**

- 病灶：`if ($blocks -ge 3) { log; exit 0 }` → 第 4 次起**每一次 Stop 都写一行**。日志 76 行里 70+ 行来自同一个 bug。
- 建议：cap 达到后写一个 `.capped` 标记，后续**静默** `exit 0`；并把「本会话门禁已停摆」作为**面向用户的可见提示**，而不是埋在 gitignore 的日志里。

**P4-2 启用判据从「文件存在」升级为「仍在维护」**

- 现状：`Get-ExperienceLedger` 只判文件存在。台账 2026-11-11 冻结，门禁到 12-07 还在收凭据。
- 建议：追加「最近 N 天内有 revision 增长」，否则打印 `[governance] ledger stale (Nd) — Stop gate disabled` 并自禁用。

**P4-3 把 F1 的教训做成一条通用断言**

包内已经两次手工修补「空判即绿」。建议**抽成一条可复用的门禁自检契约**：

> 任何门禁脚本，在其扫描面为空 / 集合为空 / 目标目录不存在 / 基线键零命中时，**必须**打印一条可区分的 notice 并在 JSON 里给出 `coverage` 或 `verified` 字段；默认不得静默 exit 0。

这条是**零净增**的（它替换掉散落在各处的临时补丁，而不是新增一层）。

---

### P5 — 用包自己的减法法条审自己（F8，精简轴）

**执行 `evidence/20260918-anti-bloat-minimal.md` §4 的三条法条。**

**P5-1 零净增审计（加法准入反过来用）**

对 `skills/**` 与 `governance/sliver-core/references/**` 逐条问：「这条规则有没有一个**具体逃逸路径**是做它之前会发生、做它之后不会发生的？」答不出的，进入退役候选。

**P5-2 三项目未使用即退役**

法条原文：「新字段连续 3 个项目未影响任何计划决策即退役」。已有可用的下游盘点基础设施（`provenance/DOWNSTREAMS.json` 登记 4 根，`scripts/check-downstream-registry.mjs` 分两档）。

**P5-3 两度误拦即降级**

法条原文：「同一门禁连续 2 次误拦降级为提醒，不在其上叠层」。**飞升已经提供了 2 个现成的实证案例**：

- `terminology-gate.sh` + `doc-sync-gate.sh` → 误拦 → 被整体撤下（`pre-commit:23-27`）；
- `check-api-contracts.mjs` → 必然误拦（F3）→ 从未接入任何门禁（`git grep` 零命中）。

按法条，这两个都**该降级为提醒或退役**，而不是留在盘上当化石。

**P5-4 换思路信号**

法条原文：「非目标/不做边界频繁被放宽批准 → 问题在输入侧，应改输入而非加执行期拦截」。
**本次证据里最清楚的输入侧问题**是：**装机一次性投放两代命名体系与互斥的治理规则**（F3、P1-2）。这是**输入侧缺陷**，按法条**不应在执行期加拦截**，而应修投放清单。

**P5-5 建议的减法量化目标（供 owner 拍板，不是自动执行）**

| 候选 | 现状 | 减法动作 | 预估收益 |
|---|---|---|---|
| 启动链 markdown | ≈178.5 KB | 按 §2.1 改启动动作，控制面转为**高风险时才加载** | 常规任务热路径成本降一个数量级 |
| `governance/sliver-core/scripts/` 48 个 Python / 1,142 KB | 其中 `test_*_live_contracts.py` 三个文件合计 **320 KB** | 区分「包自身开发/评测用」与「运行时要用的」；前者不进下发面 | 控制面可下发体量显著下降 |
| 旧代化石（`terminology-gate.sh` + `doc-sync-gate.sh` + 8 helper + `check-project-structure.sh`…） | 盘上有、调用为 0 | 从投放清单删除（**不动快照**） | 消掉 F3 的一半与 F2 的一类 |
| `docs/HANDOFF-NEXT.md` | 单文件含数条**数千字单行**段落 | 拆为「当前状态」+「历史批次归档」两份 | 交接可读性 |
| `adapters/**` | 35 KB / 3 文件，未提交、无门禁 | 提交 + 纳管（P2-1）；也不排除整体退役——取决于 OMP 是否继续支持 | 消掉 F7 |

---

## 4. 关于 OMP：两个必须 owner 拍板的问题

### 4.1 OMP 现在**一个技能都加载不到**（新查实 N-2，HIGH；已用宿主源码定案）

```yaml
# C:\Users\MSX\.omp\agent\config.yml
skills:
  customDirectories: [F:/skiils/_adapters/omp/skills]   # 实测 0 文件（mtime 2026-11-24 = 退役日）
  ignoredSkills:     [vibe-coding-skills]               # 主入口被排除
  includeSkills:     [vibe-coding-skills-omp]           # 该名字全盘不存在
```

**OMP 的真身**是 `@oh-my-pi/pi-coding-agent`（`omp.ps1` → `dist/cli.js`），且**随包带可读 `src/`**。三处代码互证：

```ts
// src/extensibility/skills.ts:666  ← 最终技能集合由这一行决定
const skills = Array.from(skillMap.values()).filter(skill => matchesIncludePatterns(skill.name));

// src/extensibility/skills.ts:416-419
function matchesIncludePatterns(name: string): boolean {
    if (includeSkills.length === 0) return true;              // ← 空 = 全要
    return includeSkills.some(pattern => new Bun.Glob(pattern).match(name));   // ← 非空 = 只留匹配的
}

// dist/types/extensibility/skills.d.ts:41-45
// "Undefined keeps every skill; otherwise a skill is kept when its name matches any entry
//  as a `Bun.Glob` pattern (the `skills.includeSkills` rule…). An empty allowlist keeps none."
```

**`includeSkills` 是硬白名单过滤器，不是「额外追加」。** 目标名 `vibe-coding-skills-omp` 在 `customDirectories` 与共享根**两处都不存在**（已全盘扫描 F:/G:/E: 深度 5），于是 `:666` 过滤出**空集**。

→ **OMP 当前加载的技能数是 0**——不只是没有 vibe-coding 技能，共享根里的 `xy-*`、`lark-*`、`hyperframes-*` 等**全部**被这一行滤掉。

**注意 `README.md:171` 只教了两项**（`customDirectories` + `ignoredSkills`），**没有 `includeSkills`**。所以这一行是**超出文档的额外步骤**，而它的实际语义是清空整个技能面。

**最小修复（一行）**：删掉 `includeSkills:` 那一项。删后 `includeSkills.length === 0` → `:418 return true` → 全部技能立即恢复。`README.md:175` 写的「软拔＝恢复 OMP 加载配置」正是这个动作，**只是没有执行**。

**顺带纠正一条流行误解**：`disable-model-invocation: true` 在 OMP 里**不等于不可触发**。`src/extensibility/skills.ts:660` 把它归一为 `hide`，而 `hide` 的语义（`skills.d.ts:34-39`）是「**不进系统提示的技能清单**，但**仍可经 `skill://<name>` 与 `/skill:<name>` 触达**」。另外 OMP **完全不解析 `user-invocable`**（`skill.d.ts:5-25` 里没有该字段，其余进 `[key: string]: unknown`）——所以 38 个技能里在 OMP 下真正生效的只有 `disable-model-invocation`，且效果是「隐去自动发现」而非「禁止使用」。

**三条可选路径（需 owner 选）**：

| 方案 | 动作 | 代价 |
|---|---|---|
| **A（推荐）恢复主入口** | 删掉 `ignoredSkills` 与 `includeSkills` 两项，让 OMP 走共享根里的 `vibe-coding-skills` | OMP 侧重新看到控制面；配合 §2.1/§2.2 的启动动作改造，风险可控 |
| **B 重建专用投影** | `install-runtime-projection.ps1 -TargetHost Omp`，修好缺的 `_adapters/omp/skills` | 专用入口**不受**主入口改造影响；但多维护一条投影线，且要重走一遍「装了又拆」的风险 |
| **C 明确退役** | 从 config 删掉三项，`COMPATIBILITY.md` 矩阵与 README 徽章写明「OMP 不再支持」 | 最少代码；但 `adapters/**`（35 KB）与三处 overlay 配置成纯死重 |

**我的建议是 A**，理由是证据指向「被否掉的是编排不是知识」，而主入口正在按 §2 向「知识 + 纪律」收敛——这正是 OMP 适配层当初想达到的效果，两者不需要两条线。

### 4.2 根入口的自动装配授权（I-1 / F5）

`SKILL.md:17` 声称「owner 已于 **2026-09-17** 预授权为默认动作，无需逐次请示」。
本次证据里有一处**日期冲突需要 owner 确认**：包内 `evidence/20260917-template-promise-reality-fix.md` 记的是同一天 owner 对**另一件事**（模板承诺—实物对齐）的裁决，**没有**记「预授权自动往任意目标项目装门禁」。而 `adapters/omp/SKILL.md:17` 又明文禁止自动装门禁。

**需要 owner 回答**：这个「2026-09-17 预授权」是否有独立记录？
- 若有 → 保留自动装配，但**必须**在 `adapters/omp/SKILL.md` 里写明「本适配层不适用该预授权」的理由（否则 I-1 无解）；
- 若无 → **降级为「先输出一行装配计划并请示」**。考虑到 `install-hotspot-gate.mjs` 会 `git config core.hooksPath`（一旦设置，git 不再看 `.git/hooks`）且 `--uninstall` 会删文件，**默认自动执行一个会改写 git 配置的脚本，风险等级应当高于「无需请示」**。

---

## 5. 建议的执行顺序

| 阶段 | 内容 | 风险 | 是否需 owner 拍板 |
|---|---|---|---|
| **S-1** | **先把 32 步拉回全绿**：① 删 `governance/sliver-core/.pytest_cache/`，并把 `.pytest_cache/`、`__pycache__/` 加进 `.gitignore`；② 门禁调 Python 时设 `PYTHONDONTWRITEBYTECODE=1` + `-p no:cacheprovider`（根治：让工具不可能写脏被保护面）；③ 把 `SKIP_DIRS` 抽成唯一一份供所有「遍历工作树」的门禁共用（`check-skill-references.mjs:146` 已有 `__pycache__`，`provenance-integrity.ps1:37` 一个都没有）；④ 对 `7951af2` 的 7 文件删除补登 `PROVENANCE-INTEGRITY.json`（走既有 `annotations` 通道，写明「review 门禁退役批从保真快照删除 7 文件」+ 新树摘要）；⑤ 重跑 `scripts/build-canonical-catalog.ps1` 使 catalog 追上活树；⑥ 复跑 `verify.ps1` 确认 32/32 | 低（只补登记、修跳过表、再生生成物，不改语义） | **建议确认**（会改 `provenance/` 两个文件；但按 `AGENTS.md`「生成物只能再生」这是唯一合法路径） |
| **S0** | 修 `adapters/omp/SKILL.md` 死路径 + 按退役版改回「按需预读」；修 `execution.md:3` 的启动顺序矛盾；`SKILL.md` 加「装配归适配层」分权句 | 低（`adapters/**` 不在任何门禁面；`SKILL.md` 改后需重跑投影与 catalog，已在 S-1 建立通道） | 否 |
| **S1** | 提交或丢弃未提交的 `adapters/**` 与 3 个在途文件；把 `adapters/**` 纳入门禁面 | 低 | 否（但会改变仓库基线，建议确认） |
| **S2** | P0-1 空暂存假通过透明化（两处同改）+ P0-2 R3 词干判据 + 顺修 2 处残留死引 | 中（改门禁本体，需补单测 + 重跑 `verify.ps1`） | 否 |
| **S3** | P3 装机可重定位/可卸载/可自证 + P4 fail-open 与存活判据 | 中（改装机脚本与 hook 适配器） | 否 |
| **S4** | P1-1 接口契约排除出分卷 + 补测试；P1-2 投放清单去旧代 | 中 | **是**（策略选择） |
| **S5** | §2.1/§2.2 启动动作改造 + L3 可选开关；P5 减法审计 | 高（动热路径与主入口语义） | **是** |
| **S6** | §4.1 OMP 路径选择；§4.2 预授权确认 | — | **是** |

**S0 与 S1 是本方案里唯一「低风险 + 立刻消掉最高优先级矛盾」的一步**，建议立即执行。

---

## 6. 一句总结

**升级的着力点不在「加更强的治理」，而在三件事：**

1. **让每一道留下的门禁都能自证「我真的查了东西」**（F1：消灭空判即绿这一类，它已经吃掉了一次真心自测和一次门禁可信度）；
2. **让同包的不同部件不再互相打死**（F3：分卷 vs 契约、旧代名 vs 新代名——这两条已经让真实项目撤掉了门禁，而"撤门禁"是比"门禁太严"严重得多的失败）；
3. **把编排层从热路径请出去，把知识层留在原地**（F8：真实项目用 11 小时证明了它只要后者）。

**精简的判据不是「删掉多少行」，而是包内那句自己立下的法条：**

> 加规则准入：必须出示现有规则拦不住的具体逃逸路径 + 最近 3 个项目实测数据，且**零净增（加一条删一条）**。
> 减法机制：新字段**连续 3 个项目**未影响任何决策即退役；同一门禁连续 **2 次误拦降级为提醒**。

**这条法条从 2026-09-18 立到今天，一直没有对自己用过。现在有 `provenance/DOWNSTREAMS.json` + `check-downstream-registry.mjs` 这套下游盘点基础设施，正好具备执行条件。**
