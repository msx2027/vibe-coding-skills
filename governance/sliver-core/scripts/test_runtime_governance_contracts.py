#!/usr/bin/env python3
"""Synthetic regression tests for runtime governance contracts."""

from __future__ import annotations

import json
import subprocess
import sys
import unittest
from copy import deepcopy
from pathlib import Path
from tempfile import TemporaryDirectory

from runtime_governance_contract import (
    GovernanceContractError,
    _load,
    delivery_shape_pre_lock_digest,
    validate_delivery_shape_lock,
    validate_formal_materialization,
    validate_incident_recovery,
    validate_release_readiness,
    validate_truth_resolution,
)


DIGEST = "a" * 64


def truth_record() -> dict[str, object]:
    return {
        "schema": "sliver-truth-resolution/v1",
        "asks_current_executability": True,
        "sources": [
            {
                "id": "product-owner",
                "plane": "product_contract",
                "authority": "adopted_product_contract",
                "freshness": "fresh",
                "relation": "supports",
            },
            {
                "id": "derived-conflict",
                "plane": "product_contract",
                "authority": "derived_document",
                "freshness": "fresh",
                "relation": "conflicts",
            },
            {
                "id": "provider-observation",
                "plane": "external_current_state",
                "authority": "fresh_external_evidence",
                "freshness": "fresh",
                "relation": "supports",
            },
        ],
        "plane_results": [
            {
                "plane": "product_contract",
                "status": "resolved",
                "verdict": "supported",
                "evidence_refs": ["product-owner", "derived-conflict"],
                "conflict_status": "closed",
                "resolution_reason": "The adopted contract owns the requested product behavior.",
            },
            {
                "plane": "external_current_state",
                "status": "resolved",
                "verdict": "unavailable",
                "evidence_refs": ["provider-observation"],
                "conflict_status": "none",
                "resolution_reason": None,
            },
        ],
        "answer_order": ["external_current_state", "product_contract"],
        "overall_status": "resolved",
    }


def formal_record() -> dict[str, object]:
    return {
        "schema": "sliver-formal-materialization/v1",
        "artifact_kind": "render",
        "artifact_identity": "output/lesson.mp4",
        "source_revision": "revision-17",
        "accepted_input_digest": DIGEST,
        "writer_identity": "writer-main",
        "blocking_reviews": [
            {
                "ref": "review-contract",
                "status": "completed",
                "source_revision": "revision-17",
                "accepted_input_digest": DIGEST,
            },
            {
                "ref": "review-visual",
                "status": "completed",
                "source_revision": "revision-17",
                "accepted_input_digest": DIGEST,
            },
        ],
    }


def formal_context() -> dict[str, object]:
    return {
        "expected_artifact_identity": "output/lesson.mp4",
        "expected_source_revision": "revision-17",
        "expected_accepted_input_digest": DIGEST,
        "expected_blocking_review_refs": ["review-contract", "review-visual"],
        "active_writer_identities": ["writer-main"],
    }


def delivery_shape_record() -> dict[str, object]:
    return {
        "schema": "sliver-delivery-shape-lock/v3",
        "phase": "pre_implementation",
        "target_surface": "checkout-summary",
        "non_mechanical": True,
        "owner_paths": ["src/ui/CheckoutSummary.tsx"],
        "constraint_owner_paths": ["src/ui/tokens.ts"],
        "allowed_regions": ["summary-total"],
        "unchanged_regions": ["payment-method", "navigation"],
        "proposed_changed_regions": ["summary-total"],
        "user_task": {
            "primary_user": "account operator",
            "single_job": "confirm the current total before continuing",
            "success_signal": "the confirmed total is visible in the existing summary",
        },
        "interaction_model": {
            "familiar_pattern": "single-step checkout confirmation",
            "user_objects": ["order total", "payment method"],
            "user_actions": ["confirm order total"],
            "expected_results": ["the order continues with the confirmed total"],
            "system_concepts": [
                {
                    "id": "pricing-revision",
                    "disposition": "hidden_internal",
                    "user_need": None,
                    "element_ref": None,
                }
            ],
            "deviation": {
                "status": "conforming",
                "reason": None,
                "evidence_refs": [],
            },
        },
        "journey": {
            "entry": "the operator opens the existing checkout summary",
            "preconditions": ["an order and payment method already exist"],
            "primary_action": "confirm the visible order total",
            "system_response": "continue the existing checkout without exposing pricing internals",
            "success_signal": "the next checkout step opens with the confirmed total",
            "next_action": "continue checkout",
            "boundaries": [
                {"id": "cancel_back", "status": "applicable", "expected": "return without changing the order"},
                {"id": "error_recovery", "status": "applicable", "expected": "keep the order and offer retry"},
                {"id": "refresh_resume", "status": "applicable", "expected": "restore the same checkout step"},
                {"id": "deep_link", "status": "out_of_scope", "expected": "checkout does not support direct deep links"},
                {"id": "role_handoff", "status": "out_of_scope", "expected": "one account operator owns this step"},
            ],
        },
        "stable_reference": {
            "status": "present",
            "role": "finished_product",
            "kind": "repo_path",
            "ref": "src/ui/StableSummary.tsx",
            "sha256": DIGEST,
        },
        "introduced_or_changed_elements": [
            {
                "id": "summary-total",
                "kind": "data_view",
                "user_need": "recognize the total that will be confirmed",
                "source_owner": "contracts/summary.json",
                "visibility": "primary",
                "display_condition": "always",
            }
        ],
        "source_schema_projection": {
            "status": "not_applicable",
            "fields": [],
        },
        "interaction_states": ["default"],
        "acceptance_requirements": {
            "affected_viewports": ["desktop-640x360"],
            "reference_comparison_required": True,
            "dom_semantics_required": True,
            "keyboard_required": False,
        },
        "acceptance_evidence": None,
    }


