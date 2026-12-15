---
name: current-execution-template
description: 当前执行状态模板。记录当前任务与检查点，供新会话恢复。
---

# Current Execution State

> 本文件是唯一的执行光标。恢复时按 `.vibe-docs.json` 或旧项目现行约定核对 `productSpec`、`devPlan`、`currentExecution` 和 `manualAcceptance`。

> 新项目默认路径为 `docs/plans/执行光标.md`。填充模板时将来源计划、验收记录和恢复入口替换为实际路径。

- **Status**: [STATUS]
- **Current Phase**: [CURRENT_PHASE]
- **Current Task ID**: [CURRENT_TASK_ID]
- **Current Task Title**: [CURRENT_TASK_TITLE]
- **Source Plan File**: [SOURCE_PLAN_FILE]
- **Last Checkpoint**: [LAST_CHECKPOINT]
- **规格依据**：[开发计划中本任务的验收项、规格修订和审查依据位置]
- **设计依据**：[如适用，引用计划与原型记录的 implementation_version、状态、批准依据及待复验项。与获批版不符时暂停受影响项并先核对换版范围]
- **实施授权与下一验收节点**：[开发计划中的确认依据与节点位置，已到达时写明待验路径或停止原因]
- **Resume Next Step**: [RESUME_NEXT_STEP]
- **Touched Files**: [TOUCHED_FILES]
- **测试判定**：[引用本验收项的测试等级、依据和前后证据。执行强度、审查方式另记]
- **TDD Stage**: [RED / GREEN / REFACTOR / BASELINE / DIRECTED-CHECK / CONTROLLED-VISUAL / EXCEPTION-APPROVED]
- **RED Evidence**: [test command + expected failure reason + actual failure summary]
- **GREEN Evidence**: [test command + passing result + related regression result]
- **TDD Exception Approval**: [不适用 / 用户明确批准依据 + 范围 + 替代验证 + 风险]
- **Controlled Visual Evidence**: [不适用 / 改前基线 + 改后同路径定向视觉证据 + 副作用检查 + 边界复核]
- **Manual Acceptance Status**: [不适用 / 待用户验收 / 用户已确认 / 需回归复验]
- **Manual Acceptance Record**: docs/项目治理/验收记录.md
- **Manual Acceptance Path**: [需要用户真实点击 / 操作 / 观察的路径；不适用则说明原因]
- **Regression Trigger**: [后续哪些变更会影响已人工验收范围]
- **Last Updated**: [LAST_UPDATED]

## Recovery Rule

- If Status = doing, treat this task as interrupted on the next session and reconcile it before starting new work.
- If Status = blocked, resolve the blocker before starting new work.
- 恢复时对照需求真源核对规格修订。受影响的过期结论转入修订任务，旧光标从任务备注恢复判定和证据。`BASELINE` 对照纯重构或既有行为的同组断言，`DIRECTED-CHECK` 核对无行为影响的文字回读与差异。两者不填虚构的 RED。
- 即使 Status = done 或 idle，也先核对开发计划、用户最新指令和验收记录。已到验收节点且未确认时保持暂停。仅在授权内、未到停止点且上一步应有的验证通过时续做。旧光标缺字段时从原约定恢复。
- Do not move from RED to production code until the test has failed for the expected missing-behavior reason. Do not enter REFACTOR until GREEN is fully passing. `CONTROLLED-VISUAL` is only valid for a visual-only T1 with no existing seam and complete before/after evidence.
- If Manual Acceptance Status = 待用户验收, do not claim manual acceptance passed until the user explicitly confirms real clicking / operation / observation.
- If Manual Acceptance Status = 需回归复验, inspect the Manual Acceptance Record and retest only the affected paths unless automation fully covers the risk.
