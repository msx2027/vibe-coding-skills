#!/usr/bin/env python3
"""Behavior tests for safe runtime-bundle installation and replacement."""

from __future__ import annotations

import os
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path

from governance_baseline import BASELINE_STATE_DECLARED_UNAVAILABLE
from live_evidence_isolation import required_live_input_paths
from runtime_identity import RuntimeIdentityError, source_runtime_digest
from runtime_required_assets import BASELINE_MANIFEST, UNAVAILABLE_MARKER
from validation_support import (
    ContractError,
    UTF8_SUBPROCESS_KWARGS,
    utf8_child_env,
)


SOURCE_ROOT = Path(__file__).resolve().parents[1]
BUILD_SCRIPT = SOURCE_ROOT / "scripts/build_runtime_bundle.py"
VALIDATE_SCRIPT = SOURCE_ROOT / "scripts/validate_runtime_bundle.py"
MKFIFO_SKIP_REASON = (
    "platform lacks mkfifo (os.mkfifo absent on Windows); fifo case not verified here"
)
# 本仓登记态：绑定基线对象历史上从未存在，任何候选包都取不到它。
# 「基线对象不可得」这条通道的对照组必须给出一份**真的可取到**的基线，
# 见 `make_trusted_baseline_available`。
BASELINE_OBJECT_STATE = json.loads(
    (SOURCE_ROOT / BASELINE_MANIFEST).read_text(encoding="utf-8")
)["baseline_object_state"]
_ANNOUNCED_PLATFORM_SKIPS: set[str] = set()


def announce_platform_skip(reason: str) -> None:
    """Print each platform skip once, so the run itself carries the platform marker."""

    if reason in _ANNOUNCED_PLATFORM_SKIPS:
        return
    _ANNOUNCED_PLATFORM_SKIPS.add(reason)
    print(f"PLATFORM SKIP: {reason}", flush=True)


def make_trusted_baseline_available(root: Path) -> str:
    """Bind `root` to a baseline Git object that really exists.

    The checked-in baseline names a commit that never existed in this repository,
    so the immutable-asset oracle can only answer UNVERIFIED. That makes every
    "the removal must be rejected" assertion unevaluable. Committing the pristine
    tree of `root` and re-declaring its own manifest as available restores a real
    object to read, so the assertions are verified instead of skipped; a candidate
    that removes an immutable asset still fails.
    """

    env = os.environ.copy()
    env["GIT_AUTHOR_NAME"] = "sliver-baseline-fixture"
    env["GIT_AUTHOR_EMAIL"] = "baseline-fixture@example.invalid"
    env["GIT_COMMITTER_NAME"] = env["GIT_AUTHOR_NAME"]
    env["GIT_COMMITTER_EMAIL"] = env["GIT_AUTHOR_EMAIL"]
    for command in (
        ["git", "init", "--quiet"],
        ["git", "add", "--all"],
        ["git", "commit", "--quiet", "--message", "baseline fixture"],
    ):
        subprocess.run(
            command,
            **UTF8_SUBPROCESS_KWARGS,
            cwd=root,
            env=utf8_child_env(env),
            capture_output=True,
            check=True,
        )
    revision = subprocess.run(
        ["git", "rev-parse", "HEAD"],
        **UTF8_SUBPROCESS_KWARGS,
        cwd=root,
        env=utf8_child_env(env),
        capture_output=True,
        check=True,
    ).stdout.strip()
    manifest_path = root / BASELINE_MANIFEST
    manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
    manifest["source_commit"] = revision
    manifest["baseline_object_state"] = "available"
    manifest.pop("baseline_object_unavailable_reason", None)
    manifest_path.write_text(
        json.dumps(manifest, ensure_ascii=False, indent=2, sort_keys=True) + "\n",
        encoding="utf-8",
        newline="\n",
    )
    return revision


