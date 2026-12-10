#!/usr/bin/env python3
"""Run the package gate or optional full live validation for one Sliver candidate."""

from __future__ import annotations

import argparse
import hashlib
import json
import os
import subprocess
import sys
import tempfile
from pathlib import Path
from typing import Any

sys.dont_write_bytecode = True
os.environ["PYTHONDONTWRITEBYTECODE"] = "1"

from live_evidence_isolation import validate_isolation_manifest
from release_live_contract import (
    blocking_live_gap_ids,
    render_target_verdicts,
    target_verdicts,
)
from runtime_identity import RuntimeIdentityError, source_revision
from validation_support import ContractError, load_json_object, require_string


ROOT = Path(__file__).resolve().parents[1]
TARGETS = ("codex", "claude-code", "gemini-cli")
# 本仓既有约定：exit 2 = UNVERIFIED（见本文件 266/326/364 行）。子门用 2 表示
# 「这条断言没被求值」，与 1「断言被求值且为假」是两件事，汇总时必须分开计数。
UNVERIFIED_EXIT_CODE = 2

# ── 递归再入守卫（re-entrancy guard）─────────────────────────────────────────
# 事实（本批实测，进程树留证）：evaluate_governance_meta_mutations.py:236 会再跑一次本总门
# （--contract-only），用来验证「协调后的治理变异是否仍被抓」。总门改成「跑满全部条目」
# 之后这个环才第一次真的闭上：顶层总门 → ENTRY[12] meta-mutations → 嵌套总门 → 又跑到
# ENTRY[12]。实测嵌套深度被被调脚本自己的 SLIVER_META_MUTATION_CHILD 挡在 1 层（不是无限
# 套娃；顶层一次运行实测 1229 秒、能终止），代价是第 12 条会串行拉起 6 个完整嵌套总门
# （每个都重建 3 个 runtime bundle），期间顶层一行进度都不打——外部只看到「挂住」。
# 本守卫把「已经在总门里」这件事挪到总门自己这一层：显式、逐条、可断言。被调脚本内部的
# 早退仍然保留，作为第二道（本守卫先命中时它根本不会被拉起）。
REENTRANCY_GUARD_ENV = "SLIVER_RELEASE_GATE_ACTIVE"
REENTRANCY_GUARD_VALUE = "active"
REENTRANT_ENTRY_SCRIPTS = ("scripts/evaluate_governance_meta_mutations.py",)


def fail(message: str, code: int = 1) -> int:
    print(f"FAIL: {message}")
    return code


def gate_environment() -> dict[str, str]:
    """Every gate we spawn runs with bytecode suppression plus the re-entrancy sentinel.

    哨兵必须由总门自己发给每一个子进程：嵌套总门是 evaluate_governance_meta_mutations.py
    用 os.environ.copy() 拉起来的，只有哨兵在环境里传下去，嵌套调用才认得出「已经在总门里」。
    顶层调用没有这个值（守卫未激活），故顶层行为不变。
    """

    env = os.environ.copy()
    env["PYTHONDONTWRITEBYTECODE"] = "1"
    env[REENTRANCY_GUARD_ENV] = REENTRANCY_GUARD_VALUE
    return env


def run(command: list[str]) -> bool:
    print("RUN:", " ".join(command))
    completed = subprocess.run(command, cwd=ROOT, check=False, env=gate_environment())
    return completed.returncode == 0


def run_gate(command: list[str]) -> int:
    """Run one gate and return its raw exit code (0 pass, 2 unverified, else fail).

    收集式总门需要区分三种结果，故不能像 run() 那样把非 0 一律压成 False——
    本条是「不要早退」改造的唯一支撑点。
    """

    print("RUN:", " ".join(command))
    return subprocess.run(command, cwd=ROOT, check=False, env=gate_environment()).returncode


