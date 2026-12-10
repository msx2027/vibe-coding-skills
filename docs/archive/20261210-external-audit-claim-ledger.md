# 外部审计清单 · 逐条核实账本（2026-12-10）

> **这是什么**：对另一场对话提出的 5 大类约 20 项指控，逐条给出**代码级真源证据**与**置信度**的核实结果。
> **怎么读**：每条先给判定（CONFIRMED / PARTLY / REFUTED），再给可复算的证据（`文件:行` + 原文），最后给置信度与理由。
> **判据纪律**：判定分两层——「**对谁成立**」必须写清。本包同时存在三代代码面，混着引用会让结论互相打架：
>
> | 代号 | 位置 | 性质 | 是否下发 |
> |---|---|---|---|
> | **G-装** | 目标项目 `tools/**`（如 `G:\历史项目\feisheng\tools\`） | 2026-10-27 装机时落地的**旧代全量版** | 已落到该项目 |
> | **G-冻** | `sources/vibe-coding-skills/tools/**` | 源项目保真快照，逐文件 sha256 登记、只读、**永不下发** | ❌（`AGENTS.md` 迁移规则） |
> | **G-发** | `skills/**`、`scripts/**`、`adapters/**` | 本包当前**可下发面** | ✅ |
>
> 本次核实的最大发现之一就是：**指控原文大量引用 G-装/G-冻 的行号，而判它真伪要看 G-发。** 两者常常一个成立一个不成立。
>
> 另注：本仓库工作树**不干净**（HEAD `7951af2` @ 2026-10-27）。`adapters/**` 与两个 OMP 相关脚本自 **2026-10-09** 起**未提交**（`git status` 显示 `?? adapters/omp/`）。这不影响下述证据（读的是盘上现况），但影响「谁验过」——见 §6-N1。

---

## 0. 结论速览

| # | 指控 | 判定 | 置信度 | 一句话 |
|---|---|---|---|---|
| I-1 | 两个「总指挥」抢方向盘（根入口自动装门禁 vs OMP 入口禁止） | **CONFIRMED** | HIGH | 三方文本直接对立，且有第四方（`execution.md:3`）反向声明启动顺序 |
| I-2 | 两套相反触发机制，35 个技能在 OMP 下永久不可触发 | **CONFIRMED（计数订正）／后果被更强的缺陷取代** | HIGH / 子点 MEDIUM | 实为 **38** 个；而 OMP 现在的实况是**一个技能都加载不到** |
| I-3 | 正式入口与隔离镜像规则不一致 | **CONFIRMED（性质订正）** | HIGH | 不是「少一句话」，是**两代设计**；镜像在只读快照内，不下发 |
| II | 6 项「未授权写入目标项目」 | **全部 CONFIRMED** | HIGH | 行号有 3 处需订正（见各条），但「会写」这一事实条条成立 |
| III-4 | `check-hotspots` 空暂存区假通过 | **CONFIRMED（两代都成立，已实测复现）** | HIGH | 行号对 G-装/G-冻 **完全精确**；G-发 重构后**缺陷仍在** |
| III-5 | `check-target-doc-precommit --sync` 检查动作偷改文件 | **对 G-装 CONFIRMED（行号完全精确）／对 G-发 REFUTED** | HIGH | 该 flag 与那句「已刷新」在 G-发 里**一个字节都不存在** |
| IV-a | 6 个脚本「随包」但实际不在包里 | **CONFIRMED（但严重度被高估）** | HIGH | 不在下发面成立；但 2026-10-01 已批量改成带旗标的条件句，**BLOCKS=0** |
| IV-b | 反向：4 个脚本被说成「未随包」 | **REFUTED** | HIGH | 4/4 存在，且全仓无一处说它们未随包；误读来源已定位 |
| IV-c | **（新）包自己的死引用棘轮报「命中 0」是假绿** | **CONFIRMED** | HIGH | 修复把 `.mjs` 后缀去掉了，而 R3 只认带扩展名的 token → **55 处不可见** |
| V-1 | 三个 Hook 全指向不存在的 `E:\feisheng` | **CONFIRMED（行号 :8/:20/:31 精确）** | HIGH | 附带：`core.hooksPath` 也悬空 → **本机全部 git hook 静默失效** |
| V-2 | README 徽章/矩阵不含 OMP，正文却有 OMP 章节 | **CONFIRMED** | HIGH | `README.md:14` 只写 Codex\|Claude；`COMPATIBILITY.md` 矩阵无 OMP |
| V-3 | 两个技能入口软链到 `_adapters\shared\skills` | **CONFIRMED（计数订正）** | HIGH | 实为**三条**（+`~/.agents/skills`）；`skiils` 是 F: 根真名，非单点拼错 |
| N-1 | **（新）`adapters/**` 不在任何门禁视野内，且未提交** | **CONFIRMED** | HIGH | 这是 I-1 能活着进生产的机制性原因 |
| N-2 | **（新）OMP 下零技能可用** | **CONFIRMED** | HIGH | 投影 2026-11-24 退役、目录实测 0 文件、配置未同步 |
| N-3 | **（新）门禁在目标项目写 599 个状态文件 / 453 KB** | **CONFIRMED** | HIGH | 且与目标项目自己的宪法「临时文件只放 `.tmp/`」正面对撞 |
| N-4 | **（新）Stop 门禁 fail-open 噪音环** | **CONFIRMED** | HIGH | `if ($blocks -ge 3) { log; exit 0 }` → 第 4 次起每次收尾都写一行 |
| N-5 | **（新）门禁按「文件存在」判启用，不看是否仍在维护** | **CONFIRMED** | HIGH | 台账 2026-11-11 冻结，门禁到 12-07 仍在跑 |
| N-6 | **（新）包内两项治理功能互相打死** | **CONFIRMED** | HIGH | markdown 分卷 ↔ 接口契约单文件门禁，必然 FAIL |
| N-7 | **（新）包内两代工具互相打死** | **CONFIRMED** | HIGH | 旧代门禁硬编码 `Product-Spec.md`，与本包「四字中文名 + `.vibe-docs.json`」互斥 |
| N-8 | **（新）控制面在真实项目被装了又拆** | **CONFIRMED** | HIGH | 飞升 2026-11-04 同一天内装→换→拆，最终落四道禁令 |

---

## 1. 包自身矛盾

### I-1 两个「总指挥」抢方向盘 —— **CONFIRMED（HIGH）**

指控称三方文本对立。实测为**四方**对立，且第四方是启动顺序的反向声明：

| 立场 | 证据（G-发） | 原文要点 |
|---|---|---|
| 根入口：**默认自动装配** | `SKILL.md:17` | 「缺失则执行…`install-hotspot-gate.mjs <目标项目根>` 自动装配并输出基线报告…owner 已于 2026-09-17 预授权为默认动作，**无需逐次请示**」 |
| OMP 入口：**明确禁止** | `adapters/omp/SKILL.md:10` | 「它**不加载旧的总协调入口** `governance/sliver-core/SKILL.md`，**也不执行旧根入口的自动装配、门禁安装**、共享会话写入或宿主编排」 |
| OMP 入口：**契约再申明** | `adapters/omp/SKILL.md:17` | 「**不自动扩张环境**…**不会自动安装依赖、门禁、Hook**、脚手架或新的测试平台」 |
| OMP 执行协议：**第三次申明** | `adapters/omp/execution.md:37` | 「不读取或调用 `governance/sliver-core/SKILL.md` 作为总协调，**不回到原根入口自动装配**，不运行旧路由选择器、宿主 adapter、会话 Hook」 |
| 适配器边界：**适配器不许改项目级规则** | `adapters/README.md:3` | 「适配器负责宿主发现、Hook、plugin manifest 和生成镜像。**适配器不能改变项目级 route、depth、risk、truth 或验证规则**」 |
| **（新）第四方：启动顺序反向** | `adapters/omp/execution.md:3` | 「本文件…**由包根 `SKILL.md` 启动后读取**」——但包根 `SKILL.md` 通篇**没有一处**提到 OMP 或该文件 |

**为什么这是硬矛盾而非措辞问题**：`SKILL.md:17` 把装配写成「宿主加载本技能后立即执行，先于回答用户」的第 2 步，是无条件的；OMP 入口把同一动作写成被禁止的。按 `adapters/README.md:3`，适配器**无权**推翻项目级规则，所以严格读文本，OMP 入口**越权**了；但按 `SKILL.md:10-12` 的「入口唯一性」，OMP 又是一个并列入口。**两者不可能同时为真。**

**附带发现（指控未提，但更实用）**：`adapters/omp/SKILL.md:10` 让模型「先读取本包的 `references/omp-execution.md`」——该路径**在仓库里不存在**。真身是 `adapters/omp/execution.md`；`references/omp-execution.md` 只在**投影安装后**才成立：

```
packaging/runtime-projection.json:66-68
  "adapters/omp/SKILL.md":      "SKILL.md",
  "adapters/omp/execution.md":  "references/omp-execution.md",
  "adapters/omp/tdd.md":        "skills/engineering/tdd/SKILL.md"
```

即：这句指令**在安装态正确、在源码态错误**。已退役的 2026-11-24 版投影入口反而修好了它，见 I-3。

**置信度 HIGH**：六处文本全部逐字读取，行号可复算。

---

### I-2 两套相反触发机制 —— **CONFIRMED，计数需订正；后续后果被更强的缺陷取代**

**计数订正**：指控说 product 14 + ui 16 + checker 5 = 35。实测（逐文件读 frontmatter）：

| 分类 | 技能数 | `user-invocable: false` + `disable-model-invocation: true` |
|---|---|---|
| `checker/` | 5 | 5/5 |
| `product/` | 14 | 14/14 |
| `ui/` | 16 | 16/16 |
| **`event/`** | **3** | **3/3（指控漏计）** |
| **合计** | **38** | **38/38** |
| `engineering/` | 13 | 仅 `handoff/SKILL.md:5`（`disable-model-invocation: true`），其余 12 个两字段皆无 |

复算命令：

```powershell
Get-ChildItem skills -Recurse -Filter SKILL.md | ForEach-Object {
  $h = Get-Content $_.FullName -TotalCount 12
  "{0} UI={1} DM={2}" -f $_.FullName,
    (($h|Select-String 'user-invocable'|Select -First 1).Line -replace '.*:\s*',''),
    (($h|Select-String 'disable-model-invocation'|Select -First 1).Line -replace '.*:\s*','')
}
```

**后果判定分两半**：

- 「在 OMP 下这 38 个技能永久无法被触发（既禁自然语言，又没路由进来）」——**推理方向正确，但前提已过期**：OMP 现在连入口都加载不到（见 **N-2**），所以问题不是「38 个技能触发不了」，而是「**一个都加载不到**」。
**后果判定 —— 已用宿主源码解决，且结论与指控相反（升级为 HIGH）**

OMP 的真身在 `C:\Users\MSX\AppData\Local\Programs\nodejs\node-v24.12.0-win-x64\node_modules\@oh-my-pi\pi-coding-agent`（`omp.ps1` → `node_modules/@oh-my-pi/pi-coding-agent/dist/cli.js`），且**随包带可读 `src/`**。两处代码直接给出答案：

**(a) `disable-model-invocation` 在 OMP 是「不进系统提示的技能清单」，不是「不可触发」。**

```ts
// src/extensibility/skills.ts:660
hide: capSkill.frontmatter?.hide === true || capSkill.frontmatter?.disableModelInvocation === true,
```

```ts
// dist/types/extensibility/skill.d.ts:17-23
/**
 * Agent Skills standard equivalent of `hide`.
 * When `true`, the skill is excluded from the system prompt listing.
 * Normalized from kebab-case `disable-model-invocation` in YAML frontmatter.
 */
