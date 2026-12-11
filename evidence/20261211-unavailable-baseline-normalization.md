# 基线不可得状态统一

## 改动

- `governance_semantic_projection.py` 与 `compare_capability_baseline.py` 复用 `governance_baseline.py` 的声明检查和 Git 对象实查。
- 缺失对象且 manifest 明确声明不可得时，脚本输出 `UNVERIFIED` 并以 exit 2 结束。缺少声明仍失败；对象存在但声明不可得也失败。
- 两组合同测试新增覆盖缺少声明与伪声明场景。

## 实跑（2026-12-11，本机逐条实跑，`python -B`）

- `python -B scripts/test_governance_semantic_projection_contracts.py`：19 tests，exit 0。
- `python -B scripts/test_capability_baseline_contracts.py`：9 tests，exit 0。
- `python -B scripts/test_governance_baseline_contracts.py`：8 tests，exit 0。
- `python -B scripts/test_governance_mutation_contracts.py`：19 tests，exit 0。
- `python -B scripts/evaluate_governance_mutations.py`：`OK: 72/72 static governance mutants killed with expected diagnostics`，exit 0。
- 两个比较入口均输出 `UNVERIFIED: baseline object unavailable and declared unavailable`，exit 2。

## 静态变异夹具隔离修复（2026-12-11 第二批，补丁 id `sliver-static-mutation-isolation-repair`）

- 静态变异夹具不再复制原仓库 `.git`，隔离副本建立自己的临时 Git 仓库；多个变异复用一个干净基线副本。
- Windows 子进程继承必要环境变量；Studio 合同测试使用 `sys.executable`。
- baseline 合同同时支持两种形态：baseline 对象真实存在 / 对象真实缺失且 manifest 明确 `unavailable-declared`。缺失对象只能 `UNVERIFIED`，不得偷算 `PASS`；对象存在却声明不可得则失败。

## 保真树（最终读数）

- `governance/sliver-core` 文件数 **220**，树摘要 **`sha256:3324b2cadc4cacca5a6ee4fa6b9931a0d99e1eefc326549b911abc95b9419b76`**（本仓门禁自身算法 `Get-SnapshotFileRecords` + `Get-SnapshotTreeHash`，sha256-lines-v1，与 Python 复算两条路径同值）。
- `__pycache__` 残留：0。
- 11 个 sliver-core 改动文件的 `originalSha256`（HEAD blob 实算）/ `patchedSha256`（工作树实算）/ `linesChanged`（`git diff --no-index --numstat` 加删之和）登记在 `provenance/LOCAL-PATCHES.json` 补丁 `sliver-static-mutation-isolation-repair`；`provenance/PROVENANCE-INTEGRITY.json` 的 `snapshots[sliver-core].treeHash` 与 `locallyPatchedPaths` 同步更新，annotations 按既有通道追加 2026-12-11 新记录（不改旧记录）。

## 宿主投影与门禁（2026-12-11 最终读数）

- `pwsh -NoProfile -File scripts\install-runtime-projection.ps1 -Check`：`upToDate=true`，installedFiles=443、freshFiles=443、differenceCount=0，exit 0。
- `pwsh -NoProfile -File scripts\verify.ps1`：`verify: 35/35 steps passed`、`all gates passed`，exit 0（文档数字检查 claims=82、records=82、runtime=49、bundle=442、installed=444）。
- `git diff --check`：exit 0。
- `git ls-files --eol -- provenance/LOCAL-PATCHES.json provenance/PROVENANCE-INTEGRITY.json`：均为 `i/lf w/lf`。

## 发布候选总门最终读数（2026-12-11，整条重跑）

`cd governance\sliver-core; python -B -u scripts/validate_release_candidate.py --contract-only`

**SUMMARY: 31 verified / 7 unverified / 1 failed / 39 total，exit 1。**