def reentrancy_guard_engaged(environ: dict[str, str] | None = None) -> bool:
    """True only for the single agreed sentinel value.

    fail-closed 方向：激活守卫 = 少跑一条条目，所以「拿不准」一律当未激活、照跑。
    `1`／`true`／`TRUE`／`yes`／`enabled`／空串／带空白／大小写变体都不得被当成已激活
    （同先例：governance_baseline.py 的 baseline_object_state 只认一个取值，词表外一律不服役）。
    """

    source = os.environ if environ is None else environ
    return source.get(REENTRANCY_GUARD_ENV) == REENTRANCY_GUARD_VALUE


def reentrant_entry_script(command: list[str]) -> str | None:
    """Does this entry call back into this gate? Return its script name, else None."""

    joined = " ".join(command)
    for script in REENTRANT_ENTRY_SCRIPTS:
        if script in joined:
            return script.rsplit("/", 1)[-1]
    return None


def skipped_reentrancy_line(script: str) -> str:
    return f"SKIPPED (re-entrancy guard): {script} — nested gate invocation"


def print_skipped_entry(script: str, index: int) -> None:
    """Skipping must be visible: one line per entry, fixed enough to assert verbatim."""

    print(f"ENTRY [{index}] {skipped_reentrancy_line(script)}", flush=True)


def print_entry(label: str, code: int, index: int) -> None:
    """逐条打印结果，不缓冲到末尾。

    动机（本批实测）：收集式总门一旦在中间某条上挂住（例如 evaluate_governance_mutations.py:333
    的 `git fetch` 无超时），缓冲式汇总会把**已经跑完的那些条**一并吞掉，外部只看到「卡住了」，
    连「跑到第几条」都读不到。逐条输出让进度本身成为证据。
    """

    if code == 0:
        verdict = "PASS"
    elif code == UNVERIFIED_EXIT_CODE:
        verdict = "UNVERIFIED"
    else:
        verdict = f"FAIL(exit={code})"
    print(f"ENTRY [{index}] {verdict}: {label}", flush=True)


def report_gates(gates: list[tuple[str, int]], skipped: list[str] | None = None) -> None:
    """Print every gate's outcome, then a summary. 汇总只报事实，不改判定。"""

    failed = [label for label, code in gates if code not in (0, UNVERIFIED_EXIT_CODE)]
    unverified = [
        label for label, code in gates if code == UNVERIFIED_EXIT_CODE
    ]
    print("")
    print(f"ENTRIES: {len(gates)} checked")
    if skipped:
        # 跳过不是通过：单独一行、不进 verified 计数、也不改退出码（嵌套总门不是发布判定）。
        print(
            f"SKIPPED (re-entrancy guard) ({len(skipped)}): "
            + ", ".join(skipped)
        )
    if failed:
        print(f"FAILED ({len(failed)}): {', '.join(failed)}")
    if unverified:
        print(f"UNVERIFIED ({len(unverified)}): {', '.join(unverified)}")
    print(
        f"SUMMARY: {len(gates) - len(failed) - len(unverified)} verified, "
        f"{len(unverified)} unverified, {len(failed)} failed, "
        f"{len(gates)} total"
    )


def python_command(script: str, *args: str) -> list[str]:
    return [sys.executable, "-B", script, *args]


def source_snapshot() -> dict[str, tuple[str, str]]:
    """Hash the checkout outside .git without following symlinks."""

    snapshot: dict[str, tuple[str, str]] = {}
    for path in sorted(ROOT.rglob("*")):
        relative = path.relative_to(ROOT)
        if relative.parts and relative.parts[0] == ".git":
            continue
        if path.is_symlink():
            snapshot[relative.as_posix()] = ("symlink", os.readlink(path))
        elif path.is_file():
            digest = hashlib.sha256(path.read_bytes()).hexdigest()
            snapshot[relative.as_posix()] = ("file", digest)
        elif not path.is_dir():
            snapshot[relative.as_posix()] = ("special", str(path.lstat().st_mode))
    return snapshot


def candidate_identity(path: Path, *, label: str) -> dict[str, str]:
    data = load_json_object(path)
    identity: dict[str, str] = {}
    for field in ("skill_version", "runtime_target", "runtime_digest", "source_revision"):
        identity[field] = require_string(data.get(field), label=f"{label} {field}", minimum=3)
    return identity


