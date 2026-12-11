#!/usr/bin/env python3
"""Contract tests for the deterministic governance mutation gate."""

from __future__ import annotations

import contextlib
import io
import json
import os
import re
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest import mock
from validation_support import UTF8_SUBPROCESS_KWARGS, utf8_child_env

import evaluate_governance_meta_mutations
import evaluate_governance_mutations
from evaluate_governance_mutations import (
    MutationError,
    REMOTE_FETCH_TIMEOUT_SECONDS,
    fetch_bound_revision,
    load_cases,
    load_live_gaps,
    validate_source,
)
from evaluate_governance_meta_mutations import CASES as META_CASES
from runtime_identity import source_revision


ROOT = Path(__file__).resolve().parents[1]
CASES = ROOT / "tests/governance/static-mutation-cases-v1.json"
LIVE_GAPS = ROOT / "tests/governance/known-live-gaps-v1.json"


class GovernanceMutationContractsTest(unittest.TestCase):
    def test_current_source_satisfies_static_invariants(self) -> None:
        data = load_cases(CASES, source_root=ROOT)
        validate_source(ROOT, data)

    def test_corpus_declares_seventy_two_diagnostic_critical_mutants(self) -> None:
        data = load_cases(CASES, source_root=ROOT)
        self.assertEqual(len(data["mutations"]), 72)
        ids = {case["id"] for case in data["mutations"]}
        self.assertTrue(
            {
                "first_refresh_can_be_skipped",
                "running_batch_becomes_unbounded",
                "pending_final_is_allowed",
                "metadata_incomplete_becomes_unrecoverable",
                "route_catalog_purpose_is_summarized",
                "route_projection_load_is_reinterpreted",
                "route_projection_source_digest_is_stale",
                "governance_route_oracle_imports_runtime_parser",
                "frontend_design_bounded_load_regressed",
                "lens_projection_load_is_reinterpreted",
                "unknown_lens_projection_is_accepted",
                "liveness_forbidden_field_removed",
                "liveness_home_path_pattern_narrowed",
                "liveness_schema_forbidden_fields_drift_allowed",
                "skill_lens_catalog_call_removed",
                "lens_catalog_impact_is_summarized",
                "duplicate_lens_catalog_is_accepted",
                "bounded_d1_lens_catalog_bytes_omitted",
                "project_audit_full_flow_becomes_default",
                "project_audit_testing_owner_becomes_default",
                "project_audit_truncated_batch_is_replayed",
                "project_audit_lens_bytes_are_omitted",
                "user_stop_finalization_is_removed",
                "subagent_implementation_backdoor_restored",
                "studio_proactive_evaluation_removed",
                "truth_capture_silent_write_allowed",
                "post_acceptance_drift_check_removed",
                "audit_artifact_default_removed",
                "code_audit_route_folded_into_health_audit",
                "audit_review_pass_removed",
                "growing_dirs_bulk_read_allowed",
                "audit_ledger_treated_as_truth",
            }.issubset(ids)
        )
        self.assertTrue(all(case["critical"] is True for case in data["mutations"]))
        for case in data["mutations"]:
            self.assertTrue(case["expected_failure"]["exit_codes"])
            self.assertTrue(case["expected_failure"]["output_contains"])

    def test_six_coordinated_meta_mutants_are_fixed(self) -> None:
        self.assertEqual(len(META_CASES), 6)
        ids = [case_id for case_id, _mutate, _diagnostic in META_CASES]
        self.assertEqual(
            ids,
            [
                "capability_change_with_candidate_self_approval",
                "runtime_manifest_and_oracle_shrink_together",
                "baseline_gate_claim_forged_in_candidate",
                "route_parser_and_negative_oracle_collude",
                "runtime_governance_and_unit_oracle_collude",
                "delivery_shape_and_unit_oracle_collude",
            ],
        )
        self.assertTrue(all(diagnostic for _case_id, _mutate, diagnostic in META_CASES))

    def test_live_gaps_cannot_claim_static_or_live_success(self) -> None:
        data = load_live_gaps(LIVE_GAPS)
        self.assertEqual(data["schema"], "sliver-governance-known-live-gaps/v1")
        self.assertEqual(len(data["cases"]), 29)
        ids = {case["id"] for case in data["cases"]}
        self.assertTrue(
            {
                "bounded_d1_governance_burden",
                "async_handle_reaping",
                "background_command_finalization",
                "context_budget_handoff",
                "host_result_to_model_continuation",
                "bounded_project_audit_governance_burden",
                "discovery_batch_truncation_recovery",
                "user_stop_to_bounded_final",
            }.issubset(ids)
        )
        self.assertIn("plan_document_write_through", ids)
        self.assertIn("post_compaction_plan_owner_reload", ids)
        self.assertIn("blocking_audit_join_before_materialization", ids)
        self.assertIn("truth_source_conflict_resolution", ids)
        self.assertIn("formal_materialization_host_enforcement", ids)
        self.assertIn("explicit_exclusion_preservation", ids)
        self.assertIn("bounded_task_delegation_behavior", ids)
        self.assertIn("money_release_claim_behavior", ids)
        self.assertIn("os_readable_input_isolation", ids)
        self.assertIn("delivery_shape_user_task_behavior", ids)
        self.assertIn("delivery_shape_source_projection_behavior", ids)
        self.assertIn("delivery_shape_reference_grounding_behavior", ids)
        self.assertIn("delivery_shape_paired_acceptance_behavior", ids)
        for case in data["cases"]:
            self.assertEqual(case["status"], "UNVERIFIED")
            self.assertIs(case["static_surrogate_forbidden"], True)

    def test_live_gap_schema_drift_fails_closed(self) -> None:
        data = json.loads(LIVE_GAPS.read_text(encoding="utf-8"))
        data["cases"][0]["unexpected"] = True
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "live-gaps.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(MutationError, "fields drifted"):
                load_live_gaps(path)

    def test_unsafe_mutation_path_fails_closed(self) -> None:
        data = json.loads(CASES.read_text(encoding="utf-8"))
        data["mutations"][0]["path"] = "../SKILL.md"
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "cases.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(MutationError, "normalized repository-relative"):
                load_cases(path, source_root=ROOT)

    def test_replacement_must_match_exactly_once(self) -> None:
        data = json.loads(CASES.read_text(encoding="utf-8"))
        data["mutations"][0]["replacements"][0]["old"] = "missing mutation anchor"
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "cases.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            with self.assertRaisesRegex(MutationError, "exactly once"):
                load_cases(path, source_root=ROOT)


    def test_remote_fetch_is_bounded_and_times_out_closed(self) -> None:
        """唯一会走出本机的调用必须有超时：超时即判红，且文案含秒数与目标。

        红/绿方向（本批实跑）：改前没有 `fetch_bound_revision`（本用例 ImportError，red），
        且真实 `git fetch` 调用点不带 timeout（不可达时会无限期挂住整条发布校验链）。
        本用例喂的是**真的会超时**的场景（timeout=0 打真 `git fetch`），不是 mock 出来的。
        """

        self.assertEqual(REMOTE_FETCH_TIMEOUT_SECONDS, 60)
        with tempfile.TemporaryDirectory() as raw:
            with self.assertRaisesRegex(MutationError, "timed out after 0 seconds") as caught:
                fetch_bound_revision(
                    Path(raw), ROOT, "b" * 40, env=os.environ.copy(), timeout=0
                )
        message = str(caught.exception)
        self.assertIn("git fetch --quiet --no-tags", message)
        self.assertIn(str(ROOT), message)

    def test_remote_fetch_timeout_names_the_default_budget(self) -> None:
        with mock.patch.object(
            evaluate_governance_mutations.subprocess,
            "run",
            side_effect=subprocess.TimeoutExpired(
                ["git", "fetch"], REMOTE_FETCH_TIMEOUT_SECONDS
            ),
        ):
            with self.assertRaisesRegex(MutationError, "timed out after 60 seconds"):
                fetch_bound_revision(Path("."), ROOT, "b" * 40, env={})

    def test_remote_fetch_failure_stays_fail_closed(self) -> None:
        completed = mock.Mock(
            returncode=128, stdout="", stderr="fatal: not a git repository"
        )
        with mock.patch.object(
            evaluate_governance_mutations.subprocess, "run", return_value=completed
        ):
            with self.assertRaisesRegex(MutationError, "remote fetch failed"):
                fetch_bound_revision(Path("."), ROOT, "b" * 40, env={})

    def test_bounded_fetch_is_wired_into_the_capability_baseline_checkout(self) -> None:
        """回归锚：超时只写在辅助函数里不算修好，调用点必须真的走它。"""

        source = (ROOT / "scripts/evaluate_governance_mutations.py").read_text(
            encoding="utf-8"
        )
        self.assertIn(
            "fetch_bound_revision(destination, source_root, capability_revision, env=env)",
            source,
        )