- ENTRY [2] [3] `governance_baseline.py --verify`：UNVERIFIED（历史 baseline Git 对象 `29695fe0…`/`fff62091…` 不存在且 manifest 声明 `unavailable-declared`）。
- ENTRY [5] `governance_semantic_projection.py`：UNVERIFIED（同因）。
- ENTRY [7] `compare_capability_baseline.py`：UNVERIFIED（同因）。
- ENTRY [37] [38] [39] bundle:codex / claude-code / gemini-cli：UNVERIFIED（trusted runtime baseline 同一对象不可得）。
- ENTRY [9] `test_runtime_bundle_safety.py`：PASS，`Ran 21 tests OK (skipped=2)`，其中 1 条为 `PLATFORM SKIP: platform lacks mkfifo`（Windows 无 mkfifo，fifo 用例未在本机验证，不声称跨平台完整）。**该 skip 是 Windows 专有**：CI 的 Linux 跑批为 `Ran 21 tests` + `OK`、无 skipped，fifo 用例在 Linux 上真实执行并通过（见下节）。
- ENTRY [12] `evaluate_governance_meta_mutations.py`：**本机 FAIL（唯一一条）**，但该 FAIL **不是跨平台失败、也不是断言失败**。根因：第二个嵌套总门撞上脚本自身的 600 秒硬超时（`NESTED_GATE_TIMEOUT_SECONDS=600`）被 `subprocess.TimeoutExpired` 截断。独立探针对同一用例（`runtime_manifest_and_oracle_shrink_together`）完整跑通实测：该嵌套总门真实耗时 **1207.9s**、退出码 1、期望诊断 `test_independent_oracle_rejects_manifest_omission` 确实出现——即断言未失败、变异未存活，是**本机 Windows 耗时超出 600s 预算**。六个 meta-mutation 用例本机独立实测全部 `KILLED_EXPECTED`（473.3s / 1207.9s / 464.1s / 476.3s / 483.5s / 483.0s），仅 CASE 1 超预算。**同一门在 CI（Linux）为 PASS**：6 个嵌套总门分别 133.113s / 280.605s / 132.809s / 132.520s / 132.588s / 132.605s，最长也不到预算一半。故「600s 预算不足」只在 Windows 成立，不可外推为跨平台缺陷。本轮按「不改测试口径、不调预算换绿」原则保留本机 FAIL 如实上报，未调整超时预算。

## 当前明确未验证项（UNVERIFIED，如实保留）

1. 两个历史 baseline Git 对象缺失导致的 4 条发布门（ENTRY 2/3/5/7）+ 3 条 runtime bundle 门（ENTRY 37/38/39）——对象随源项目删除不可得，manifest 已声明 `unavailable-declared`，永远不可复核。
2. `test_runtime_bundle_safety.py` 的 fifo 用例——仅在 **Windows 本机**为 `PLATFORM SKIP: platform lacks mkfifo`，本机未验证。该缺口已由 CI 的 Linux 跑批补上（`Ran 21 tests` + `OK`，无 skipped），但**本机 Windows 侧仍未验证**，不据此声称「跨平台完整」。
3. 新会话 live 行为探针（需真实宿主新会话才能证明，未做）：无 Git fixed point 的代码审查新会话行为、CI 密钥人工配置 wizard 新会话行为、grilling 逐项追问新会话行为等——本轮没有为它们伪造测试，也不声称通过。
4. `provenance/RETIREMENT-REGISTRY.json` 常驻门禁消费方 / owner 最终归属——登记自身声明 `knownGap`，OWNER-LEDGER 保持 13 个 owner 不动，该项留作 owner 待裁，不声称闭环。
5. 许可证适用范围——`sources/vibe-coding-skills/skills/ui-styling/SKILL.md` frontmatter 写 MIT，同目录 `LICENSE.txt` 是 Apache-2.0 全文（SHA256 `58D1E17F…8BD`，第 190 行 `Copyright [yyyy] [name of copyright owner]` 未填）；远程历史核查 ui-styling/LICENSE.txt 与 Anthropic canvas-design/LICENSE.txt 均为 Apache 2.0。存在许可证元数据与目录许可证正文范围冲突 / 混合来源线索，目前无法可靠界定具体适用范围，**未擅自统一修改许可证**（AGENTS.md 亦明令不得把第三方许可证归并为统一根许可证）。

## 工作树改动总账（git diff --numstat，未提交）

