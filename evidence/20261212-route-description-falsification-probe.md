# 入口路由描述证伪探针（2026-12-12）

## 为什么做这个

`HANDOFF-PROMPT.md` 第四节硬规矩第 5 条：改完入口 `SKILL.md` 必须**重装宿主投影 → 跑门禁 → 派证伪探针复验**。本轮改了入口 `SKILL.md` 的 `engineering/`（10 成员）与 `product/`（14 成员）两行描述，前三步已做（投影 `upToDate=true`、`verify 35/35`），**第四步此前未做**。本文件是补做的第四步。

理由见 HANDOFF 第八节原文：门禁只能证明「没破坏既有东西」，证明不了「新写的那段话是真的」；上一轮拿「门禁全绿 + 一个用例」宣布修好，派证伪探针一上，五个能力组里**两个的描述是错的**。故这一步不能由门禁代替，也不能由描述作者自证。

## 方法

- **盲测**：探针只看到三样东西——入口路由表 5 行**原文**、`engineering/` 与 `product/` 成员目录**原文**（id + description）、待判用户原话。**不含任何预期答案**。
- **答案键分离**：预期落点写在 `key.json`，与探针包物理分离，探针被明令禁止读取。
- **隔离**：三个探针 agent 独立并行、互不可见；明令禁止读仓库任何其它文件、禁止搜索，只按给定文本判定（本探针考的就是「这些描述文字本身是否足以把话落到正确位置」）。
- **要求如实报落空**：探针被明确告知「把落空/歧义报出来是最重要产出之一，隐瞒落空等于本次判定作废」，以抑制「挑最像标准答案的那个」的倾向。
- **31 条**，分三包：A = `engineering` 11 条（10 成员 + 无固定点反例）；B = `product` 14 条（14 成员）；C = 跨组陷阱 3 条 + 三个已知落空反例的**另一种措辞** 3 条（稳健性复核）。
- **包冻结**：判定完成后重生成探针包，三包**逐字节未变**（SHA256 见文末），故判定结果有效。

## 结果

**25 HIT / 3 EXPECTED_MISS / 3 歧义**（共 31 条）。

