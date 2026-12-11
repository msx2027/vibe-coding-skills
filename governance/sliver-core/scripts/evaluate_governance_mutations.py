#!/usr/bin/env python3
"""Kill deterministic governance mutants without changing the active checkout."""

from __future__ import annotations

import argparse
import json
import os
import shutil
import subprocess
import sys
import tempfile
from pathlib import Path, PurePosixPath
from typing import Any
from validation_support import (
    UTF8_SUBPROCESS_KWARGS,
    utf8_child_env,
)
import evaluate_governance_meta_mutations
from compare_capability_baseline import CapabilityBaselineError, load_registry
from governance_baseline import (
    BaselineError,
    assertion_unavailable,
    declared_unavailable,
    load_baseline,
    validate_shape,
)
from git_revision import is_full_lowercase_git_commit


ROOT = Path(__file__).resolve().parents[1]
DEFAULT_CASES = ROOT / "tests/governance/static-mutation-cases-v1.json"
SCHEMA = "sliver-governance-static-mutations/v2"
LIVE_GAPS_SCHEMA = "sliver-governance-known-live-gaps/v1"
ALLOWED_GATE_ARGS = {
    "--contract-only",
    "--validate-source",
    "StudioLiveContractsTest.test_writer_rooms_cannot_overlap_allowed_paths",
}
ALLOWED_LIVE_EVIDENCE = {
    "trusted_live_producer",
    "producer_isolation_adversarial_test",
    "external_independent_judge_with_bound_raw_artifacts",
}
# 这条链上唯一会走出本机的调用是 `git fetch`；无超时的它一旦不可达就会把整条发布校验链
# 挂住——一个会无限期挂住的门比没有门更糟（本批实测：本地路径形态会以 exit 128 快速失败，
# 但同一命令在别的环境会走远端，故预算必须写死在这里而不是留给运气）。
REMOTE_FETCH_TIMEOUT_SECONDS = 60


class MutationError(ValueError):
    """Raised when the mutation corpus or execution boundary is unsafe."""


def exact_keys(value: dict[str, Any], expected: set[str], *, label: str) -> None:
    if set(value) != expected:
        raise MutationError(f"{label} fields drifted")


def normalized_path(value: Any, *, label: str) -> str:
    if not isinstance(value, str) or not value:
        raise MutationError(f"{label} must be a non-empty string")
    path = PurePosixPath(value)
    if (
        path.is_absolute()
        or ".." in path.parts
        or "\\" in value
        or path.as_posix() != value
    ):
        raise MutationError(f"{label} must be a normalized repository-relative path")
    return value


def source_file(root: Path, relative: str, *, label: str) -> Path:
    normalized = normalized_path(relative, label=label)
    if not (
        normalized == "SKILL.md"
        or normalized.startswith("references/")
        or normalized.startswith("scripts/")
    ):
        raise MutationError(f"{label} is outside the reviewed mutation targets: {relative}")
    path = root / normalized
    if path.is_symlink() or not path.is_file():
        raise MutationError(f"{label} must be a regular file: {relative}")
    return path


def nonempty_strings(value: Any, *, label: str) -> list[str]:
    if (
        not isinstance(value, list)
        or not value
        or any(not isinstance(item, str) or not item for item in value)
    ):
        raise MutationError(f"{label} must be a non-empty string list")
    return value


