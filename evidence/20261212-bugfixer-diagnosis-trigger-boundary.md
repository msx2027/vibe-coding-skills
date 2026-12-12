# bug-fixer 描述收窄：解决与 diagnosing-bugs 的触发面重叠（2026-12-12）

owner 令「bug-fixer 描述重叠，这个要做」。本文件记录改动、双通道登记、以及**实测验证**。

## 问题（前一轮查实，带原文）

`skills/product/bug-fixer/SKILL.md` 的 frontmatter `description` **字面覆盖了
`engineering/diagnosing-bugs` 的全部触发面**：

- `bug-fixer` 原文：「当用户说"这个功能坏了""**报错了**""不正常"，或用大白话描述故障现象（打开是白屏、
  一直转圈圈加载不出来、**点了没反应**、数据不对、**偶尔才复现**）时使用；**先定位根因**，再做最小修复……」
- `diagnosing-bugs`：「面向棘手缺陷和性能回退的诊断循环。适用于用户说 "diagnose" / "debug this"，
  或报告某些东西 **broken、throwing、failing、slow** 时。」

`bug-fixer` 逐字含「报错了」「点了没反应」，**甚至含「偶尔才复现」**（间歇复现正是 diagnosing-bugs 的判据），
并且自己就写了「先定位根因」。路由判定同时读入口行与成员描述，故**任何入口级消歧句都无法把两者分开**
（前一轮已实测：入口加句后 D02 解决、D07 反而转为低置信歧义）。

## 改动（两处，只动 description 一行）

1. **删**：症状括号里的「、偶尔才复现」。
2. **增**：句末让出句「现象间歇复现、性能回退，或日志看不出原因的，归 `engineering/diagnosing-bugs`。」

**依据（不是自创边界）**：控制面自身对同一技能的登记
`governance/sliver-core/references/engineering-execution.md` 写的是
「the user reports a breakage in plain language (功能坏了, 报错了, 白屏, 转圈) and the defect needs a graded
fix flow with an acceptance-scope check」——**本就不含「偶尔才复现」**。故本次是让副本描述与控制面登记
对齐，不是新增能力边界。

**未动**：门控短语（「仅当…总入口…不得根据用户自然语言独立触发」）、frontmatter 键集、依赖授权、
执行强度、正文任何一行。`sources/**` 一个字节未碰。

## 双通道登记（保真树规矩）

- **`provenance/LOCAL-PATCHES.json`**：`skills/product/bug-fixer/SKILL.md` 落在既有 patch
  `retired-capability-reference-text-fix` 名下（runtime-import 命名空间；同一 path 只允许一条活登记，
  故不新建条目）。`patchedSha256` 由 `44907d20…` 重录为 `361c6559…`；
  `linesChanged` **仍为 9**——实算口径 `git diff --no-index --numstat` 对快照原文为 **4 加 5 删 = 9**，
  与改前同值，因为 `description` 本来就是差异行之一（改的是该行内容，不是差异行数）。
  `originalSha256` 未动（来源快照仍原样，实测 `ecf909cb…` 与登记一致）。
  patch 的 `change` 字段追加 2026-12-12 说明（588 字符）。
  登记脚本带断言：全库**只有目标条目**的 `patchedSha256` 发生变化，其余 90 个条目逐条不变。
- **`provenance/CANONICAL-CATALOG.json`**：由 `scripts/build-canonical-catalog.ps1 -RepoRoot .` 重生成
  （生成物，禁手工编辑），82 条记录。
- **`provenance/PROVENANCE-INTEGRITY.json`**：追加 annotation 记录本批（`skills/**` 无独立 treeHash，
  其完整性由逐文件登记承载——该前提在 2026-12-10 的 annotation 里已如实登记，本批沿用，不新造字段）。
- **宿主投影**：`install-runtime-projection.ps1 -Force` → `fileCount=444`、`validated=true`；
  `-Check` → `upToDate=true`、`differenceCount=0`。

## 实测验证（F 包盲测，6 条，全新 agent）

