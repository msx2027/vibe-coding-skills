# diagnosing-bugs 描述收窄：双向封闭与 bug-fixer 的触发面边界（2026-12-12）

owner 令「diagnosing-bugs 描述偏宽，要做」。本文件记录改动、双通道登记、实测验证，
以及一个**必须如实说的方法学问题**（同输入两个判定者给出不同结论）。

## 问题

前一批把 `skills/product/bug-fixer/SKILL.md` 的触发面收窄后，边界只剩单侧封闭：
`bug-fixer` 会主动让出「间歇复现 / 性能回退 / 日志看不出原因」，但
`skills/engineering/diagnosing-bugs/SKILL.md` 自己仍写着宽口径的症状清单——

> 「……或报告某些东西 **broken、throwing、failing、slow** 时。」

其中 **broken / throwing / failing** 与 `bug-fixer` 的触发面重叠（用户说「报错了」时两者都成立），
只有 slow 属本技能独有的性能回退。

## 改动（只动 description 一行）

- **删**：宽口径英文症状清单「报告某些东西 broken、throwing、failing、slow 时」。
- **改为**：判据化的「或现象间歇复现、性能回退、日志看不出原因、需要一轮定位循环时」。
- **增**：反向让出句「用户能用大白话说清哪个功能坏了、要的是把它修好，归 `product/bug-fixer`。」

**这是有意偏离源项目措辞，已如实登记**：实测该 description 在来源快照
`sources/mattpocock-skills/skills/engineering/diagnosing-bugs/SKILL.md` 中与本文件改前**逐字相同**
——即过宽措辞来自源项目本身、不是本仓引入；本仓以本地补丁形式收窄它。
除 description 外未改任何行；该文件既有的第 140 行退役能力引用改写保持不变。

## 双通道登记

- **`provenance/LOCAL-PATCHES.json`**：该 path 同样落在既有 patch `retired-capability-reference-text-fix`
  名下（runtime-import 命名空间，同一 path 只允许一条活登记）。`patchedSha256` 由 `0c9bef64…` 重录为
  `3ac62a43…`；`linesChanged` 由 **2 改为 4**（实算 `git diff --no-index --numstat` 对快照原文
  **2 加 2 删 = 4**：description 一行 + 既存第 140 行各 1 加 1 删）；`originalSha256` 未动。
  登记脚本带断言：全库**只有该目标条目**变化，其余 90 条逐条不变。
  过程中该断言**当场拦下一次我的疏漏**——首版脚本只换了哈希、忘了同步 `linesChanged`，
  断言 `linesChanged == 4` 失败且**文件未被写入**（断言在写盘之前），修正后重跑通过。
- **`provenance/CANONICAL-CATALOG.json`**：`build-canonical-catalog.ps1 -RepoRoot .` 重生成（82 条）。
- **`provenance/PROVENANCE-INTEGRITY.json`**：追加 2026-12-12 annotation。
- **宿主投影**：`-Force` → `fileCount=444`、`validated=true`；`-Check` → `upToDate=true`、`differenceCount=0`。

## 实测验证

### G 包（7 条，全新 agent，两侧描述均已改）

| 编号 | 用户原话 | 期望 | 结果 |
|---|---|---|---|
| G01 | 这个功能坏了，点了没反应。 | `product/bug-fixer` | HIT（high） |
| G02 | 这个接口报错了，日志里看不出根因，帮我定位一下。 | `engineering/diagnosing-bugs` | **HIT（high）**（F 包时为 medium） |
| G03 | 帮我诊断一下这个偶发的问题，我复现不出来。 | `engineering/diagnosing-bugs` | HIT（high） |
| G04 | 页面加载很慢，帮我看看性能。 | `engineering/diagnosing-bugs` | **歧义**（见下） |
| G05 | debug this: the build keeps failing intermittently. | `engineering/diagnosing-bugs` | HIT（high） |
| G06 | 打开是白屏，一直转圈圈加载不出来。 | `product/bug-fixer` | HIT（high） |
| G07 | 这个模块的接口我想重新设计一下，让它更好测。 | `engineering/codebase-design` | HIT（high） |

**6 HIT / 1 歧义。** 两点值得记：

- **G05 证明删掉英文症状清单没有削掉英文触发**：删了 broken/throwing/failing/slow 之后，
  「debug this + keeps failing intermittently」仍 high confidence 落对。
- **G02 由 medium 升到 high**：因为 `diagnosing-bugs` 自己的描述现在也写了判据，
  两侧口径一致，判定者不再需要靠入口行推断。

### G04 的 A/B 归因（我是否把它改坏了）

同一句「页面加载很慢，帮我看看性能。」用**改动前**与**改动后**两份成员目录各跑一次独立盲测：