def load_cases(
    path: Path,
    *,
    source_root: Path,
    validate_anchors: bool = True,
) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise MutationError(f"mutation corpus is unreadable: {path}") from exc
    if not isinstance(data, dict):
        raise MutationError("mutation corpus must be an object")
    exact_keys(
        data,
        {
            "schema",
            "evaluation_scope",
            "critical_failure_policy",
            "invariants",
            "mutations",
        },
        label="mutation corpus",
    )
    if data.get("schema") != SCHEMA:
        raise MutationError("mutation corpus schema is unsupported")
    if data.get("evaluation_scope") != "deterministic_static_contract_only":
        raise MutationError("mutation corpus must remain static-contract-only")
    if data.get("critical_failure_policy") != "every_mutant_must_be_killed":
        raise MutationError("mutation corpus critical policy drifted")

    invariants = data.get("invariants")
    mutations = data.get("mutations")
    if not isinstance(invariants, list) or not invariants:
        raise MutationError("mutation corpus invariants must be non-empty")
    if not isinstance(mutations, list) or not mutations:
        raise MutationError("mutation corpus mutations must be non-empty")
    seen_invariants: set[str] = set()
    for index, invariant in enumerate(invariants):
        if not isinstance(invariant, dict):
            raise MutationError(f"invariant {index} must be an object")
        exact_keys(invariant, {"id", "path", "required_all"}, label=f"invariant {index}")
        invariant_id = invariant.get("id")
        if not isinstance(invariant_id, str) or not invariant_id or invariant_id in seen_invariants:
            raise MutationError(f"invariant {index} id is invalid or duplicated")
        seen_invariants.add(invariant_id)
        source_file(source_root, invariant.get("path"), label=f"invariant {invariant_id} path")
        nonempty_strings(invariant.get("required_all"), label=f"invariant {invariant_id} terms")

    seen_mutations: set[str] = set()
    for index, mutation in enumerate(mutations):
        if not isinstance(mutation, dict):
            raise MutationError(f"mutation {index} must be an object")
        exact_keys(
            mutation,
            {"id", "critical", "path", "replacements", "gate", "expected_failure"},
            label=f"mutation {index}",
        )
        mutation_id = mutation.get("id")
        if not isinstance(mutation_id, str) or not mutation_id or mutation_id in seen_mutations:
            raise MutationError(f"mutation {index} id is invalid or duplicated")
        seen_mutations.add(mutation_id)
        if mutation.get("critical") is not True:
            raise MutationError(f"mutation {mutation_id} must remain critical")
        target = source_file(
            source_root,
            mutation.get("path"),
            label=f"mutation {mutation_id} path",
        )
        replacements = mutation.get("replacements")
        if not isinstance(replacements, list) or not replacements:
            raise MutationError(f"mutation {mutation_id} replacements must be non-empty")
        target_text = target.read_text(encoding="utf-8")
        for replacement_index, replacement in enumerate(replacements):
            if not isinstance(replacement, dict):
                raise MutationError(
                    f"mutation {mutation_id} replacement {replacement_index} must be an object"
                )
            exact_keys(
                replacement,
                {"old", "new"},
                label=f"mutation {mutation_id} replacement {replacement_index}",
            )
            old = replacement.get("old")
            new = replacement.get("new")
            if not isinstance(old, str) or not old or not isinstance(new, str) or old == new:
                raise MutationError(f"mutation {mutation_id} replacement is invalid")
            if validate_anchors and target_text.count(old) != 1:
                raise MutationError(
                    f"mutation {mutation_id} replacement anchor must match exactly once"
                )
        gate = mutation.get("gate")
        if not isinstance(gate, dict):
            raise MutationError(f"mutation {mutation_id} gate must be an object")
        exact_keys(gate, {"script", "args"}, label=f"mutation {mutation_id} gate")
        script = gate.get("script")
        if script != "self":
            script = normalized_path(script, label=f"mutation {mutation_id} gate script")
            if not script.startswith("scripts/") or Path(script).suffix != ".py":
                raise MutationError(f"mutation {mutation_id} gate script is outside scripts/")
            source_file(source_root, script, label=f"mutation {mutation_id} gate script")
        args = gate.get("args")
        if not isinstance(args, list) or any(not isinstance(item, str) for item in args):
            raise MutationError(f"mutation {mutation_id} gate args must be strings")
        if any(item not in ALLOWED_GATE_ARGS for item in args):
            raise MutationError(f"mutation {mutation_id} gate args are outside the allowlist")
        expected_failure = mutation.get("expected_failure")
        if not isinstance(expected_failure, dict):
            raise MutationError(f"mutation {mutation_id} expected_failure must be an object")
        exact_keys(
            expected_failure,
            {"exit_codes", "output_contains"},
            label=f"mutation {mutation_id} expected_failure",
        )
        exit_codes = expected_failure.get("exit_codes")
        if (
            not isinstance(exit_codes, list)
            or not exit_codes
            or any(isinstance(code, bool) or not isinstance(code, int) or code == 0 for code in exit_codes)
        ):
            raise MutationError(
                f"mutation {mutation_id} expected failure exit_codes are invalid"
            )
        nonempty_strings(
            expected_failure.get("output_contains"),
            label=f"mutation {mutation_id} expected failure diagnostics",
        )
    return data