```
2	2	SKILL.md
1	1	docs/HANDOFF-NEXT.md
1	1	governance/sliver-core/references/engineering-execution.md
20	2	governance/sliver-core/scripts/compare_capability_baseline.py
93	3	governance/sliver-core/scripts/evaluate_governance_meta_mutations.py
145	90	governance/sliver-core/scripts/evaluate_governance_mutations.py
17	2	governance/sliver-core/scripts/governance_semantic_projection.py
57	27	governance/sliver-core/scripts/test_capability_baseline_contracts.py
93	34	governance/sliver-core/scripts/test_governance_baseline_contracts.py
86	0	governance/sliver-core/scripts/test_governance_mutation_contracts.py
44	4	governance/sliver-core/scripts/test_governance_semantic_projection_contracts.py
2	1	governance/sliver-core/scripts/test_studio_live_contracts.py
12	7	governance/sliver-core/scripts/test_validation_contracts.py
12	12	provenance/CANONICAL-CATALOG.json
188	19	provenance/LOCAL-PATCHES.json
97	55	provenance/PROVENANCE-INTEGRITY.json
29	0	scripts/validate-retired-references.ps1
6	6	skills/checker/audit/SKILL.md
7	7	skills/checker/critique/SKILL.md
3	3	skills/product/design-brief-builder/SKILL.md
3	3	skills/product/design-maker/SKILL.md
1	1	skills/product/dev-planner/SKILL.md
2	2	skills/product/dev-planner/references/workflow-generation.md
1	1	skills/product/release-builder/SKILL.md
2	2	skills/ui/brand/SKILL.md
3	3	skills/ui/brand/references/update.md
2	2	skills/ui/impeccable/reference/craft.md
2	2	skills/ui/impeccable/scripts/cleanup-deprecated.mjs
```

未跟踪新文件：`evidence/20261211-unavailable-baseline-normalization.md`（本文件）。未提交、未 push、未 reset、未改 `sources/**`。

## 跨平台 CI 实测（2026-12-11，提交 c818d8e 推送后）

同一提交 `c818d8e` 推送后，两条工作流在 GitHub Actions 上的实测结果。这一节存在的理由：本机（Windows）读数**不能外推**为跨平台结论，上面若干条判断只有在 CI 的 Linux 读数到手后才站得住。

| 工作流 | 结论 | 耗时 |
|---|---|---|
| `release-gate`（快档静态门禁，`scripts/verify.ps1` 单入口） | **success** | 1m33s |
| `control-plane-gate`（控制面发布候选总门，contract-only） | **failure（exit 2）** | 20m52s |

**control-plane-gate 的 SUMMARY：32 verified / 7 unverified / 0 failed / 39 total，exit 2。**

这里的 exit 2 是该门自身的**设计语义**，门原文为：

```
UNVERIFIED: 7 of 39 package-release entries were not evaluated (their bound
baseline Git object never existed in this repository and cannot be recovered
by any permitted means); the rest passed. Not a pass: ...
```

即「有 7 条未被求值，其余通过」——不是断言失败。工作流第 72 行用 `set -o pipefail` 直传退出码，所以 job 标红；该工作流文件头部本就写明「它会是红的，而且那是对的」。

**与同一工作流上一次运行（commit `9a94e15`）的对照**：

| 指标 | 上次（9a94e15） | 本次（c818d8e） | 变化 |
|---|---|---|---|
| verified | 26 | **32** | +6 |
| unverified | 5 | **7** | +2 |
| failed | **8** | **0** | −8 |
| total | 39 | 39 | — |

FAIL 由 8 条降到 0 条；新增的 2 条 UNVERIFIED 正是本轮把「同一物理原因被报成两种口径」修正后的结果（`governance_semantic_projection.py` 与 `compare_capability_baseline.py` 由 FAIL 改为如实 UNVERIFIED）。**本轮没有引入新红。**

**跨平台耗时差异（同一门、同一用例）**：

| 嵌套总门 | 本机 Windows | CI Linux |
|---|---|---|
| NESTED [1/6] | 479.844s / 473.3s | 133.113s |
| NESTED [2/6] | 1207.9s（超 600s 预算） | 280.605s |
| NESTED [3/6] | 464.1s | 132.809s |
| NESTED [4/6] | 476.3s | 132.520s |
| NESTED [5/6] | 483.5s | 132.588s |
| NESTED [6/6] | 483.0s | 132.605s |
| ENTRY [12] 判定 | FAIL（超时截断） | **PASS** |

结论：600s 超时预算**在 Windows 上不足、在 Linux 上充裕**（Linux 最长 280.605s，不到预算一半）。这是本机独有的性能差异，不构成跨平台缺陷；本轮不为此调整任何预算或测试口径。

**CI 上 ENTRY[9] 的 mkfifo 状态**：`Ran 21 tests in 2.369s` + `OK`，**无 skipped**——与本机 Windows 的 `OK (skipped=2)` 不同，fifo 用例在 Linux 上真实执行并通过。

**由此更新的一条判断**：本轮早先「超时预算小于实测耗时」的表述仅对 Windows 本机成立，已在上文与本节一并更正，不外推为跨平台结论。