重新提取成员目录（确认新描述已生效：含让出句、不含「偶尔才复现」），再盲测：

| 编号 | 用户原话 | 期望 | 结果 |
|---|---|---|---|
| F01 | 这个功能坏了，点了没反应。 | `product/bug-fixer` | **HIT（high）**——原 P12/D02 的关键重叠用例 |
| F02 | 这个接口报错了，日志里看不出根因，帮我定位一下。 | `engineering/diagnosing-bugs` | **HIT（medium）**——原 D07/E01 的低置信歧义已解决 |
| F03 | 这个接口偶尔会超时，日志里看不出原因，帮我查一下。 | `engineering/diagnosing-bugs` | HIT（high） |
| F04 | 打开是白屏，一直转圈圈加载不出来。 | `product/bug-fixer` | HIT（high）——**确认没有把它削成漏接** |
| F05 | 这个模块的接口我想重新设计一下，让它更好测。 | `engineering/codebase-design` | HIT（high）——控制项 |
| F06 | 帮我诊断一下这个偶发的问题，我复现不出来。 | `engineering/diagnosing-bugs` | HIT（high） |

**6/6 HIT，无落空、无歧义。**

三条要点：

1. **重叠解决**：F01 与 F02 这两个此前互相拉扯的用例，现在各自唯一落位。
2. **没有变成漏接**：F04 证明 `bug-fixer` 自己的症状清单（白屏/转圈）仍然可达——这一点是本次改动的
   主要风险（为消歧而收窄，可能把本该接的活推走），实测未发生。
3. **F02 只有 medium 置信**：探针理由写明「未出现『偶尔／偶发』等间歇复现措辞，而『帮我定位一下』
   亦贴近 bug-fixer 的『先定位根因』，故非高置信」。**如实保留**，不因它是唯一非 high 项而修饰。

## 限制（与结论一起读）

- 仍是**描述级静态判定**，不是真实宿主新会话行为；后者仍为 `UNVERIFIED`
  （首轮 live 读数见 `evidence/20261212-live-fresh-session-route-probe.md`，且 owner 已裁决不再投入）。
- 每包单次采样，无重复测量；6 条覆盖的是典型措辞，不是全部真实话术。
- 判定者与描述作者同源，存在同源偏差。
- 本次只解决 `bug-fixer` ↔ `diagnosing-bugs` 这一对；`diagnosing-bugs` 自身描述里的
  「broken、throwing、failing」措辞仍然偏宽，本批**未动**（收窄它属另一处边界决策，不在本次授权内）。

## 产物哈希（仓库外，供复核）

| 产物 | 字节 | SHA256 |
|---|---|---|
| `catalog-v2.json`（改后成员目录） | 8530 | `dd39b591c9c4fa8de47c34231988013105cfc716054e77c6786f5f3364ea0437` |
| `packet-F.md` | 11995 | `cbf4ea9f202f955c4db4173c059ecf435a73d84afae5e7400809f374476d968e` |
| `key-F.json` | 1347 | `6590a908e210fb97445f41e989cb4b638009de69412e089abac771b2bae424c3` |
| `result-F.json` | 2278 | `17091e0b0a134f3657f683b399d233953d70fffa89d5ae92a552372784733c66` |

原始产物在 `F:\skiils\_audit\route-probe\`（仓库外，不入库）。

## 验证

- `pwsh scripts/verify.ps1` → **`verify: 35/35 steps passed`、`all gates passed`、退出码 0**。
- `install-runtime-projection.ps1 -Check` → `upToDate=true`、`differenceCount=0`。
- `git diff --check` → 退出码 0。

## 本轮判定

`bug-fixer` 与 `diagnosing-bugs` 的触发面重叠**已在成员描述层面解决**（6/6 HIT），
且**未引入漏接**。改动经 LOCAL-PATCHES 逐文件登记 + catalog 重生成 + 投影重装，未碰 `sources/**`。
仍属描述级验证；真实新会话行为维持 `UNVERIFIED`。