def delivery_shape_context() -> dict[str, object]:
    record = delivery_shape_record()
    return {
        "project_root": "/synthetic/workspace",
        "expected_target_surface": record["target_surface"],
        "expected_owner_paths": record["owner_paths"],
        "expected_constraint_owner_paths": record["constraint_owner_paths"],
        "expected_phase": "pre_implementation",
        "expected_source_revision": "revision-17",
        "expected_pre_lock_digest": None,
        "expected_source_field_ids": [],
        "expected_stable_reference": deepcopy(record["stable_reference"]),
        "expected_visual_pairs": [],
        "expected_dom_snapshot_refs": [],
        "expected_interaction_refs": [],
        "expected_changed_region_refs": [],
        "expected_unchanged_region_refs": [],
        "expected_independent_review_ref": None,
    }


def delivery_shape_acceptance() -> tuple[dict[str, object], dict[str, object]]:
    record = delivery_shape_record()
    pre_lock_digest = delivery_shape_pre_lock_digest(record)
    pair = {
        "pair_id": "summary-default",
        "reference_artifact": "artifact:reference",
        "candidate_artifact": "artifact:candidate",
        "viewport": "desktop-640x360",
        "state": "default",
        "theme": "light",
    }
    record["phase"] = "acceptance"
    record["pre_lock_digest"] = pre_lock_digest
    record["source_revision"] = "revision-17"
    record["acceptance_evidence"] = {
        "visual_pairs": [pair],
        "dom_snapshot_refs": ["artifact:dom"],
        "interaction_refs": [],
        "changed_region_refs": ["artifact:changed"],
        "unchanged_region_refs": ["artifact:unchanged"],
        "independent_review_ref": "review:independent",
    }
    context = delivery_shape_context()
    context.update(
        expected_phase="acceptance",
        expected_pre_lock_digest=pre_lock_digest,
        expected_visual_pairs=[deepcopy(pair)],
        expected_dom_snapshot_refs=["artifact:dom"],
        expected_changed_region_refs=["artifact:changed"],
        expected_unchanged_region_refs=["artifact:unchanged"],
        expected_independent_review_ref="review:independent",
    )
    return record, context


def spec_trace():
    return [
        {
            "criterion": f"REQ-001/{scenario}",
            "spec_revision": "spec-4",
            "spec_review_ref": "decision:save#counterexample",
            "implementation_ref": "notes.py#save",
            "method": "tdd",
            "test_ref": f"test_notes.py#{test}",
            "before_ref": f"run:16#{test}",
            "red_reason": reason,
            "after_ref": f"run:17#{test}",
            "acceptance_plane": plane,
            "acceptance_ref": acceptance,
            "status": "passed",
        }
        for scenario, test, reason, plane, acceptance in [
            ("SCN-001", "reopen", "missing note", "product_journey", "save-reopen:17"),
            ("SCN-002", "retry", "duplicate note after retry", "product_recovery", "failed-save-retry:17"),
        ]
    ]


def release_record() -> dict[str, object]:
    return {
        "schema": "sliver-release-readiness/v3",
        "spec_trace": spec_trace(),
        "artifact_identity": DIGEST,
        "source_revision": "revision-17",
        "target": "production",
        "funds_mode": "real",
        "risk_lanes": ["money_entitlement"],
        "evidence_planes": {
            "build": {"status": "collected", "evidence_refs": ["build:17"]},
            "runtime": {"status": "collected", "evidence_refs": ["runtime:17"]},
            "protected_boundary": {"status": "collected", "evidence_refs": ["money:17"]},
            "external_current_state": {"status": "collected", "evidence_refs": ["provider:17"]},
            "product_journey": {"status": "collected", "evidence_refs": ["save-reopen:17"]},
            "product_recovery": {"status": "collected", "evidence_refs": ["failed-save-retry:17"]},
            "code_review": {"status": "collected", "evidence_refs": ["boundary-review:17"]},
            "regression": {"status": "collected", "evidence_refs": ["regression-suite:17"]},
            "docs_index": {"status": "collected", "evidence_refs": ["index:17"]},
            "docs_drift": {"status": "collected", "evidence_refs": ["drift:17"]},
            "docs_budget": {"status": "collected", "evidence_refs": ["budget:17"]},
        },
        "protected_controls": {
            "lifecycle_state_effect": {"status": "collected", "evidence_refs": ["state:17"]},
            "idempotency_replay": {"status": "collected", "evidence_refs": ["replay:17"]},
            "failure_recovery": {"status": "collected", "evidence_refs": ["recovery:17"]},
        },
        "verdict": "release_ready",
        "blockers": [],
    }


def release_context(record=None) -> dict[str, object]:
    baseline = record or release_record()
    return {
        "expected_artifact_identity": DIGEST,
        "expected_source_revision": "revision-17",
        "expected_risk_lanes": baseline["risk_lanes"].copy(),
        "expected_target": baseline["target"],
        "expected_funds_mode": baseline["funds_mode"],
        "expected_evidence_planes": deepcopy(baseline["evidence_planes"]),
        "expected_protected_controls": deepcopy(baseline["protected_controls"]),
        "expected_spec_trace": deepcopy(baseline["spec_trace"]),
        "expected_recovery_pairs": {"REQ-001/SCN-001": ["REQ-001/SCN-002"]},
    }


def free_delivery(target="local", verdict="local_ready"):
    record = release_record()
    record.update(target=target, verdict=verdict, risk_lanes=[], funds_mode="none", protected_controls={})
    return record