class RuntimeBundleSafetyTests(unittest.TestCase):
    def copy_source(self, destination: Path) -> Path:
        source = destination / "source"
        shutil.copytree(
            SOURCE_ROOT,
            source,
            symlinks=True,
            ignore=shutil.ignore_patterns(".git", "dist", "__pycache__", "*.pyc"),
        )
        return source

    def run_source_builder(
        self, source: Path, output: Path, *, target: str = "codex"
    ) -> subprocess.CompletedProcess[str]:
        env = os.environ.copy()
        env["PYTHONDONTWRITEBYTECODE"] = "1"
        return subprocess.run(
            [
                sys.executable,
                str(source / "scripts/build_runtime_bundle.py"),
                "--target",
                target,
                "--output",
                str(output),
            ],
            **UTF8_SUBPROCESS_KWARGS,
            cwd=source,
            capture_output=True,
            check=False,
            env=utf8_child_env(env),
        )

    def add_internal_file_symlink(self, source: Path) -> Path:
        alias = source / "references/internal-runtime-alias.md"
        alias.symlink_to(source / "references/runtime-adapter.md")
        return alias

    def make_fifo(self, path: Path) -> None:
        """Create the fifo mutation, or record an explicit platform skip for it.

        本平台没有 mkfifo 时：**显式跳过这一个子用例并打印平台标记**，不删用例、
        不静默 return、不用别的东西冒充 fifo（冒充会让「非普通文件必须被拒」这条
        断言失去分辨力）。
        """

        if not hasattr(os, "mkfifo"):
            announce_platform_skip(MKFIFO_SKIP_REASON)
            self.skipTest(MKFIFO_SKIP_REASON)
        os.mkfifo(path)

    def run_builder(
        self, output: Path, *, target: str = "codex", force: bool = False
    ) -> subprocess.CompletedProcess[str]:
        command = [
            sys.executable,
            str(BUILD_SCRIPT),
            "--target",
            target,
            "--output",
            str(output),
        ]
        if force:
            command.append("--force")
        env = os.environ.copy()
        env["PYTHONDONTWRITEBYTECODE"] = "1"
        return subprocess.run(
            command,
            **UTF8_SUBPROCESS_KWARGS,
            cwd=SOURCE_ROOT,
            capture_output=True,
            check=False,
            env=utf8_child_env(env),
        )

    def run_validator(
        self, bundle: Path, *, source: Path = SOURCE_ROOT
    ) -> subprocess.CompletedProcess[str]:
        return subprocess.run(
            [
                sys.executable,
                str(source / "scripts/validate_runtime_bundle.py"),
                str(bundle),
                "--target",
                "codex",
                "--source-root",
                str(source),
                # 可信基线默认与 source 同源：拷贝出来的 source 必须带着它自己的
                # （可求值的）基线对象，见 `make_trusted_baseline_available`；
                # 指向本仓会退回「基线对象不可得」，让依赖该断言的用例失去分辨力。
                "--trusted-base-root",
                str(source),
            ],
            **UTF8_SUBPROCESS_KWARGS,
            env=utf8_child_env(),
            cwd=source,
            capture_output=True,
            check=False,
        )

    def assert_failed_without_removing(
        self, result: subprocess.CompletedProcess[str], sentinel: Path
    ) -> None:
        self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
        self.assertTrue(sentinel.exists(), result.stdout + result.stderr)

    def test_force_rejects_arbitrary_non_sliver_directory(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "sliver-vibe-coding"
            output.mkdir()
            sentinel = output / "personal-notes.txt"
            sentinel.write_text("must survive", encoding="utf-8")

            result = self.run_builder(output, force=True)

            self.assert_failed_without_removing(result, sentinel)

    def test_rejects_symlink_output_without_touching_target(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            target = root / "real-sliver-vibe-coding"
            target.mkdir()
            sentinel = target / "personal-notes.txt"
            sentinel.write_text("must survive", encoding="utf-8")
            output = root / "sliver-vibe-coding"
            output.symlink_to(target, target_is_directory=True)

            result = self.run_builder(output, force=True)

            self.assert_failed_without_removing(result, sentinel)
            self.assertTrue(output.is_symlink())

    def test_rejects_broad_existing_directory(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "skills"
            output.mkdir()
            sentinel = output / "another-skill.txt"
            sentinel.write_text("must survive", encoding="utf-8")

            result = self.run_builder(output, force=True)

            self.assert_failed_without_removing(result, sentinel)

    def test_rejects_wrong_leaf_for_first_build(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "typo-sliver-vibe-coding"

            result = self.run_builder(output)

            self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertFalse(output.exists())

    def test_allows_first_build_for_every_published_target(self) -> None:
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertTrue((output / "SKILL.md").is_file())

    def test_studio_host_contract_is_codex_only(self) -> None:
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                studio_host = output / "references/studio-codex.md"
                self.assertEqual(studio_host.is_file(), target == "codex")

    def test_execution_liveness_host_contract_is_codex_only(self) -> None:
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                liveness_host = output / "references/execution-liveness-host.md"
                self.assertEqual(liveness_host.is_file(), target == "codex")

    def test_runtime_adapter_has_one_direct_entrypoint_for_every_target(self) -> None:
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                skill = (output / "SKILL.md").read_text(encoding="utf-8")
                self.assertIn("`references/runtime-adapter.md`", skill)
                runtime_adapter = output / "references/runtime-adapter.md"
                self.assertTrue(runtime_adapter.is_file())
                expected_source = (
                    SOURCE_ROOT
                    / (
                        "packaging/adapters/claude/references/runtime-adapter.md"
                        if target == "claude-code"
                        else "references/runtime-adapter.md"
                    )
                )
                self.assertEqual(runtime_adapter.read_bytes(), expected_source.read_bytes())

    def test_claude_project_entry_is_thin_and_target_scoped(self) -> None:
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                claude_entry = output / "assets/project-claude/CLAUDE.md"
                self.assertEqual(claude_entry.is_file(), target == "claude-code")
                if target == "claude-code":
                    self.assertEqual(
                        claude_entry.read_text(encoding="utf-8"),
                        "@AGENTS.md\n",
                    )

    def test_platform_adapters_do_not_replace_canonical_constitutions(self) -> None:
        canonical = (
            "assets/project-bootstrap/AGENTS.md",
            "assets/project-adoption/AGENTS.md",
        )
        for target in ("codex", "claude-code", "gemini-cli"):
            with self.subTest(target=target), tempfile.TemporaryDirectory() as temporary:
                output = Path(temporary) / "sliver-vibe-coding"

                result = self.run_builder(output, target=target)

                self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
                for relative in canonical:
                    self.assertEqual(
                        (output / relative).read_bytes(),
                        (SOURCE_ROOT / relative).read_bytes(),
                    )

    def test_claude_adapter_does_not_ship_a_second_governance_owner(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "sliver-vibe-coding"

            result = self.run_builder(output, target="claude-code")

            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertFalse((output / "assets/project-claude-rules").exists())

    def test_force_allows_replacing_empty_expected_leaf(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "sliver-vibe-coding"
            output.mkdir()

            result = self.run_builder(output, force=True)

            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertTrue((output / "SKILL.md").is_file())

    def test_force_safely_replaces_existing_sliver_bundle(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            output = Path(temporary) / "sliver-vibe-coding"
            initial = self.run_builder(output)
            self.assertEqual(initial.returncode, 0, initial.stdout + initial.stderr)
            stale = output / "obsolete-runtime-file.txt"
            stale.write_text("old bundle content", encoding="utf-8")

            result = self.run_builder(output, target="gemini-cli", force=True)

            self.assertEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertFalse(stale.exists())
            self.assertTrue((output / "SKILL.md").is_file())
            self.assertFalse((output / "agents/openai.yaml").exists())

    def test_runtime_guardrail_runs_from_project_cwd_without_mutating_bundle(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            bundle = root / "runtime" / "sliver-vibe-coding"
            built = self.run_builder(bundle)
            self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
            project = root / "project"
            shutil.copytree(SOURCE_ROOT / "assets/project-bootstrap", project)
            env = os.environ.copy()
            env.pop("PYTHONDONTWRITEBYTECODE", None)
            source_bytecode_before = {
                path.relative_to(SOURCE_ROOT).as_posix()
                for path in SOURCE_ROOT.rglob("*.pyc")
            }

            guardrail = subprocess.run(
                [
                    sys.executable,
                    str(bundle / "scripts/check_project_guardrails.py"),
                    str(project),
                    "--mode",
                    "bootstrap",
                    "--foundation-gate",
                    "contract",
                    "--allow-template",
                    "--skip-private-scan",
                ],
                **UTF8_SUBPROCESS_KWARGS,
                cwd=project,
                capture_output=True,
                check=False,
                env=utf8_child_env(env),
            )
            self.assertEqual(guardrail.returncode, 0, guardrail.stdout + guardrail.stderr)
            self.assertFalse(list(bundle.rglob("__pycache__")))
            self.assertFalse(list(bundle.rglob("*.pyc")))

            validated = subprocess.run(
                [
                    sys.executable,
                    str(VALIDATE_SCRIPT),
                    str(bundle),
                    "--target",
                    "codex",
                    "--source-root",
                    str(SOURCE_ROOT),
                    # 漏传时 trusted_base_root 会退回 source-root，而本用例的 source 是拷贝，
                    # 其 tests/governance/baseline-29695fe.json 的绑定对象在本仓库历史中从未存在，
                    # 校验器会因「基线对象不可得」而非被测的 guardrail 行为退出——断言便失去分辨力。
                    "--trusted-base-root",
                    str(SOURCE_ROOT),
                ],
                **UTF8_SUBPROCESS_KWARGS,
                cwd=project,
                capture_output=True,
                check=False,
                env=utf8_child_env(env),
            )
            # 本仓登记态下这一步只能得 exit 2（UNVERIFIED），不可能得 0：绑定基线对象
            # 历史上从未存在，任何候选包都取不到它。用例不改判据、也不把 2 读成通过——
            # 它如实记下「本该验证的那条断言在本仓无法求值」，见
            # make_trusted_baseline_available 给出的可求值对照（只对 oracle 用例开放）。
            self.assertEqual(BASELINE_OBJECT_STATE, BASELINE_STATE_DECLARED_UNAVAILABLE)
            self.assertEqual(validated.returncode, 2, validated.stdout + validated.stderr)
            self.assertIn(UNAVAILABLE_MARKER, validated.stdout)
            self.assertEqual(
                sorted(bundle.rglob("__pycache__")) + sorted(bundle.rglob("*.pyc")),
                [],
            )
            source_bytecode_after = {
                path.relative_to(SOURCE_ROOT).as_posix()
                for path in SOURCE_ROOT.rglob("*.pyc")
            }
            self.assertEqual(source_bytecode_after, source_bytecode_before)

    def test_builder_rejects_non_regular_entries_in_allowlisted_tree(self) -> None:
        mutations = ("file_symlink", "directory_symlink", "dangling_symlink", "fifo")
        for mutation in mutations:
            with self.subTest(mutation=mutation), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                source = self.copy_source(root)
                if mutation == "file_symlink":
                    self.add_internal_file_symlink(source)
                elif mutation == "directory_symlink":
                    (source / "references/internal-runtime-dir").symlink_to(
                        source / "assets/project-stage",
                        target_is_directory=True,
                    )
                elif mutation == "dangling_symlink":
                    (source / "references/dangling-runtime.md").symlink_to(
                        source / "references/does-not-exist.md"
                    )
                else:
                    self.make_fifo(source / "references/runtime.pipe")

                output = root / "sliver-vibe-coding"
                result = self.run_source_builder(source, output)
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
                self.assertFalse(output.exists(), result.stdout + result.stderr)

    def test_validator_rejects_source_symlink_even_when_bundle_bytes_match(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = self.copy_source(root)
            output = root / "sliver-vibe-coding"
            built = self.run_source_builder(source, output)
            self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
            alias = self.add_internal_file_symlink(source)
            shutil.copy2(alias, output / "references/internal-runtime-alias.md")

            result = subprocess.run(
                [
                    sys.executable,
                    str(source / "scripts/validate_runtime_bundle.py"),
                    str(output),
                    "--target",
                    "codex",
                    "--source-root",
                    str(source),
                ],
                **UTF8_SUBPROCESS_KWARGS,
                env=utf8_child_env(),
                cwd=source,
                capture_output=True,
                check=False,
            )
            self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_validator_rejects_non_regular_bundle_entries(self) -> None:
        mutations = ("expected_file_symlink", "directory_symlink", "fifo")
        for mutation in mutations:
            with self.subTest(mutation=mutation), tempfile.TemporaryDirectory() as temporary:
                root = Path(temporary)
                bundle = root / "sliver-vibe-coding"
                built = self.run_builder(bundle)
                self.assertEqual(built.returncode, 0, built.stdout + built.stderr)

                if mutation == "expected_file_symlink":
                    external = root / "SKILL.md"
                    (bundle / "SKILL.md").replace(external)
                    (bundle / "SKILL.md").symlink_to(external)
                elif mutation == "directory_symlink":
                    (bundle / "runtime-alias").symlink_to(
                        bundle / "references",
                        target_is_directory=True,
                    )
                else:
                    self.make_fifo(bundle / "runtime.pipe")

                result = self.run_validator(bundle)
                self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_validator_rejects_bundle_root_symlink(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            real_bundle = root / "real" / "sliver-vibe-coding"
            built = self.run_builder(real_bundle)
            self.assertEqual(built.returncode, 0, built.stdout + built.stderr)
            alias = root / "sliver-vibe-coding"
            alias.symlink_to(real_bundle, target_is_directory=True)

            result = self.run_validator(alias)
            self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)

    def test_independent_oracle_rejects_manifest_omission(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            root = Path(temporary)
            source = self.copy_source(root)
            self.assertEqual(BASELINE_OBJECT_STATE, BASELINE_STATE_DECLARED_UNAVAILABLE)
            make_trusted_baseline_available(source)
            manifest_path = source / "packaging/runtime-manifest.json"
            manifest = json.loads(manifest_path.read_text(encoding="utf-8"))
            manifest["core_trees"].remove("assets/project-design")
            manifest_path.write_text(
                json.dumps(manifest, ensure_ascii=False, indent=2) + "\n",
                encoding="utf-8",
            )
            bundle = root / "sliver-vibe-coding"
            built = self.run_source_builder(source, bundle)
            self.assertEqual(built.returncode, 0, built.stdout + built.stderr)

            result = self.run_validator(bundle, source=source)
            self.assertNotEqual(result.returncode, 0, result.stdout + result.stderr)
            self.assertIn(
                "runtime baseline asset removed without trusted external approval",
                result.stdout + result.stderr,
            )

    def test_builder_does_not_import_acceptance_oracle(self) -> None:
        builder_text = BUILD_SCRIPT.read_text(encoding="utf-8")
        self.assertNotIn("runtime_required_assets", builder_text)

    def test_runtime_identity_and_live_closure_reject_source_symlink(self) -> None:
        with tempfile.TemporaryDirectory() as temporary:
            source = self.copy_source(Path(temporary))
            self.add_internal_file_symlink(source)

            with self.assertRaises(RuntimeIdentityError):
                source_runtime_digest(source, "codex")
            with self.assertRaises(ContractError):
                required_live_input_paths("codex", source_root=source)


if __name__ == "__main__":
    unittest.main()
