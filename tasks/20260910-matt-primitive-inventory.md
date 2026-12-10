# Task 20260910-matt-primitive-inventory

## 状态

superseded（2026-12-11 退役批补标；原状态 `dispatched`）

为什么不能记 `accepted`：本包从未收到 worker 回执——它声明的写入面 `evidence/20260910-matt-primitive-inventory.md` 实测不存在，按 `docs/AGENT-ORCHESTRATION.md`「不把 worker 自述当作完成证明」不能记 accepted。

取代者：它要产出的第一批 Matt 工程原语接入候选，已由 [`20260910-matt-blocked-followup.md`](20260910-matt-blocked-followup.md) 与 [`20260910-matt-primitive-adoption.md`](20260910-matt-primitive-adoption.md) 两批交付并标 accepted。

登记：`provenance/RETIREMENT-REGISTRY.json`（class G / taskTerminalAnnotations）。本文件不删——任务包是派发边界与「未收到回执」这一事实的唯一留痕，且 `tasks/` 存量文件数受 `scripts/verify.ps1` 步骤 6b 锚点约束。

## 唯一目标

从已接受的 Matt HEAD 快照中建立第一批工程原语接入候选：`tdd`、`diagnosing-bugs`、`codebase-design`、`domain-modeling`、`code-review`。只读分析每个技能的 frontmatter、引用路径、外部写入目标、许可证指针和与统一 owner 的冲突，写入证据，不复制技能正文。

## 不做事项

- 不修改 Matt 源目录或已提交快照。
- 不进入正式 `skills/` runtime。
- 不处理 4 个未提交文件。
- 不修改 route-catalog、target-truth 或 runtime projection。

## 允许写入

- `evidence/20260910-matt-primitive-inventory.md`
- 必要时更新 `provenance/SKILL-DECISIONS.md`，仅增加有证据的候选决策

## 基线

目标仓库 `c5c1e2c92e8adf3ed43a772e6ff99b90e1e229ef`；Matt snapshot revision `9fe7e7a3bb352851b986725bab1c7cfb17610a97`。

## 验收与停止条件

- 每个候选必须绑定 snapshot path、SHA、invocation、dependencies、write targets、license/provenance 和 evidence。
- 发现会写第二份 spec、route、truth 或 hook 的能力时标记 adapter-only 或 blocked。
- 没有 runtime smoke 不得声明接入完成。