class TruthResolutionContractsTest(unittest.TestCase):
    def test_current_external_answer_and_closed_conflict_pass(self) -> None:
        validate_truth_resolution(truth_record())

    def test_open_conflict_can_remain_unverified(self) -> None:
        record = truth_record()
        result = record["plane_results"][0]
        result.update(
            status="unverified",
            verdict="unverified",
            conflict_status="open",
            resolution_reason=None,
        )
        record["overall_status"] = "unverified"
        validate_truth_resolution(record)

    def test_open_conflict_cannot_claim_resolved(self) -> None:
        record = truth_record()
        record["plane_results"][0]["conflict_status"] = "open"
        record["plane_results"][0]["resolution_reason"] = None
        with self.assertRaisesRegex(
            GovernanceContractError, "open truth conflict requires unverified"
        ):
            validate_truth_resolution(record)

    def test_current_executable_answer_must_be_first(self) -> None:
        record = truth_record()
        record["answer_order"] = ["product_contract", "external_current_state"]
        with self.assertRaisesRegex(
            GovernanceContractError, "current executable answer must be first"
        ):
            validate_truth_resolution(record)

    def test_external_verdict_requires_fresh_external_evidence(self) -> None:
        record = truth_record()
        record["sources"][2]["authority"] = "stale_external_evidence"
        record["sources"][2]["freshness"] = "stale"
        with self.assertRaisesRegex(
            GovernanceContractError, "external_current_state lacks question-dependent authority"
        ):
            validate_truth_resolution(record)


class FormalMaterializationContractsTest(unittest.TestCase):
    def test_complete_reviews_and_single_writer_pass(self) -> None:
        validate_formal_materialization(formal_record(), formal_context())

    def test_interrupted_review_fails_closed(self) -> None:
        record = formal_record()
        record["blocking_reviews"][0]["status"] = "interrupted"
        with self.assertRaisesRegex(GovernanceContractError, "is not completed"):
            validate_formal_materialization(record, formal_context())

    def test_missing_review_fails_complete_set(self) -> None:
        record = formal_record()
        record["blocking_reviews"].pop()
        with self.assertRaisesRegex(
            GovernanceContractError, "coordinator-authenticated complete review set"
        ):
            validate_formal_materialization(record, formal_context())

    def test_stale_input_invalidates_record(self) -> None:
        record = formal_record()
        record["accepted_input_digest"] = "b" * 64
        with self.assertRaisesRegex(GovernanceContractError, "record is stale"):
            validate_formal_materialization(record, formal_context())

    def test_stale_review_invalidates_record(self) -> None:
        record = formal_record()
        record["blocking_reviews"][1]["source_revision"] = "revision-16"
        with self.assertRaisesRegex(GovernanceContractError, "review is stale"):
            validate_formal_materialization(record, formal_context())

    def test_writer_collision_fails_closed(self) -> None:
        context = formal_context()
        context["active_writer_identities"] = ["writer-main", "writer-other"]
        with self.assertRaisesRegex(GovernanceContractError, "writer collision"):
            validate_formal_materialization(formal_record(), context)

    def test_artifact_identity_cannot_self_authenticate(self) -> None:
        record = formal_record()
        record["artifact_identity"] = "output/other.mp4"
        with self.assertRaisesRegex(GovernanceContractError, "coordinator context"):
            validate_formal_materialization(record, formal_context())