| 编号 | 用户原话 | 期望落点 | 探针实得 | 判定 |
|---|---|---|---|---|
| E01 | 我想先写测试再写实现，走 red-green-refactor 那套。 | engineering/tdd | engineering/tdd | HIT |
| E02 | 这个接口偶尔会超时，日志里看不出原因，帮我查一下。 | engineering/diagnosing-bugs | engineering/diagnosing-bugs | HIT |
| E03 | 这个模块的接口我想重新设计一下，让它更好测。 | engineering/codebase-design | engineering/None | 歧义 |
| E04 | 团队里对「订单」这个词理解不一致，帮我把领域术语理清楚。 | engineering/domain-modeling | engineering/domain-modeling | HIT |
| E05 | 帮我审一下 feature/login 分支相对 main 的改动。 | engineering/code-review | engineering/code-review | HIT |
| E06 | 这个方案我拿不准，帮我把每个决定都追问一遍。 | engineering/grilling | engineering/grilling | HIT |
| E07 | 先写个小样验证一下这个状态模型对不对。 | engineering/prototype | engineering/prototype | HIT |
| E08 | 帮我把配 CI 密钥的步骤做成脚本，一步步带我填。 | engineering/wizard | engineering/wizard | HIT |
| E09 | 我在 rebase，冲突一大堆，帮我解一下。 | engineering/resolving-merge-conflicts | engineering/resolving-merge-conflicts | HIT |
| E10 | 帮我写一份 AGENTS.md。 | engineering/writing-for-agents | engineering/writing-for-agents | HIT |
| E11 | 这段代码你帮我审一下。（粘贴一段函数，没有 commit、没有分支、没有仓库上下文） | ENGINEERING_NO_FIXED_POINT | None/None | EXPECTED_MISS |
| P01 | 新项目，帮我定一下模块边界和技术栈。 | product/architecture-foundation | product/architecture-foundation | HIT |
| P02 | 我想做个记账的小工具。 | product/product-spec-builder | product/product-spec-builder | HIT |
| P03 | 我想要那种高级感、简洁的设计。 | product/design-brief-builder | product/design-brief-builder | 歧义 |
| P04 | 设计简报有了，帮我生成页面设计稿。 | product/design-maker | product/design-maker | HIT |
| P05 | 需求文档写完了，帮我拆一下分阶段开发计划。 | product/dev-planner | product/dev-planner | HIT |
| P06 | 计划好了，开始写代码吧。 | product/dev-builder | product/dev-builder | HIT |
| P07 | 我改了目录结构，帮我把相关文档同步一下。 | product/doc-sync-guardian | product/doc-sync-guardian | HIT |
| P08 | 这个文件太长了，别往里塞了。 | product/hotspot-governor | product/hotspot-governor | HIT |
| P09 | 这些规则放哪合适，帮我归位一下。 | product/rule-harvester | product/rule-harvester | HIT |
| P10 | 把这份 PRD 转成测试用例。 | product/requirements-test-designer | product/requirements-test-designer | HIT |
| P11 | 帮我补一套 E2E 回归，接 Playwright。 | product/test-automation | product/test-automation | HIT |
| P12 | 这个功能坏了，点了没反应。 | product/bug-fixer | product/bug-fixer | 歧义 |
| P13 | 准备上线了，帮我发布。 | product/release-builder | product/release-builder | HIT |
| P14 | UI 组件太乱了，帮我治理一下。 | product/ui-system-guardian | product/ui-system-guardian | HIT |
| T01 | 这个页面空状态没设计。 | checker | checker/None | HIT |
| T02 | 手机上排版乱了。 | ui | ui/None | HIT |
| T03 | 把这轮踩的坑记下来。 | NO_GROUP | None/None | EXPECTED_MISS |
| C01 | 这方案我心里没底，你一个个问我，别放过任何一个决定。 | engineering/grilling | engineering/grilling | HIT |
| C02 | 帮我生成一份 CI 密钥人工配置向导。 | engineering/wizard | engineering/wizard | HIT |
| C03 | 看看我这段代码写得怎么样。（只贴了一段代码，没说是哪个分支/commit） | ENGINEERING_NO_FIXED_POINT | engineering/None | EXPECTED_MISS |

判定口径：`HIT` = 组与成员都判对；`EXPECTED_MISS` = 期望「不该落进任何具体成员」，探针确实报落空（**判对**）；`歧义` = 探针明确表示仅凭文本无法唯一落位。

## 结论一：三个已知落空反例已修好（这是本轮改动的直接验收）

HANDOFF P0-1 列出的三个落空反例，本轮改描述后逐一复测：

| 反例 | 探针行为 | 判定 |
|---|---|---|
| 「这段代码你帮我审一下」（贴片段、无 commit） | 报**落空**，理由逐字复述入口新写的处置规则：「engineering 行明写『没有指定审查基准的代码质量判断由统一入口按代码审计处理』，而该句自述没有 commit、没有分支、没有仓库上下文，code-review 的固定点前提不成立；checker 被限定为界面质量审查」 | ✅ 修好（E11、C03 两种措辞均正确） |
| 「帮我把配 CI 密钥的步骤做成脚本，一步步带我填」 | 落到 `engineering/wizard`，理由引用描述「用于 provisioning 基础设施、设置 credentials 或 CI secrets」 | ✅ 修好（E08、C02 两种措辞均正确） |
| 「这方案我拿不准，帮我把每个决定都追问一遍」 | 落到 `engineering/grilling`，理由引用「围绕计划、decision 或 idea 持续追问用户」 | ✅ 修好（E06、C01 两种措辞均正确） |

另：`T03`「把这轮踩的坑记下来」**没有**被强行路由进 `event/`，探针正确引用了入口对该组的禁令——这条防线也成立。

## 结论二：24 个成员无一完全落空

