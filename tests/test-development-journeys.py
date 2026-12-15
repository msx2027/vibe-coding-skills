"""四种预约项目场景。用现有阶段、接手、设计、发布和救援判断器回放，不连接真实收款服务。"""

from copy import deepcopy
from pathlib import Path
import sys
import unittest
from tempfile import TemporaryDirectory

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "governance/sliver-core/scripts"))

from runtime_decision_contract import ContractError, validate_effect
from runtime_governance_contract import (
    GovernanceContractError,
    delivery_shape_pre_lock_digest,
    validate_delivery_shape_lock,
)
from test_foundation_guardrail_contracts import MappedDocumentTests
from test_runtime_governance_contracts import (
    IncidentRecoveryContractsTest,
    ReleaseReadinessContractsTest,
    delivery_shape_acceptance,
    delivery_shape_record,
)
from test_stage_v2_contracts import StageV2ContractTests, stage_v2_text


class BookingJourneys(unittest.TestCase):
    def setUp(self):
        folder = TemporaryDirectory()
        self.addCleanup(folder.cleanup)
        self.root = Path(folder.name)
        self.stage = StageV2ContractTests()
        self.authorized = "original_request_authorized:用户明确批准本轮免费预约"

    def test_startup_failure_blocks_work_until_baseline_is_verified(self):
        ready = stage_v2_text(scope_authorization=self.authorized)
        blocked = ready.replace(
            "not_required:current repository evidence closes the owner decision",
            "unverified_blocking:启动失败，先诊断旧版再重试",
        )
        self.stage.write_stage(self.root, blocked)
        failed = self.stage.check(self.root, "execute")
        self.assertFalse(failed["ok"])
        self.assertIn("blocking research evidence is unresolved", failed["stage_gate_blockers"])
        self.stage.write_stage(self.root, ready)
        self.assertTrue(self.stage.check(self.root, "execute")["ok"])

    def test_resume_only_approved_booking_not_deposit_draft(self):
        approved = delivery_shape_record()
        approved["user_task"]["single_job"] = "A 免费预约"
        lock = delivery_shape_pre_lock_digest(approved)
        record, context = delivery_shape_acceptance()
        context["expected_pre_lock_digest"] = record["pre_lock_digest"] = lock
        record["user_task"] = approved["user_task"]
        validate_delivery_shape_lock(record, context)
        draft = deepcopy(record)
        draft["user_task"]["single_job"] = "B 定金页试稿"
        with self.assertRaisesRegex(GovernanceContractError, "drifted"):
            validate_delivery_shape_lock(draft, context)
        validate_delivery_shape_lock(record, context)

    def test_pending_reschedule_blocks_execute_and_closeout(self):
        for gate in ("execute", "closeout"):
            with self.subTest(gate=gate):
                options = {"scope_authorization": self.authorized}
                if gate == "closeout":
                    options.update(result_status="completed", truth_writeback="complete",
                                   evidence_refs="[reservation-test-17]")
                pending = stage_v2_text(product_decision="pending:预约已验，改期仍待验", **options)
                self.stage.write_stage(self.root, pending)
                result = self.stage.check(self.root, gate)
                self.assertFalse(result["ok"], result)
                self.assertEqual(result["stage_gate_blockers"], ["product decision is still pending"])
                confirmed = stage_v2_text(product_decision="confirmed:预约和改期均已验收", **options)
                self.stage.write_stage(self.root, confirmed)
                self.assertTrue(self.stage.check(self.root, gate)["ok"])

    def test_preview_and_local_repair_cannot_authorize_payment_or_refund(self):
        for action, target in (("real_cost", "收取预约定金"), ("real_cost", "退回漏单 B 款项"),
                               ("production_change", "补写真实订单 B")):
            with self.subTest(target=target):
                effect = dict(action=action, exact_target=target, effect_class="controlled",
                              required_tier="critical_operation", granted_tier="local_reversible",
                              authorization_status="satisfied", authorization_evidence="仅授权本地演练",
                              recovery_known=True, health_and_stop_required=True)
                with self.assertRaisesRegex(ContractError, "granted_tier is below"):
                    validate_effect(effect)
                approved = dict(effect, granted_tier="critical_operation", authorization_evidence="演练记录中已逐项批准")
                self.assertEqual(validate_effect(approved)["exact_target"], target)


# 复用同一批业务夹具和反例。每组必须真正运行，任一失败或跳过都中止验证。
journeys = {
    "从零开发": [
        StageV2ContractTests("test_execute_requires_current_scope_authorization"),
        ReleaseReadinessContractsTest("test_last_slot_needs_the_planned_race_and_retry_not_an_unrelated_failure"),
    ],
    "接手旧项目": [
        MappedDocumentTests("test_only_due_documents_and_optional_roles_are_checked"),
        MappedDocumentTests("test_adoption_uses_custom_paths_and_formal_template_headings"),
        BookingJourneys("test_startup_failure_blocks_work_until_baseline_is_verified"),
    ],
    "持续迭代": [
        BookingJourneys("test_resume_only_approved_booking_not_deposit_draft"),
        BookingJourneys("test_pending_reschedule_blocks_execute_and_closeout"),
        ReleaseReadinessContractsTest("test_pending_trace_can_defer_but_cannot_claim_delivery"),
    ],
    "故障救援": [
        IncidentRecoveryContractsTest("test_paid_without_order_requires_reconciliation_even_after_new_orders_work"),
        IncidentRecoveryContractsTest("test_incomplete_business_checks_require_follow_up_even_with_no_known_orders"),
        IncidentRecoveryContractsTest("test_missing_authority_cannot_close_a_reconciled_incident"),
        BookingJourneys("test_preview_and_local_repair_cannot_authorize_payment_or_refund"),
    ],
}

if __name__ == "__main__":
    total = 0
    for name, cases in journeys.items():
        print(name, flush=True)
        result = unittest.TextTestRunner(stream=sys.stdout).run(unittest.TestSuite(cases))
        if not result.wasSuccessful() or result.skipped or result.expectedFailures or result.testsRun != len(cases) or not cases:
            sys.exit(1)
        total += result.testsRun
    print(f"journeys={len(journeys)} tests={total}")