disableModelInvocation?: boolean;
```

```ts
// dist/types/extensibility/skills.d.ts:34-39
/**
 * Whether the `<skills>` listing and the skill notices show `skill`: not hidden by its frontmatter or
 * `skills.manualSkills` (`hide`), nor by name in `hidden` …
 * Hidden skills stay reachable through `skill://<name>` and `/skill:<name>`.
 */
export declare function isSkillListed(...)
```

→ **指控「这 35 个技能在 OMP 下永久无法被触发」在机制上是错的。** OMP 把该字段**归一为 `hide`**，效果是**从技能清单里隐去**（模型不能自动发现），但**仍可经 `skill://<name>` 与 `/skill:<name>` 显式触达**。所以正确表述是「**从自动发现面上隐去，但显式引用仍可达**」，不是「死锁」。

附带一条：OMP **完全不解析 `user-invocable`** —— `SkillFrontmatter` 里只有 `hide` / `disableModelInvocation`，其余进 `[key: string]: unknown`（`skill.d.ts:24`）。即 **`user-invocable: false` 在 OMP 下没有任何效果**，38 个技能里真正生效的只有 `disable-model-invocation`。

**(b) 但 OMP 侧的实际情况比指控严重得多：它现在一个技能都加载不到。**

```ts
// src/extensibility/skills.ts:416-426
function matchesIncludePatterns(name: string): boolean {
    if (includeSkills.length === 0) return true;
    return includeSkills.some(pattern => new Bun.Glob(pattern).match(name));
}
…
// src/extensibility/skills.ts:666  ← 最终技能集合就是这一行决定的
const skills = Array.from(skillMap.values()).filter(skill => matchesIncludePatterns(skill.name));
```

```ts
// dist/types/extensibility/skills.d.ts:41-45
/**
 * Filters `skills` by an agent definition's `skills` allowlist. Undefined keeps every skill; otherwise a skill is
 * kept when its name matches any entry as a `Bun.Glob` pattern (the `skills.includeSkills` rule, so an exact name
 * matches itself). An empty allowlist keeps none.
 */
```

`includeSkills` 是**硬白名单过滤器**（空 = 全要；非空 = 只留匹配的）。而 OMP 配置里：

```yaml
skills:
  customDirectories: [F:/skiils/_adapters/omp/skills]   # 实测 0 文件
  ignoredSkills:     [vibe-coding-skills]               # 排除主入口
  includeSkills:     [vibe-coding-skills-omp]           # 全盘不存在
```

`vibe-coding-skills-omp` 在两处目录**都不存在**（已全盘扫描 F:/G:/E: 深度 5），所以 `:666` 的过滤结果为空集。

→ **OMP 当前加载的技能数是 0——不只是没有 vibe-coding 技能，共享根里的 `xy-*`、`lark-*`、`hyperframes-*` 等全部被这一行滤掉。**

**而 `README.md:171` 只教了两项**（「把该 `skills` 父目录加入 `skills.customDirectories`，把原 `vibe-coding-skills` 加入 `skills.ignoredSkills`」）——**没有 `includeSkills` 这一项**。即：这一行是**超出文档的额外步骤**，而按 `:418` 的语义，它的实际效果是清空整个技能面。**修法是删掉这一行**（删后 `includeSkills.length === 0` → `return true` → 全部恢复）。

**置信度**：计数与字段事实 HIGH（机械可复算）；**OMP 语义子点由 MEDIUM 升为 HIGH**（宿主源码 `src/extensibility/skills.ts:416-426,660,666` + `skill.d.ts` + `skills.d.ts` 三处互证）。

---

### I-3 正式入口与隔离镜像不一致 —— **CONFIRMED，但性质是「两代设计」而非「少一句话」**

指控说「未激活时不得按自然语言加载 Skill」这句只在隔离镜像里有。实测：**两边的差异远不止这一句，是两套完整设计。**

| 维度 | 隔离镜像 `sources/_quarantine/vibe-claude-skills-mirror/vibe-coding-skills/SKILL.md` | 正式 `SKILL.md` |
|---|---|---|
| frontmatter | `user-invocable: true` + `disable-model-invocation: true` + `argument-hint` | 无这些字段 |
| 入口模型 | **用户显式激活闸门**（「只有用户明确调用后，才允许把普通自然语言交给总入口路由；未激活时不根据自然语言加载具体 Skill」） | **宿主加载即执行启动动作**，无激活闸门 |
| 路由机制 | `routeHints` + `router-only` / `event-only` 调用类型 | `governance/sliver-core/SKILL.md` 控制面 + `route-catalog` |
| 深度分档 | `T0`/`T1`/`T3`/`T3+` | `D0`–`D3` |
| 首批路由 | `target-constitution-setup`、`target-runtime-setup`、`beginner-flow-guide` | `立项`/`接管项目`/`项目体检`/`开发执行`…（22 主路由） |

**关键限定（指控未提）**：该镜像位于 `sources/_quarantine/**`。按本仓库 `AGENTS.md` 迁移规则，`sources/` 是**只读、不可执行、永不下发的保真快照**；`scripts/check-skill-references.mjs:146` 的 `SKIP_DIRS` 也显式跳过 `sources`。所以它不是「两个版本规则不同会导致运行时行为不一致」，而是**源项目旧代被归档在此**。真正需要担心的不是这句话，而是 **I-2/§6-N1**：一个不下发的旧代入口，其字段约定（`user-invocable` 等）看起来被正式入口的 38 个技能继承了，而正式入口自己并不使用这套闸门——**闸门没了，锁还在**。

**置信度 HIGH**（两份文件全文对比）。

---

## 2. 未经当次授权就往目标项目写东西

**总判定：6 项全部 CONFIRMED（HIGH）。** 三处行号需订正，另有三处性质需收窄。