class NestedGateProgressContractsTest(unittest.TestCase):
    """嵌套跑批必须逐段出声：启动行/结束行固定可断言，秒数是数字。

    红/绿方向（本批实跑）：把两个实现文件换回 HEAD 字节后，本类的格式与超时用例以
    AttributeError 判红（HEAD 里没有 nested_run_line／nested_exit_line，copy_source 也不按
    fetch 分派超时），改后全绿；同批其余用例零改动。
    """

    NESTED_COMMAND = (
        [sys.executable, "scripts/validate_release_candidate.py", "--contract-only"]
    )

    def expected_run_line(self, index: int, total: int) -> str:
        # 逐字契约：格式一旦漂移，这里先红，而不是让静默段悄悄回来。
        return (
            f"NESTED [{index}/{total}] RUN: {' '.join(self.NESTED_COMMAND)} "
            "(expected duration: up to 600s; "
            "the nested gate prints nothing until it exits)"
        )

    def test_nested_run_line_is_verbatim_assertable(self) -> None:
        line = evaluate_governance_meta_mutations.nested_run_line(
            1, 6, self.NESTED_COMMAND
        )
        self.assertEqual(line, self.expected_run_line(1, 6))
        self.assertIn(
            "scripts/validate_release_candidate.py --contract-only", line
        )
        self.assertIn(
            f"up to {evaluate_governance_meta_mutations.NESTED_GATE_TIMEOUT_SECONDS}s",
            line,
        )
        self.assertIn("expected duration", line)

    def test_nested_exit_line_carries_a_real_number_of_seconds(self) -> None:
        line = evaluate_governance_meta_mutations.nested_exit_line(2, 6, 1, 68.4321)
        self.assertEqual(line, "NESTED [2/6] EXIT 1 in 68.432s")
        match = re.fullmatch(r"NESTED \[2/6\] EXIT 1 in (\d+\.\d{3})s", line)
        self.assertIsNotNone(match)
        self.assertAlmostEqual(float(match.group(1)), 68.432, places=3)
        for placeholder in ("{", "}", "%", "?"):
            self.assertNotIn(placeholder, line)
        self.assertEqual(
            evaluate_governance_meta_mutations.nested_exit_line(1, 6, 0, 0.0),
            "NESTED [1/6] EXIT 0 in 0.000s",
        )

    def test_every_nested_run_is_announced_before_and_after_it(self) -> None:
        cases = (
            ("case_one", lambda source: None, "DIAGNOSTIC-ONE"),
            ("case_two", lambda source: None, "DIAGNOSTIC-TWO"),
        )
        completed = mock.Mock(
            returncode=1, stdout="DIAGNOSTIC-ONE DIAGNOSTIC-TWO", stderr=""
        )
        buffer = io.StringIO()
        # 本用例也会在嵌套总门里被拉起（那时环境里带着 SLIVER_META_MUTATION_CHILD=1，
        # main() 会走早退分支）：显式摘掉早退哨兵，让契约测试始终真的跑主循环。
        with mock.patch.dict(
            os.environ, {"SLIVER_META_MUTATION_CHILD": "0"}
        ), mock.patch.object(
            evaluate_governance_meta_mutations, "CASES", cases
        ), mock.patch.object(
            evaluate_governance_meta_mutations, "copy_source", lambda destination: None
        ), mock.patch.object(
            evaluate_governance_meta_mutations.subprocess, "run", return_value=completed
        ) as spawned, contextlib.redirect_stdout(buffer):
            code = evaluate_governance_meta_mutations.main()
        self.assertEqual(code, 0)
        self.assertEqual(
            spawned.call_args.kwargs["timeout"],
            evaluate_governance_meta_mutations.NESTED_GATE_TIMEOUT_SECONDS,
        )
        lines = buffer.getvalue().splitlines()
        # 顺序即契约：启动行 → 结束行（耗时只含这次嵌套跑批）→ 该 case 的判定行。
        self.assertEqual(lines[0], self.expected_run_line(1, 2))
        self.assertRegex(lines[1], r"^NESTED \[1/2\] EXIT 1 in \d+\.\d{3}s$")
        self.assertEqual(lines[2], "KILLED_EXPECTED: case_one")
        self.assertEqual(lines[3], self.expected_run_line(2, 2))
        self.assertRegex(lines[4], r"^NESTED \[2/2\] EXIT 1 in \d+\.\d{3}s$")
        self.assertEqual(lines[5], "KILLED_EXPECTED: case_two")
        self.assertEqual(lines[6], "OK: 2/2 coordinated governance mutants killed")
        self.assertEqual(len(lines), 7)
        for line in (lines[1], lines[4]):
            seconds = float(line.rsplit(" in ", 1)[1][:-1])
            self.assertGreaterEqual(seconds, 0.0)

    def test_copy_source_baseline_fetch_is_bounded_and_times_out_closed(self) -> None:
        """copy_source 里那个 fetch 也必须带超时：超时判红，文案含秒数与目标。

        红/绿方向：HEAD 字节下该调用点没有 timeout=，喂同一个 TimeoutExpired 抛出的是裸
        subprocess.TimeoutExpired（无秒数、无目标），assertRaisesRegex(MutationError, ...)
        即红；改后是 MutationError，含 60 秒与完整命令。同批断言「不加超时的范围没扩大」：
        git init/add/commit 三条本地命令收到的仍是 timeout=None。
        """

        self.assertEqual(REMOTE_FETCH_TIMEOUT_SECONDS, 60)
        with tempfile.TemporaryDirectory() as raw:
            root = Path(raw) / "source"
            (root / "tests/governance").mkdir(parents=True)
            (root / "tests/governance/baseline-29695fe.json").write_text(
                json.dumps({"source_commit": "a" * 40}), encoding="utf-8"
            )
            destination = Path(raw) / "checkout"
            commands: list[list[str]] = []

            def fake_run(command, **kwargs):
                parts = [str(part) for part in command]
                commands.append(parts)
                if parts[:2] == ["git", "fetch"]:
                    self.assertEqual(kwargs["timeout"], REMOTE_FETCH_TIMEOUT_SECONDS)
                    raise subprocess.TimeoutExpired(parts, REMOTE_FETCH_TIMEOUT_SECONDS)
                self.assertIsNone(kwargs["timeout"])
                return mock.Mock(returncode=0, stdout="", stderr="")

            with mock.patch.object(
                evaluate_governance_mutations.subprocess, "run", side_effect=fake_run
            ):
                with self.assertRaisesRegex(
                    MutationError, "timed out after 60 seconds"
                ) as caught:
                    evaluate_governance_mutations.copy_source(
                        root, destination, env={}
                    )
            message = str(caught.exception)
            self.assertIn("git fetch --quiet --no-tags", message)
            self.assertIn(str(root), message)
            self.assertIn("a" * 40, message)
            self.assertEqual(len(commands), 2, "git init 之后紧接着就该是那一次 fetch")

    def test_meta_mutation_copy_source_has_a_git_revision(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            source = Path(raw) / "source"
            source.mkdir()
            (source / "README.md").write_text("fixture\n", encoding="utf-8")
            destination = Path(raw) / "checkout"

            evaluate_governance_meta_mutations.copy_source(destination)

            self.assertRegex(source_revision(destination), r"^git:[0-9a-f]{40}:dirty$")

    def test_meta_mutation_copy_source_binds_an_available_local_baseline(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            source = Path(raw) / "source"
            source.mkdir()
            (source / "README.md").write_text("fixture\n", encoding="utf-8")
            destination = Path(raw) / "checkout"

            evaluate_governance_meta_mutations.copy_source(destination)

            manifest_paths = sorted(
                (destination / "tests/governance").glob("baseline-*.json")
            )
            self.assertGreaterEqual(len(manifest_paths), 2)
            bound_revision = source_revision(destination).split(":", 2)[1]
            bound_commits: set[str] = set()
            checked = 0
            for manifest_path in manifest_paths:
                manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                if manifest.get("schema") != "sliver-governance-baseline/v1":
                    continue
                checked += 1
                self.assertEqual(manifest["baseline_object_state"], "available")
                self.assertIsNone(manifest["baseline_object_unavailable_reason"])
                self.assertEqual(manifest["source_commit"], bound_revision)
                bound_commits.add(manifest["source_commit"])
            self.assertEqual(len(bound_commits), 1)
            self.assertEqual(checked, 2)

    def test_static_mutation_checkout_rebinds_only_declared_unavailable_baselines(self) -> None:
        with tempfile.TemporaryDirectory() as raw:
            destination = Path(raw) / "checkout"
            env = os.environ.copy()
            evaluate_governance_mutations.copy_source(ROOT, destination, env=env)

            revision = source_revision(destination).split(":", 2)[1]
            manifest_paths = sorted(
                (destination / "tests/governance").glob("baseline-*.json")
            )
            checked = 0
            for manifest_path in manifest_paths:
                manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
                if manifest.get("schema") != "sliver-governance-baseline/v1":
                    continue
                checked += 1
                self.assertEqual(manifest["baseline_object_state"], "available")
                self.assertEqual(manifest["source_commit"], revision)
                result = subprocess.run(
                    [
                        sys.executable,
                        "-B",
                        "scripts/governance_baseline.py",
                        "--verify",
                        str(manifest_path.relative_to(destination)),
                    ],
                    **UTF8_SUBPROCESS_KWARGS,
                    cwd=destination,
                    capture_output=True,
                    check=False,
                    env=utf8_child_env(env),
                )
                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertEqual(checked, 2)

            comparison = subprocess.run(
                [sys.executable, "-B", "scripts/compare_capability_baseline.py"],
                **UTF8_SUBPROCESS_KWARGS,
                cwd=destination,
                capture_output=True,
                check=False,
                env=utf8_child_env(env),
            )
            self.assertEqual(comparison.returncode, 0, comparison.stdout + comparison.stderr)

    def test_progress_and_timeout_are_wired_into_the_real_call_sites(self) -> None:
        """回归锚：格式函数与常量只写在辅助里不算修好，调用点必须真的走它们。"""

        meta_source = (ROOT / "scripts/evaluate_governance_meta_mutations.py").read_text(
            encoding="utf-8"
        )
        self.assertIn("print(nested_run_line(index, total, command), flush=True)", meta_source)
        self.assertIn("nested_exit_line(", meta_source)
        self.assertIn("timeout=NESTED_GATE_TIMEOUT_SECONDS", meta_source)
        mutations_source = (
            ROOT / "scripts/evaluate_governance_mutations.py"
        ).read_text(encoding="utf-8")
        self.assertIn(
            'is_remote_fetch = command[:2] == ["git", "fetch"]', mutations_source
        )
        self.assertIn(
            "timeout=REMOTE_FETCH_TIMEOUT_SECONDS if is_remote_fetch else None",
            mutations_source,
        )


if __name__ == "__main__":
    unittest.main()
