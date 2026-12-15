# Test Decision, Test Quality, And Runtime Boundary Verification

Use this file as the single owner for deciding whether a project change needs new test code, strict TDD, an existing executable gate, or another reproducible proof path, and as the single owner of Runtime Boundary Verification for changes that touch a real request or command entry. It is a mandatory internal gate for implementation work, not a user-facing route.

The operating rule is:

> Test classification is always mandatory. New test code is conditional. Once strict TDD applies, RED -> GREEN -> REFACTOR is mandatory. Fresh verification is always mandatory, including the real entry when it changes.

Use SDD (spec-driven development) before implementation. Link current approved intent and revision to the observable result, relevant failure/recovery cases, and proof. Reuse existing truth. One line suffices for a small change. Resolve material ambiguity first and recheck affected evidence when the spec changes. Test levels are independent of execution and review tiers.

## Handoff Across Entry Points

按验收项和规格修订复用项目已确认的严格要求，缺少约定时按下表判定。开发、修错、测试和恢复共用原任务中的等级、理由、改前与改后证据引用。旧记录缺项先查事实，过期或冲突时只重判受影响项。执行强度、审查方式与测试等级各自独立。产品技能中的 `visual-only T1` 指执行强度，符合下文全部视觉边界时测试等级为 `T0`。

- 纯错字且不影响承诺或行为时定向回读、核对差异。收费含义变化按业务规则核实并走严格测试。纯重构以同组断言改前改后全绿为证。
- 重复扣费先在可控的计费入口复现正确 RED，最小修复后复跑并核对订单、扣款和权益，受损旧单按 `effect-recovery-gates.md` 追踪。
- 设备现象仅可人工复现时，先留诊断路径和实测差异，拆出可自动验证的逻辑。缺少必需的自动化 RED 就停止生产代码修改，保留阻塞及下一步。真实设备复验另记。

## Test Gate Classification

Before changing production code, runtime configuration, schema, generated contracts, or other owner behavior, record:

- `level`: exactly one of `T0`, `T1`, `T2`, `T3`, or `T4`.
- `behavior_or_risk`: the observable behavior, contract, data effect, security boundary, or runtime property that may change.
- `affected_test_map`: for `T0` and a direct `T1`, one line naming the direct gate or `不适用`; expand nearby tests, fixtures, scripts, callers, consumers, and API/browser/database paths for `T2`, `D2`/`D3`, active protected-risk lanes, or cross-owner changes.
- `pre_change_evidence`: the failing test/check or reproducible baseline available before implementation.
- `post_change_gate`: the narrow gate first, then the related regression surface.
- `why_this_gate`: why this is the smallest valuable proof.

No Test Gate Classification, no owner-code change. For `D0`, `T0`, and a direct `T1` the whole record may be one internal line (`level` plus the gate used).

| Level | Use when | Required execution |
| --- | --- | --- |
| `T0` Non-behavior verification | Docs, comments, copy, formatting, static assets or a bounded pure appearance change | Do not create new automated test code. Use targeted read-back, diff, render/build, browser, screenshot, link or asset checks. See visual limits below. |
| `T1` Existing or characterization gate | Pure refactor or an exact existing failure outside mandatory `T2` risk lanes | For pure refactoring, run the same passing baseline before and after. For a behavior change or fix, an existing causally related gate (e.g. compiler) must fail then pass. Run and record the expected RED before production code, then GREEN, regression and any refactoring with rechecks. Do not create a redundant test for ceremony. |
| `T2` Strict TDD | Automatable new, changed or removed behavior and deterministic fixes, including ordinary `D1` without an exact failing check. Mandatory for automatable protected changes (`identity_permission`, `money_entitlement`, `persistent_data_schema`, `public_contract_compatibility`), new shared contracts and strict project policy | Follow `testing-execution-gates.md` at the real owner. Reuse an exact failing test where available. |
| `T3` Reproducible alternate gate | Only a genuinely non-automatable boundary such as live rendering, hardware behavior or external systems. “Hard to test” is insufficient. | Record why `T2` is not currently credible, expected versus actual results, a repeatable failing path before the change and its replay after. This evidence supplements all feasible owner tests. Apply the exception limits below. |
| `T4` Isolated exploration | The contract or feasibility is unknown and the work is an explicitly disposable, time-boxed spike | Keep it isolated. It cannot be called complete, merged as production behavior, released, or used as the regression gate. Retained runtime or owner behavior must be reclassified to `T1`-`T3`; only retained docs or static non-behavior artifacts may use `T0`. |

If classification is uncertain, inspect the owner before coding. Do not guess.

## Decision Boundaries