| 侧 | diagnosing-bugs 描述 | 判定 |
|---|---|---|
| **A（改前）** | 含 broken/throwing/failing/**slow** | **歧义（low）**，候选 = `product/bug-fixer` ↔ `engineering/diagnosing-bugs` |
| **B（改后）** | 判据化 | **matched（high）→ engineering/diagnosing-bugs**，checker 作为备案候选 |

**结论：这条不是我改坏的，改前它更糟。** A 侧显示改前该句的竞争双方**正是 bug-fixer 与
diagnosing-bugs**（因为 bug-fixer 当时还没有让出句、diagnosing-bugs 又收 slow），
改后 bug-fixer 退出竞争，只剩 checker 一个备案候选。这与本批要修的那对歧义吻合。

### 一个必须如实说的方法学问题：同输入、同文本、两个判定者结论不同

**同一句 G04、同一份改后描述**，G 包判「歧义（medium）」、AB-v2 判「matched（high）」。
两次判定的**输入完全相同**，差别只来自判定者。

这说明：

1. 「页面加载很慢」是**真边界情形**（checker 的「这页有点卡」与 engineering 的「性能回退」都沾边），
   不同的判定者会给出不同答案——**这属实质边界问题，不是探针噪声**。
2. 但它同时暴露**本探针方法学上的硬限制**：每包单次采样、无重复测量，
   **同一输入的判定本身就不稳定**。此前各批（A–F）报出的「N/N HIT」都应在这个限制下解读。
3. 因此本批**不声称 G04 已解决，也不声称它是缺陷**——证据本身不一致，据此改描述会是在拟合单次采样。

**未处置**：`checker` ↔ `engineering/diagnosing-bugs` 的「界面卡顿 vs 性能回退诊断」边界。
这是**第三对**边界，不在本批授权内；且如上所述，现有证据不足以支撑改动。

## 限制（与结论一起读）

- 仍是**描述级静态判定**，不是真实宿主新会话行为（后者维持 `UNVERIFIED`）。
- **单次采样、判定者与描述作者同源**——本批已实测到同输入结论不一致，此限制是实证过的，不是套话。
- 本次封闭的是 `bug-fixer` ↔ `diagnosing-bugs` 这一对；`checker` ↔ `diagnosing-bugs` 仍未处置。

## 产物哈希（仓库外，供复核）

| 产物 | 字节 | SHA256 |
|---|---|---|
| `catalog-v3.json`（改后成员目录） | 8658 | `89dae4495884539fd282e30803f4aec1a3cb32b3afce6b8c08384ca1bdef0542` |
| `packet-G.md` | 12161 | `fc61cd3ecc5694c867ea3ea486018fb1bf211dcf6cb0cbf30f0c51b4c057751c` |
| `result-G.json` | 2444 | `1652ce963e70005c5f83a1f600f2ebd63342d4fc317b68126261057ec6b4b6ff` |
| `packet-AB-v1.md`（改前） | 11194 | `d402d0b888211c6f231621131113843aee40a98f4b150c13b0d6791914281602` |
| `packet-AB-v2.md`（改后） | 11322 | `4fba8cf2788d3a6e2afcbec0450b094194575961a9203c579099b5f93a9bc8b8` |

原始产物在 `F:\skiils\_audit\route-probe\`（仓库外，不入库）。

## 验证

- `pwsh scripts/verify.ps1` → **`verify: 35/35 steps passed`、`all gates passed`、退出码 0**。
- `install-runtime-projection.ps1 -Check` → `upToDate=true`、`differenceCount=0`。
- `sources/**` 改动文件数 0。

### 一个必须记下的口径问题：`git diff --check` 对 CRLF 保真文件会误报

本批改动 `skills/engineering/diagnosing-bugs/SKILL.md` 后，`git diff --cached --check` **退出码 2**，
报该文件第 3 行「trailing whitespace」。**这不是真行尾空白，是 CR**：

- 该文件是 **CRLF**，且 `.gitattributes` 明写 `skills/** -text`（两个方向都不做行尾转换，
  blob 按原样存储）；实测 HEAD 里的 blob 本就是 **140 个 CR / 140 行**，即**改前就是 CRLF**，
  本批改动保持了它的既有约定（不是本批引入的换行变化）。
- 决定性对照：`git -c core.whitespace=cr-at-eol diff --cached --check` → **退出码 0**。
  即唯一被指摘的就是「行尾 CR」，而 CR 正是该文件的登记约定。
- **不能靠改成 LF 来消掉它**：`AGENTS.md`「保真树行尾规则」明令不得为统一排版批量改写行尾
  （改写等于篡改已删除源项目的唯一可对账副本，且会让 `verify.ps1` 的换行可复现性步整批判红）；
  改了还会让本批刚登记的 `patchedSha256` 立刻失效。故**保持 CRLF**。
- 这不是孤例：`skills/**` 384 个已跟踪文件中有 **48 个是 CRLF**（AGENTS.md 亦载明该分布），
  凡改动它们都会出现同一现象。
- 仓库内**没有任何门在跑 `git diff --check`**（实测 scripts/、governance/sliver-core/scripts/、
  .github/ 下仅 `check-downstream-registry.mjs` 含 `--check` 字样，且是它自己的参数，与空白检查无关），
  故这不构成门禁红。

**结论：`git diff --check` 在本仓对 CRLF 保真文件必须用 `cr-at-eol` 口径解读；
默认口径的非零退出是本仓已知的保真树行尾约定所致，不是本批引入的缺陷。**

## 本轮判定

`bug-fixer` ↔ `diagnosing-bugs` 的触发面边界**已双向封闭**（G 包目标用例全 high，A/B 证明改前更糟），
且**未削掉英文触发**（G05）。改动经 LOCAL-PATCHES 逐文件登记 + catalog 重生成 + 投影重装。
**未**处置 `checker` ↔ `diagnosing-bugs`，**未**声称 G04 已解决——两次同输入判定结论不一致，
证据不足以支撑改动。真实新会话行为维持 `UNVERIFIED`。