| # | 动作 | 真实路径 | 关键证据 | 会写？ | 有确认/干跑？ |
|---|---|---|---|---|---|
| 1 | `install-hotspot-gate.mjs` | `skills/product/hotspot-governor/tools/install-hotspot-gate.mjs`（188 行） | 拷贝 `:135` `targetTools = path.join(target,'tools')` → 写 `:140` `writeFileSync(dst,…)`；`SCAN_ROOTS` 改写 `:93` `writeFileSync(policyFile, text.replace(block[0],…))`；接线 `:121` 写 pre-commit；`:115` `git config core.hooksPath tools/githooks`；模板由 `guardrail-addon.mjs`（`:26,:102-117,:128-153`）投放 | **YES** | **NO**——无 dry-run，只有 `--guardrails-only`/`--uninstall`；`SKILL.md:17` 明文免除逐次请示 |
| 2 | `init-doc-governance.mjs` | **`scripts/init-doc-governance.mjs`（138 行）** ← 指控路径 `skills/product/doc-sync-guardian/tools/` **不存在** | 拷贝四文件 `:44-68`；写 `tools/doc-governance.json` `:75-86`；写/追加 pre-commit `:115,:123` + `chmodSync` `:116` | **YES** | 无确认/干跑；默认跳过已存在，`--force` **覆盖** |
| 3 | `init-caliber-ledger.mjs` | **`scripts/init-caliber-ledger.mjs`（122 行）** ← 同上路径订正 | 拷贝 `:49-57`；写 `tools/caliber-ledger.json` `:64`；pre-commit `:97-108`（含 fail-closed 拦 `node` 缺失） | **YES** | 无确认/干跑；`--force` 覆盖脚本，但 **ledger 本体永不覆盖**（`:59`） |
| 4 | `setup-pre-commit` | `skills/engineering/setup-pre-commit/SKILL.md`（91 行） | `:26` 装 husky/lint-staged/prettier；`:32` `npx husky init`；三份配置 `:42-44`/`:52-54`/`:62-71`；`:83` 「Stage 所有 changed/created files，并用 message 提交」 | **YES（指使 agent 改当前仓库并提交）** | **NO**——全文 `确认` grep **0 命中**；`git commit` **不是字面命令**而是散文指令（指控「并直接 git commit」属措辞收紧） |
| 5 | `rule-harvester` 通用回流 | `skills/product/rule-harvester/SKILL.md`（146 行） | `:109` 七步回流：② 写进 `init-target-runtime.mjs` 的 Agent 宪法 → ③ 升版本 → ⑤ 对目标项目重跑 `--write`；`:44` 「改 `init-target-runtime.mjs` = 改所有项目的底座」 | **YES（改本包公共底座 + 所有下游）** | **YES，靠确认**：`:35` 属 T3+ hazard mode，「写入前须列出…经用户确认」；`:44` 备份门「缺备份/版控保障则停止写入」 |
| 6 | `doc-gov-archive.mjs --archive` | **`scripts/doc-gov-archive.mjs`（82 行）**；CLI 派发在 `scripts/check-doc-governance.mjs:233-246` | `:51` `execFileSync('git',['mv',from,to])`；引用改链写 `:70`；门面登记写 `:79` | **YES** | 有守卫无确认：`:38-39` 有未提交改动即拒绝；**无 dry-run**（只读预览是 `--candidates`） |

**三处性质收窄**：

1. **`init-*` 的路径**：指控把两个初始化器放在 `skills/product/doc-sync-guardian/tools/`。该目录**根本不存在**（doc-sync-guardian 只有 `SKILL.md` + 3 个 references）。真身在仓库根 `scripts/`。技能正文自己写的就是 `scripts/…`（`doc-sync-guardian/SKILL.md:13,15,59,71,146`）。
2. **`--report` / `--check` 的只读保护不存在**：指控说「纯 `--report`/`--check` 调用是只读的」。实测 `check-doc-governance.mjs` **既无 `--report` 也无 `--check`**（只读面是默认运行与 `--candidates`）；`--report` 是 **caliber-ledger** 的 flag。真正的只读保证来自代码（该文件 `writeFileSync|rmSync|unlink|copyFileSync` **零命中**），不是 flag 名。
3. **`install-hotspot-gate` 的「不覆盖」只对模块体成立**：`:140-142` 确实跳过已存在模块，但它**仍会**原地改写目标已有的 `hotspot-policy.mjs`（`:93`）、追加目标 `pre-commit`（`:121`）、`git config core.hooksPath`（`:115`，一旦设置，git **不再看 `.git/hooks`**）；且 `--uninstall` 会 `rmSync` 删文件。

**版本标识订正**：指控说 rule-harvester「升 `BLOCK_VERSION`」。真名是 `TARGET_RUNTIME_BLOCK_VERSION`，定义在 `skills/event/experience-elevator/tools/init-target-runtime.mjs:53`，当前值 `"27"`。裸名 `BLOCK_VERSION` 只存在于旧代 `sources/vibe-coding-skills/tools/init-target-constitution.mjs:24`（`"1"`）。同一常量在盘上有**三份**：`tools/init-target-runtime.mjs` 是 31 行 spawn 转发器（无版本常量）、快照份 `"22"`、活树本体 `"27"`。

---

## 3. 门禁脚本自身缺陷

### III-4 `check-hotspots` 空暂存区假通过 —— **CONFIRMED（HIGH），两代都成立，已实测复现**

**这是本次最实的一条。** 指控的五个行号对 **G-装 / G-冻** 完全精确：

```
G:\历史项目\feisheng\tools\check-hotspots.mjs   （737 行；与 sources 快照同代）
610:   const staged = options.staged ? stagedFiles(root) : null;
611:   if (options.staged && staged === null) {
612:     throw new Error("--staged requires git and a valid repository with staged diff access");
613:   }
626:   const listed = options.staged ? { files: staged || [], unsafe: [] } : listCodeFiles(root);
647:   for (const file of files) {
732:     process.exitCode = args.strict && report.summary.blockers > 0 ? 1 : 0;
```

**控制流（逐步）**：空索引时 `stagedFiles()` 返回 `[]` 而非 `null` → `:611` 守卫**不触发**（它是 git 失败守卫，不是空集守卫）→ `:626` 得 `files = []` → `:647` 循环 **0 次** → `:679` `blockers = 0` → `:732` `strict && 0 > 0` = false → **exit 0**。报告对象**没有任何字段**区分「查过且干净」与「什么都没查」，只有 `scannedFiles: 0`。

**实测复现（临时目录，未污染本包）**：

```powershell
# 空暂存区：commit 后 git rm --cached
node skills\product\hotspot-governor\tools\check-hotspots.mjs . --strict --staged
# → Hotspot check: root=…\hs-probe mode=staged
#   Scanned 0 files; findings=0, blockers=0, hotspots=0, warnings=0
# → exit 0
```

**G-发 重构后缺陷仍在（关键）**：本包活树已把 737 行拆成 57 行 `check-hotspots.mjs` + `hotspot-scan.mjs`，实测同样 `Scanned 0 files` / **exit 0**。

**两个加重情节（指控未提）**：

1. **不是边角情形。** `stagedFiles` 之后还要过 `shouldScanFile` 过滤，所以**只改 Markdown/配置的文档提交**同样塌成空集 → 每一次纯文档提交都走这条假绿路径。实测矩阵：空暂存 0 / 无暂存 0 / 只暂存 `README.md` **0** / 暂存 1 个 301 行源文件 **1（正确拦下）**。
2. **它被自动装进每个项目。** `install-hotspot-gate.mjs:104-109` 的 `WIRE_BLOCK` 逐字写死：

   ```sh
   node "$hsroot/tools/check-hotspots.mjs" "$hsroot" --strict --staged || exit 1
   ```

   而 `SKILL.md:17` 让这一步**默认自动发生、无需请示**。生产侧实证：`G:\历史项目\feisheng\.githooks\pre-commit:52` 就是这一行，且该项目的 `AGENTS.md:12` 已把它记成「已知坑」。

**根因一句话**：空集与干净集在报告里不可区分，退出判据只看 `blockers > 0`，于是「零覆盖」=「零问题」= 绿。

**置信度 HIGH**：代码逐行读取 + 两代各自实测 + 目标项目生产接线三证。

---

### III-5 `check-target-doc-precommit --sync` 检查动作偷改文件 —— **对 G-装 CONFIRMED（行号完全精确）／对 G-发 REFUTED**

**指控原文**：「`:120-128 会 fs.writeFileSync 回写 `.vibe-docs.json`（改哈希和体量），并打印"已刷新"后退出 0」。

**G-装（飞升装机态，135 行）——逐字命中，行号精确到个位数**：

```
G:\历史项目\feisheng\tools\check-target-doc-precommit.mjs
  8: // 哈希过期时给出刷新命令；--sync 直接回写哈希与体量估算。
 56: const sync = args.includes("--sync");
