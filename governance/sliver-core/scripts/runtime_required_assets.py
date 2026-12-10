#!/usr/bin/env python3
"""Immutable-base minimum runtime asset oracle used only by acceptance.

The builder and source identity intentionally do not import this module. The
minimum accepted path set is expanded from a bound Git object, not from the
candidate manifest or a candidate-maintained duplicate list.
"""

from __future__ import annotations

import json
from pathlib import Path
from typing import Any, Collection

from governance_baseline import (
    BASELINE_STATE_DECLARED_UNAVAILABLE,
    bundle_entries,
    git_paths,
)
from git_revision import is_full_lowercase_git_commit


BASELINE_MANIFEST = Path("tests/governance/baseline-29695fe.json")

# 固定可断言串：调用方（validate_runtime_bundle.py）用它把「基线对象不可得」与
# 「候选包删了资产」两件事分开——前者是环境/登记事实，后者才是候选包缺陷。
UNAVAILABLE_MARKER = "UNVERIFIED: trusted runtime baseline object unavailable"


class RuntimeRequiredAssetsError(ValueError):
    """Raised when a runtime candidate omits an immutable baseline asset."""


def load_baseline_manifest(trusted_base_root: Path) -> tuple[str, bool]:
    """Return (revision, declared_unavailable) for the trusted runtime baseline."""

    path = trusted_base_root / BASELINE_MANIFEST
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except (OSError, json.JSONDecodeError) as exc:
        raise RuntimeRequiredAssetsError(
            f"trusted runtime baseline manifest is unreadable: {path}"
        ) from exc
    if not isinstance(data, dict):
        raise RuntimeRequiredAssetsError("trusted runtime baseline manifest is invalid")
    revision = data.get("source_commit")
    if not is_full_lowercase_git_commit(revision):
        raise RuntimeRequiredAssetsError("trusted runtime baseline revision is invalid")
    return revision, data.get("baseline_object_state") == BASELINE_STATE_DECLARED_UNAVAILABLE


def baseline_revision(trusted_base_root: Path) -> str:
    revision, _ = load_baseline_manifest(trusted_base_root)
    return revision


def immutable_required_paths(trusted_base_root: Path, target: str) -> set[str]:
    root = trusted_base_root.resolve()
    revision, declared = load_baseline_manifest(root)
    try:
        entries = bundle_entries(
            root,
            revision,
            target,
            tree_paths=git_paths(root, revision),
        )
    except (ValueError, OSError) as exc:
        if declared:
            # 绝不能说成「候选包删了资产」：绑定对象在本仓库历史中从未存在（源项目
            # 2026-09-11 删除、归档 2026-09-12 经 owner 裁决删除，AGENTS.md:14-17 禁恢复），
            # 任何候选包都取不到它。这里给出的是「这条断言没被求值」，不是「资产缺失」。
            raise RuntimeRequiredAssetsError(
                f"{UNAVAILABLE_MARKER}: {revision}; the manifest declares "
                'baseline_object_state="unavailable-declared", so no candidate '
                "bundle is at fault and no assertion is satisfied; checks skipped: "
                "immutable required asset set"
            ) from exc
        raise RuntimeRequiredAssetsError(
            f"trusted runtime baseline Git object is unavailable: {revision}"
        ) from exc
    return set(entries)


def validate_required_runtime_assets(
    manifest: dict[str, Any],
    target: str,
    actual_paths: Collection[str],
    *,
    trusted_base_root: Path,
) -> None:
    """Reject any candidate bundle that removes an immutable-base asset."""

    del manifest
    required = immutable_required_paths(trusted_base_root, target)
    missing = sorted(required - set(actual_paths))
    if missing:
        raise RuntimeRequiredAssetsError(
            "runtime baseline asset removed without trusted external approval: "
            f"{target}:{missing[0]}"
        )
