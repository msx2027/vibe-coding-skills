# 基线对象不可得：一等登记态（方案 D）

- 日期：2026-12-10
- 范围：`governance/sliver-core/**` 的控制面自证链；不改任何断言、不放宽任何预算
- owner 决策：**都修**（方案 D）——不制造假绿、不删断言、不上调预算，让「基线不可得」成为
  一等、可见的登记态，并让总门跑满再汇总
- 相关登记：`provenance/LOCAL-PATCHES.json`（`snapshot: "sliver-core"`，id
  `sliver-baseline-object-unavailable-declared`）、`provenance/PROVENANCE-INTEGRITY.json`
  （annotation：树摘要 `eb5b88fa…` → `217d4bf6…`，fileCount 220 不变）

## 1. 结论先说

两个基线 Git 对象在本仓库历史里**从未存在**，因此不是「被删了、找回来即可」，而是
**不可得（unavailable）**：任何候选包、任何复跑都取不到它们。既如此，正确的工程处置
不是把断言删掉或跳过，而是：

1. 让 manifest **显式声明**该事实（`baseline_object_state="unavailable-declared"` + 理由）；
2. 让读到该事实的门把结果记成 **UNVERIFIED（exit 2）**，而不是 OK、也不是 FAIL；
3. 让上游总门 **区分「未验证」与「通过」**，并把 32 条全部跑完后汇总；
4. 把「因而哪些断言没被求值」写进本文件，供人复核。

**这四个动作一个都没有放松标准**：`exit 2 ≠ exit 0`，`UNVERIFIED ≠ PASS`，
未求值的断言绝不写成通过。

## 2. 机器可核事实（可直接复跑）

控制面根目录记为 `$SC = governance/sliver-core`。

### 2-1 两个对象都取不到（不是删除，是never-existed）

```
$ git -C $SC cat-file -t 29695fe099c6b38c9b5c470abbb2e065fc1ff936
fatal: git cat-file: could not get object info
（exit 128）

$ git -C $SC cat-file -t fff62091f1ac19239af42739d18bc77276426c0a
fatal: git cat-file: could not get object info
（exit 128）

$ git -C $SC ls-tree -r --name-only 29695fe099c6b38c9b5c470abbb2e065fc1ff936
fatal: not a tree object
（exit 128）

$ git -C $SC cat-file -e 29695fe099c6b38c9b5c470abbb2e065fc1ff936^{commit}
（exit 128）
```

`git cat-file -t` 对**被删除**的对象同样返回 128，因此这一条本身不足以区分「删了」与
「从未存在」。区分依据是下面两条一起看：

- 两个 SHA 在全仓 176 个 `.py` 的引用点里只出现在 `baseline-*.json` 与消费它们的校验器里，
  没有任何一处给出「该对象曾在本仓库某次提交里」的线索；
- 源项目本体已于 **2026-09-11** 完成快照与全量校验后删除，归档 zip 亦由 owner 于
  **2026-09-12** 裁决删除（`provenance/SOURCE-INVENTORY.json` 的 `deletedAt` /
  `zipDisposition`）。基线对象的唯一可能来源就是那三个源项目的 git 仓库，它们已不在。

### 2-2 登记在册、但机器此前不读

```
$ grep -rn "PROVENANCE-INTEGRITY\|SOURCE-INVENTORY" $SC --include=*.py | wc -l
0
```

即：「源项目已删除、归档已删除」这条事实此前只写在 `provenance/` 的人读文件里，
**控制面的任何检查都不消费它**——所以基线不可得时，门只会报一句 `FAIL`，既没有
「这是环境事实」的语义，也没有「后面 31 条还没跑」的语义。

### 2-3 改前的实跑（基线）

```
$ cd $SC && PYTHONUTF8=1 python -B scripts/validate_release_candidate.py --contract-only
RUN: … python -B scripts/validate_skill.py
OK: skill structure validated
RUN: … python -B scripts/governance_baseline.py --verify tests/governance/baseline-29695fe.json
FAIL: baseline Git tree is unavailable: 29695fe099c6b38c9b5c470abbb2e065fc1ff936
FAIL: release prerequisite failed: … governance_baseline.py --verify tests/governance/baseline-29695fe.json
（exit 1）
```

**第 2 条即中止，后面 31 条一条未执行。**这就是本批要修的核心缺陷：不是「有一条红」，
而是「32 条里 31 条的结论是空白，却被当成整门失败一笔带过」。

## 3. 改了什么