- **Ordinary `D1` behavior requires RED before production code.** A passing suite is not pre-change failure evidence. Extend it with the smallest behavior case. Without a suite, add the smallest runnable behavior test using existing tools or the standard library. Prefer the project's existing runner. New dependencies require prior user approval.
- A compiler, type checker, linter, build, or existing test may be the real RED when it directly and repeatedly detects the requested failure. Reuse that exact check under `T1` unless `T2` is mandatory. A green build alone cannot prove behavior.
- Removing a user action or API changes behavior. Test the intended outcome at the affected entry, including rejection where required. Retire obsolete fixtures and tests only after confirming the change in scope. Check surviving consumers.
- A pure refactor stays `T1` when behavior is preserved. Run the passing baseline before and after. Add a passing characterization test first for unprotected behavior, since characterization is a baseline, not a fabricated RED.
- Visual `T0` requires an authorized adjustment within one component or container, no usable automated visual check, and unchanged navigation, hierarchy, responsive structure, global tokens/theme, UI contracts and business behavior. Record these limits, a before baseline, same-path after evidence and side effects. Use strict TDD for an available visual check or automatable behavior such as new navigation. Reclassify when a limit is crossed.
- For product development, only prototypes, generated code or configuration qualify for a TDD exception. Obtain explicit user approval before implementation and record the alternative check and its result. `T3` alone never permits skipping required RED. If no valid gate exists, stop before production edits. Exceptions cannot waive protected requirements.
- Authentication, authorization, cross-user ownership, money, quota, destructive data writes, migrations, and public API contracts cannot use `T0`. Use `T2` whenever a deterministic owner-bound test is feasible. For any remaining live boundary require `T3` negative-path evidence and mark the missing automation risk.

For behavior changes the following are never valid exemptions: “the change is tiny”, “the user did not ask”, “we are in a hurry”, “there is no test framework”, “the test is inconvenient”, or “the code looks obvious”.

## Affected-Test Mapping

Inspect the local testing context instead of applying a generic recipe. Keep this to one direct-gate line for `T0` and straightforward `T1`; expand only for `T2`, `D2`/`D3`, an active protected-risk lane, or cross-owner impact:

1. Read the changed owner, its callers and consumers, nearby tests, test configuration, fixtures, package scripts, and current failure output.
2. Search for tests that import, call, exercise, or assert the touched owner or public contract.
3. Identify the narrowest affected tests first and the broader regression surface second. A full suite is not a substitute for knowing which test proves the requested behavior.
4. Reuse the project's established runner, file placement, fixture style, import pattern, database isolation, browser tooling, and generated-contract workflow.
5. If the repo already has coverage or test-impact tooling, use it. Do not add a graph database, coverage service, or new test framework for an ordinary change merely to automate impact analysis.

For large or high-risk changes, record the source -> owner -> caller/consumer -> affected test relationship explicitly.

## Runtime Boundary Verification

Independent of the `T0`-`T4` level and mandatory at every depth. Owner tests prove logic; they do not prove the entry is wired. Route registration, middleware order, auth attachment, request parsing, CORS, serialization, environment configuration, and database connectivity fail exactly where owner tests never look.

Trigger: the change adds, removes, or modifies an HTTP route or handler, middleware, authentication or authorization wiring, a CLI or job entry, a page or navigation entry, or configuration that changes how any of these are reached.

Before any completion claim:

1. Start the project's local runtime with its established command. This is `local_reversible` under `effect-recovery-gates.md` and needs no separate authorization.
2. Exercise the changed entry through its real path, not the owner function: one representative request, command, or page load, with status code and redacted response or rendered state recorded.
3. For each Security Impact Checklist item in `security.md` that the change touches, issue the matching negative request through the same entry and record status and redacted body: no or expired credential where login is required; a valid credential of another user, tenant, or role against a resource it must not touch; a tampered server-owned field (price, role, owner, status, entitlement, hidden id) or mass-assignment payload; malformed, oversized, or injection-shaped input. Skip only items whose boundary the change provably does not touch, and say which.
4. Confirm the negative responses come from the project's real enforcement point, and that neither responses nor logs echo secrets or sensitive data.

If the entry cannot be started or reached, record the exact blocker, mark the plane `未验证`, and report “入口已改，未实测”, never complete, working, safe, or ready. A green unit or contract suite does not upgrade this status.

Boundaries: a standalone `安全审计` keeps the read-only boundary owned by `security.md`; requests that would touch production, shared, paid, or external state stay `controlled` under `effect-recovery-gates.md`; the full `验收` negative-path list is owned by `routes-validation.md`, this section owns only the minimum set an implementation must run.

## Conditional Execution And Release Gates

Load `references/testing-execution-gates.md` for `T2`-`T4`, `D2`/`D3`, protected-boundary, external fresh-session, or release-scope work. It owns strict TDD execution, test quality, isolated live-evidence production, release regression selection, and completion evidence.