def load_live_gaps(path: Path) -> dict[str, Any]:
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise MutationError(f"known live gaps corpus is unreadable: {path}") from exc
    if not isinstance(data, dict):
        raise MutationError("known live gaps corpus must be an object")
    exact_keys(
        data,
        {"schema", "evaluation_scope", "cases"},
        label="known live gaps corpus",
    )
    if data.get("schema") != LIVE_GAPS_SCHEMA:
        raise MutationError("known live gaps corpus schema is unsupported")
    if data.get("evaluation_scope") != "fresh_session_behavior_not_yet_produced":
        raise MutationError("known live gaps evaluation scope drifted")
    cases = data.get("cases")
    if not isinstance(cases, list) or not cases:
        raise MutationError("known live gaps cases must be non-empty")
    seen: set[str] = set()
    base_keys = {"id", "status", "required_evidence", "static_surrogate_forbidden"}
    defect_keys = base_keys | {"expected_baseline_result", "defect_id"}
    for index, case in enumerate(cases):
        if not isinstance(case, dict):
            raise MutationError(f"known live gap {index} must be an object")
        case_keys = set(case)
        if case_keys != base_keys and case_keys != defect_keys:
            raise MutationError(f"known live gap {index} fields drifted")
        case_id = case.get("id")
        if not isinstance(case_id, str) or not case_id or case_id in seen:
            raise MutationError(f"known live gap {index} id is invalid or duplicated")
        seen.add(case_id)
        if case.get("status") != "UNVERIFIED":
            raise MutationError(f"known live gap {case_id} must remain UNVERIFIED")
        if case.get("static_surrogate_forbidden") is not True:
            raise MutationError(f"known live gap {case_id} must forbid static surrogates")
        if case.get("required_evidence") not in ALLOWED_LIVE_EVIDENCE:
            raise MutationError(f"known live gap {case_id} evidence type is unsupported")
        if case_keys == defect_keys:
            if case.get("expected_baseline_result") != "RED":
                raise MutationError(f"known live gap {case_id} baseline must remain RED")
            defect_id = case.get("defect_id")
            if not isinstance(defect_id, str) or not defect_id:
                raise MutationError(f"known live gap {case_id} defect id is invalid")
    return data


def validate_source(source_root: Path, data: dict[str, Any]) -> None:
    failures: list[str] = []
    for invariant in data["invariants"]:
        text = source_file(
            source_root,
            invariant["path"],
            label=f"invariant {invariant['id']} path",
        ).read_text(encoding="utf-8")
        for term in invariant["required_all"]:
            if term not in text:
                failures.append(f"{invariant['id']}: missing {term}")
    if failures:
        raise MutationError("static governance invariant failed: " + failures[0])


def fetch_bound_revision(
    destination: Path,
    source_root: Path,
    revision: str,
    *,
    env: dict[str, str],
    timeout: int = REMOTE_FETCH_TIMEOUT_SECONDS,
) -> None:
    """Bring one bound revision into the isolated checkout, bounded in time.

    超时不是通过：转成含秒数与目标的明确诊断后按 fail-closed 判红（MutationError →
    main() 打印 FAIL: … 并 exit 1），既不挂在原地，也不静默放行。非 0 退出一律同样判红，
    诊断里保留 git 自己的最后 500 字节。
    """

    command = ["git", "fetch", "--quiet", "--no-tags", str(source_root), revision]
    try:
        result = subprocess.run(
            command,
            **UTF8_SUBPROCESS_KWARGS,
            cwd=destination,
            env=utf8_child_env(env),
            check=False,
            capture_output=True,
            timeout=timeout,
        )
    except subprocess.TimeoutExpired as exc:
        raise MutationError(
            f"remote fetch timed out after {timeout} seconds: {' '.join(command)}"
        ) from exc
    if result.returncode != 0:
        raise MutationError(
            f"remote fetch failed: {' '.join(command)}: "
            + (result.stdout + result.stderr)[-500:]
        )