def validate_live_headers(
    task_decision: Path,
    foundation: Path,
    ui: Path,
    studio: Path,
    *,
    expected_producer_run_id: str | None = None,
    expected_producer_repository: str | None = None,
    expected_producer_workflow_path: str | None = None,
) -> None:
    task_decision_identity = candidate_identity(
        task_decision,
        label="Task Decision results",
    )
    foundation_identity = candidate_identity(foundation, label="foundation results")
    ui_identity = candidate_identity(ui, label="UI results")
    studio_identity = candidate_identity(studio, label="Studio results")
    if not (
        task_decision_identity
        == foundation_identity
        == ui_identity
        == studio_identity
    ):
        raise ContractError(
            "Task Decision, foundation, UI, and Studio live evidence do not identify "
            "the same candidate"
        )
    manifests: list[dict[str, Any]] = []
    for label, path, identity in (
        ("Task Decision results", task_decision, task_decision_identity),
        ("foundation results", foundation, foundation_identity),
        ("UI results", ui, ui_identity),
        ("Studio results", studio, studio_identity),
    ):
        data = load_json_object(path)
        manifests.append(
            validate_isolation_manifest(
                data.get("runner_isolation"),
                source_revision=identity["source_revision"],
                runtime_target=identity["runtime_target"],
                runtime_digest=identity["runtime_digest"],
                expected_producer_run_id=expected_producer_run_id,
                expected_producer_repository=expected_producer_repository,
                expected_producer_workflow_path=expected_producer_workflow_path,
            )
        )
    if not all(manifest == manifests[0] for manifest in manifests[1:]):
        raise ContractError(
            "Task Decision, foundation, UI, and Studio evidence must share one "
            "identical runner_isolation manifest"
        )


def static_commands() -> list[list[str]]:
    commands = [
        python_command("scripts/validate_skill.py"),
        python_command(
            "scripts/governance_baseline.py",
            "--verify",
            "tests/governance/baseline-29695fe.json",
        ),
        python_command(
            "scripts/governance_baseline.py", "--verify",
            json.loads((ROOT / "tests/governance/capability-registry-v1.json").read_text())["baseline_manifest"],
        ),
        python_command("scripts/test_governance_baseline_contracts.py"),
        python_command("scripts/governance_semantic_projection.py"),
        python_command("scripts/test_governance_semantic_projection_contracts.py"),
        python_command("scripts/compare_capability_baseline.py"),
        python_command("scripts/test_capability_baseline_contracts.py"),
        python_command("scripts/test_runtime_bundle_safety.py"),
        python_command("scripts/evaluate_governance_mutations.py"),
        python_command("scripts/test_governance_mutation_contracts.py"),
        python_command("scripts/evaluate_governance_meta_mutations.py"),
        python_command("scripts/evaluate_routes.py"),
        python_command("scripts/evaluate_task_decision_contract.py"),
        python_command("scripts/evaluate_task_decision_live_behavior.py", "--contract-only"),
        python_command("scripts/evaluate_selector_pressure.py"),
        python_command("scripts/evaluate_execution_backbone.py"),
        python_command(
            "scripts/evaluate_execution_liveness_live_behavior.py", "--contract-only"
        ),
        python_command("scripts/test_runtime_governance_contracts.py"),
        python_command("scripts/evaluate_ui_design_lifecycle.py"),
        python_command("scripts/evaluate_ui_design_live_behavior.py", "--contract-only"),
        python_command("scripts/evaluate_foundation_live_behavior.py", "--contract-only"),
        python_command("scripts/evaluate_studio_live_behavior.py", "--contract-only"),
        python_command("scripts/test_validation_contracts.py"),
        python_command("scripts/test_stage_v2_contracts.py"),
        python_command("scripts/test_foundation_guardrail_contracts.py"),
        python_command("scripts/test_private_risk_scan_contracts.py"),
        python_command("scripts/test_task_decision_live_contracts.py"),
        python_command("scripts/test_ui_design_live_contracts.py"),
        python_command("scripts/test_studio_live_contracts.py"),
        python_command("scripts/test_session_continuity.py"),
        python_command("scripts/test_release_candidate_contracts.py"),
    ]
    for asset, mode in (
        ("assets/project-bootstrap", "bootstrap"),
        ("assets/project-adoption", "adoption"),
        ("assets/project-bootstrap", "constitution"),
        ("assets/project-adoption", "constitution"),
    ):
        commands.append(
            [
                sys.executable,
                "-B",
                "scripts/check_project_guardrails.py",
                asset,
                "--mode",
                mode,
                "--foundation-gate",
                "contract",
                "--allow-template",
                "--skip-private-scan",
            ]
        )
    return commands


