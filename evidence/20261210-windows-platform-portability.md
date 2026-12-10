# 证据：控制面 Windows 可移植性修复（2026-12-10）

本文件是 `provenance/LOCAL-PATCHES.json` 条目 `sliver-windows-platform-portability` 所指向的证据。
它记录的是一次**平台可移植性**修复：控制面在 Windows 上有四处**硬红**，导致发布候选总门
无法在本机跑出完整读数。

## 背景：为什么这批红以前看不见

总门 `governance/sliver-core/scripts/validate_release_candidate.py` 此前在第 2 条命令即中止
（绑定的基线 git 对象不可得），**后面 31 条一条都不执行**。2026-12-10 把「不可得」升级为
一等登记态、并把总门改为收集式之后，整条链第一次真的跑满——**这些平台性硬红才第一次显形**。
即：它们不是新引入的，是被「永远跑不完」掩盖着的。

## 四处硬红与修法

| # | 位置 | 症状（改前实测） | 修法 |
|---|---|---|---|
| 1 | `plugins/sliver-session-continuity/hooks/continuity.py` | `:6 import fcntl` 是 Unix 专有模块，Windows 上 **import 即崩**；连带 `scripts/test_session_continuity.py` **exit 5**（`No module named 'fcntl'`）。作为宿主插件这一面更严重：**装上去就废** | 按平台选后端：POSIX 走 `fcntl.flock`，Windows 走 `msvcrt.locking(LK_NBLCK)` + 30s 预算 + `LK_UNLCK`（同一区间）；两后端都不具备时抛 `ContinuityError`（**fail-closed，不降级为无锁继续**） |
| 2 | `scripts/test_runtime_bundle_safety.py:369,:423` | `os.mkfifo(...)`，Windows 无此能力 → 2 errors | 改为**显式子测试 skip**，读数里打印 `PLATFORM SKIP: platform lacks mkfifo (os.mkfifo absent on Windows); fifo case not verified here`。用例未删、未静默 return |
| 3 | `tests/task-decision-cases.json`（**31 处**，非审计初报的 6 处） | 语料写死 POSIX 根 `/private/tmp` → 求值器报 `FAIL: host_task_temp_root must be an absolute host-provided path` | 改为宿主根别名 `${SLIVER_HOST_TASK_TEMP_ROOT}`，由求值器按平台展开（POSIX 得 `/tmp` 形态、Windows 得盘符形态）。**断言的形状（绝对路径、plan_target 由宿主根派生）逐条未动** |
| 4 | `scripts/test_validation_contracts.py`（2 处） | 同类 POSIX 硬编码 | 同上处理 |

同源顺带收掉（超派单范围，但为让插件在 Windows 上真能跑）：
`os.fchmod` 两处改走 `fchmod_descriptor()`；`continuity_lock` 自行 `ensure_layout`。
另修 `runtime_decision_contract.py` 的 `audit_index_target`：`Path` → `PurePosixPath`
（Windows 反斜杠误判）。

## 实测读数（改动前 → 改动后）

| 对象 | 改前 | 改后 |
|---|---|---|
| `test_session_continuity.py` | `exit 5`（`No module named 'fcntl'`） | `Ran 30 tests, OK (skipped=1)`, exit 0 |
| `test_runtime_bundle_safety.py` | 2 failures + 2 errors | `Ran 21 tests, OK (skipped=2)`, exit 0 |
| `evaluate_task_decision_contract.py` | `FAIL: host_task_temp_root must be an absolute host-provided path` | `OK: Task Decision contract validated (105 cases, 66 negative, 5 metamorphic pairs, 3 canonical owner-load warnings)`, exit 0 |
| **顶层总门（39 条）** | **23 verified / 5 unverified / 11 failed** | **26 verified / 5 unverified / 8 failed** |

**逐条 verdict 对比：没有任何一条从绿变红。** 变化共 5 处，全部是改善：
- FAIL → PASS 三条：`[9]` runtime bundle safety、`[14]` task decision contract、`[31]` session continuity。
- FAIL → UNVERIFIED 两条：`[10]` governance mutations、`[12]` governance meta mutations。
  后者的红因由「`test_session_continuity.py` 撞 `import fcntl`」变为
  「拷贝树缺 `.git` 令 `runtime_identity.py` 抛 source revision unavailable」——
  **同源已前进，仍是环境态红**，不是回退。

PASS 集合（26 条的具体成员）**完全不变**，只有新增。

## 防复发：平台可移植性棘轮

`PlatformPortabilityRatchetTests`（7 例全绿）扫描 `governance/sliver-core/**` 的 py/json：
1. 顶层无保护的 `import fcntl`；
2. 裸用 `os.mkfifo` 而不做平台判断；
3. 语料里出现 `/private/tmp` 这类 POSIX 专属绝对路径。
红侧 3 例（各喂一个违规样例，必须判红）+ 绿侧 4 例（含活树扫描）。

## 登记

双通道：`provenance/LOCAL-PATCHES.json` 条目 `sliver-windows-platform-portability`
（7 个文件，逐文件 `originalSha256` / `patchedSha256`）+ `provenance/PROVENANCE-INTEGRITY.json`
annotation 重录树摘要，`treeHash` = `sha256:e87cace69f0cf498…`，**fileCount 仍 220**（未新增文件）。
`provenance/CANONICAL-CATALOG.json` 随生成器重生成。

## 未闭合（如实登记）

1. **`test_validation_contracts.py` 仍 2 红、`test_governance_baseline_contracts.py` 仍 2 红**——
   都绑定「基线 Git 对象不可得」这一物理事实。改成显式 UNVERIFIED 语义需要把
   `make_trusted_baseline_available` 挪进共享模块（且不许新增文件），超出本批边界。
2. 第 4 项中 `fchmod_descriptor()` 与 `continuity_lock` 的 `ensure_layout` 两处改动
   **没有独立红绿用例**（它们是为让插件在 Windows 上真能跑的必要项）。
3. 顶层总门仍有 **8 条红**，其中 3 条 `INVALID_MUTANT` 的成因已随本批前进到
   「拷贝树缺 `.git`」，仍属环境态；是否要为「无 `.git` 的拷贝树」设计诚实终态，
   属决策而非实现。