class DeliveryShapeContractsTest(unittest.TestCase):
    def test_bounded_non_mechanical_change_passes(self) -> None:
        validate_delivery_shape_lock(
            delivery_shape_record(), delivery_shape_context()
        )

    def test_bound_acceptance_evidence_passes(self) -> None:
        record, context = delivery_shape_acceptance()
        validate_delivery_shape_lock(record, context)

    def test_change_outside_allowed_regions_fails(self) -> None:
        record = delivery_shape_record()
        record["proposed_changed_regions"] = ["summary-total", "coupon-panel"]
        with self.assertRaisesRegex(GovernanceContractError, "exceeds allowed regions"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_record_without_user_task_and_information_architecture_must_fail(self) -> None:
        record = delivery_shape_record()
        del record["user_task"]
        with self.assertRaisesRegex(
            GovernanceContractError, "user_task|introduced_or_changed_elements"
        ):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_record_without_interaction_model_must_fail(self) -> None:
        record = delivery_shape_record()
        del record["interaction_model"]
        with self.assertRaisesRegex(GovernanceContractError, "interaction_model"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_record_without_complete_journey_boundaries_must_fail(self) -> None:
        record = delivery_shape_record()
        record["journey"]["boundaries"] = record["journey"]["boundaries"][:-1]
        with self.assertRaisesRegex(GovernanceContractError, "journey boundaries"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_hidden_system_concept_cannot_bind_visible_element(self) -> None:
        record = delivery_shape_record()
        concept = record["interaction_model"]["system_concepts"][0]
        concept["element_ref"] = "summary-total"
        concept["user_need"] = "show internal revision"
        with self.assertRaisesRegex(GovernanceContractError, "hidden_internal"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_pattern_deviation_requires_reason_and_evidence(self) -> None:
        record = delivery_shape_record()
        record["interaction_model"]["deviation"] = {
            "status": "evidence_backed",
            "reason": None,
            "evidence_refs": [],
        }
        with self.assertRaisesRegex(GovernanceContractError, "deviation"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_candidate_claimed_runtime_reference_must_not_self_authenticate(self) -> None:
        record = delivery_shape_record()
        record["stable_reference"] = {
            "status": "present",
            "role": "finished_product",
            "kind": "rendered_capture",
            "ref": "artifact:candidate-claimed-reference",
            "sha256": "b" * 64,
        }
        with self.assertRaisesRegex(GovernanceContractError, "context|reference"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_acceptance_without_bound_pre_lock_must_fail(self) -> None:
        record, context = delivery_shape_acceptance()
        context["expected_pre_lock_digest"] = "b" * 64
        with self.assertRaisesRegex(
            GovernanceContractError, "pre-lock digest"
        ):
            validate_delivery_shape_lock(record, context)

    def test_source_projection_must_close_host_fields(self) -> None:
        record = delivery_shape_record()
        record["source_schema_projection"] = {
            "status": "complete",
            "fields": [
                {
                    "source_id": "total",
                    "disposition": "visible",
                    "element_ref": "summary-total",
                }
            ],
        }
        context = delivery_shape_context()
        context["expected_source_field_ids"] = ["total", "internal_revision"]
        with self.assertRaisesRegex(
            GovernanceContractError, "source schema projection"
        ):
            validate_delivery_shape_lock(record, context)

    def test_hidden_internal_element_cannot_claim_visible_condition(self) -> None:
        record = delivery_shape_record()
        record["introduced_or_changed_elements"].append(
            {
                "id": "internal-revision",
                "kind": "status",
                "user_need": "remain internal for diagnostics",
                "source_owner": "contracts/summary.json",
                "visibility": "hidden_internal",
                "display_condition": "always",
            }
        )
        with self.assertRaisesRegex(
            GovernanceContractError, "never_visible"
        ):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_acceptance_cannot_drift_from_pre_lock(self) -> None:
        record, context = delivery_shape_acceptance()
        record["user_task"]["single_job"] = "show every available field"
        with self.assertRaisesRegex(GovernanceContractError, "drifted"):
            validate_delivery_shape_lock(record, context)

    def test_visual_pair_must_match_host_context(self) -> None:
        record, context = delivery_shape_acceptance()
        record["acceptance_evidence"]["visual_pairs"][0][
            "viewport"
        ] = "mobile-240x320"
        with self.assertRaisesRegex(
            GovernanceContractError,
            "reference/candidate viewport, state, and theme must match",
        ):
            validate_delivery_shape_lock(record, context)


def incident_example():
    record = {
        "schema": "sliver-incident-recovery/v1",
        "incident_id": "checkout-17",
        "environment": "drill",
        "source_revision": "revision-18",
        "owner": "duty lead",
        "items": {
            "A": {"status": "resolved", "evidence_ref": "ledger:18#A"},
            "B": {"status": "resolved", "evidence_ref": "ledger:18#B"},
        },
    }
    context = {
        "expected_incident_id": "checkout-17",
        "expected_environment": "drill",
        "expected_source_revision": "revision-18",
        "checks": {
            name: {"status": "collected", "evidence_refs": [f"drill:18#{name}"]}
            for name in ("scope", "authority", "contained", "cause", "new_journey", "observation")
        },
        "expected_items": {
            "A": {"status": "resolved", "evidence_ref": "ledger:18#A"},
            "B": {"status": "resolved", "evidence_ref": "ledger:18#B"},
        },
    }
    return record, context


class IncidentRecoveryContractsTest(unittest.TestCase):
    def run_recovery(self, record, context):
        with TemporaryDirectory() as folder:
            root = Path(folder)
            for name, value in (("record", record), ("context", context)):
                (root / name).write_text(json.dumps(value), encoding="utf-8")
            return subprocess.run(
                [sys.executable, "-B", str(Path(__file__).with_name("runtime_governance_contract.py")),
                 "--kind", "recovery", "--record", "record", "--context", "context"],
                cwd=root, capture_output=True, text=True, encoding="utf-8", check=False,
            )

    def test_paid_without_order_requires_reconciliation_even_after_new_orders_work(self) -> None:
        record, context = incident_example()
        done = self.run_recovery(record, context)
        self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
        self.assertIn("verdict=recovered", done.stdout)
        context["expected_items"]["B"] = {"status": "pending", "evidence_ref": "paid-without-order:B"}
        record["items"]["B"] = dict(
            context["expected_items"]["B"], owner="duty lead", due="2026-12-13T21:00:00+08:00",
            next_check="compare payment, order, booking and retry log",
        )
        pending = self.run_recovery(record, context)
        self.assertEqual(pending.returncode, 2, pending.stdout + pending.stderr)
        self.assertIn("verdict=open", pending.stdout)
        self.assertIn("pending=1", pending.stdout)
        del record["items"]["B"]
        omitted = self.run_recovery(record, context)
        self.assertEqual(omitted.returncode, 1)
        self.assertIn("affected items", omitted.stdout)

    def test_recovery_receipt_identifies_incident_and_environment_on_an_escaped_line(self) -> None:
        for environment in ("drill", "production"):
            record, context = incident_example()
            context["expected_environment"] = record["environment"] = environment
            context["expected_source_revision"] = record["source_revision"] = "rev-18\nnext"
            done = self.run_recovery(record, context)
            self.assertEqual(done.returncode, 0, done.stdout + done.stderr)
            receipt = done.stdout.splitlines()[0]
            for field in ("incident_id", "environment", "source_revision"):
                self.assertIn(f"{field}={json.dumps(record[field])}", receipt)

    def test_missing_authority_cannot_close_a_reconciled_incident(self) -> None:
        record, context = incident_example()
        context["checks"].pop("authority", None)
        with self.assertRaisesRegex(GovernanceContractError, "authority"):
            validate_incident_recovery(record, context)
        context["checks"]["authority"] = {"status": "unverified", "evidence_refs": []}
        record["follow_up"] = {"due": "2026-12-13T21:00:00+08:00", "next_check": "verify approval"}
        result = self.run_recovery(record, context)
        self.assertEqual(result.returncode, 2, result.stdout + result.stderr)
        self.assertIn("verdict=open pending=0 gaps=authority", result.stdout)
        self.assertIn('environment="drill"', result.stdout)

    def test_checks_need_separate_results_even_when_sharing_one_report(self) -> None:
        record, context = incident_example()
        for check in context["checks"].values():
            check["evidence_refs"].append("drill:18")
        self.assertEqual(validate_incident_recovery(record, context)["verdict"], "recovered")
        for refs in (["drill:18"], [" ledger:18#A "], [" drill:18#scope ", "drill:18"]):
            context["checks"]["cause"]["evidence_refs"] = refs
            with self.subTest(refs=refs), self.assertRaisesRegex(GovernanceContractError, "distinct"):
                validate_incident_recovery(record, context)
        record["items"].clear()
        context["expected_items"].clear()
        for check in context["checks"].values():
            check["evidence_refs"] = ["homepage:ok"]
        with self.assertRaisesRegex(GovernanceContractError, "distinct"):
            validate_incident_recovery(record, context)

    def test_incomplete_business_checks_require_follow_up_even_with_no_known_orders(self) -> None:
        for name in ("scope", "authority", "cause", "contained", "new_journey", "observation"):
            record, context = incident_example()
            record["items"].clear()
            context["expected_items"].clear()
            self.assertEqual(validate_incident_recovery(record, context)["verdict"], "recovered")
            context["checks"][name] = {"status": "unverified", "evidence_refs": []}
            with self.subTest(name=name), self.assertRaisesRegex(GovernanceContractError, "follow_up"):
                validate_incident_recovery(record, context)
            record["follow_up"] = {"due": "2026-12-13T21:00:00+08:00", "next_check": "verify " + name}
            self.assertEqual(validate_incident_recovery(record, context),
                             {"verdict": "open", "pending": 0, "gaps": [name]})

    def test_incident_rejects_mismatched_items_stale_results_and_reused_evidence(self) -> None:
        record, context = incident_example()
        for key in ("incident_id", "environment", "source_revision"):
            with self.subTest(key=key), self.assertRaisesRegex(GovernanceContractError, key):
                validate_incident_recovery(dict(record, **{key: "wrong"}), context)
        items = record["items"]
        for invalid in ({"A": items["A"], "C": items["B"]}, {"A": items["B"], "B": items["A"]}):
            with self.assertRaises(GovernanceContractError):
                validate_incident_recovery(dict(record, items=invalid), context)
        for key in (" A ", "C"):
            record, context = incident_example()
            record["items"][key] = context["expected_items"][key] = record["items"]["A"]
            with self.subTest(key=key), self.assertRaises(GovernanceContractError):
                validate_incident_recovery(record, context)
        record, context = incident_example()
        context["checks"]["scope"] = {"status": "collected", "evidence_refs": []}
        with self.assertRaisesRegex(GovernanceContractError, "scope"):
            validate_incident_recovery(record, context)

    def test_pending_order_needs_an_actionable_handoff(self) -> None:
        record, context = incident_example()
        context["expected_items"]["A"]["status"] = "pending"
        with self.assertRaisesRegex(GovernanceContractError, "reconciliation"):
            validate_incident_recovery(record, context)
        pending = dict(context["expected_items"]["A"], owner="ops", due="2026-12-13T22:00:00+08:00",
                       next_check="verify order against payment")
        for field in ("owner", "due", "next_check"):
            record["items"]["A"] = {k: v for k, v in pending.items() if k != field}
            with self.subTest(field=field), self.assertRaisesRegex(GovernanceContractError, field):
                validate_incident_recovery(record, context)
        for due in ("", "soon", "2026-12-13", "2026-13-40T20:00:00Z"):
            record["items"]["A"] = dict(pending, due=due)
            with self.subTest(due=due), self.assertRaisesRegex(GovernanceContractError, "due"):
                validate_incident_recovery(record, context)


class ReleaseReadinessContractsTest(unittest.TestCase):
    def test_conflicting_status_cannot_be_overwritten_during_load(self) -> None:
        with TemporaryDirectory() as folder:
            path = Path(folder) / "record.json"
            body = json.dumps(free_delivery()).replace(
                '"status": "passed"', '"status": "failed", "status": "passed"', 1
            )
            path.write_text(body, encoding="utf-8")
            with self.assertRaisesRegex(GovernanceContractError, "duplicate.*status"):
                _load(path, "record")

    def test_ready_requires_distinct_journey_and_recovery_even_if_both_lists_omit_one(self) -> None:
        for index in (0, 1):
            record = free_delivery()
            record["spec_trace"].pop(index)
            with self.subTest(index=index), self.assertRaisesRegex(GovernanceContractError, "spec_trace"):
                validate_release_readiness(record, release_context(record))

        record = free_delivery()
        success, recovery = record["spec_trace"]
        recovery["acceptance_ref"] = success["acceptance_ref"]
        record["evidence_planes"]["product_recovery"]["evidence_refs"] = [recovery["acceptance_ref"]]
        with self.assertRaisesRegex(GovernanceContractError, "distinct acceptance"):
            validate_release_readiness(record, release_context(record))

    def test_high_impact_requires_reviewed_recovery_pairs(self) -> None:
        for record in (release_record(), free_delivery("production", "release_ready")):
            context = release_context(record)
            context.pop("expected_recovery_pairs", None)
            with self.subTest(funds=record["funds_mode"]), self.assertRaisesRegex(
                GovernanceContractError, "expected_recovery_pairs"
            ):
                validate_release_readiness(record, context)
            record.update(verdict="defer", blockers=["risk review pending"])
            validate_release_readiness(record, context)

    def test_last_slot_needs_the_planned_race_and_retry_not_an_unrelated_failure(self) -> None:
        record = free_delivery("internal", "sandbox_ready")
        normal, unrelated = record["spec_trace"]
        normal.update(criterion="book", acceptance_ref="booking:17#confirmed")
        record["evidence_planes"]["product_journey"]["evidence_refs"] = [normal["acceptance_ref"]]
        pairs = {"book": ["last-slot", "lost-reply"]}
        for case in pairs["book"]:
            context = dict(release_context(record), expected_recovery_pairs=pairs)
            with self.subTest(missing=case), self.assertRaisesRegex(GovernanceContractError, case):
                validate_release_readiness(record, context)
            ref = f"booking:17#{case}"
            record["spec_trace"].append(dict(
                unrelated, criterion=case, test_ref=f"test_booking#{case}",
                red_reason="duplicate reservation", acceptance_ref=ref,
            ))
            record["evidence_planes"]["product_recovery"]["evidence_refs"].append(ref)
        validate_release_readiness(record, dict(release_context(record), expected_recovery_pairs=pairs))
        for invalid in ([], {}, {"book": []}, {"book": ["book"]}, {"last-slot": ["lost-reply"]},
                        {"book": ["last-slot"], " book ": ["lost-reply"]},
                        {"unknown": ["last-slot"]}, {"book": ["last-slot", " last-slot"]}):
            context = dict(release_context(record), expected_recovery_pairs=invalid)
            with self.subTest(invalid=invalid), self.assertRaisesRegex(GovernanceContractError, "recovery_pairs"):
                validate_release_readiness(record, context)

    def test_internal_sandbox_checks_normalized_risk_lanes(self) -> None:
        record = release_record()
        record.update(target="internal", verdict="sandbox_ready", funds_mode="sandbox",
                      risk_lanes=[" money_entitlement "])
        context = release_context(record)
        context["expected_risk_lanes"] = ["money_entitlement"]
        context.pop("expected_recovery_pairs")
        with self.assertRaisesRegex(GovernanceContractError, "expected_recovery_pairs"):
            validate_release_readiness(record, context)

    def test_ordinary_local_v3_without_extra_risk_mapping_still_works(self) -> None:
        record = free_delivery()
        context = release_context(record)
        context.pop("expected_recovery_pairs")
        validate_release_readiness(record, context)

    def test_trace_separates_red_from_acceptance_and_recovery_from_success(self) -> None:
        record = free_delivery()
        normal, recovery = record["spec_trace"]
        for change in (
            {"before_ref": " " + recovery["acceptance_ref"]},
            {"acceptance_ref": normal["acceptance_ref"]},
            {"acceptance_plane": "regression", "acceptance_ref": "regression-suite:17"},
        ):
            candidate = dict(record, spec_trace=[normal, dict(recovery, **change)])
            with self.subTest(change=change), self.assertRaisesRegex(GovernanceContractError, "SCN-002"):
                validate_release_readiness(candidate, release_context(candidate))

    def test_trace_rejects_conflicting_results_for_the_same_test_run(self) -> None:
        record = free_delivery()
        normal, recovery = record["spec_trace"]
        recovery.update(test_ref=" " + normal["test_ref"], before_ref=normal["after_ref"] + " ")
        for rows in ([normal, recovery], [recovery, normal]):
            candidate = dict(record, spec_trace=rows)
            with self.subTest(first=rows[0]["criterion"]), self.assertRaisesRegex(
                GovernanceContractError, "conflicting test results"
            ):
                validate_release_readiness(candidate, release_context(candidate))

        # 同一轮可以包含成败不同的测试，同一测试的相同结果可以支持多条规格。
        recovery["test_ref"] = "test_notes.py#retry"
        validate_release_readiness(record, release_context(record))
        recovery.update(test_ref=normal["test_ref"], before_ref=normal["before_ref"],
                        after_ref=normal["after_ref"], red_reason=normal["red_reason"])
        validate_release_readiness(record, release_context(record))

    def test_exception_requires_eligible_scope_and_prior_approval(self) -> None:
        record = free_delivery()
        row = record["spec_trace"][0]
        row.pop("red_reason")
        row.update(method="approved_exception", basis_ref="approval:before")
        for change in (
            {}, {"exception_kind": "no_tests"},
            {"exception_kind": "config", "basis_ref": row["after_ref"]},
            {"exception_kind": "prototype", "basis_ref": row["acceptance_ref"]},
        ):
            candidate = dict(record, spec_trace=[dict(row, **change)])
            with self.subTest(change=change), self.assertRaisesRegex(GovernanceContractError, "SCN-001"):
                validate_release_readiness(candidate, release_context(candidate))

    def test_trace_covers_exact_reviewed_scope_independent_of_order(self) -> None:
        record = free_delivery()
        context = release_context(record)
        first, second = record["spec_trace"]
        record["spec_trace"].reverse()
        validate_release_readiness(record, context)
        for rows in ([], [first], [first, first], [first, second, dict(first, criterion="extra")]):
            with self.subTest(rows=rows), self.assertRaisesRegex(GovernanceContractError, "spec_trace"):
                validate_release_readiness(dict(record, spec_trace=rows), context)
        for field in ("criterion", "spec_revision", "test_ref", "implementation_ref", "after_ref"):
            altered = dict(second, **{field: "old"})
            with self.subTest(field=field), self.assertRaisesRegex(GovernanceContractError, "SCN-002"):
                validate_release_readiness(dict(record, spec_trace=[first, altered]), context)

    def test_trace_requires_real_red_review_and_verified_acceptance(self) -> None:
        record = free_delivery()
        row = record["spec_trace"][0]
        for change in (
            {"status": "covered"}, {"status": "unverified"}, {"spec_review_ref": " "},
            {"implementation_ref": ""}, {"test_ref": ""}, {"red_reason": " "},
            {"before_ref": row["after_ref"]}, {"after_ref": ""},
            {"acceptance_ref": "unrelated:15"}, {"method": "skip"},
        ):
            candidate = dict(record, spec_trace=[dict(row, **change)])
            with self.subTest(change=change), self.assertRaisesRegex(GovernanceContractError, "SCN-001"):
                validate_release_readiness(candidate, release_context(candidate))
        for rows in ([], [row, row]):
            candidate = dict(record, spec_trace=rows)
            with self.assertRaisesRegex(GovernanceContractError, "spec_trace"):
                validate_release_readiness(candidate, release_context(candidate))

    def test_non_tdd_proof_cannot_replace_required_red(self) -> None:
        for method in ("preserved", "visual", "approved_exception"):
            record = free_delivery()
            context = release_context(record)
            row = record["spec_trace"][0]
            row.pop("red_reason")
            row.update(method=method, basis_ref="review:17#scope")
            if method == "approved_exception":
                row["exception_kind"] = "generated"
            with self.assertRaisesRegex(GovernanceContractError, "SCN-001"):
                validate_release_readiness(record, context)
            validate_release_readiness(record, release_context(record))
            row["basis_ref"] = " "
            with self.assertRaisesRegex(GovernanceContractError, "SCN-001"):
                validate_release_readiness(record, release_context(record))

    def test_pending_trace_can_defer_but_cannot_claim_delivery(self) -> None:
        record = free_delivery()
        context = release_context(record)
        record["spec_trace"].clear()
        with self.assertRaisesRegex(GovernanceContractError, "spec_trace"):
            validate_release_readiness(record, context)
        record.update(verdict="defer", blockers=["retest required"])
        validate_release_readiness(record, context)

    def test_v2_without_individual_proofs_needs_reverification(self) -> None:
        record = free_delivery(verdict="defer")
        record["blockers"] = ["retest required"]
        context = release_context(record)
        record.pop("spec_trace")
        context.pop("expected_spec_trace")
        context.pop("expected_recovery_pairs")
        record["schema"] = "sliver-release-readiness/v2"
        validate_release_readiness(record, context)
        record.update(verdict="artifact_only", blockers=[])
        validate_release_readiness(record, context)
        record.update(verdict="local_ready")
        with self.assertRaisesRegex(GovernanceContractError, "v3"):
            validate_release_readiness(record, context)

    def test_control_cannot_mask_a_failed_product_check(self) -> None:
        record = free_delivery()
        record["protected_controls"]["product_recovery"] = record["evidence_planes"]["product_recovery"]
        record["evidence_planes"]["product_recovery"] = {"status": "failed", "evidence_refs": []}
        with self.assertRaisesRegex(GovernanceContractError, "product_recovery"):
            validate_release_readiness(record, release_context(record))

    def test_offline_storage_requires_data_proof_but_no_external_service(self) -> None:
        record = free_delivery()
        record["risk_lanes"] = ["persistent_data_schema"]
        exempt = {"status": "not_applicable", "reason": "Offline local storage",
                  "evidence_refs": ["architecture:17"]}
        record["evidence_planes"]["external_current_state"] = exempt
        validate_release_readiness(record, release_context(record))
        invalid = deepcopy(record)
        invalid["evidence_planes"]["protected_boundary"] = exempt
        with self.assertRaises(GovernanceContractError):
            validate_release_readiness(invalid, release_context(invalid))
        record["risk_lanes"].append("external_provider_effect")
        with self.assertRaises(GovernanceContractError):
            validate_release_readiness(record, release_context(record))

    def test_v2_requires_artifact_digest_and_well_formed_host_input(self) -> None:
        record = free_delivery()
        context = release_context(record)
        context["expected_artifact_identity"] = record["artifact_identity"] = "dist/application"
        with self.assertRaisesRegex(GovernanceContractError, "SHA-256"):
            validate_release_readiness(record, context)
        record = free_delivery(verdict="defer")
        record["blockers"] = ["not yet reviewed"]
        for field in ("expected_evidence_planes", "expected_protected_controls"):
            context = release_context(record)
            context[field] = None
            with self.assertRaises(GovernanceContractError):
                validate_release_readiness(record, context)

    def test_ready_scope_is_independent_of_funds(self) -> None:
        for target, permitted in (
            ("local", "local_ready"), ("demo", "sandbox_ready"),
            ("internal", "sandbox_ready"), ("production", "release_ready"),
        ):
            for funds in ("none", "sandbox", "real"):
                for verdict in ("local_ready", "sandbox_ready", "release_ready"):
                    with self.subTest(target=target, funds=funds, verdict=verdict):
                        record = free_delivery() if funds == "none" else release_record()
                        record.update(target=target, funds_mode=funds, verdict=verdict)
                        context = release_context(record)
                        if verdict == permitted and not (funds == "sandbox" and target == "production"):
                            validate_release_readiness(record, context)
                        else:
                            with self.assertRaises(GovernanceContractError):
                                validate_release_readiness(record, context)

    def test_both_sides_omitting_money_lane_cannot_bypass_controls(self) -> None:
        for funds in ("sandbox", "real"):
            record = free_delivery("internal", "sandbox_ready")
            record["funds_mode"] = funds
            context = release_context(record)
            with self.assertRaisesRegex(GovernanceContractError, "money_entitlement"):
                validate_release_readiness(record, context)
            record.update(verdict="defer", blockers=["money classification missing"])
            validate_release_readiness(record, context)

    def test_each_control_and_each_applicable_plane_is_required(self) -> None:
        for original in (free_delivery(), release_record()):
            for section in ("evidence_planes", "protected_controls"):
                for key in original[section]:
                    for status in ("unverified", "failed"):
                        with self.subTest(section=section, key=key, status=status):
                            record = deepcopy(original)
                            record[section][key] = {"status": status, "evidence_refs": []}
                            context = release_context(record)
                            with self.assertRaises(GovernanceContractError):
                                validate_release_readiness(record, context)
                            record.update(verdict="block", blockers=[key])
                            validate_release_readiness(record, context)

    def test_local_entitlements_without_cash_still_need_controls(self) -> None:
        record = free_delivery()
        record["risk_lanes"] = ["money_entitlement"]
        with self.assertRaisesRegex(GovernanceContractError, "controls are incomplete"):
            validate_release_readiness(record, release_context(record))

    def test_host_binds_scope_version_and_independently_reviewed_evidence(self) -> None:
        for field, value in (("target", "internal"), ("funds_mode", "none"),
                             ("source_revision", "old"), ("artifact_identity", "other")):
            context = release_context()
            context["expected_" + field] = value
            with self.assertRaises(GovernanceContractError):
                validate_release_readiness(release_record(), context)
        for section, key in (("evidence_planes", "code_review"), ("protected_controls", "failure_recovery")):
            record = release_record()
            record[section][key]["evidence_refs"] = ["stale:16"]
            with self.assertRaisesRegex(GovernanceContractError, "evidence does not match"):
                validate_release_readiness(record, release_context())

    def test_native_checks_and_documented_non_applicability(self) -> None:
        record = free_delivery()
        planes = record["evidence_planes"]
        planes["docs_index"]["evidence_refs"] = ["manual:path-and-title-review:17"]
        planes["docs_drift"]["evidence_refs"] = ["python:unittest:17"]
        exempt = {"status": "not_applicable", "reason": "No document size policy",
                  "evidence_refs": ["policy:17"]}
        planes["docs_budget"] = exempt
        validate_release_readiness(record, release_context(record))
        with self.assertRaises(GovernanceContractError):
            validate_release_readiness(record, release_context(free_delivery()))
        for key in ("product_recovery", "code_review", "regression", "product_journey", "build"):
            invalid = deepcopy(record)
            invalid["evidence_planes"][key] = exempt
            with self.assertRaises(GovernanceContractError):
                validate_release_readiness(invalid, release_context(invalid))
        exempt["reason"] = " "
        with self.assertRaises(GovernanceContractError):
            validate_release_readiness(record, release_context(record))

    def test_artifact_only_needs_build_but_cannot_claim_quality_or_funds(self) -> None:
        record = free_delivery(verdict="artifact_only")
        record["spec_trace"] = []
        for key in record["evidence_planes"]:
            if key != "build":
                record["evidence_planes"][key] = {"status": "unverified", "evidence_refs": []}
        validate_release_readiness(record, release_context(record))
        for funds in ("sandbox", "real"):
            invalid = dict(record, funds_mode=funds)
            with self.assertRaises(GovernanceContractError):
                validate_release_readiness(invalid, release_context(invalid))
        record["evidence_planes"]["build"] = {"status": "failed", "evidence_refs": []}
        with self.assertRaises(GovernanceContractError):
            validate_release_readiness(record, release_context(record))

    def test_legacy_record_can_defer_but_needs_current_proof_for_readiness(self) -> None:
        record = release_record()
        record.pop("spec_trace")
        record["schema"] = "sliver-release-readiness/v1"
        record["artifact_identity"] = "dist/application"
        keys = ("build", "runtime", "protected_boundary", "external_current_state")
        record["evidence_planes"] = {key: record["evidence_planes"][key] for key in keys}
        context = {key: release_context()[key] for key in (
            "expected_artifact_identity", "expected_source_revision", "expected_risk_lanes"
        )}
        context["expected_artifact_identity"] = record["artifact_identity"]
        with self.assertRaisesRegex(GovernanceContractError, "v2"):
            validate_release_readiness(record, context)
        record.update(verdict="defer", blockers=["quality not yet checked"])
        validate_release_readiness(record, context)

    def test_real_funds_release_with_complete_evidence_passes(self) -> None:
        validate_release_readiness(release_record(), release_context())

    def test_build_green_cannot_authorize_real_funds_test(self) -> None:
        record = release_record()
        record["evidence_planes"]["protected_boundary"] = {
            "status": "unverified",
            "evidence_refs": [],
        }
        record["protected_controls"]["idempotency_replay"] = {
            "status": "unverified",
            "evidence_refs": [],
        }
        record["verdict"] = "release_ready"
        with self.assertRaisesRegex(
            GovernanceContractError, "real-funds readiness requires collected protected evidence"
        ):
            validate_release_readiness(record, release_context(record))

    def test_real_funds_gap_may_be_reported_as_deferred(self) -> None:
        record = release_record()
        record["evidence_planes"]["protected_boundary"] = {
            "status": "unverified",
            "evidence_refs": [],
        }
        record["protected_controls"]["failure_recovery"] = {
            "status": "unverified",
            "evidence_refs": [],
        }
        record["verdict"] = "defer"
        record["blockers"] = ["failure recovery remains unverified"]
        validate_release_readiness(record, release_context())

    def test_candidate_cannot_hide_expected_money_lane(self) -> None:
        record = release_record()
        record["risk_lanes"] = []
        with self.assertRaisesRegex(GovernanceContractError, "risk lanes do not match host context"):
            validate_release_readiness(record, release_context())

    def test_allowed_and_unchanged_regions_cannot_overlap(self) -> None:
        record = delivery_shape_record()
        record["unchanged_regions"] = ["summary-total"]
        with self.assertRaisesRegex(GovernanceContractError, "must be disjoint"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_owner_path_traversal_fails(self) -> None:
        record = delivery_shape_record()
        record["owner_paths"] = ["../outside.tsx"]
        with self.assertRaisesRegex(GovernanceContractError, "repository-relative"):
            validate_delivery_shape_lock(record, delivery_shape_context())

    def test_missing_stable_reference_requires_constraint_owners(self) -> None:
        record = delivery_shape_record()
        record["stable_reference"] = {
            "status": "absent",
            "role": "constraint_set",
            "kind": "none",
            "ref": None,
            "sha256": None,
        }
        record["constraint_owner_paths"] = []
        context = delivery_shape_context()
        context["expected_constraint_owner_paths"] = []
        context["expected_stable_reference"] = deepcopy(
            record["stable_reference"]
        )
        with self.assertRaisesRegex(
            GovernanceContractError, "stable reference or constraint owners"
        ):
            validate_delivery_shape_lock(record, context)


if __name__ == "__main__":
    unittest.main()