def copy_source(source_root: Path, destination: Path, *, env: dict[str, str]) -> None:
    registry_path = source_root / "tests/governance/capability-registry-v1.json"
    if not registry_path.is_file():
        # 轻量夹具只覆盖一个基线，用于测试 fetch 的超时边界。
        shutil.copytree(
            source_root,
            destination,
            symlinks=True,
            ignore=shutil.ignore_patterns(".git", "dist", "__pycache__", "*.pyc", ".DS_Store"),
        )
        baseline_path = source_root / "tests/governance/baseline-29695fe.json"
        baseline = json.loads(baseline_path.read_text(encoding="utf-8"))
        revision = baseline.get("source_commit")
        if not isinstance(revision, str) or not revision:
            raise MutationError("mutation source baseline revision is invalid")
        for command in (
            ["git", "init", "--quiet", "--template="],
            ["git", "fetch", "--quiet", "--no-tags", str(source_root), revision],
            ["git", "add", "--all"],
            [
                "git",
                "-c",
                "user.name=Sliver Mutation Gate",
                "-c",
                "user.email=mutation-gate@example.invalid",
                "commit",
                "--quiet",
                "-m",
                "mutation baseline",
            ],
        ):
            is_remote_fetch = command[:2] == ["git", "fetch"]
            try:
                result = subprocess.run(
                    command,
                    **UTF8_SUBPROCESS_KWARGS,
                    cwd=destination,
                    capture_output=True,
                    check=False,
                    env=utf8_child_env(env),
                    timeout=REMOTE_FETCH_TIMEOUT_SECONDS if is_remote_fetch else None,
                )
            except subprocess.TimeoutExpired as exc:
                raise MutationError(
                    f"remote fetch timed out after {REMOTE_FETCH_TIMEOUT_SECONDS} seconds: "
                    + " ".join(command)
                ) from exc
            if result.returncode != 0:
                raise MutationError(
                    "failed to initialize isolated mutation checkout: "
                    + (result.stdout + result.stderr)[-500:]
                )
        return
    registry = load_registry(registry_path)
    baseline_paths = (
        "tests/governance/baseline-29695fe.json",
        registry["baseline_manifest"],
    )
    revisions: set[str] = set()
    unavailable_paths: list[str] = []
    for relative in dict.fromkeys(baseline_paths):
        path = source_root / relative
        if path.is_symlink() or not path.is_file() or not path.resolve().is_relative_to(source_root.resolve()):
            raise MutationError(f"mutation baseline must be a regular file inside the source: {relative}")
        baseline = load_baseline(path)
        validate_shape(baseline)
        revision = baseline.get("source_commit")
        if not is_full_lowercase_git_commit(revision):
            raise MutationError(f"mutation source baseline revision is invalid: {relative}")
        if assertion_unavailable(source_root, revision, declared_unavailable(baseline)):
            unavailable_paths.append(relative)
        else:
            revisions.add(revision)

    # 只重绑已声明且确实取不到的历史对象，每个可用基线保留原始绑定。
    evaluate_governance_meta_mutations.copy_source(
        destination, source_root=source_root, env=env, rebind=tuple(unavailable_paths)
    )
    if registry["baseline_manifest"] in unavailable_paths:
        capability_revision = next(iter(revisions), None)
        if capability_revision is not None:
            fetch_bound_revision(destination, source_root, capability_revision, env=env)
    else:
        capability_revision = load_baseline(
            source_root / registry["baseline_manifest"]
        )["source_commit"]
        fetch_bound_revision(destination, source_root, capability_revision, env=env)
    for revision in sorted(revisions - {capability_revision} if capability_revision else revisions):
        fetch_bound_revision(destination, source_root, revision, env=env)


def apply_mutation(source_root: Path, mutation: dict[str, Any]) -> None:
    target = source_file(
        source_root,
        mutation["path"],
        label=f"mutation {mutation['id']} path",
    )
    text = target.read_text(encoding="utf-8")
    for replacement in mutation["replacements"]:
        old = replacement["old"]
        if text.count(old) != 1:
            raise MutationError(
                f"mutation {mutation['id']} replacement anchor must match exactly once"
            )
        text = text.replace(old, replacement["new"], 1)
    target.write_text(text, encoding="utf-8")


def gate_command(source_root: Path, mutation: dict[str, Any]) -> list[str]:
    gate = mutation["gate"]
    if gate["script"] == "self":
        script = source_root / "scripts/evaluate_governance_mutations.py"
        cases = source_root / "tests/governance/static-mutation-cases-v1.json"
        return [
            sys.executable,
            str(script),
            "--cases",
            str(cases),
            *gate["args"],
        ]
    return [sys.executable, str(source_root / gate["script"]), *gate["args"]]