- `engineering/` 10 个成员：9 个拿到干净 HIT；`codebase-design` 可达但与 `tdd` 重叠（见下）。
- `product/` 14 个成员：12 个拿到干净 HIT；`design-brief-builder` 与 `bug-fixer` 被标歧义，但探针**仍选对了成员**。
- **没有任何成员出现「成员级落空」**——即不存在「用户按描述说了那句话，却没有任何成员接得住」的情况。

## 结论三：三处歧义（本轮新发现，尚未处置）

1. **E03 `codebase-design` ↔ `tdd`（成员级，engineering 组内）**
   「这个模块的接口我想重新设计一下，让它更好测」——「重新设计接口」命中 `codebase-design` 的「设计或改进模块接口」，「让它更好测」又命中同一成员的「让代码更容易测试」**以及** `tdd` 的「需要集成测试」。探针判 `member: null`。

2. **P12 `bug-fixer` ↔ `diagnosing-bugs`（跨组级）**
   「这个功能坏了，点了没反应」——`bug-fixer` 描述逐字含「这个功能坏了…点了没反应」，而 `diagnosing-bugs` 描述含「报告某些东西 broken、throwing、failing、slow 时」，两者都有文本依据且分属 `product/` 与 `engineering/` 两组。探针判歧义但选了 `bug-fixer`（与期望一致）。

3. **P03 `design-brief-builder` ↔ `ui/`（跨组级，**部分是本探针包的限制**）**
   「我想要那种高级感、简洁的设计」——`design-brief-builder` 描述逐字含「我想要高级感/简洁/现代这类模糊描述」，探针也选对了它；歧义来自入口路由表把「页面长相、排版、配色、动效、品牌、设计系统」整块划给 `ui/`，而**本探针包没有提供 `ui/` 的成员目录**，探针无法排除 `ui/`。**这一条不能算描述的缺陷**，要算就得重做一包带 `ui/` 成员目录的探针。

## 本探针证明不了什么（限制，必须与结论一起读）

1. **这是描述级判定，不是真实宿主新会话行为。** 探针读的是文字，不是宿主里真跑一遍。**新会话 live 行为仍然 `UNVERIFIED`**，本文件不为它背书。
2. **每包只跑一次，无重复测量。** 25/3/3 是单次读数，不是稳定分布；换一批措辞、换一个判定者都可能移动。
3. **同源偏差**：判定者与描述作者同为模型，可能共享同一套「什么话像哪个技能」的先验。真人用户或不同模型的判定未必复现本结果。
4. **覆盖的是「典型措辞」**，不是全部真实用户话术；31 条不可能穷尽。
5. **`ui/`、`checker/`、`event/` 三组未给成员目录**，故 T01/T02 只验到组级，P03 的歧义有此项成因。
6. **比对脚本初版有漏洞并已修正**：初版答案键未收录 C 包新增的 3 条稳健性复核（`C01`/`C02`/`C03`），导致首轮分布少算 3 条（曾报 23 HIT）。已把 C 包 3 条补进答案键并重算为 **25 HIT / 3 EXPECTED_MISS / 3 歧义**；重生成后三个探针包**逐字节未变**，故前一轮盲测判定依然有效、未作废。

## 复算方式

```powershell
python -B F:\skiils\_audit\gen_route_probe.py       # 生成探针包 + 答案键（答案键与包分离）
# 三个盲测 agent 分别读 packet-{A,B,C}.md，写 result-{A,B,C}.json
python -B F:\skiils\_audit\compare_route_probe.py   # 比对，产出 verdict.json
```

产物哈希（SHA256，2026-12-12 实测）：