| 文件（`$SC/` 下） | 改动 | 加/删 |
| --- | --- | --- |
| `scripts/governance_baseline.py` | 新增 `BASELINE_STATE_DECLARED_UNAVAILABLE`；`load_baseline` 放行并校验两个新字段；新增 `git_object_present` / `assertion_unavailable` 两道 fail-closed 闸；`verify_baseline` 改返回 `bool`；`main` 在 UNVERIFIED 时 exit 2 | +84 / −2 |
| `scripts/runtime_required_assets.py` | 拆分 `load_baseline_manifest`（返回 `(revision, declared)`）；不可得时抛固定可断言串 `UNAVAILABLE_MARKER` | +31 / −4 |
| `scripts/validate_runtime_bundle.py` | 捕获 `UNAVAILABLE_MARKER` 开头者 → `exit 2`（UNVERIFIED），其余仍 `fail()` → exit 1 | +8 / −1 |
| `scripts/validate_release_candidate.py` | 新增 `run_gate` / `print_entry` / `report_gates`；`validate_runtime_bundles` 改为逐 target 收集；`main` 改为跑满 32 条再汇总（三分类） | +111 / −22 |
| `scripts/test_runtime_bundle_safety.py` | 补传漏掉的 `--trusted-base-root`（独立缺陷） | +5 / −0 |
| `scripts/test_governance_baseline_contracts.py` | 新增两条 fail-closed 负例（见 §5） | +55 / −0 |
| `tests/governance/baseline-29695fe.json` | 加 `baseline_object_state` + `baseline_object_unavailable_reason`（历史字段逐字未动） | +2 / −0 |
| `tests/governance/baseline-1.0.0.json` | 同上 | +2 / −0 |

**明确没做**：未恢复任何 Git 对象；未改 `baseline-*.json` 的历史内容（逐字节留档即证据）；
未删/跳过/白名单化任何断言；未上调任何预算；未改 `evaluate_governance_mutations.py` 的远端
fetch、未改 `test_session_continuity.py` 的 `fcntl`（属另案与平台项）；未碰 `verify.ps1`、
`README.md`、`docs/HANDOFF-NEXT.md`、`skills/**`。

## 4. 「不可得」这条通道自身是 fail-closed 的

`unavailable-declared` 一旦只是「manifest 里写个词就能换 UNVERIFIED」，它自己就成了
放水入口。因此该通道设了四道闸，全部当场实测：

| 闸 | 触发条件 | 实测结果 |
| --- | --- | --- |
| 词表 | `baseline_object_state` 只接受 `available` / `unavailable-declared` | `unavailable_declared`（下划线）、`deleted`、`missing`、`Unavailable-Declared` 全部判红：`baseline_object_state must be …` |
| 理由实质 | declared 时 `baseline_object_unavailable_reason` 必须是 ≥20 字符的字符串 | 缺失/空串判红 |
| 反向约束 | `available` 时不得同时带 unavailable 理由 | 判红 |
| **诚实性（关键）** | 声明不可得 **但对象其实取得到** | 判红：`manifest declares baseline_object_state=unavailable-declared but the bound Git object is present: …` |

第四道闸是这条通道的安全边界：它保证**「声明」不能把一条本可求值的断言变成免检**——
对象在，声明就是假的，直接硬红。反之对象真不可得时，门给出 UNVERIFIED 而非 OK。

`test_governance_baseline_contracts.py` 的
`test_declared_unavailable_cannot_escape_verification_of_an_available_object` 与
`test_unknown_baseline_object_state_is_rejected_not_treated_as_available` 就是钉这两条的负例。

## 5. 「哪些断言因此不可验证」——逐条清点

不可得的绑定对象被下列检查读取，**它们全部记为未求值（UNVERIFIED），没有一条记为通过**：

| 被跳过的断言 | 消费方 | 若基线可得，它本会证明什么 |
| --- | --- | --- |
| `contract_inputs` 逐文件 sha256 | `governance_baseline.py:437-443` | 契约输入集逐文件与基线逐字节一致 |
| `contract_input_digest` 聚合摘要 | `governance_baseline.py:444-450` | 输入集整体未被增删改 |
| 精确输入集（`supplied_paths == expected_paths`） | `governance_baseline.py:435-436` | manifest 未漏记/多记契约输入 |
| `fixture_file_count` / `fixture_tree_digest` | `governance_baseline.py:452-463` | fixture 树未被裁剪或改写 |
| `runtime_manifest_sha256` | `governance_baseline.py:464-466` | 运行时 manifest 与基线一致 |
| 三 target 的 `runtime_digests` / `runtime_file_counts` | `governance_baseline.py:467-475` | 运行时文件集与内容未被替换 |
| `contract_gate` 与绑定对象一致 | `governance_baseline.py:434` | 契约门自述未漂移 |
| 语义投影基线（routes-index 等） | `governance_semantic_projection.py:184` | 可执行治理语义未被退役/改写 |
| 能力基线（`route-eval-cases` 等） | `compare_capability_baseline.py:214` | 能力矩阵未丢 id、未改判 |
| 不可变 required asset 集 | `runtime_required_assets.py:57-81` | 候选包未删除基线资产 |