120: if (sync && process.exitCode !== 1) {
127:   fs.writeFileSync(manifestPath, `${JSON.stringify(manifest, null, 2)}\n`);
128:   console.log(`[PASS] 已刷新 ${stale.length} 份文档的哈希：${stale.join("、")}`);
132: fail(`…运行 node tools/check-target-doc-precommit.mjs . --sync 后重新提交。`);
```

指控说的「:120-128 回写 + 打印『已刷新』+ 退出 0」**四项全中**。

**G-发（本包当前）——该行为不存在**：

- `sources/vibe-coding-skills/tools/check-target-doc-precommit.mjs` 只有 **91 行**，是 spawn 转发薄壳（`:2` 标注 `vibe-coding-skills:managed-target-doc-sync-tool`，`:35` `spawnSync` 转发，`:68,:70` 转发给 `build-target-doc-index.mjs --check` 与 `check-target-doc-drift.mjs`）。
- `parseArgs`（`:14-23`）**只认 `--json`**；传 `--sync` → `:19` throw → `:86` blocked → **exit 2**（实测）。
- 全仓 grep：`--sync` **0 命中**，`已刷新` **0 命中**。
- 该文件**全无** `writeFileSync`（唯一 `fs.*` 是 `:46` 的 `existsSync` 读）。
- 无任何调用方传 `--sync`：旧代 `setup-target-hooks.mjs:88` 是 `node "$DOC_CHECKER" "$ROOT"`，**不带 flag**。

**那条「检查却写盘」的真实归属**（指控是**张冠李戴而非凭空发明**）：行为真身是 `sources/vibe-coding-skills/tools/build-target-doc-index.mjs`，且**严格在显式 `--write` 之后**：

```
115: export function applyTargetDocIndexPlan(plan) {
122:       { file: ".vibe-docs.json", content: JSON.stringify(plan.nextManifest, null, 2) + "\n", … },
149:     if (options.mode === "write" && plan.changed) { applyTargetDocIndexPlan(plan); }
 28-38: --check XOR --write，缺一即 throw（不可隐式）
```

实测：`--check` → exit 1，`.vibe-docs.json` 哈希**不变**；`--write` → exit 0，哈希**改变**。即：**是 opt-in 且自述的，不是「检查」的隐藏副作用。**

**结论**：这条指控**对 2026-10-27 装机的那一代成立且精确**，对**本包当前可下发面不成立**。本包自己也已在活树里写明该工具不下发（`skills/event/experience-elevator/tools/init-target-runtime.mjs:253`：「旧代的 PostToolUse 自动同步与 pre-commit 文档核对工具**未随本包分发**，本块也不写它们的脚本名」）。

**置信度 HIGH**（两代分别逐行 + 实测 + 全仓 grep）。

---

## 4. 文档说的和实际不符

### IV-a 六个脚本「随包」实际不在包里 —— **CONFIRMED，但严重度被高估**

**「不在下发面」成立**。六个名字**全部**只存在于 `sources/vibe-coding-skills/tools/`（= G-冻，逐文件 sha256 登记、只读、`SKILL_DIRS` 显式跳过、**永不下发**）：

| 名字 | 只在这些位置 |
|---|---|
| `check-target-doc-names.mjs` | `sources/vibe-coding-skills/tools/` |
| `resolve-target-doc-context.mjs` | 同上 |
| `check-api-contracts.mjs` | 同上 |
| `render-project-scaffold.sh` | 同上（注意是 **`.sh`**，不是 `.mjs`） |
| `check-constitution-rules.mjs` | 同上 |
| 「体积预算门禁」真名 = **`check-lifecycle-doc-budget.mjs`** | 同上 |

**规模实测**：技能正文（`skills/**/*.md`，161 文件）共引用 **55** 个工具名；其中 **31** 在活树、**24** 只在快照、**0** 全包皆无。严重度分级：**BLOCKS 0**、DEGRADES 22 名约 50 行、COSMETIC 2 名 7 行。

**为什么不是 BLOCKS**：2026-10-01 有一批 owner 拍板的收口（`evidence/20261001-skill-body-dead-command-cleanup.md`），把 23 个技能文件 / 47 行改成**带旗标的条件句**，例如：

```
skills/product/product-spec-builder/SKILL.md:42
  …`check-target-doc-names` 属源项目旧代工具，未随本包分发——目标项目自备等价脚本时按其运行
  （缺文件即阻塞），未自备时由协作方逐项比对 role 路径与磁盘真实文件；命名校验不通过不得声明完成
```

**但残留真的存在，且只有两行是「命令形态且无旗标」**：

| 位置 | 原文风险 |
|---|---|
| `skills/product/dev-builder/SKILL.md:49` | 「新增入口先更新契约，再实现并运行 `check-api-contracts` 或目标项目等价脚本。」——无「未随包」旗标 |
| `skills/product/ui-system-guardian/SKILL.md:155` | 「缺门禁 → 先接入 `check-ui-reuse`」——整行读起来是无条件指令 |

**行号归属订正（3 处）**：

- 指控把 `dev-planner:27,39,74` 都算作 `check-target-doc-names`。**行号对，归属错**：`:27` = `resolve-target-doc-context`，`:39` = `check-target-doc-names`，`:74` = `check-api-contracts`（三个不同脚本）。
- 指控「`dev-builder:72` 要求跑 `check-target-doc-names`」。**`:72` 是 `render-project-scaffold`**；`check-target-doc-names` 在那份文件里出现在 **`:33`**。
- 指控「`doc-sync-guardian/SKILL.md:139,186-187` 要求跑 `check-target-doc-names`」。**该名字在这份文件里出现 0 次**（SKILL.md 与全部 references 皆无；2026-10-01 那批已移除）。`:139` 说的是**目标项目自己的**接口契约门禁（且自带「本包不下发该扫描器」），`:186` 是「单文档 ~6k tokens 报警」的人工体积检查。

**置信度 HIGH**（逐名 glob + 逐行读取 + 严重度计数复算）。

---

### IV-b 反向：4 个脚本被说成「源项目旧代工具未随包」 —— **REFUTED（HIGH）**

| 脚本 | 在 `scripts/`？ | 被说成「未随包」？ |
|---|---|---|
| `check-caliber-ledger.mjs` | ✅（11,017 B） | ❌ 无 |
| `init-caliber-ledger.mjs` | ✅（6,275 B） | ❌ 无 |
| `check-doc-governance.mjs` | ✅（11,331 B） | ❌ 无 |
| `init-doc-governance.mjs` | ✅（6,048 B） | ❌ 无 |

**4/4 存在；「被说成未随包」0/4 命中。** 反向证据：`provenance/LOCAL-PATCHES.json:174` 明确把这四个名字列为**本包实际存在的工具**（「本批把它们改指本包实际存在的工具（check-doc-governance、check-caliber-ledger、init-caliber-ledger、init-target-runtime）」）；`README.md:179,184` 也把它们当已下发件写文档。

**误读来源已定位**（这是本次审计里很典型的一类混淆）：`evidence/20261001-caliber-ledger-and-dead-reference-ratchet.md:157` 有一句

> 六个名字在本包**只存在于 `sources/vibe-coding-skills/tools/` 保真快照**，`tools/` 与 `scripts/` 的 live 树里没有

这句话说的是**另外六个**工具（`:155-156` 列明：`check-markdown-governance`、`build-target-doc-index`、`resolve-target-doc-context`、`setup-target-hooks`、`check-target-doc-precommit`、`check-ui-reuse`），对它们为真。**那句 `scripts/` 被误接到了 caliber/doc-governance 四个名字上。**

**一条应当保留的真限制**：根 `scripts/` **从不进运行时投影**（投影 include 只由 catalog 的 bundle 驱动，范围为 `skills/**` 与 `governance/sliver-core/**`）；四个名字在 `provenance/CANONICAL-CATALOG.json` 里**零命中**。所以它们是**仓库工具**而非**安装包内工具**。技能正文对此是诚实的——每一处调用都带 `<skills仓库>` 根占位符（`doc-sync-guardian/SKILL.md:59,71,146,180,184`），意思是「技能**仓库**」而非「已安装包」。**这是部署可移植性缺口，不是谎报。**

**置信度 HIGH**。

---

### IV-c （新）包自己的死引用棘轮报「命中 0」是假绿 —— **CONFIRMED（HIGH）**

**这是本节最重要的一条，指控完全没提到。**

本包为「技能正文教模型跑不存在的命令」这一病**专门造了门禁**：`scripts/check-skill-references.mjs`（498 行，R1–R6 六条判据），并且在 `verify.ps1` 里常驻（步 5g），基线为空（`scripts/skill-reference-baseline.json` → `"entries": []`）。实测输出：

```
技能正文死引用检查：扫描 217 个文件，可执行面基名 708 个，技能面 51 个，
地面外路径 319 处不计，命中 0 处（未登记新增 0 处、基线存量 0 处）。
exit 0
```

**这个 0 不是「病治好了」的证据。** R3（裸脚本名判据）实现为：

```js
:119  const isScriptExt = (t) => /\.(?:mjs|cjs|ps1|sh|py|cmd)$/.test(t);
:303  if (isScriptExt(token) && !execBasenames.has(token)) hits.push({ rule: 'R3', … });
```

**它只判「带脚本扩展名」的 token。** 而 2026-10-01 那批收口，正是把这些引用**从**带 `.mjs` 的形式**改写成了不带扩展名的裸名**。实测：

| 形态 | 快照专属工具名在 `skills/**/*.md` 的出现次数 | R3 可见？ |
|---|---|---|
| 带脚本扩展名（`.mjs`/`.ps1`/`.sh`） | **0** | 可见（但已无命中） |
| 不带扩展名的裸名 | **55** | **完全不可见** |

55 处的分布：`check-ui-reuse` 15 · `check-api-contracts` 11 · `check-target-doc-names` 9 · `resolve-target-doc-context` 5 · 其余 9 个名字共 15 次。

**其中绝大多数是「有意且已加旗标」的正确提法**——问题不在它们，在于**门禁现在无法区分「有意加旗标的提法」与「新引入的意外死引」**。它恰好在它被造出来要防的那个维度上失明了。这与包内自己反复记录的「空判即绿」是同一族病（包内在 2026-10-02 已为此修补过两处同类洞，见 `docs/HANDOFF-NEXT.md` §2 第 ⑥ 项）。

**另有一条线索可加固判定**：包内 `evidence/20261001-skill-body-dead-command-cleanup.md` §4b 自己记过一句同族判词——

> **基线登记能把块里的谎报洗绿**：同一句 `resolve-target-doc-context.mjs` 无登记 exit 1，给面 `受管块/AGENTS+CLAUDE.md` 登记一条即 exit 0

**置信度 HIGH**（门禁源码逐行 + 运行输出 + 两种形态计数复算）。

---

## 5. 环境失效与声明不一致

### V-1 三个 Hook 全指向不存在的 `E:\feisheng` —— **CONFIRMED（HIGH），行号 :8/:20/:31 精确**

```
G:\历史项目\feisheng\.claude\settings.json   （全文 38 行）
 8: … -File \"E:\\feisheng\\.vibe-coding-skills\\vibe-hooks\\invoke-vibe-hook-adapter.ps1\" … -TargetRoot \"E:\\feisheng\" -Event SessionStart
20: … 同上 … -Event UserPromptSubmit
31: … 同上 … -Event Stop
```

盘上校验：

```
Test-Path "E:\feisheng"  →  False        （E: 盘存在，根下只有 $RECYCLE.BIN / found.000 / fs / System Volume Information / bootTel.dat）
```

即三个事件（SessionStart / UserPromptSubmit / Stop）**全部失效**。根因写死在安装清单里：

```
G:\历史项目\feisheng\.vibe-coding-skills\vibe-hooks\install-manifest.json
  "installedAt": "2026-10-27T00:08:54.97Z",
  "targetRoot": "E:\\feisheng",          ← 绝对路径，无重定位能力
  "rollback": "scripts/install-vibe-hooks.ps1 -TargetRoot <target> -Uninstall"   ← 该脚本不在目标项目里，无法执行
```

**两处指控未提的加重情节**：

1. **不只 Claude 侧**。`git config --local core.hookspath` = `E:\feisheng\.githooks`，而该路径不存在 → **git 在 hooksPath 不存在时静默不执行任何 hook**。后果：`commit-msg` 的中文提交门禁、`pre-commit` 九项、`pre-push` 全部停摆。同期出现英文提交信息（`40ce076 chore(pipeline): approve T6a independently bound evidence cycles`），而该项目 `AGENTS.md:64` 自称「提交信息必须中文解释…由 `.githooks/commit-msg` 强制」。**税已停收而无人知晓。**
2. **状态目录仍在被写**。`vibe-hook-state/` 最新写入 `2026-12-07 13:57`，且 `stop-credential-4db4d2f4-….json` 内容是另一宿主（omp/Codex）的会话数据 → **多宿主共用一个未按宿主命名空间化的状态目录**，谁覆盖谁不可判。

**顺带订正指控的表述**：指控写「settings.json 三个钩子」。本包自己的 `.claude/settings.json`（16 行）**只有一个无关的 PreToolUse Hook**（`guard-worktree-path.mjs`），且全仓 grep `E:\\feisheng` **0 命中**。所以这句话说的是**目标项目的** `settings.json`，不是本包的——指控这一点是对的，但必须限定主体，否则会被误读成包内缺陷。

**置信度 HIGH**（文件全文 + `Test-Path` + `git config --local --list` + git log）。

---

### V-2 README 徽章/矩阵不含 OMP，正文却有 OMP 章节 —— **CONFIRMED（HIGH）**

```
README.md:14   ![hosts](https://img.shields.io/badge/hosts-Claude%20Code%20%7C%20Codex-7C3AED)
README.md:161  ### Oh My Pi 独立接入
README.md:163  …Oh My Pi 使用单独生成的 `vibe-coding-skills-omp`…不启动旧宿主总协调、自动装配或共享会话反馈。
README.md:166-175  install-runtime-projection.ps1 -TargetHost Omp 的安装/回退/退役路径（共 13 行完整章节）
```

`governance/sliver-core/COMPATIBILITY.md` 的「当前平台矩阵」（`:45-53`）只有两行宿主：`Codex` 与 `Claude Code`，**无 OMP 行**。而 `packaging/runtime-projection.json:62-76` 里 `hosts.omp` 是**已有配置**（`skillName`、三处 overlay、`customDirectories: <repository-parent>/_adapters/omp/skills`）。

即：**配置面与正文面都已有 OMP，只有徽章与矩阵没有**。这不是「能力缺失」，是**声明面漏更新**——但它的实际代价不轻：见 **N-2**，OMP 那套东西恰好处于「文档说已接入、盘上已退役」的状态。

**置信度 HIGH**。

---

### V-3 技能入口软链 —— **CONFIRMED，计数订正（HIGH）**

指控说「`C:\Users\MSX\.claude\skills` 和 `C:\Users\MSX\.omp\agent\skills` 都指向 `F:\skiils\_adapters\shared\skills`」。实测是**三条**：

```
C:\Users\MSX\.claude\skills    Mode=l----  Target=F:\skiils\_adapters\shared\skills
C:\Users\MSX\.omp\agent\skills Mode=l----  Target=F:\skiils\_adapters\shared\skills
C:\Users\MSX\.agents\skills    Mode=l----  Target=F:\skiils\_adapters\shared\skills
```

关于「注意目录名拼写是 `skiils`」：**这不是单点拼错**。整个盘根就是 `F:\skiils`（其下 `vibe-coding-skills`、`skills`、`_adapters` 等 40+ 项）。所以三条链接的拼写与盘根**一致**，不是需要修的 typo。指控后半句「共用一份没问题，但要确认这是有意的」——**属实且值得确认**：共用确实是有意的（`docs/HANDOFF-NEXT.md` §2 记载共享根 `F:\skiils\_adapters\shared\skills` 与 `~/.claude/skills`、`~/.agents/skills` 的 junction 关系），但**`vibe-coding-skills` 在共享根里是一条回指仓库工作树的 junction**：

```
F:\skiils\_adapters\shared\skills\vibe-coding-skills  ->  F:\skiils\vibe-coding-skills
```

含义：**宿主读到的永远是仓库工作树现况**（含未提交改动），不存在「等重装投影才生效」。这既解释了为什么未提交的 `adapters/**` 能直接影响宿主，也是 **N-1/N-2** 的背景。

**置信度 HIGH**（`Get-Item … .Target` 三连 + 共享根逐项列举）。

---

## 6. 本次新查实（指控清单之外）

> 这 8 条是我在核实过程中额外查到的，其中 **N-1、N-2** 直接决定 I-1/I-2 能否被修好。

### N-1 `adapters/**` 不在任何门禁视野内，且自 2026-10-09 起未提交 —— CONFIRMED（HIGH）

三条独立证据：

1. **不在 catalog bundle**：`provenance/CANONICAL-CATALOG.json` 的 bundle 共 **453** 条文件记录，`adapters/*` **零命中**，根 `SKILL.md` 亦不在其中（`"path": "SKILL.md"` 0 命中）。
2. **不在 verify.ps1**：`scripts/verify.ps1` 全文 grep `adapters` / `omp` → **零命中**。
3. **未提交**：`git status --short` 显示 `?? adapters/omp/`；`adapters/omp/SKILL.md`、`execution.md`、`tdd.md` 的 mtime 都是 **2026-10-09 00:41–00:44**，而 HEAD 是 **2026-10-27 08:46**。工作树另有 8 个已修改文件（`README.md`、`SKILL.md`、`docs/HANDOFF-NEXT.md`、`packaging/runtime-projection.json`、`provenance/OWNER-LEDGER.json`、三个 `scripts/*.ps1`）与 3 个未跟踪新文件。

**意义**：OMP 适配层（`SKILL.md` 7 KB + `execution.md` 24 KB + `tdd.md` 4 KB = 35 KB）**从未通过本包任何一道门**。这就是 I-1 那个六方文本矛盾能一路走到生产、并让 `SKILL.md:17` 与它同时在宿主里生效的**机制性原因**——不是没人发现，是**没有任何机器在看这块面**。

**置信度 HIGH**。

---

### N-2 OMP 下当前零技能可用 —— CONFIRMED（HIGH）

```
C:\Users\MSX\.omp\agent\config.yml
skills:
  customDirectories:
    - F:/skiils/_adapters/omp/skills
  ignoredSkills:
    - vibe-coding-skills
  includeSkills:
    - vibe-coding-skills-omp
```

盘上三连核验：

```
cmd /c dir /a "F:\skiils\_adapters\omp\skills"
  2026/11/24  10:06    <DIR>          .
  2026/11/24  10:06    <DIR>          ..
                 0 File(s)              0 bytes          ← 完全空

F:\skiils\_adapters\omp\verification\retired-vibe-coding-skills-omp-2026-11-24\    ← 456 文件，已退役
（全盘扫描 F:\skiils、G:\历史项目、E:\，深度 5）vibe-coding-skills-omp 目录 → 不存在
（共享根 F:\skiils\_adapters\shared\skills 逐项列举）只有 vibe-coding-skills，无 *omp* 条目
```

**推论链**：`includeSkills` 指向的 `vibe-coding-skills-omp` 在 `customDirectories` 与共享根**两处都不存在**（已退役，落进 `verification/retired-…`）；同时主入口 `vibe-coding-skills` 被 `ignoredSkills` 显式排除。**两侧同时落空 → OMP 加载不到任何 vibe-coding 技能。**

时间线印证：退役目录名带 `2026-11-24`，而 `_adapters/omp/skills` 的目录 mtime 正是 `2026-11-24 10:06`——退役动作做了，**OMP 配置没跟着改**。

`README.md:175` 其实写明了正确的退役法：「软拔＝恢复 OMP 加载配置」——即恢复 `ignoredSkills` / `includeSkills` 的切换前值。**这一步没有执行。**

**一处诚实保留**：OMP 对 `includeSkills` 的确切语义（是白名单过滤还是额外目录声明、是否也搜共享根）我没有可复算的宿主证据。但**两种读法结论相同**：目标名在两处都不存在，所以无论怎么解释都解析为空。

**置信度 HIGH**（目录实测 + 全盘扫描 + 配置逐字 + 退役目录名）。

---

### N-3 门禁往目标项目写 599 个状态文件 / 453 KB —— CONFIRMED（HIGH）

```
G:\历史项目\feisheng\.vibe-coding-skills\vibe-hook-state\
  总文件数 599（另有统计口径 595，差异来自统计时刻）
  stop-*   328
  selfcheck-*  199（内容一律 {"finding":"none"}）
  其余：<40位hex>.ok / .digested 对、dismissals.log(1575 B)、last-govern.json(95 B)、stop-gate-audit.log(7038 B)
  合计 453,465 B ≈ 443 KB
  时间跨度 2026-10-27 → 2026-12-07
```

写入点由契约强制（`adapters/vibe-hooks/contract.json` 的 `writeWhitelist`，装机态落在 `install-manifest.json`）：

```json
"writeWhitelist": [".claude/feedback/FEEDBACK-INDEX.md",
  ".vibe-coding-skills/vibe-hook-state/",
  "docs/项目治理/经验治理.md", "docs/项目治理/经验治理-清扫.md"]
```

**与目标项目自己的宪法正面对撞**：`G:\历史项目\feisheng\docs\项目宪法.md:71` 写死

> 3. **临时文件只放项目内 `.tmp/`**…谁建谁清，任务完成当轮删除

结果：每个会话收尾都在项目里新增**永不清理**的运行时文件。**这是两条「上层规则」的对撞，且包的那条赢了。**

**与包自己的适配器声明也对撞**：`adapters/omp/SKILL.md:19` 写着「**不写共享反馈或记忆**」，而 `writeWhitelist` 里就有 `.claude/feedback/FEEDBACK-INDEX.md` 与两份 `经验治理.md`。

**置信度 HIGH**。

---

### N-4 Stop 门禁 fail-open 噪音环 —— CONFIRMED（HIGH）

`G:\历史项目\feisheng\.vibe-coding-skills\vibe-hooks\invoke-vibe-hook-adapter.ps1:394-408`：

```powershell
$blocks = 0
if (Test-Path -LiteralPath $counterPath -PathType Leaf) { … $blocks = [int]$prev.blocks … }
if ($blocks -ge 3) {
    … AppendAllText(… 'stop-gate-audit.log' … " fail-open cap reached sid=$sessionId pending=$pending`n") …
    exit 0
}
$blocks++
```

契约 `contract.json:83` 自述语义是「fails open after 3 blocks per session (audited)」。**实际语义是：第 4 次及以后的每一次 Stop 事件都写一行再放行。**

日志实证（`stop-gate-audit.log`，76 行，末行 `2026-11-12T00:53:52Z`）：

```
2026-11-04T18:51:24Z fail-open cap reached sid=01a1a7af-f552-7159-9e59-89995598b74f pending=0
…同一 sid 连续 30 条，18:51→21:53，最短间隔 33 秒…
2026-11-04T21:53:33Z fail-open cap reached sid=01a1a7af-… pending=0
```

另有两组同形：同 sid `01a1ae05-…` 在 11-05→11-06 连续 16 条；`01a1bfe3-…` 在 11-09 连续 24 条。**`pending=0` 说明「没有任何待办」时同样刷日志。**

即：门禁首轮 3 次 block 把计数器推过阈值，此后**永久失效**，同时**把审计日志变成噪音源**——而门禁本来是要靠这个日志被审计的。

**置信度 HIGH**（日志 + 代码双证）。

---

### N-5 门禁按「文件存在」判启用，不看是否仍在维护 —— CONFIRMED（HIGH）

`invoke-vibe-hook-adapter.ps1:365-369` 的启用判据（注释自述改动史）：

```powershell
# 台账未启用 = 经验治理在本项目不适用 … （无 .vibe-docs.json、或无 experienceGovernance 登记、
# 或登记文件不存在 → 返回空串）。2026-10-27 对齐：此前 Stop 不看台账直接硬拦，
if ([string]::IsNullOrWhiteSpace((Get-ExperienceLedger -TargetRoot $TargetRoot))) { exit 0 }
```

判据只有「文件存在」。而 `docs/项目治理/经验治理.md` 自 **2026-11-11 02:47** 起零更新，`.vibe-coding-skills/vibe-hook-state/last-govern.json` 停在 **2026-11-10T18:34:18Z**。**台账已死一个月，门禁还活着**——12-07 的会话仍被要求落 `stop-credential`。

**置信度 HIGH**。

---

### N-6 包内两项治理功能互相打死 —— CONFIRMED（HIGH）

- 包要求启用 markdown 治理：单篇 > 8,000 token 必须拆成「≤3,000 token 门面 + 同名专属目录正文」（`skills/product/doc-sync-guardian/SKILL.md` 与旧代 `AGENTS.md` [目标项目硬规则] 节）。
- 包又要求接口契约门禁 `check-api-contracts.mjs:138-176` 在**门面文件里**直接存在**固定七列表**。

两者必然冲突：`docs/接口契约.md` 一旦按治理规则拆成分卷，门禁就找不到那张表。飞升的自审已把这条立案（`docs/99-归档/开发质量复查-2026-11-17/candidate-findings.json` R2E11-05，P2）：

> **title**: 接口契约检查器在项目当前拆分文档结构上必然失败
> **reproduction**: `node tools/check-api-contracts.mjs .` → `退出码 1，原始输出为 [FAIL] Missing interface contract table with required headers。`
> **impact**: 当前仓库无论业务代码是否正确都无法通过契约检查，工具不能作为发布前的契约证据；同时**它没有测试**，回归不会在现有测试中被发现。

**这不是那个项目的特例**：**任何**同时启用「markdown 分卷治理」与「接口契约门禁」的项目都会撞。

**置信度 HIGH**。

---

### N-7 包内两代工具互相打死 —— CONFIRMED（HIGH）

飞升 `.githooks/pre-commit:23-27` 自注：

```
# 2026-10-27：术语门禁与文档同步门禁已撤下。
# 原因：tools/terminology-gate.sh 与 tools/doc-sync-gate.sh 内部硬编码 Product-Spec.md /
# DOC-MAP.md / DEV-PLAN.md，且不支持路径覆盖，与本仓库"四字中文文档名 + .vibe-docs.json"
# 的真源体系冲突。
```

即：**同一次装机同时落了两代互斥的真源命名体系**——旧代门禁认英文固定文件名，而新代体系（同一包里下发的）要求四字中文名 + `.vibe-docs.json`。项目只能撤掉门禁。

残留化石：`terminology-gate.sh`、`doc-sync-gate.sh` 及其 8 个 helper 仍在盘上、**零调用**；`tools/structural-gate.sh:5-6` 的 DocMap 头仍声明依赖 `Product-Spec.md, DEV-PLAN.md` 与 `tools/pre-commit-gate.sh, tools/test-structural-gate.sh`——**这 5 个名字该仓库一个都没有**。

**置信度 HIGH**。

---

### N-8 控制面在真实项目被「装了又拆」 —— CONFIRMED（HIGH）

四笔关键提交（全部可复算）：

| 时间 | 动作 | commit |
|---|---|---|
| 2026-11-04 07:59 | 删掉七阶段流水线（27 文件 898 行） | `6555bd5` |
| 2026-11-04 10:27 | 接入 sliver 控制面：写死「跑 `runtime_decision_contract.py route-catalog`，从 22 主路由选**恰好一个**；再按 `task-risk-gates.md` 定深度 `D0`–`D3`」 | `57614b7` |
| 2026-11-04 21:41（11 小时后） | 反向推翻：「按适配层口径**撤掉 sliver-core 总协调与 D0–D3 分档**」 | `a2209f1` |
| 2026-11-27 10:10 | 连 `skill://vibe-coding-skills-omp` 与 omp-execution 入口也从 `AGENTS.md` 删掉 | `3fa48e1` |

最终形态（`G:\历史项目\feisheng\AGENTS.md:31`）：

> 2. **不要**拿 `governance/sliver-core/SKILL.md` 当总协调，**不要**跑 `scripts/runtime_decision_contract.py route-catalog`，**不要**用 `D0`–`D3` 分档。`governance/sliver-core/references/` 里的专业资料可以当参考读。

**同一天内「装 → 换 → 拆」三次，最终收敛成一句话纪律**（现行 `AGENTS.md:27-30`）：「在回复里一句话交代：**路径 / 验收方式 / 不碰的边界**」。

**这是本次审计里对「精简」最有决策价值的一条**：控制面（22 主路由 + 31 operation + 8 lens + D0–D3 + 七阶段流水线 + 清单/授权/prompt 派生）在这个项目的真实负载下**没有被判定为「值这个复杂度」**；被保留下来的全是**能一句话说清、且能被人肉执行的纪律**。

**同时必须公平记录**：控制面里的**专业资料**被明确保留为可读参考（`governance/sliver-core/references/` 520 KB / 44 份）。**被否掉的是编排层，不是知识层。** 这个区分是后续精简的关键。

**置信度 HIGH**（git log + 各提交正文 + 现行 AGENTS.md 全文）。

---

### 附：包体量实测（供「精简」定量参考）

| 面 | 文件数 | 体积 | 备注 |
|---|---|---|---|
| `governance/sliver-core/`（控制面） | 221 | **2,417 KB** | 含 48 个 Python（**1,142 KB**）与 44 份 references（**520 KB**）；最大单文件 `test_studio_live_contracts.py` 114,836 B、`evaluate_studio_live_behavior.py` 106,021 B、`test_validation_contracts.py` 105,913 B |
| `skills/` | 393 | 8,873 KB | `ui/` 独占 185 文件 / 7,541 KB（字体与数据表）；`engineering/` 仅 37 文件 / 93 KB |
| `sources/`（保真快照，不下发） | 1,028 | 19,667 KB | 占全仓 57% |
| `evidence/` + `tasks/` | 135 | 998 KB | 其中 `docs/HANDOFF-NEXT.md` 单文件含数条**数千字单行**段落 |
| **全仓** | **1,895** | **34,376 KB** | |

**启动链（宿主加载技能后按协议必读/条件必读的 markdown）实测约 178.5 KB**：

```
SKILL.md                                             4,337 B
governance/sliver-core/SKILL.md                     19,782 B
  references/runtime-adapter.md                      3,681 B
  references/routes-index.md                        19,928 B
  references/task-risk-gates.md                      8,654 B
  references/risk-control-gates.md                   4,485 B
  references/effect-recovery-gates.md                6,795 B
  references/testing-strategy.md                    12,290 B
  references/truth-capture.md                        9,312 B
  references/engineering-execution.md               49,890 B   ← 条件加载
  references/project-flow.md                        43,614 B   ← 条件加载
```

对照：宿主技能目录里 51 个技能的 description 合计仅 **7,042 字符**。**即「读一次协议」的成本约为「看完整个技能目录」的 25 倍。**

---

## 7. 复核命令清单（可逐条重跑）

```powershell
# I-1 两方对立 + 第四方
Select-String -Path 'SKILL.md' -Pattern '预授权为默认动作'
Select-String -Path 'adapters\omp\SKILL.md' -Pattern '也不执行旧根入口的自动装配|不自动扩张环境'
Select-String -Path 'adapters\omp\execution.md' -Pattern '不回到原根入口自动装配|由包根'

# I-2 触发字段计数（应得 38 个 false/true + engineering 仅 handoff 带 DM）
Get-ChildItem skills -Recurse -Filter SKILL.md | ForEach-Object {
  $h = Get-Content $_.FullName -TotalCount 12
  $ui = ($h | Select-String 'user-invocable' | Select-Object -First 1).Line -replace '.*:\s*',''
  $dm = ($h | Select-String 'disable-model-invocation' | Select-Object -First 1).Line -replace '.*:\s*',''
  "{0} UI={1} DM={2}" -f $_.FullName, $ui, $dm
}

# III-4 空暂存假通过（临时目录）
$p = Join-Path $env:TEMP 'hs-probe'; New-Item -ItemType Directory -Force $p | Out-Null
Set-Location $p; git init -q; git config user.email p@e.x; git config user.name p
Set-Content src\a.ts 'export const a = 1;'; git add src/a.ts; git commit -q -m base; git rm -q --cached src/a.ts
node F:\skiils\vibe-coding-skills\skills\product\hotspot-governor\tools\check-hotspots.mjs . --strict --staged
"exit=$LASTEXITCODE"    # 期望：Scanned 0 files / exit 0

# III-5 --sync 在两个面上是否存在
Select-String -Path 'G:\历史项目\feisheng\tools\check-target-doc-precommit.mjs' -Pattern 'sync|writeFileSync|已刷新'
Select-String -Path 'sources\vibe-coding-skills\tools\check-target-doc-precommit.mjs' -Pattern 'sync|writeFileSync|已刷新'

# IV-c 棘轮假绿
node scripts/check-skill-references.mjs        # 期望：命中 0 处 / exit 0
Select-String -Path 'scripts\check-skill-references.mjs' -Pattern 'isScriptExt =|isScriptExt\(token\)'

# V-1 Hook 悬空 + git hook 全灭
Get-Content 'G:\历史项目\feisheng\.claude\settings.json'
Test-Path 'E:\feisheng'
git -C 'G:\历史项目\feisheng' config --local --get core.hooksPath

# N-1 adapters 不在任何门禁面
(Get-Content provenance\CANONICAL-CATALOG.json -Raw | Select-String 'adapters/omp' -AllMatches).Matches.Count   # 期望 0
Select-String -Path scripts\verify.ps1 -Pattern 'adapters|omp'                                                   # 期望空
git status --short

# N-2 OMP 零技能
cmd /c dir /a "F:\skiils\_adapters\omp\skills"
Get-Content 'C:\Users\MSX\.omp\agent\config.yml' | Select-String 'customDirectories|ignoredSkills|includeSkills' -Context 0,1
Get-ChildItem 'F:\skiils\_adapters\omp\verification' | Select-Object Name

# N-4 fail-open 噪音环
Get-Content 'G:\历史项目\feisheng\.vibe-coding-skills\vibe-hooks\stop-gate-audit.log' | Select-String 'fail-open cap'
Select-String -Path 'G:\历史项目\feisheng\.vibe-coding-skills\vibe-hooks\invoke-vibe-hook-adapter.ps1' -Pattern 'fail-open cap reached' -Context 3,3
```

---

## 9. 本包自身门禁现状：HEAD 上 `verify.ps1` 是红的（27/32）

> 这一条不在外部指控清单里，是本次核实的**副产品**，但对「能不能继续改这个包」是前置事实。

`README.md:156` 写的唯一可信验收方式是：

```text
# 唯一可信的验收方式：fresh clone 下门禁全绿
git clone <repo> <新目录> && cd <新目录>
pwsh -NoProfile -File scripts/verify.ps1 -IncludePackage
```

**实测当前工作树（= HEAD `7951af2` + 未提交改动）：`verify: 27/32 steps passed`，5 步红。**

### 9.1 根因一：HEAD 那一笔改动了只读保真快照，且没有重录完整性登记

`git log --diff-filter=D --name-only -- sources/vibe-coding-skills/*` 只有一个提交：

```
7951af2 refactor(skills): 退役 review 门禁
sources/vibe-coding-skills/.claude/hooks/mark-review-needed.sh
sources/vibe-coding-skills/codex-hooks/mark-review-needed.ps1
sources/vibe-coding-skills/codex-hooks/mark-review-needed.sh
sources/vibe-coding-skills/hooks/mark-review-needed.sh
sources/vibe-coding-skills/tools/mark-review-clean.sh
sources/vibe-coding-skills/tools/review-gate.sh
sources/vibe-coding-skills/tools/test-review-policy.mjs
```

`553 − 7 = 546`，与门禁读数**逐字吻合**：

```
[FAIL] 来源快照完整性 :: 快照文件数变化: vibe-coding-skills 记录=553 实际=546;
       快照树摘要变化: 记录=sha256:73462289d20ffbb48e7039365b2188e2ab1e126ac9faa9e123a172a170e450da
                       实际=sha256:7e96f684fb8e3e50d9f3e53b79b85846fed9cbfcf91cf0fdf9be8eac68602a16
```

而且那一笔**改动面不止这 7 个删除**——`git show --stat 7951af2` 同时显示快照内的 `INDEX.md` × 4、快照自己的 `AGENTS.md`、以及 `hooks/stop-gate.sh`（48 行变更）都被改写：

```
provenance/LOCAL-PATCHES.json                      |  12 +-
sources/vibe-coding-skills/.claude/hooks/INDEX.md  |   5 +-
sources/vibe-coding-skills/AGENTS.md               |   2 +-
sources/vibe-coding-skills/codex-hooks/INDEX.md    |   7 +-
sources/vibe-coding-skills/hooks/INDEX.md          |   5 +-
sources/vibe-coding-skills/hooks/stop-gate.sh      |  48 +--
sources/vibe-coding-skills/tools/INDEX.md          |   4 +-
sources/vibe-coding-skills/tools/review-gate.sh    | 260 -------------
```

**这一笔更新了 `LOCAL-PATCHES.json`，但没有更新 `provenance/PROVENANCE-INTEGRITY.json`，也没有走该文件既有的 `annotations` 修订通道。** 而 `AGENTS.md` 的迁移规则写的是：

> 仓库内 `sources/` 快照…是**唯一内容真源**，也是来源唯一可对账副本（树摘要见 `provenance/PROVENANCE-INTEGRITY.json`）。所有导入脚本…只读这份快照，**永不删改**。

**即：包要求别人永不删改保真快照，而它自己的最新一笔提交正是删改了保真快照，且未登记。** 这是 F1/F6 的同一族病在**仓库自身**上的实例：门禁红了，但红的原因没有被登记、也没有被处理，于是它一直红着。

### 9.2 根因二：生成物 `CANONICAL-CATALOG.json` 落后于活树

```
[FAIL] catalog 与 SKILL-CLASSIFICATION.json 同步 ::
   skills/product/doc-sync-guardian/SKILL.md 登记=5bd7272f… 实际=492babaa…
[FAIL] runtime include 内容完整性 ::
   skills/product/dev-builder/references/development-rules.md (sha 与登记不一致);
   skills/product/dev-builder/references/workflow-continuous-development.md (sha 与登记不一致);
   skills/product/doc-sync-guardian/SKILL.md (sha 与登记不一致)
```

关键判据：**这三个文件对 HEAD 是干净的**（`git status --short` 对它们**无输出**），所以不是「工作树脏」，而是**生成物过期**：

```
doc-sync-guardian/SKILL.md  实际  = 492babaa67467ce936e039610e3bc6a5d4372b54a58a64dec8e3ee1863b4cf07
                            登记  = 9c3afab48684385eee7135a4dedc2a84b89dd1358d91eeb47eb03f6b7b70156d
该文件最后改动提交  = 7951af2「退役 review 门禁」
catalog 最后再生成  = bf10764（2026-10-02）
```

**`7951af2` 改了技能正文，但没有重跑 `scripts/build-canonical-catalog.ps1`。** 按 `AGENTS.md` 仓库规则，`CANONICAL-CATALOG.json` 是「只能再生、不得手工编辑」的生成物——它的新鲜度由门禁步骤 1 与 1b 强制。现在两道都红。

### 9.3 连带后果：数值对账整步失效

```
[FAIL] 文档数字与实测一致 — 来源快照文件数未获得（第 3 步未通过，先修它）
```

`verify.ps1` 的「文档数字与实测一致」步共 **49 条锚点 / 82 个预期数字位**，覆盖 `README.md`、`SKILL.md`、`docs/HANDOFF-NEXT.md` 里的所有自称实测数字。它**依赖第 3 步**取来源快照文件数——第 3 步一红，这一步**整个不执行**。

**后果**：本包最引以为傲的「自称实测的数字一律进对账，不再靠人记」这道门，当前**处于完全停摆状态**，而 `docs/HANDOFF-NEXT.md` 里那些数字（`README.md` 82/52/453、`evidence/` 92、`tasks/` 43…）**在这一刻没有任何机器在核对**。

### 9.4 对「改这个包」的直接影响

1. **改 `skills/**` 不是免费的。** 每改一个被 catalog 收录的文件，都必须重跑 `scripts/build-canonical-catalog.ps1` 再生 catalog（`AGENTS.md`：生成物不得手工编辑），并视情况重录 `PROVENANCE-INTEGRITY.json`。这正是 F8 里说的「治理税」在**维护者自己身上**的实例。
2. **改根 `SKILL.md` 会影响投影契约。** 实测：全量 `verify.ps1` 运行时若并发改写根 `SKILL.md`，OMP 投影契约步会报 `SHA-256 不一致: SKILL.md`（`runtime-projection-guard.ps1:712` 比对 manifest 记录的 sourceSha256 与当前源文件）。**反过来，单独改 `adapters/omp/**` 不影响任何门禁**（实测 5/5 OMP 契约测试通过）——因为 `adapters/**` 根本不在投影文件集内（见 §6-N1）。
   > 方法学自查：本次首轮 `verify.ps1` 的 OMP 失败是我**在门禁运行期间编辑文件**造成的竞态，不是包缺陷。静止复跑后该步 `[PASS]`。此处如实登记，避免把自伤当成包的问题。
3. **修红之前不要叠加新改动。** 现在 5 红里有 4 红与本轮无关（属 `7951af2` 遗留）。**建议先修 `7951af2` 的两处登记缺口、让 32 步回到全绿，再动 §3/§7 的 P0 项**——否则新的红与旧的红混在一起，没人分得清是谁的。这与 `docs/HANDOFF-NEXT.md` 自己反复记录的教训（「分不清哪盏红是谁的」）是同一条。

### 9.5 一条正面结论

**本次为核实而新加的两份文档（`docs/20261210-*.md`）没有破坏门禁**——第一版因正文出现 `CAL-002` 禁出词被「口径账本断言（本包自食）」步当场拦下（该步规则：指代三个已删除来源一律写「源项目」，不得使用暗示仍有维护方的旧称），按规则改写后通过。

**这道门工作正常，而且它拦的是一个真实的语义漂移。** 值得记一笔：这是本次全部证据里**唯一一道「在正确的地方、以正确的理由、拦住了正确的东西」的门禁**。

---

## 10. 最锋利的一条：门禁污染它自己保护的快照（F1 的自我实例）

**这是全部证据里唯一一条「门禁失败的原因就是门禁自己」的实例，且已完整闭环取证。**

### 10.1 读数

同一条 `verify.ps1`，前后三次运行的读数**不一致**：

| 运行 | 来源快照完整性 读数 |
|---|---|
| 第 1 次 | 只报 `vibe-coding-skills 记录=553 实际=546` |
| 第 2 次 | 只报 `vibe-coding-skills 记录=553 实际=546` |
| 第 3 次 | 又多了 `sliver-core **记录=220 实际=225**` |

**多出来的 5 个文件是什么**：

```
governance/sliver-core/.pytest_cache/.gitignore                  39 B
governance/sliver-core/.pytest_cache/CACHEDIR.TAG               191 B
governance/sliver-core/.pytest_cache/README.md                  310 B
governance/sliver-core/.pytest_cache/v/cache/lastfailed        4570 B
governance/sliver-core/.pytest_cache/v/cache/nodeids          46804 B
——全部 LastWriteTime = 2026-12-10 12:25:54（= 本次 verify 运行期间）
```

`225 − 220 = 5`，与门禁读数**逐字吻合**。

### 10.2 机制（两处代码，一条缺省）

1. **快照枚举没有跳过表**——`scripts/provenance-integrity.ps1:37`：

   ```powershell
   $items = @(Get-ChildItem -LiteralPath $rootFull -Recurse -Force -File | Sort-Object FullName)
   ```

   无任何 skip / exclude 逻辑，`-Force` 连隐藏项一起收。

2. **比对是纯计数**——`:202` / `:207`：

   ```powershell
   $countOk = ($records.Count -eq [int]$snapshot.fileCount)
   ...
   $errors += ("快照文件数变化: " + $snapshot.name + " 记录=" + $snapshot.fileCount + " 实际=" + $records.Count)
   ```

3. **没有任何地方抑制 Python 写缓存**——对 `scripts/verify.ps1` 与 `scripts/provenance-integrity.ps1` grep `PYTHONDONTWRITEBYTECODE` / `no:cacheprovider` / `pytest` → **零命中**。

于是链条闭合：**`verify.ps1` 运行 `governance/sliver-core/scripts/` 下的 pytest 契约测试 → pytest 在快照树内写 `.pytest_cache/`（5 文件）→ 同一轮或下一轮的「来源快照完整性」步数出 225≠220 → 红。**

**它是顺序相关的**：干净树上第一次跑可能先过第 3 步、后跑 pytest，于是当轮绿；缓存一旦落盘就永久红。**这正是「同一命令两次读数不同」的来源。**

### 10.3 包内既有的同类认知，以及为什么没覆盖到

- `scripts/check-skill-references.mjs:146` 的 `SKIP_DIRS` **已经包含 `__pycache__`**：

  ```js
  const SKIP_DIRS = new Set(['.git','node_modules','sources','__pycache__','.venv','venv','dist','build','.qoder']);
  ```

  即：**包里有「跳过 Python 缓存目录」这个概念，但只装在一个检查器上，且那个集合里也没有 `.pytest_cache`。** 快照校验器一个都没有。**同一族判据在不同门禁上不同源**——这是 F1 与 F3 的交叉形态。

- 更早的旁证：`F:\skiils\_adapters\omp\verification\retained-preexisting-cache\validation_support.cpython-312.pyc`（2026-10-07）。该目录名直译就是「**保留的既存缓存**」——说明 **2026-10-07 就已经撞上过同一类污染，当时的处置是把缓存*保留*下来，而不是排除它**。同一个病被绕过去了一次，没有回到根因。

### 10.4 修法（三步，从止血到根治）

| 层次 | 动作 | 说明 |
|---|---|---|
| **止血** | 删除 `governance/sliver-core/.pytest_cache/`；把 `.pytest_cache/`、`__pycache__/` 写进 `.gitignore` | 立刻让第 3 步少一类噪声。注意：`.pytest_cache` 现在之所以「看不见」，是因为 pytest 自己在该目录里写了一份内容为 `*` 的 `.gitignore`，**不是仓库忽略了它**——仓库 `.gitignore` 里没有相关条目 |
| **判据同源** | 把 `SKIP_DIRS` 抽成**唯一一份**，供 `check-skill-references.mjs`、`provenance-integrity.ps1` 及一切「遍历工作树」的门禁共用 | 直接消灭「同一族判据不同源」这一类。零净增：它是**合并**现有两份，不是新增一层 |
| **根治** | 门禁调 Python 时设 `PYTHONDONTWRITEBYTECODE=1` 并传 `-p no:cacheprovider` | 让门禁**不可能**写出被保护面的字节。凡「门禁执行动作会产生副作用」的场景都应走这条：**先保证工具不写，再谈怎么忽略** |

**顺带一条更普遍的判词**：`provenance-integrity.ps1:37` 的 `Get-ChildItem … -Force -Recurse` 无跳过表，意味着**任何**在保真树内落地的临时产物（编辑器交换文件、`.DS_Store`、IDE 索引、`__pycache__`、`.pytest_cache`）都会让「唯一内容真源」的树摘要判红。对一个宣称「`sources/` 是唯一内容真源、逐文件与聚合树摘要两级 sha256 在 `provenance/` 内自证」的仓库，**这条链路上现在没有任何一道防线阻止误报**。

---

## 8. 可信度总评

**对那份清单的整体判断：可作为有效线索，不可直接当结论用。**

| 维度 | 评价 |
|---|---|
| **方向** | 准确。5 大类全部指向真实存在的病，无一条是虚构。 |
| **精确性** | 混合。**凡是引用「装机态/快照」行号的，精确度惊人**（III-4 五个行号全中；III-5 的 `:120-128` 全中；V-1 的 `:8/:20/:31` 全中）。**凡是引用「当前下发面」的，错误率显著升高**（II 的两处路径不存在、III-5 的 flag 已不存在、IV-a 的三处行号归属错、IV-b 整条反向）。 |
| **根因** | 报告没有区分 G-装 / G-冻 / G-发 三代代码面——**这正是本包自身结构造成的**：同一个工具名在三代里同时存在且行为不同，而包没有任何机器化手段告诉读者「你引用的是哪一代」。**这条本身就是一个应当被修的缺陷。** |
| **遗漏** | 漏掉了三个更重的问题：**N-1**（`adapters/**` 无门禁且未提交 → 矛盾能进生产的机制）、**N-2**（OMP 当前零技能可用）、**IV-c**（包自己的死引用棘轮是假绿）。另漏计 `event/` 的 3 个技能。 |
| **高估** | IV-a 的严重度（说「AI 照着做会卡住」，实测 BLOCKS=0，只剩 2 行需要补旗标）。 |

**建议采纳方式**：把 §2 与 §5 的结论直接作为修复输入（它们的证据链最硬）；把 §4 的严重度按本文下调后采纳；把 §1 的两条矛盾**升级**为最高优先级——不是因为指控说得准，而是因为 **N-1** 证明这块面从来没被验过。
