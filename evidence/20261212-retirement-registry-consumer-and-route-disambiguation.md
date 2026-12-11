# 退役登记表接线为常驻门禁消费方 + 入口路由末次消歧（2026-12-12）

本文件两件事：① 给 `provenance/RETIREMENT-REGISTRY.json` 接上**常驻消费方**（消除它自述的 knownGap）；
② 入口路由描述的最后一次消歧（补「日志看不出原因」判据）。两件都按「先证明门能红，再声称它通电」执行。

---

## 一、退役登记表接上常驻消费方

### 为什么这样做（第一性原理）

该登记的 `authority.knownGap` 自述「本登记目前没有常驻门禁消费方」，并说明当时 `verify.ps1` 在禁改面内故留作 owner 待裁。核实后的判断：

- **383 条退役项中 356 条落在三棵哈希钉死的保真树内**（`sources/` 345、`skills/` 7、`governance/` 4）。
  它们「不许删」的意图**已经**由「来源快照完整性」步的逐文件 sha256 与树摘要强制，**不需要也不应该**再实现一遍。
- 剩下真正无人强制的一小块里，唯一**可机器复算**的一等声明是 `bundleAbsenceEvidence`：
  「`sources/_quarantine/**` 与 `governance/sliver-core/.github/workflows/{validate,release-validate}.yml`
  不出现在任何 runtime bundle 里。」
- 故结论不是「新加一道门」，而是**把这条声明接到既有的投影步上**：不新增步数（仍是 35 步）、不引发
  文档锚点连锁，且 4 个 builder 各扫一次恰好等于声明里的「任何 runtime bundle」。

### 实现

- 消费方函数 `Get-RetirementBundleAbsenceHits` 加在**共享模块** `scripts/provenance-integrity.ps1`
  （单一实现，不在 verify.ps1 复制一份）。它读取登记自带的 `readings.pathNameHits` 键集作为扫描 token，
  对给定投影产出树做路径名扫描。
- 接线点在 `scripts/verify.ps1` 第 6 步（6a）：每个 builder 的 `Build` + `Validate` 之后立即调用，
  命中即 `throw`，该投影步判红。

### 覆盖边界（如实写明，不假装全覆盖）

- **只做路径名侧**。声明里的 `contentHits` 与 `catalogBundleHits` 两侧**仍是登记中记录的读数**
  （`measuredAt` 2026-12-11），**不随门禁重算**——不得据此声称那两侧已被常驻强制。
- 356/383 条的「不许删」由来源快照完整性步强制，不重复实现。
- 登记表的 `knownGap` 字段已同步改写为事实（`git diff` 实测只此一处：1 插入 / 1 删除），
  写明消费方、红绿实测结果与上述覆盖边界；**未把未闭环部分说成已闭环**。

### 红/绿方向实测（先证明它能红）

**函数级**（临时目录构造，已清理）：

| 场景 | 结果 |
|---|---|
| 干净树（`skills/foo/SKILL.md`） | `0` 命中 |
| 塞入 `sources/_quarantine/x/leak.md` | `1` 命中 → `sources/_quarantine/x/leak.md (路径名命中 _quarantine)` |
| 塞入 `governance/sliver-core/.github/workflows/validate.yml` | `1` 命中 → 命中 `.github` |

**fail-closed 四例**（全部必须抛错，实测全部抛错）：

| 场景 | 结果 |
|---|---|
| 登记文件缺失 | THROWN：`退役登记表缺失…（对账前提不成立，不是「没有要扫的」）` |
| 结构漂移（缺 `bundleAbsenceEvidence`） | THROWN：`退役登记表结构漂移…` |
| 键集为空 | THROWN：`…pathNameHits 为空（扫描口径塌了…）` |
| 产出树不存在 | THROWN：`投影产出树不存在…` |

**端到端红测**（证明「加了代码」≠「通了电」）：往登记的 `pathNameHits` 临时注入一个必然命中的 token，
跑整条 `verify.ps1` → **4 个投影步全部判红，`verify: 31/35 steps passed`，退出码 1**，每步都逐条报出命中路径
（`SKILL.md`、`governance/sliver-core/SKILL.md`、`skills/checker/audit/SKILL.md` …）。随后还原注入，
`git diff --numstat` 确认登记表只剩 `knownGap` 一处 1/1 改动。

### 本批自己抓到并修掉的一个真 bug（如实登记）