**注意最后一条的语义边界**：基线不可得时它报的是
`UNVERIFIED: trusted runtime baseline object unavailable: …; … no candidate bundle is at
fault …`，**不是** `runtime baseline asset removed without trusted external approval`。
两者必须分开：前者是环境/登记事实（任何候选包都取不到），后者才是候选包缺陷。
改动前这条会把不可得误报成后者，等于给候选包扣一顶它没犯的帽子。

## 6. 为什么这不算放水

1. **退出码三分类，且 0 与 2 严格互斥**：`0`=全部求值且通过；`2`=有断言未求值；
   `1`=有断言求值为假。本仓既有约定即 exit 2 = UNVERIFIED（`validate_release_candidate.py`
   的 `UNVERIFIED_EXIT_CODE = 2` 常量与 `return 2` 各站点：改前 266/326/364，本批改动后
   332/374/415/453）。UNVERIFIED 不会被任何调用方读成通过。
2. **没有一条断言被删、被跳过、被白名单化**：改动只是让「读不到绑定对象」这件事
   被记成「未求值」，而不是记成「通过」。断言本身逐字保留在代码里，对象一旦可得即照跑。
3. **未求值的清单是显式打印的**，不是静默跳过：`checks skipped: contract_inputs/fixture/runtime
   digests`（governance_baseline）、`checks skipped: immutable required asset set`
   （runtime_required_assets）。「检查不了」必须可见。
4. **总门跑满再汇总**：改前第 2 条即中止、31 条空白；改后逐条打印
   `ENTRY [n] PASS|UNVERIFIED|FAIL(exit=…)` 并在末尾给
   `SUMMARY: x verified, y unverified, z failed, N total`。**空白被消除了**——
   这正是本批的主要收益，而不是「变绿」。
5. **该通道自身 fail-closed**（§4）：声明不可得而对象存在 = 判红，所以它不能被用来免检。

净效果：红的地方仍然红，只是**红的理由从一句「FAIL」变成了可区分的三态 + 逐条清单**。

## 7. 红数账（改前 → 改后，逐套件实跑）

| 套件 | 改前 | 改后 | 说明 |
| --- | --- | --- | --- |
| `test_governance_baseline_contracts.py` | 5 测 3 红 / exit 1 | 7 测 2 红 / exit 1 | 见下方逐条对照 |
| `test_runtime_bundle_safety.py` | 2 红 2 错 / exit 1 | 2 红 2 错 / exit 1 | 2 错 = `os.mkfifo`（Windows 无此 API，平台项）；2 红之一由「基线不可得」改为「UNVERIFIED 文案」，见下 |
| `test_governance_semantic_projection_contracts.py` | 17 测 1 错 | 17 测 1 错 | 同一因：`29695fe0…:references/routes-index.md` 不可得 |
| `test_capability_baseline_contracts.py` | 7 测 1 错 | 7 测 1 错 | 同一因：`fff62091…:tests/route-eval-cases.json` 不可得 |
| `test_validation_contracts.py` | 110 测 2 红 | 110 测 2 红 | 同一因：可信运行时基线对象不可得 |

### 7-1 `test_governance_baseline_contracts.py` 逐条对照（负例是否被削弱）

| 用例 | 改前 | 改后 | 判定 |
| --- | --- | --- | --- |
| `test_candidate_cannot_claim_an_unbound_historical_contract_run` | 绿 | 绿 | 未削弱（谎报契约跑过仍判红） |
| `test_manifest_binds_the_clean_baseline_and_unverified_live_state` | 绿 | 绿 | 未削弱（字段仍逐条断言） |
| `test_checked_in_manifest_matches_the_git_object` | 红：`1 != 0 : FAIL: baseline Git tree is unavailable: 29695fe0…` | 红：`2 != 0 : UNVERIFIED: baseline object unavailable (29695fe0…)…` | **冻结红**，理由文案按方案变化 |
| `test_tampered_manifest_digest_fails_closed` | 红：`'digest' not found in 'fail: baseline git tree is unavailable…'`（未跑到摘要比较就挂了） | **绿**（摘要比较现在真的跑到了，篡改被摘要判据抓住） | **不是削弱**：该负例从「因早退而假红」变成「真的在验篡改」。改前它红是因为读不到对象，不是因为抓住了篡改 |
| `test_manifest_rejects_an_unexpected_contract_input` | 红：`'exact contract input set' not found in 'fail: baseline git tree is unavailable…'` | 红：`'exact contract input set' not found in 'unverified: baseline object unavailable…'` | **冻结红**，理由文案变化 |
| `test_declared_unavailable_cannot_escape_verification_of_an_available_object` | —（新增） | 绿 | 新增负例，钉住「声明不可得 + 对象存在 = 判红」 |
| `test_unknown_baseline_object_state_is_rejected_not_treated_as_available` | —（新增） | 绿 | 新增负例，钉住词表外取值不被当成「没声明」 |