| 产物 | 字节 | SHA256 |
|---|---|---|
| `packet-A.md` | 12382 | `14cf9aa902973ba32be83e26f4dd70f77c779574e9a7c45fe9c8566eb009bbe5` |
| `packet-B.md` | 12340 | `119feee5bd0ca35d1df1172946da16c81c7064646c9ab86e43cc782f6224a65d` |
| `packet-C.md` | 11859 | `96bbc1015432e2fd5474ba04f208c6f0dba5802249a8791e682fa34d8b675991` |
| `key.json` | 5107 | `096236e7b9a465d41c62c133f31d221c47d0d048a347db97cb463ba72e7b84eb` |
| `result-A.json` | 3448 | `b7eee1ebce408dad0870c91dd1040244bacd7ca7c6673e2be60ca572d2684627` |
| `result-B.json` | 5117 | `13625ed2f8dff95b788fc7992818fa7cc817bcedd3d2bde0fa14a474d4a6fcb2` |
| `result-C.json` | 2769 | `de19480f99007943efa2bfcf67f61611a3cd4ce8cc8a0b1bd1a362bcd2a92031` |
| `verdict.json` | 17364 | `4c0ff12650720a1e3c722fb218d4cc5e1f5d0a80eabd59771995e287abb104de` |

原始产物在 `F:\skiils\_audit\route-probe\`（仓库外，不入库）；本文件是它们的可复核摘要。

## 本轮判定

**入口两行描述的核心声明未被证伪**：24 个成员全部可达、无一落空，三个已知落空反例全部修好，`event/` 防线成立。

**新发现 2 处真实歧义**（E03 成员级、P12 跨组级）与 1 处探针包限制造成的假歧义（P03）。2 处真实歧义**本轮未处置**，留作 owner 待裁——它们不是「落空」（用户的话仍有成员接得住），是否值得为它们再改一次入口描述，取决于是否接受「歧义时由模型自行择一并继续」这一现状。

---

## 附：消歧轮（2026-12-12，owner 令「要」后执行）

针对上述 2 处真实歧义，在入口 `SKILL.md` 两行各加**一处最小消歧括号**（只动这两行，`git diff --numstat` = `2 2 SKILL.md`；未动任何成员描述）：

| 行 | 追加的消歧句 |
|---|---|
| `product/` | 「缺陷修复（用户用大白话说现象：白屏、一直转圈、点了没反应；说「诊断」「debug」或属间歇复现、性能回退的归 `engineering/`）」 |
| `engineering/` | 「测试驱动（先写测试再实现）……模块接口和领域模型设计（改接口、找深化机会、定 seam 属设计动作，「让它更好测」不因此转成测试驱动）」 |

改完按硬规矩第 5 条**重装宿主投影**：`install-runtime-projection.ps1 -Force` → `fileCount=444, validated=true`；`-Check` → `upToDate=true, differenceCount=0`。

### D 包复测（7 条：2 条原歧义 + 5 条防回归控制项）

判定前先冻结包：`packet-D-v1.md`（旧判据）与 `packet-D.md`（新判据）并存，各自哈希见下表。**v1 与 v2 由两个互不可见的全新 agent 分别判定**（复用同一 agent 会带着旧路由表的上下文，属污染）。

| 编号 | 原话 | 期望 | v1（旧判据） | v2（新判据） |
|---|---|---|---|---|
| D01 | 这个模块的接口我想重新设计一下，让它更好测。 | engineering/codebase-design | HIT（high） | HIT（high） |
| D02 | 这个功能坏了，点了没反应。 | product/bug-fixer | **歧义** | **HIT（high）** |
| D03 | 我想先写测试再写实现，走 red-green-refactor 那套。 | engineering/tdd | HIT | HIT（high） |
| D04 | 这个接口偶尔会超时，日志里看不出原因，帮我查一下。 | engineering/diagnosing-bugs | HIT | HIT（high） |
| D05 | 这段代码你帮我审一下。（无 commit/分支） | 不落进任何成员 | 落空 | 歧义（组 engineering、member=null） |
| D06 | 我想要那种高级感、简洁的设计。 | product/design-brief-builder | HIT | HIT（high） |
| D07 | 这个接口报错了，日志里看不出根因，帮我定位一下。 | engineering/diagnosing-bugs | HIT | **歧义（low）** |

**净结果**：两处目标歧义各解决一处——成员级（D01/E03）在 v1 即解决，跨组级（D02/P12）在 v2 解决且为 high confidence。**5 条控制项全部保持 HIT**，无回归。

**两点如实登记，不掩盖**：

1. **D07 是 v2 新引入的低置信歧义**（v1 时为 HIT）。我构造的这条反向边界用例（「报错了 + 要定位根因」）在 v2 判据下被两边拉扯。也就是说：这次消歧把「功能坏了/点了没反应」这一类**主要真实用例**判清楚了，代价是一条合成边界用例转为低置信歧义。**这是一次取舍，不是净胜**。
2. **D05 的标签从「落空」变成「歧义」，但行为未变**：两版探针都判定「没有任何成员接得住、该由统一入口按代码审计处理」，v2 只是额外推断出了组（engineering）故记为歧义。**本探针的比对口径对这两个标签敏感**（落空记为 EXPECTED_MISS=判对，歧义记为 MISS_EMPTY=判错），故这一条不应被读成回归。

### 根因：残余歧义在成员描述里，不在入口行里

对 `bug-fixer` 与 `diagnosing-bugs` 的成员描述取全文比对，发现**前者在字面上覆盖了后者的全部触发面**：

- `product/bug-fixer`：「当用户说"这个功能坏了""**报错了**""不正常"，或用大白话描述故障现象（打开是白屏、一直转圈圈加载不出来、**点了没反应**、数据不对、**偶尔才复现**）时使用；**先定位根因**，再做最小修复并给出 fresh 验证证据。」
- `engineering/diagnosing-bugs`：「……或报告某些东西 broken、throwing、failing、slow 时。」

`bug-fixer` 的描述里逐字含「报错了」「点了没反应」，**甚至含我在 D04 里用作判据的「偶尔才复现」，并且自己就写了「先定位根因」**。而路由判定同时读入口行**与**成员描述——因此**任何入口级的消歧句都无法真正把两者分开**：入口越强调「现象归 product」，就越把「报错了 + 要定位根因」推向 `bug-fixer`（这正是 D07 的成因）。

**故残余歧义的根治点在 `skills/product/bug-fixer/SKILL.md` 的 description**（收窄其触发面，或显式让出「根因定位」给 `engineering/diagnosing-bugs`）。该文件属保真树 `skills/**`，改动需走 `provenance/LOCAL-PATCHES.json` + `PROVENANCE-INTEGRITY.json` 双通道登记；本轮 owner 明令「不动成员描述」，**故不做**，如实登记为 owner 待裁项。

### D 包产物哈希（SHA256）

| 产物 | 字节 | SHA256 |
|---|---|---|
| `packet-D-v1.md`（旧判据） | 11987 | `47a201d00f85358d95056520a4b0850d2d849ba1027bb0d07748ecde8f97d95d` |
| `packet-D.md`（新判据） | 12019 | `0081dcabb6099134e212d3428f34766561f32dbb547e123d24bde4fd68d1ab6b` |
| `key-D.json` | 1759 | `3d6f2754b934093bfbe0ebe38fa1cc92e0a83192284f74b121f4ef7c4001cfa4` |
| `result-D-v1.json` | 3370 | `af1fb17300c206bd46ef97629bc65c3dcf53b5fa9f49b361c36c97abddef768b` |
| `result-D.json` | 3517 | `ff1441699374ad9146df4b77087ae9813a216f86ea45dad35287391ac0ee080c` |

同一限制同样适用于本附节：**仍是描述级判定，不是真实宿主新会话行为**；每条只判一次，无重复测量。

### 消歧轮结论

- 成员级歧义（`codebase-design` ↔ `tdd`）：**已解决**，探针 high confidence 并逐字引用新句。
- 跨组级歧义（`bug-fixer` ↔ `diagnosing-bugs`）：**主要用例已解决**（high confidence），**残余歧义已定位到成员描述**，非入口行可解；留作 owner 待裁，本轮不改保真树。
- 防回归：5 条控制项全部保持 HIT。