def validate_runtime_bundles() -> list[tuple[str, int]]:
    """Build and validate every target bundle; return (label, exit code) for each.

    逐 target 收集而不是首败即返：早退时后面 2 个 target 一条都不跑，
    「3 个 target 都验过」这个事实就没有证据。
    """

    results: list[tuple[str, int]] = []
    with tempfile.TemporaryDirectory(prefix="sliver-release-") as raw:
        base = Path(raw)
        for target in TARGETS:
            bundle = base / target / "sliver-vibe-coding"
            built = run_gate(
                [
                    *python_command("scripts/build_runtime_bundle.py"),
                    "--target",
                    target,
                    "--output",
                    str(bundle),
                ]
            )
            if built != 0:
                results.append((f"build:{target}", built))
                continue
            results.append(
                (
                    f"bundle:{target}",
                    run_gate(
                        [
                            *python_command("scripts/validate_runtime_bundle.py"),
                            str(bundle),
                            "--target",
                            target,
                            "--source-root",
                            str(ROOT),
                            "--trusted-base-root",
                            str(ROOT),
                        ]
                    ),
                )
            )
    return results


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--foundation-results", type=Path)
    parser.add_argument("--ui-results", type=Path)
    parser.add_argument("--studio-results", type=Path)
    parser.add_argument("--task-decision-results", type=Path)
    parser.add_argument("--expected-producer-run-id")
    parser.add_argument("--expected-producer-repository")
    parser.add_argument("--expected-producer-workflow-path")
    parser.add_argument(
        "--contract-only",
        action="store_true",
        help="Run the required package-release gate without claiming fresh-session behavior",
    )
    args = parser.parse_args()
    if args.contract_only and (
        args.foundation_results
        or args.ui_results
        or args.studio_results
        or args.task_decision_results
        or args.expected_producer_run_id
        or args.expected_producer_repository
        or args.expected_producer_workflow_path
    ):
        return fail("--contract-only cannot be combined with live result files", code=2)
    if not args.contract_only and (
        args.foundation_results is None
        or args.ui_results is None
        or args.studio_results is None
        or args.task_decision_results is None
        or args.expected_producer_run_id is None
        or args.expected_producer_repository is None
        or args.expected_producer_workflow_path is None
    ):
        print(
            "UNVERIFIED: full live validation requires Task Decision, foundation, UI, and Studio "
            "fresh-session result packages plus exact producer run, repository, and workflow binding; "
            "use --contract-only for the package-release gate"
        )
        return 2

    guard_engaged = reentrancy_guard_engaged()
    if guard_engaged:
        print(
            f"RE-ENTRANCY GUARD: active ({REENTRANCY_GUARD_ENV}={REENTRANCY_GUARD_VALUE}); "
            "entries that call back into this gate are skipped, and every skip is reported "
            "on its own ENTRY line — never silently omitted",
            flush=True,
        )
    before = source_snapshot()
    gates: list[tuple[str, int]] = []
    skipped: list[str] = []
    streamed = 0
    for command in static_commands():
        streamed += 1
        reentrant = reentrant_entry_script(command) if guard_engaged else None
        if reentrant is not None:
            print_skipped_entry(reentrant, streamed)
            skipped.append(reentrant)
            continue
        code = run_gate(command)
        print_entry(" ".join(command), code, streamed)
        gates.append((" ".join(command), code))
    for label, code in validate_runtime_bundles():
        streamed += 1
        print_entry(label, code, streamed)
        gates.append((label, code))
    report_gates(gates, skipped)
    skip_note = ""
    if skipped:
        skip_note = (
            f"; {len(skipped)} re-entrant entr"
            + ("y" if len(skipped) == 1 else "ies")
            + " skipped by the re-entrancy guard (not evaluated, not a pass)"
        )
    after = source_snapshot()
    if after != before:
        changed = sorted(set(before) ^ set(after))
        changed.extend(
            path
            for path in sorted(set(before) & set(after))
            if before[path] != after[path]
        )
        return fail(
            "aggregate gate changed the source checkout: "
            + ", ".join(changed[:5])
        )
    failed = [label for label, code in gates if code not in (0, UNVERIFIED_EXIT_CODE)]
    unverified = [label for label, code in gates if code == UNVERIFIED_EXIT_CODE]
    if failed:
        # 跑满再判：先把每一条都跑完并汇总，最后才用汇总结果决定退出码。
        return fail(
            f"release prerequisite failed ({len(failed)} of {len(gates)} entries): "
            + ", ".join(failed[:8])
            + skip_note
        )
    if unverified:
        print(
            f"UNVERIFIED: {len(unverified)} of {len(gates)} package-release entries were "
            "not evaluated (their bound baseline Git object never existed in this "
            "repository and cannot be recovered by any permitted means); the rest "
            "passed. Not a pass: " + ", ".join(unverified[:8]) + skip_note
        )
        return 2

    if args.contract_only:
        print(
            "OK: package-release static contracts and all runtime bundles passed; "
            "fresh-session behavior remains UNVERIFIED" + skip_note
        )
        return 0

    try:
        assert (
            args.foundation_results is not None
            and args.ui_results is not None
            and args.studio_results is not None
            and args.task_decision_results is not None
        )
        validate_live_headers(
            args.task_decision_results,
            args.foundation_results,
            args.ui_results,
            args.studio_results,
            expected_producer_run_id=args.expected_producer_run_id,
            expected_producer_repository=args.expected_producer_repository,
            expected_producer_workflow_path=args.expected_producer_workflow_path,
        )
        observed_target = candidate_identity(
            args.task_decision_results,
            label="Task Decision results",
        )["runtime_target"]
        revision = source_revision(ROOT)
    except (ContractError, RuntimeIdentityError, OSError, json.JSONDecodeError) as exc:
        return fail(str(exc))
    if not revision.endswith(":clean"):
        return fail("release candidate source checkout must be clean")
    blocking_gaps = blocking_live_gap_ids()
    if blocking_gaps:
        print(
            "UNVERIFIED: trusted live evidence has not closed release-blocking gaps: "
            + ", ".join(blocking_gaps)
        )
        print(render_target_verdicts(target_verdicts(observed_target, blocking_gaps)))
        return 2
    if not run(
        [
            *python_command("scripts/evaluate_task_decision_live_behavior.py"),
            "--results",
            str(args.task_decision_results.resolve()),
        ]
    ):
        return fail("Task Decision fresh-session evidence failed")
    if not run(
        [
            *python_command("scripts/evaluate_foundation_live_behavior.py"),
            "--results",
            str(args.foundation_results.resolve()),
        ]
    ):
        return fail("foundation fresh-session evidence failed")
    if not run(
        [
            *python_command("scripts/evaluate_ui_design_live_behavior.py"),
            "--results",
            str(args.ui_results.resolve()),
        ]
    ):
        return fail("UI fresh-session evidence failed")
    if not run(
        [
            *python_command("scripts/evaluate_studio_live_behavior.py"),
            "--results",
            str(args.studio_results.resolve()),
        ]
    ):
        return fail("Studio fresh-session evidence failed")
    print(render_target_verdicts(target_verdicts(observed_target, ["trusted-policy-missing"])))
    print(
        "UNVERIFIED: target evidence packages are internally consistent, but no "
        "protected external producer policy and attestation trust root is configured"
    )
    return 2


if __name__ == "__main__":
    raise SystemExit(main())