红数 **3 → 2**，如实留报：原因是新增了一条负例且它按设计是绿的，同时
`test_tampered_manifest_digest_fails_closed` 由「早退造成的假红」转为真绿。
**没有任何一条既有负例被删、被跳过、被放宽断言强度**；两条原始冻结红仍在红，
且其中一条（篡改摘要）现在覆盖的是它本来要覆盖的东西。

### 7-2 `test_runtime_bundle_safety.py` 的 2 红为何仍在

- `test_builder_rejects_non_regular_entries_in_allowlisted_tree`：错在 `os.mkfifo`
  （Windows 无此 API）——平台项，另案，本批不动。
- `test_validator_rejects_non_regular_bundle_entries`：同上。
- `test_independent_oracle_rejects_manifest_omission`：断言候选包缺资产时必须报
  `runtime baseline asset removed without trusted external approval`。基线不可得时
  该断言**无法求值**，现在得到的是 UNVERIFIED 文案 → 仍红。
- `test_runtime_guardrail_runs_from_project_cwd_without_mutating_bundle`：断言
  `validated.returncode == 0`。在校验器的可信基线根**正确**指向本仓时，基线对象依然
  取不到（§2-1），故返回 2 而非 0 → 仍红。

后两条**没有为了变绿而放宽断言**：`assertEqual(returncode, 0)` 与
`assertIn("…asset removed…")` 逐字保留。放宽它们才是放水，因此选择让它们红着并在此留账。

`--trusted-base-root` 的漏传是**独立真缺陷**，已修（`test_runtime_bundle_safety.py`
的 `test_runtime_guardrail_runs_from_project_cwd_without_mutating_bundle`）。
修后该用例的失败理由从「可信基线根退回源副本、判据失去分辨力」变为「对象确实不可得」，
这是**判据质量的提升**，不是红数的减少。

## 8. 双通道登记（保真树改动）

`governance/sliver-core/**` 是保真树（`provenance/PROVENANCE-INTEGRITY.json` 登记
fileCount 220）。本批 8 个文件的改动走**两条既有通道**，未自创通道：

1. `provenance/LOCAL-PATCHES.json`：新增 `snapshot: "sliver-core"` 条目
   `sliver-baseline-object-unavailable-declared`，逐文件登记
   `originalSha256` / `patchedSha256` / `linesChanged` / reason / evidence；
   `originalSha256` 一律等于改前实算（即相邻上游状态），可逐字节反查 `git show HEAD:<path>`。
2. `provenance/PROVENANCE-INTEGRITY.json`：追加 annotation，并重录
   `snapshots[sliver-core].treeHash` 为 `217d4bf6…`，`fileCount` 仍为 **220**（未增删文件）。

`record-provenance-integrity.ps1` 按设计 **fail-closed 无法重跑**（第 72-75 行：来源目录
不可用即 `exit 2` 拒绝写基线），而三个源目录已于 2026-09-11 删除——这一点 2026-09-12 起的
annotation 已多次留账。故沿用同一 annotation 修订通道，并与 `LOCAL-PATCHES.json` 及
实际文件 sha256 三方对账。

## 9. 复跑命令

```powershell
$SC = 'governance/sliver-core'
# ① 单条 UNVERIFIED（exit 2）
python -B $SC/scripts/governance_baseline.py --verify $SC/tests/governance/baseline-29695fe.json
# ② 不可得文案含 UNVERIFIED（不是「资产被删」）
python -B $SC/scripts/test_runtime_bundle_safety.py
# ③ 冻结红仍在
python -B $SC/scripts/test_governance_baseline_contracts.py
# ④ 总门跑满并汇总（三分类）
cd $SC; python -B scripts/validate_release_candidate.py --contract-only
# ⑤ 保真树自证（fileCount 220 / treeHash 实算）
. scripts/provenance-integrity.ps1
$r = @(Get-SnapshotFileRecords -Root 'governance/sliver-core')
$r.Count; Get-SnapshotTreeHash -Records $r
```

跑 python 一律带 `-B`；收工前须确认
`Get-ChildItem governance\sliver-core -Recurse -Force -Directory -Filter __pycache__` 为空
（保真树里出现字节码缓存会让树摘要漂移、门禁判红，上一批已出过此事故）。