def run_mutations(source_root: Path, data: dict[str, Any]) -> None:
    with tempfile.TemporaryDirectory(prefix="sliver-governance-control-") as raw:
        temporary = Path(raw)
        control_source = temporary / "source"
        copy_source(source_root, control_source, env=isolated_environment(temporary))
        run_isolated_cases(control_source, data)


def isolated_environment(temporary: Path) -> dict[str, str]:
    env = {
        key: os.environ[key]
        for key in (
            "PATH",
            "LANG",
            "LC_ALL",
            "SYSTEMROOT",
            "APPDATA",
            "LOCALAPPDATA",
            "USERPROFILE",
            "TEMP",
            "TMP",
        )
        if key in os.environ
    }
    isolated_home = temporary / "home"
    isolated_home.mkdir()
    env.update(
        {
            "HOME": str(isolated_home),
            "XDG_CONFIG_HOME": str(isolated_home / ".config"),
            "GIT_CONFIG_GLOBAL": str(isolated_home / ".gitconfig"),
            "GIT_CONFIG_NOSYSTEM": "1",
            "PYTHONDONTWRITEBYTECODE": "1",
        }
    )
    return env


def run_isolated_cases(control_source: Path, data: dict[str, Any]) -> None:
    survivors: list[str] = []
    invalid_mutants: list[str] = []
    for mutation in data["mutations"]:
        with tempfile.TemporaryDirectory(prefix="sliver-governance-mutant-") as raw:
            temporary = Path(raw)
            checkout = temporary / "source"
            env = isolated_environment(temporary)
            shutil.copytree(control_source, checkout, symlinks=True)
            command = gate_command(checkout, mutation)
            control = subprocess.run(
                command,
                **UTF8_SUBPROCESS_KWARGS,
                cwd=checkout,
                capture_output=True,
                check=False,
                env=utf8_child_env(env),
                timeout=180,
            )
            if control.returncode != 0:
                raise MutationError(
                    f"mutation {mutation['id']} gate is not green before mutation: "
                    + (control.stdout + control.stderr)[-1000:]
                )
            apply_mutation(checkout, mutation)
            result = subprocess.run(
                command,
                **UTF8_SUBPROCESS_KWARGS,
                cwd=checkout,
                capture_output=True,
                check=False,
                env=utf8_child_env(env),
                timeout=180,
            )
            if result.returncode == 0:
                survivors.append(mutation["id"])
                print(f"SURVIVED: {mutation['id']}")
            else:
                expected_failure = mutation["expected_failure"]
                output = result.stdout + result.stderr
                diagnostics = expected_failure["output_contains"]
                if (
                    result.returncode not in expected_failure["exit_codes"]
                    or any(term not in output for term in diagnostics)
                ):
                    invalid_mutants.append(mutation["id"])
                    print(f"INVALID_MUTANT: {mutation['id']}")
                else:
                    print(f"KILLED_EXPECTED: {mutation['id']}")
    if survivors:
        raise MutationError("critical governance mutants survived: " + ", ".join(survivors))
    if invalid_mutants:
        raise MutationError(
            "governance mutants failed for an unexpected reason: "
            + ", ".join(invalid_mutants)
        )


def main() -> int:
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--cases", type=Path, default=DEFAULT_CASES)
    parser.add_argument("--validate-source", action="store_true")
    args = parser.parse_args()
    try:
        data = load_cases(
            args.cases,
            source_root=ROOT,
            validate_anchors=not args.validate_source,
        )
        validate_source(ROOT, data)
        if args.validate_source:
            print("OK: static governance invariants validated")
            return 0
        run_mutations(ROOT, data)
    except (
        MutationError,
        BaselineError,
        CapabilityBaselineError,
        evaluate_governance_meta_mutations.MetaMutationError,
        OSError,
        subprocess.SubprocessError,
    ) as exc:
        print(f"FAIL: {exc}")
        return 1
    print(
        f"OK: {len(data['mutations'])}/{len(data['mutations'])} static governance "
        "mutants killed with expected diagnostics"
    )
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