`Get-RetirementBundleAbsenceHits` 的**第一版有缺陷**：空键集**没有**抛错。根因是 PowerShell 的
`@($null)` 的 `Count` 为 `1`（含一个 `null` 元素），而 `"任意串".IndexOf("")` 恒为 `0`——若不过滤空 token，
**空键集会让每一个文件都被判成命中**（假红，且是全面假红）。修法：取键名后过滤空白/null，再对空结果判红。
**这个 bug 是 fail-closed 自测抓出来的，不是事后想到的**——若只做「干净树应当 0 命中」的正向测试，它会漏过去。

### 一次失败的红测（同样如实登记）

端到端红测的**第一次尝试是无效的**：我注入的 token 写成 `__WIRING_RED_TEST__SKILL.md` 这一整串，
而路径名里只有 `SKILL.md`，子串匹配自然不命中，于是 `verify` 仍报 35/35。当时若就此收工，就会把
「接线未通电」误判成「接线已通电且无命中」。改用真正出现在路径里的 token 后，红测立即成立。
**教训：红测的「注入物」必须与被测匹配语义同构，否则测的是自己的笔误。**

---

## 二、入口路由末次消歧

针对 `evidence/20261212-route-description-falsification-probe.md` 里 D07 那条 low confidence 歧义
（「这个接口报错了，日志里看不出根因，帮我定位一下」），在入口 `SKILL.md` 的 `product/` 行把判据补全为：

> 缺陷修复（用户用大白话说现象：白屏、一直转圈、点了没反应；说「诊断」「debug」，或属间歇复现、性能回退、**日志看不出原因**的，归 `engineering/`）

**E 包盲测**（5 条 = 1 条目标 + 4 条防回归，全新 agent、只给路由表与成员目录原文）：

| 编号 | 原话 | 期望 | 结果 |
|---|---|---|---|
| E01 | 这个接口报错了，日志里看不出根因，帮我定位一下。 | engineering/diagnosing-bugs | **HIT（high）**（理由逐字引用新判据） |
| E02 | 这个功能坏了，点了没反应。 | product/bug-fixer | HIT（high） |
| E03 | 这个接口偶尔会超时，日志里看不出原因，帮我查一下。 | engineering/diagnosing-bugs | HIT（high） |
| E04 | 这个模块的接口我想重新设计一下，让它更好测。 | engineering/codebase-design | HIT（high） |
| E05 | 这段代码你帮我审一下。（无 commit/分支） | 不落进任何成员 | 歧义（组 engineering、member=null） |

**净结果**：D07 由 low confidence 歧义转为 **high confidence HIT**；4 条防回归控制项全部保持 HIT。
E05 是已知的**标签敏感项**：探针判定「无成员接得住、应由统一入口按代码审计处理」——这正是入口原文
写明的预期行为（「由统一入口按『代码审计』处理」），只是成员目录里没有名为「代码审计」的成员，
探针遂记为歧义。**行为正确，标签不同**，不构成回归。

### 仍未处置：`bug-fixer` 描述与 `diagnosing-bugs` 的重叠

根因（带原文）见 `evidence/20261212-route-description-falsification-probe.md` 附节：
`product/bug-fixer` 的 description 逐字含「报错了」「点了没反应」「偶尔才复现」，并且自己就写了「先定位根因」，
**字面覆盖了 `engineering/diagnosing-bugs` 的全部触发面**。路由同时读入口行与成员描述，故残余重叠
**无法在入口行层面根治**。根治点在 `skills/product/bug-fixer/SKILL.md` 的 description，该文件属保真树
`skills/**`，改动需双通道登记。**本轮未做**，留作 owner 待裁。

---

## 三、验证

- `pwsh scripts/verify.ps1` → **`verify: 35/35 steps passed`、`all gates passed`、退出码 0**
  （步数仍为 35：消费方接在既有投影步内，未新增步）。
- `install-runtime-projection.ps1 -Force` → `fileCount=444`、`validated=true`；
  `-Check` → `upToDate=true`、`installedFiles=443`、`freshFiles=443`、`differenceCount=0`。
- `git diff --check` → 退出码 0；`provenance/RETIREMENT-REGISTRY.json` 无 CR、无 BOM。

## 四、本批未做的事（如实列出）

- 未改 `sources/**`、未改 `skills/**`、未改 `governance/sliver-core/**` 字节。
- 未把 `bundleAbsenceEvidence` 的内容侧与 catalog 侧接进常驻门（仍为登记读数），故**不声称该声明已全覆盖**。
- 未改任何成员描述，故 `bug-fixer` ↔ `diagnosing-bugs` 的成员级重叠仍在。
- 本文件与上一份探针证据同为**描述级/静态级**判定，**不是真实宿主新会话行为**；后者仍为 `UNVERIFIED`。
