#!/usr/bin/env python3
"""Contract tests for the immutable governance baseline manifest."""

from __future__ import annotations

import json
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from validation_support import (
    UTF8_SUBPROCESS_KWARGS,
    utf8_child_env,
)


ROOT = Path(__file__).resolve().parents[1]
SCRIPT = ROOT / "scripts/governance_baseline.py"
MANIFEST = ROOT / "tests/governance/baseline-29695fe.json"
BASELINE_COMMIT = "29695fe099c6b38c9b5c470abbb2e065fc1ff936"


class GovernanceBaselineContractsTest(unittest.TestCase):
    def run_verify(self, manifest: Path) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [sys.executable, "-B", str(SCRIPT), "--verify", str(manifest)],
            **UTF8_SUBPROCESS_KWARGS,
            env=utf8_child_env(),
            cwd=ROOT,
            capture_output=True,
            check=False,
        )

    def test_checked_in_manifest_matches_the_git_object(self) -> None:
        result = self.run_verify(MANIFEST)
        self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertIn("OK: governance baseline verified", result.stdout)

    def test_manifest_binds_the_clean_baseline_and_unverified_live_state(self) -> None:
        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        self.assertEqual(data["schema"], "sliver-governance-baseline/v1")
        self.assertEqual(data["source_commit"], BASELINE_COMMIT)
        self.assertEqual(data["source_state"], "clean_git_object")
        self.assertEqual(data["fresh_session_status"], "UNVERIFIED")
        self.assertEqual(set(data["runtime_digests"]), {"codex", "claude-code", "gemini-cli"})
        self.assertGreater(len(data["contract_inputs"]), 20)
        self.assertGreater(data["fixture_file_count"], 20)
        self.assertEqual(len(data["fixture_tree_digest"]), 64)
        gate = data["contract_gate"]
        self.assertEqual(gate["source_commit"], BASELINE_COMMIT)
        self.assertEqual(gate["status"], "UNVERIFIED")
        self.assertIn("bound Git object", gate["reason"])

    def test_tampered_manifest_digest_fails_closed(self) -> None:
        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        data["contract_inputs"][0]["sha256"] = "0" * 64
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "baseline.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            result = self.run_verify(path)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("digest", (result.stdout + result.stderr).casefold())

    def test_manifest_rejects_an_unexpected_contract_input(self) -> None:
        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        data["contract_inputs"].append(
            {"path": "README.md", "sha256": "0" * 64}
        )
        data["contract_inputs"].sort(key=lambda item: item["path"])
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "baseline.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            result = self.run_verify(path)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("exact contract input set", (result.stdout + result.stderr).casefold())

    def test_candidate_cannot_claim_an_unbound_historical_contract_run(self) -> None:
        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        data["contract_gate"] = {
            "status": "passed",
            "source_commit": BASELINE_COMMIT,
            "reason": "candidate working-tree log",
        }
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "baseline.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            result = self.run_verify(path)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("unverified", (result.stdout + result.stderr).casefold())

    def test_declared_unavailable_cannot_escape_verification_of_an_available_object(self) -> None:
        """声明不可得不得成为免检通道：对象真的存在时，声明本身就是硬红。

        反例方向与本题相反——不是「对象没了怎么办」，而是「对象还在时谎报没了」。
        这是 `unavailable-declared` 这条通道唯一可能的滥用方式，必须被机器挡住。
        """

        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        data["baseline_object_state"] = "unavailable-declared"
        data["baseline_object_unavailable_reason"] = (
            "fabricated reason that is long enough to pass the substantive-reason check"
        )
        # 只把 source_commit 换成真实存在的对象，并把契约门自述同步过来，
        # 使「对象存在却声明不可得」成为唯一被触发的判据（否则先撞 gate 漂移那条）。
        data["source_commit"] = subprocess.run(
            ["git", "-C", str(ROOT), "rev-parse", "HEAD"],
            **UTF8_SUBPROCESS_KWARGS,
            env=utf8_child_env(),
            capture_output=True,
            check=True,
        ).stdout.strip()
        data["contract_gate"]["source_commit"] = data["source_commit"]
        with tempfile.TemporaryDirectory() as raw:
            path = Path(raw) / "baseline.json"
            path.write_text(json.dumps(data), encoding="utf-8")
            result = self.run_verify(path)
        self.assertNotEqual(result.returncode, 0)
        self.assertIn("bound git object is present", (result.stdout + result.stderr).casefold())

    def test_unknown_baseline_object_state_is_rejected_not_treated_as_available(self) -> None:
        """词表外的一律硬红：`deleted`／`missing`／拼错的值都不得被当作「没声明、继续验」。

        动机：这条通道唯一的安全边界是「只有 declared 这一个已知取值可换 UNVERIFIED」。
        若实现写成「等于 declared 才降级、其它都照常」，那么把手误写成
        `unavailable_declared`（下划线）就会静默回到旧行为——本测试钉住它必须判红，
        而不是「没声明所以继续」，也不是「声明了所以放行」。
        """

        data = json.loads(MANIFEST.read_text(encoding="utf-8"))
        for state in ("unavailable_declared", "deleted", "missing", "Unavailable-Declared"):
            with self.subTest(state=state):
                candidate = dict(data)
                candidate["baseline_object_state"] = state
                candidate["baseline_object_unavailable_reason"] = (
                    "fabricated reason that is long enough to pass the substantive check"
                )
                with tempfile.TemporaryDirectory() as raw:
                    path = Path(raw) / "baseline.json"
                    path.write_text(json.dumps(candidate), encoding="utf-8")
                    result = self.run_verify(path)
                self.assertNotEqual(result.returncode, 0)
                self.assertIn(
                    "baseline_object_state must be",
                    (result.stdout + result.stderr).casefold(),
                )


if __name__ == "__main__":
    unittest.main()
