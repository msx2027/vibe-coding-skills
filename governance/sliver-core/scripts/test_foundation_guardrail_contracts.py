#!/usr/bin/env python3
"""Positive and mutation tests for the foundation evidence contract."""

from __future__ import annotations

from datetime import date, timedelta
import json
from pathlib import Path
import re
import subprocess
import sys
import tempfile
import unittest
from unittest.mock import patch


ROOT = Path(__file__).resolve().parents[1]
sys.path.insert(0, str(ROOT / "scripts"))

import check_project_guardrails  # noqa: E402
from validation_support import UTF8_SUBPROCESS_KWARGS, utf8_child_env  # noqa: E402


class FoundationGuardrailContractTests(unittest.TestCase):
    maxDiff = None

    def write_fixture(self, root: Path, *, status: str = "recommendation_ready") -> Path:
        truth = root / "dev-docs"
        truth.mkdir(parents=True)
        today = date.today().isoformat()
        confirmed = status == "implementation_ready"
        confirmation = (
            "confirmed: CONF-001 records product cost and downtime acceptance"
            if confirmed
            else "pending: CONF-001 still requires product cost and downtime acceptance"
        )
        consequence_decision = "confirmed" if confirmed else "pending"
        architecture_status = "implementation_ready" if confirmed else "blocked"
        (truth / "architecture.md").write_text(
            f"# Architecture\n\n## 当前架构\n\n- foundation_decision_status: {architecture_status}\n",
            encoding="utf-8",
        )
        technical = f"""# Technical Selection Decision

## Foundation Decision Control

- schema: sliver-foundation/v1
- decision_status: {status}
- source_coverage: complete
- blocking_unknowns: none
- source_conflicts: none
- network_evidence: verified_current: https://docs.djangoproject.com/en/5.2/ checked {today}
- poc_status: not_required: official documentation closes all material decision uncertainty
- user_confirmation_scope: product_consequences_only
- product_consequence_confirmation: {confirmation}
- recommendation: primary
- decision_record: complete: DEC-001 records the evidence-backed primary combination

## Source Coverage

| Category | Source | Status | Evidence |
| --- | --- | --- | --- |
| product_scope | Product boundary and first workflow | confirmed | dev-docs/project-brief.md section First Workflow |
| users_outcomes | User roles and visible outcome | confirmed | conversation record USER-2026-07-16 |
| roadmap_boundaries | Current and confirmed evolution | confirmed | dev-docs/project-brief.md section Evolution Boundary |
| existing_system | Existing code and inherited constraints | not_applicable | greenfield project has no inherited runtime |
| runtime_operations | Runtime and delivery constraints | confirmed | operations record OPS-001 names one managed process |
| data_security_compliance | Data security and compliance | confirmed | security decision SEC-001 records account isolation |
| platform_organization | Platform cost and team ownership | confirmed | ownership record ORG-001 names one product team |

## Architecture Drivers

| Driver | Business Priority | Architecture Impact | Source Evidence | Failure Consequence |
| --- | --- | --- | --- | --- |
| One product team must operate the service | High for current delivery | Prefer one deployable modular process | ownership record ORG-001 | Extra services would add unsupported operations work |

## Quality Attribute Scenarios

| Attribute | Source | Stimulus | Artifact | Environment | Response | Measure | Priority |
| --- | --- | --- | --- | --- | --- | --- | --- |
| Reliability | Product owner | A process restarts | Web application | Managed production | Recover through platform restart | Service returns within two minutes | High business priority |

## Pattern Axes

| Axis | Current Choice | Scope | Driver Fit | Rejected Alternative | Upgrade Trigger |
| --- | --- | --- | --- | --- | --- |
| 部署拓扑 | 模块化单体 | 当前产品服务 | 单团队可独立运维 | 拒绝微服务因为没有独立团队 owner | 多团队独立发布需求出现 |
| 内部代码组织 | Django 原生应用边界 | 服务端模块 | 遵循框架生命周期 | 拒绝额外 Clean 包装层 | 原生边界无法隔离依赖 |
| 领域建模 | 事务脚本与局部领域服务 | 当前简单业务 | 复杂度与规则匹配 | 拒绝全量 DDD 聚合 | 跨实体不变量显著增加 |
| 数据与一致性 | 单库事务 owner | 核心写路径 | 满足当前一致性需求 | 拒绝分布式事务 | 独立数据 owner 成立 |
| 模块通信 | 进程内同步调用 | 当前模块 | 最低运维成本 | 拒绝消息队列 | 可靠异步成为产品要求 |
| 客户端接口 | 通用 JSON API | Web 客户端 | 一个客户端契约 | 拒绝 BFF 因没有多端差异 | 多端体验分化出现 |
| 扩展机制 | 内置模块 | 当前团队 | 无第三方扩展需求 | 拒绝插件协议 | 第三方扩展成为当前需求 |
| 组织与平台 | 单产品应用 | 一个产品团队 | 当前只有一个 owner | 拒绝中台因无复用与 SLA | 多产品复用及平台 owner 成立 |

## Framework Architecture Fit

| Candidate | Framework-Native Structure | Driver Fit | Native Support | Local Adaptation | Conflict/Bypass Cost | Operations Cost | Migration Cliff | Verdict |
| --- | --- | --- | --- | --- | --- | --- | --- | --- |
| Django modular monolith | Native apps and middleware lifecycle | Fits one-team reliability and delivery drivers | native support covers routing data and auth lifecycle | Small domain service only where invariants require it | No framework bypass or duplicate lifecycle owner | One managed process plus relational database | Independent service extraction would require API and data migration | primary |

## Current Primary Evidence

| Candidate Or Decision | Claim Being Checked | Primary URL/Source | Source Type | Checked Date | Version/Support Target | Result |
| --- | --- | --- | --- | --- | --- | --- |
| Django modular monolith | Supported application and middleware structure | https://docs.djangoproject.com/en/5.2/ | official_docs | {today} | Django 5.2 LTS support line | Official lifecycle supports the selected modular application boundary |

## Proof Of Concept

- poc_hypothesis: not required because official framework lifecycle closes the only material uncertainty
- disposable_boundary: no implementation code is created before consequence confirmation

| PoC ID | Success Criterion | Failure Criterion | Evidence Reference | Observed Result | Decision Impact |
| --- | --- | --- | --- | --- | --- |
| POC-NR | Official lifecycle documents the required boundary | Official lifecycle contradicts required ownership | https://docs.djangoproject.com/en/5.2/ | Official documentation directly supports application boundaries | No disposable implementation experiment is required |

## Product Consequence Confirmation

| Consequence | User-Visible Result | Cost Or Operation Impact | Data, Downtime Or Irreversible Impact | User Decision | Confirmation Evidence |
| --- | --- | --- | --- | --- | --- |
| One managed application process | Users receive one coherent release | One process and one database are operated | Future service extraction requires an explicit migration | {consequence_decision} | CONF-001 records the product consequence conversation |

## Primary Decision And Tradeoffs

- primary_combination: Django modular monolith with one relational database
- why_it_fits: Matches one-team ownership and framework-native lifecycle evidence
- accepted_downside: Independent module scaling requires later extraction work
- rejected_alternatives: Microservices are not credible without independent team owners
- minimum_reversible_boundary: Keep module APIs and data ownership explicit inside the monolith
- migration_cliff: Independent deployment later requires API and data migration
- re_evaluation_trigger: Multiple teams require independent releases and own operations
- architecture_writeback: Current accepted structure is projected into dev-docs/architecture.md
"""
        path = truth / "technical-selection.md"
        path.write_text(technical, encoding="utf-8")
        return path

    def check(self, root: Path, gate: str = "recommendation") -> dict:
        return check_project_guardrails.check_foundation_file(
            root,
            "dev-docs",
            allow_template=False,
            required_gate=gate,
        )

    def test_positive_recommendation_is_structural_not_implementation_authority(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            self.write_fixture(root)
            result = self.check(root)
            self.assertTrue(result["foundation_structural_contract_valid"])
            self.assertTrue(result["foundation_structural_recommendation_ready"])
            self.assertFalse(result["foundation_structural_implementation_ready"])
            self.assertFalse(result["foundation_external_implementation_authorized"])
            self.assertTrue(result["foundation_required_gate_met"])
            self.assertIn("implementation_blocked", result["foundation_gate_outcome"])

    def test_implementation_gate_requires_consistent_confirmation(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = self.write_fixture(root, status="implementation_ready")
            result = self.check(root, gate="implementation")
            self.assertTrue(result["foundation_structural_implementation_ready"])
            self.assertTrue(result["foundation_required_gate_met"])
            text = path.read_text(encoding="utf-8").replace(
                "| confirmed | CONF-001",
                "| pending | CONF-001",
            )
            path.write_text(text, encoding="utf-8")
            mutated = self.check(root, gate="implementation")
            self.assertFalse(mutated["foundation_required_gate_met"])
            self.assertIn(
                "confirmation control claims confirmed while consequence rows remain pending",
                mutated["foundation_gate_blockers"],
            )

    def test_rejects_example_future_stale_and_untyped_evidence(self) -> None:
        mutations = (
            ("https://docs.djangoproject.com/en/5.2/", "https://example.com/docs/"),
            (date.today().isoformat(), (date.today() + timedelta(days=2)).isoformat()),
            ("official_docs", "blog_post"),
        )
        for old, new in mutations:
            with self.subTest(new=new), tempfile.TemporaryDirectory() as temp:
                root = Path(temp)
                path = self.write_fixture(root)
                path.write_text(path.read_text(encoding="utf-8").replace(old, new), encoding="utf-8")
                result = self.check(root)
                self.assertFalse(result["foundation_structural_recommendation_ready"])

        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = self.write_fixture(root)
            stale = (date.today() - timedelta(days=181)).isoformat()
            path.write_text(
                re.sub(r"\b20\d{2}-\d{2}-\d{2}\b", stale, path.read_text(encoding="utf-8")),
                encoding="utf-8",
            )
            self.assertFalse(self.check(root)["foundation_structural_recommendation_ready"])

    def test_rejects_duplicate_categories_evidence_and_missing_cross_reference(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = self.write_fixture(root)
            text = path.read_text(encoding="utf-8")
            text = text.replace("| users_outcomes |", "| product_scope |", 1)
            text = text.replace(
                "conversation record USER-2026-07-16",
                "dev-docs/project-brief.md section First Workflow",
                1,
            )
            text = text.replace("| Django modular monolith | Supported", "| Different evidence owner | Supported", 1)
            path.write_text(text, encoding="utf-8")
            errors = self.check(root)["foundation_table_errors"]
            self.assertTrue(any("required category" in error for error in errors))
            self.assertTrue(any("repeats the same evidence" in error for error in errors))
            self.assertTrue(any("no matching primary evidence" in error for error in errors))

    def test_completed_poc_requires_artifact_and_control_cross_reference(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            path = self.write_fixture(root)
            text = path.read_text(encoding="utf-8")
            text = re.sub(
                r"^- poc_status: .*?$",
                "- poc_status: completed: experiment finished",
                text,
                flags=re.M,
            )
            text = text.replace(
                "https://docs.djangoproject.com/en/5.2/ | Official documentation directly supports",
                "experiment output | Official documentation directly supports",
                1,
            )
            path.write_text(text, encoding="utf-8")
            errors = self.check(root)["foundation_table_errors"]
            self.assertTrue(any("artifact or command" in error for error in errors))
            self.assertTrue(any("not cross-referenced" in error for error in errors))


class MappedDocumentTests(unittest.TestCase):
    """按角色核对本阶段已有材料，后续阶段仅预留路径。"""

    def setUp(self) -> None:
        temp = tempfile.TemporaryDirectory()
        self.addCleanup(temp.cleanup)
        self.root = Path(temp.name)
        self.manifest = self.root / ".vibe-docs.json"
        self.paths = {
            "documentIndex": "文档索引.md",
            "productSpec": "docs/需求文档.md",
            "manualAcceptance": "docs/项目治理/验收记录.md",
            "interfaceContracts": "docs/接口契约.md",
            "devPlan": "docs/项目治理/开发计划.md",
            "currentExecution": "docs/plans/执行光标.md",
            "projectProfile": "docs/项目治理/项目画像.md",
            "constitutionDesign": "docs/项目治理/宪法设计.md",
            "designBrief": "docs/设计简报.md",
            "productSpecChangelog": "docs/需求变更.md",
        }
        self.write_mapping()
        self.write("productSpec", "## 范围\n保存草稿\n## 不做什么\n不发布\n## 验收标准\n重开可见")
        self.write("manualAcceptance", "## 人工验收状态\n- 状态：待用户验收")
        self.write("interfaceContracts", "## 契约清单\n| 能力ID | 状态 |\n| --- | --- |\n| save | active |")

    def write(self, role: str, text: str) -> None:
        path = self.root / self.paths[role]
        path.parent.mkdir(parents=True, exist_ok=True)
        path.write_text(text, encoding="utf-8")

    def write_mapping(self) -> None:
        entries = [{"role": role, "path": path} for role, path in self.paths.items()]
        manifest = {"schemaVersion": 2, **self.paths, "documents": entries}
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        rows = [f"| {role} | {path} |" for role, path in self.paths.items() if role != "documentIndex"]
        self.write("documentIndex", "| 角色 | 路径 |\n| --- | --- |\n" + "\n".join(rows))

    def check(self, *args: str, status: int = 0) -> dict:
        result = subprocess.run(
            [sys.executable, "-B", str(ROOT / "scripts/check_project_guardrails.py"),
             str(self.root), *args, "--json"],
            env=utf8_child_env(), capture_output=True, **UTF8_SUBPROCESS_KWARGS,
        )
        self.assertEqual(result.returncode, status, result.stdout + result.stderr)
        return json.loads(result.stdout)

    def test_only_due_documents_and_optional_roles_are_checked(self) -> None:
        self.check("--mode", "bootstrap", "--docs-phase", "spec")
        plan = self.check("--docs-phase", "plan", status=1)
        self.assertCountEqual(plan["missing_required_files"], [self.paths["devPlan"], self.paths["currentExecution"]])
        self.write("devPlan", "## 当前阶段\n第一步保存草稿")
        self.write("currentExecution", "## 当前任务\n- 状态：ready\n- 下一步：验证保存结果")
        self.check("--docs-phase", "plan")
        execute = self.check("--docs-phase", "execute", status=1)
        self.assertCountEqual(execute["missing_required_files"], [self.paths["projectProfile"], self.paths["constitutionDesign"]])
        self.write("projectProfile", "## 项目边界\n草稿\n## 启动和验证\n运行测试\n## Owner Map\n编辑器")
        self.write("constitutionDesign", "## 条款映射\n每次保存后重读\n## 停止条件\n保存失败")
        self.write("designBrief", "# 设计简报\n<!-- 旧草案 -->")
        self.check("--docs-phase", "execute")
        self.check("--docs-phase", "execute", "--require-role", "designBrief", status=1)
        self.write("designBrief", "保存失败时保留输入并展示重试按钮。")
        both = ("--docs-phase", "execute", "--require-role", "designBrief", "--require-role", "productSpecChangelog")
        self.check(*both, status=1)
        self.write("productSpecChangelog", "## 当前状态\n- 暂无需求变更。")
        self.check(*both, status=1)
        self.write("productSpecChangelog", "## 第二版\n支持失败后重试")
        self.check(*both)
        self.assertFalse((self.root / "dev-docs").exists())
        self.assertEqual(self.check(status=1)["foundation_required_gate"], "recommendation")
        for gate in ("contract", "recommendation", "implementation"):
            result = self.check("--docs-phase", "execute", "--foundation-gate", gate, status=1)
            self.assertFalse(result["foundation_required_gate_met"])

    def write_profile_project(self, selection: str) -> None:
        self.paths["projectProfile"] = "资料/现行画像.md"
        self.write_mapping()
        self.write("devPlan", "## 当前阶段\n保存草稿")
        self.write("currentExecution", "- 状态：ready\n- 下一步：验证保存结果")
        self.write("constitutionDesign", "## 条款映射\n保存后重读\n## 停止条件\n保存失败")
        self.write("projectProfile", "## 项目边界\n草稿\n## 启动和验证\n运行测试\n## Owner Map\n编辑器\n" + selection)

    def test_mapped_profile_distinguishes_recorded_choices_from_ready_evidence(self) -> None:
        self.write_profile_project(
            "## 技术栈证据\n> 依据见[存储决策](存储决策.md)。\n\n"
            "| 层 | 选型 | 状态 |\n| --- | --- | --- |\n| 存储 | SQLite | 已定 |\n"
        )
        decision = self.root / "资料/存储决策.md"
        decision.write_text("---\nstatus: accepted\n---\n# 存储决策\n单机离线保存使用 SQLite。", encoding="utf-8")
        index = self.root / self.paths["documentIndex"]
        with index.open("a", encoding="utf-8") as stream:
            stream.write("\n[存储决策](资料/存储决策.md)\n")
        self.check("--mode", "adoption", "--docs-phase", "execute")
        for mode in ("bootstrap", "adoption", "constitution"):
            with self.subTest(mode=mode):
                result = self.check("--mode", mode, "--truth-dir", "docs", status=1)
                self.assertEqual(result["foundation_file"], self.paths["projectProfile"])
                self.assertEqual(result["foundation_decision_records"], ["资料/存储决策.md"])
                self.assertIn("当前官方证据", result["foundation_missing_sections"])
                self.assertIn("质量属性场景", result["foundation_missing_sections"])
                self.assertFalse(result["foundation_required_gate_met"])
                self.assertFalse(result["foundation_structural_implementation_ready"])
        decision.write_text("---\nstatus: accepted\n---\n# 存储决策\n<!-- 仅标题 -->", encoding="utf-8")
        self.assertEqual(self.check(status=1)["foundation_decision_records"], [])
        decision.unlink()
        self.assertIn("资料/存储决策.md", str(self.check(status=1)["foundation_gate_blockers"]))

    def test_mapped_profile_reuses_full_contract_and_preserves_legacy_authority(self) -> None:
        legacy = FoundationGuardrailContractTests().write_fixture(self.root)
        selection = legacy.read_text(encoding="utf-8").replace(
            "## Foundation Decision Control", "## 选型决策状态"
        ).replace("## Current Primary Evidence", "## 当前官方证据")
        legacy.unlink()
        self.write_profile_project(selection)
        result = self.check("--mode", "adoption")
        self.assertEqual(result["foundation_file"], self.paths["projectProfile"])
        self.assertTrue(result["foundation_structural_recommendation_ready"])
        self.assertFalse(result["foundation_external_implementation_authorized"])
        self.check("--foundation-gate", "implementation", status=1)
        self.write_profile_project(selection.replace(date.today().isoformat(), "2001-01-01"))
        self.assertIn("stale", str(self.check(status=1)["foundation_gate_blockers"]))
        self.write_profile_project(selection)
        legacy.write_text("# Unfinished", encoding="utf-8")
        self.assertEqual(self.check(status=1)["foundation_file"], "dev-docs/technical-selection.md")

    def test_foundation_can_use_indexed_decisions_without_copying_into_profile(self) -> None:
        legacy = FoundationGuardrailContractTests().write_fixture(self.root)
        selection = legacy.read_text(encoding="utf-8").replace("## Proof Of Concept", "## 可行性验证")
        legacy.unlink()
        self.write_profile_project("## 技术栈证据\n- 后端：Django\n- [框架决策](框架决策.md)\n")
        decision = self.root / "资料/框架决策.md"
        decision.write_text("---\nstatus: accepted\n---\n" + selection, encoding="utf-8")
        index = self.root / self.paths["documentIndex"]
        with index.open("a", encoding="utf-8") as stream:
            stream.write("\n[框架决策](资料/框架决策.md)\n")
        for phase in ("spec", "plan", "execute"):
            with self.subTest(phase=phase):
                result = self.check("--docs-phase", phase, "--foundation-gate", "recommendation")
                self.assertEqual(result["foundation_decision_records"], ["资料/框架决策.md"])
                self.assertTrue(result["foundation_required_gate_met"])
        decision.write_text("---\nstatus: archived\n---\n" + selection, encoding="utf-8")
        result = self.check(status=1)
        self.assertFalse(result["foundation_required_gate_met"])
        self.assertEqual(result["foundation_decision_records"], [])

    def test_decision_references_require_an_index_and_unique_owner(self) -> None:
        legacy = FoundationGuardrailContractTests().write_fixture(self.root)
        selection = legacy.read_text(encoding="utf-8")
        legacy.unlink()
        summary = "## 技术栈证据\n- 后端：Django\n- [框架决策](框架决策.md)\n"
        self.write_profile_project(summary)
        decision = self.root / "资料/框架决策.md"
        decision.write_text("---\nstatus: active\n---\n" + selection, encoding="utf-8")
        result = self.check(status=1)
        self.assertEqual(result["foundation_decision_records"], [])
        self.assertFalse(result["foundation_required_gate_met"])
        index = self.root / self.paths["documentIndex"]
        with index.open("a", encoding="utf-8") as stream:
            stream.write("\n[框架决策](资料/框架决策.md)\n")
        profile = self.root / self.paths["projectProfile"]
        with profile.open("a", encoding="utf-8") as stream:
            stream.write("\n## 选型决策状态\n- decision_status: blocked\n")
        with self.assertRaisesRegex(check_project_guardrails.ContractError, "duplicate"):
            check_project_guardrails.check_project(self.root, "adoption", "docs", False, None, True)

    def test_constitution_can_use_existing_selection_without_reading_profile(self) -> None:
        FoundationGuardrailContractTests().write_fixture(self.root)
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        manifest["loadPolicy"] = {"never": ["projectProfile"]}
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        result = self.check("--mode", "constitution", status=1)
        self.assertEqual(result["missing_required_files"], ["AGENTS.md"])
        self.assertTrue(result["foundation_required_gate_met"])

    def test_mapped_profile_cannot_use_empty_or_forbidden_evidence(self) -> None:
        self.write_profile_project("## 技术栈证据\n| 层 | 选型 | 状态 |\n| --- | --- | --- |\n| 存储 | | 已定 |")
        self.assertIn("技术栈证据", str(self.check(status=1)["foundation_gate_blockers"]))
        self.write_profile_project("## 技术栈证据\n[决策](../docs/设计简报.md)\n")
        self.write("designBrief", "---\nstatus: accepted\n---\n# 决策\n此处禁止读取")
        index = self.root / self.paths["documentIndex"]
        with index.open("a", encoding="utf-8") as stream:
            stream.write("\n[决策](docs/设计简报.md)\n")
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        for role in ("designBrief", "projectProfile"):
            manifest["loadPolicy"] = {"never": [role]}
            self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
            for mode in ("adoption", "constitution"):
                with self.subTest(mode=mode, role=role), patch.object(
                    check_project_guardrails, "read_text", wraps=check_project_guardrails.read_text,
                ) as read:
                    result = check_project_guardrails.check_project(self.root, mode, "docs", False, None, True)
                    self.assertFalse(result["foundation_required_gate_met"])
                    self.assertNotIn(self.root / self.paths[role], [call.args[0] for call in read.call_args_list])

    def test_adoption_uses_custom_paths_and_formal_template_headings(self) -> None:
        self.paths.update(productSpec="产品/导出需求.md", documentIndex="导航/项目目录.md")
        self.write_mapping()
        self.write("productSpec", "## 功能需求\n导出订单\n## 非目标（本期明确不做）\n不导出用户\n## 测试与验证策略\n核对条数")
        self.write("manualAcceptance", "## 已确认记录\n暂无。\n## 待验收记录\n暂无。")
        self.write("devPlan", "## 当前状态\n- **当前阶段**：导出订单")
        self.write("currentExecution", "# Current Execution State\n- **Status**: ready\n- **Resume Next Step**: 核对条数")
        self.check("--mode", "adoption", "--docs-phase", "plan")
        self.write("currentExecution", "# Current Execution State\n- **Status**: ready\n- **Resume Next Step**: [RESUME_NEXT_STEP]")
        self.check("--mode", "adoption", "--docs-phase", "plan", status=1)

    def test_adoption_understands_equivalent_spec_headings(self) -> None:
        self.write("interfaceContracts", "## 契约清单\n暂无业务接口。")
        for scope, excluded, acceptance in (
            ("本期范围", "排除项", "验收条件"),
            ("Scope", "Out of scope", "Acceptance criteria"),
            ("Scope", "Out of Scope", "Acceptance Criteria"),
        ):
            with self.subTest(scope=scope, acceptance=acceptance):
                self.write("productSpec", f"## {scope}\n导出订单\n## {excluded}\n不含客户信息\n## {acceptance}\n核对笔数")
                self.check("--mode", "adoption", "--docs-phase", "spec")

    def test_field_names_and_unfilled_template_values_are_not_content(self) -> None:
        self.write("devPlan", "## 当前状态\n- **当前阶段**：[未开始 / Phase N / 已完成]\n- 恢复规则：沿用执行光标")
        self.write("currentExecution", "## 当前任务\n- 状态：ready\n- 下一步：验证保存结果")
        self.write("productSpec", "## 范围\n保存草稿\n## 不做什么\n不发布\n## 验收标准\n- 验收结果：[验收结果]")
        self.write("productSpecChangelog", "## 本次变更\n- 变更内容：[具体改动]")
        self.write("designBrief", "## 设计目标\n- 页面：<待补内容>")
        flags = ("--docs-phase", "plan", "--require-role", "productSpecChangelog", "--require-role", "designBrief")
        result = self.check(*flags, status=1)
        self.assertCountEqual(
            [hit["role"] for hit in result["missing_required_headings"]],
            ["productSpec", "devPlan", "productSpecChangelog", "designBrief"],
        )
        self.write("devPlan", "## 当前状态\n- **当前阶段**：未开始")
        self.write("productSpec", "## 范围\n保存草稿\n## 不做什么\n不发布\n## 验收标准\n- 验收结果：重开可见")
        self.write("productSpecChangelog", "## 本次变更\n- 变更内容：保存失败可以重试")
        self.write("designBrief", "## 设计目标\n- 页面：[编辑器](editor.md)")
        self.check(*flags)

    def test_scanner_does_not_read_undue_or_forbidden_documents(self) -> None:
        self.write("devPlan", "计划未启用")
        self.write("designBrief", "本轮不读")
        (self.root / ".env.local").write_text("mode=test", encoding="utf-8")
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        with patch.object(Path, "read_bytes", autospec=True, return_value=b"") as read_bytes:
            for role in ("designBrief", "productSpec"):
                manifest["loadPolicy"] = {"always": ["documentIndex"], "never": [role]}
                self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
                read_bytes.reset_mock()
                result = check_project_guardrails.check_project(
                    self.root, "bootstrap", "dev-docs", False, None, False, docs_phase="spec",
                )
                self.assertEqual(result["ok"], role != "productSpec")
                self.assertEqual(result["private_risks"][0]["path"], ".env.local")
                opened = [call.args[0] for call in read_bytes.call_args_list]
                if role == "productSpec":
                    self.assertEqual(opened, [])
                    self.assertIn("filenames only", result["private_risk_note"])
                else:
                    self.assertIn(self.root / self.paths["productSpec"], opened)
                    self.assertIn("excludes", result["private_risk_note"])
                for skipped in (role, "devPlan"):
                    self.assertNotIn(self.root / self.paths[skipped], opened)

    def test_implicit_phase_and_foundation_gate_respect_never(self) -> None:
        self.paths["designBrief"] = "dev-docs/technical-selection.md"
        self.write_mapping()
        self.write("designBrief", "本轮不读")
        manifest = json.loads(self.manifest.read_text(encoding="utf-8"))
        manifest["loadPolicy"] = {"always": ["documentIndex"], "never": ["designBrief"]}
        self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
        forbidden = self.root / self.paths["designBrief"]
        for gate in (None, "contract"):
            with self.subTest(gate=gate), patch.object(Path, "read_bytes", autospec=True, return_value=b"") as scan:
                with patch.object(check_project_guardrails, "read_text", wraps=check_project_guardrails.read_text) as read:
                    result = check_project_guardrails.check_project(
                        self.root, "adoption", "dev-docs", False, None, False, foundation_gate=gate,
                    )
                self.assertFalse(result["foundation_required_gate_met"])
                self.assertNotIn(forbidden, [call.args[0] for call in scan.call_args_list])
                self.assertNotIn(forbidden, [call.args[0] for call in read.call_args_list])

    def test_conflicts_and_missing_content_block_without_falling_back(self) -> None:
        self.write("manualAcceptance", "## 人工验收状态\n- 状态：\n- 人工重点：确认生成项目")
        self.check("--docs-phase", "spec", status=1)
        self.write("manualAcceptance", "## 人工验收状态\n- 状态：待用户验收")
        self.write("productSpec", "## 范围\n草稿\n## 不做什么\n不发布\n## 验收标准\n~~~\n示例\n~~~")
        self.check("--docs-phase", "spec", status=1)
        self.write("productSpec", "## 范围\n保存草稿\n## 不做什么\n不发布\n## 验收标准\n重开可见")
        self.write("interfaceContracts", "## 契约清单\n| 能力ID | 状态 |\n| --- | --- |")
        self.check("--docs-phase", "spec", status=1)
        self.write("interfaceContracts", "## 契约清单\n暂时没有业务接口。")
        self.check("--docs-phase", "spec")
        self.write("documentIndex", "| productSpec | 错误路径.md |")
        self.check("--docs-phase", "spec", status=1)
        self.write_mapping()
        original = self.manifest.read_text(encoding="utf-8")
        for mutation in ("drift", "duplicate", "missing", "collision", "unsafe", "never"):
            with self.subTest(mutation=mutation):
                manifest = json.loads(original)
                if mutation == "drift":
                    manifest["documents"][1]["path"] = "docs/另一份.md"
                elif mutation == "duplicate":
                    manifest["documents"].append(manifest["documents"][1])
                elif mutation == "missing":
                    del manifest["productSpec"]
                elif mutation == "never":
                    manifest["loadPolicy"] = {"always": ["documentIndex"], "never": ["productSpec"]}
                else:
                    path = "../外部资料.md" if mutation == "unsafe" else manifest["manualAcceptance"]
                    manifest["productSpec"] = manifest["documents"][1]["path"] = path
                self.manifest.write_text(json.dumps(manifest), encoding="utf-8")
                result = self.check("--docs-phase", "spec", status=1)
                self.assertIn("productSpec", json.dumps(result))
                self.assertNotIn("project-brief.md", str(result))


class TruthIndexAndVagueTermTests(unittest.TestCase):
    """Growing truth directories stay indexed; vague wording only warns."""

    maxDiff = None

    def write_project(self, root: Path) -> Path:
        truth = root / "dev-docs"
        truth.mkdir(parents=True)
        (truth / "README.md").write_text("# Truth Index\n\n- [features](features/README.md)\n", encoding="utf-8")
        return truth

    def write_feature(self, truth: Path, name: str, *, status: str = "active", body: str = "") -> Path:
        features = truth / "features"
        features.mkdir(exist_ok=True)
        path = features / f"{name}.md"
        path.write_text(
            f"---\nstatus: {status}\nfeature_id: {name}\n---\n\n# {name}\n\n## 目标\n\n{body or '登录后的用户可以导出自己的订单。'}\n",
            encoding="utf-8",
        )
        return path

    def write_index(self, truth: Path, names: list[str]) -> None:
        rows = "\n".join(f"| {name} | [{name}.md]({name}.md) | `active` | src/orders | 2026-09-05 |" for name in names)
        (truth / "features" / "README.md").write_text(
            "# 功能设计文档索引\n\n| 功能 | 文档 | status | 影响 owner | 最后变更 |\n| --- | --- | --- | --- | --- |\n" + rows + "\n",
            encoding="utf-8",
        )

    def documents_and_problems(self, root: Path) -> tuple[list, list]:
        return check_project_guardrails.indexed_truth_documents(root, "dev-docs")

    def test_indexed_active_documents_pass_and_unindexed_fail(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(truth, "order-export")
            self.write_index(truth, ["order-export"])
            documents, problems = self.documents_and_problems(root)
            self.assertEqual([rel for _kind, rel, _path in documents], ["dev-docs/features/order-export.md"])
            self.assertEqual(problems, [])

            self.write_feature(truth, "refund-flow")
            _documents, problems = self.documents_and_problems(root)
            self.assertEqual(
                problems,
                [
                    {
                        "directory": "dev-docs/features",
                        "document": "dev-docs/features/refund-flow.md",
                        "reason": "not_in_index",
                    }
                ],
            )

    def test_index_requires_exact_link_not_filename_substring(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(truth, "order")
            self.write_feature(truth, "old-order")
            self.write_index(truth, ["old-order"])
            _docs, problems = self.documents_and_problems(root)
            self.assertEqual([p["document"] for p in problems], ["dev-docs/features/order.md"])
            (truth / "features/README.md").write_text("order.md is discussed, not linked.\n")
            self.assertEqual(len(self.documents_and_problems(root)[1]), 2)

    def test_index_ignores_code_and_supports_reference_links(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(truth, "order")
            index = truth / "features/README.md"
            for text in ("Example: `[Order](order.md)`", "Example: ``[Order](order.md)``", "[order]: order.md"):
                with self.subTest(text=text):
                    index.write_text(text + "\n")
                    self.assertEqual(self.documents_and_problems(root)[1][0]["reason"], "not_in_index")
            for text in ("[Order][entry]\n\n[entry]: order.md", "[Order][]\n\n[order]: ./order.md#target", "[Order]\n\n[order]: <order.md>"):
                with self.subTest(text=text):
                    index.write_text(text + "\n")
                    self.assertEqual(self.documents_and_problems(root)[1], [])

    def test_nested_indexes_require_complete_chain_and_exact_module(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            for module in ("sales", "support"):
                folder = truth / "features" / module
                folder.mkdir(parents=True)
                (folder / "order.md").write_text("---\nstatus: active\n---\n# Order\n")
                (folder / "README.md").write_text("[Order](./order.md#details)\n")
            self.assertTrue(self.documents_and_problems(root)[1])
            index = truth / "features/README.md"
            index.write_text("[Sales](sales/README.md)\n")
            self.assertEqual([p["document"] for p in self.documents_and_problems(root)[1]],
                             ["dev-docs/features/support/order.md"])
            index.write_text("[Sales](sales/README.md)\n[Support](support/README.md)\n")
            self.assertEqual(self.documents_and_problems(root)[1], [])
            (truth / "features/support/README.md").write_text("[Order](../sales/order.md)\n")
            self.assertEqual([p["document"] for p in self.documents_and_problems(root)[1]],
                             ["dev-docs/features/support/order.md"])

    def test_missing_index_and_invalid_status_are_reported(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(truth, "order-export", status="draft")
            _documents, problems = self.documents_and_problems(root)
            reasons = sorted(problem["reason"] for problem in problems)
            self.assertEqual(reasons, ["missing_index", "missing_or_invalid_status"])

    def test_archive_is_excluded_from_active_checks(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(truth, "order-export")
            self.write_index(truth, ["order-export"])
            archive = truth / "features" / "archive"
            archive.mkdir()
            (archive / "legacy-export.md").write_text(
                "---\nstatus: archived\n---\n\n# legacy\n\n待填写 @@旧内容@@\n",
                encoding="utf-8",
            )
            documents, problems = self.documents_and_problems(root)
            self.assertEqual(len(documents), 1)
            self.assertEqual(problems, [])
            result = check_project_guardrails.check_project(
                root=root,
                mode="adoption",
                truth_dir="dev-docs",
                allow_template=True,
                stage_file=None,
                skip_private_scan=True,
            )
            self.assertNotIn("truth_index_inconsistent", result["failures"])
            self.assertFalse(
                any(entry["file"].startswith("dev-docs/features/archive/") for entry in result["placeholder_markers"])
            )

    def test_vague_terms_warn_without_failing_while_placeholders_still_fail(self) -> None:
        with tempfile.TemporaryDirectory() as temp:
            root = Path(temp)
            truth = self.write_project(root)
            self.write_feature(
                truth,
                "order-export",
                body="所有用户都能导出，格式待定，简单做一下。\n\n- 禁止写「后续再定」这种词。\n",
            )
            self.write_index(truth, ["order-export"])
            result = check_project_guardrails.check_project(
                root=root,
                mode="adoption",
                truth_dir="dev-docs",
                allow_template=True,
                stage_file=None,
                skip_private_scan=True,
            )
            terms = sorted(hit["term"] for hit in result["vague_terms"] if hit["file"].endswith("order-export.md"))
            self.assertEqual(terms, ["待定", "所有用户", "简单"])
            self.assertNotIn("vague_terms", result["failures"])
            self.assertNotIn("truth_index_inconsistent", result["failures"])

            self.write_feature(truth, "order-export", body="@@目标@@ 没有模糊词。")
            strict = check_project_guardrails.check_project(
                root=root,
                mode="adoption",
                truth_dir="dev-docs",
                allow_template=False,
                stage_file=None,
                skip_private_scan=True,
                vague_terms="off",
            )
            self.assertIn("placeholder_markers", strict["failures"])
            self.assertIn({"file": "dev-docs/features/order-export.md", "marker": "@@"}, strict["placeholder_markers"])
            self.assertEqual(strict["vague_terms"], [])

    def test_english_vague_terms_match_whole_words_only(self) -> None:
        hits = check_project_guardrails.scan_vague_terms(
            "dev-docs/technical-selection.md",
            "Use the latest Django release.\nA simplest-possible layout.\nAny of these adapters can be chosen later.\n",
        )
        self.assertEqual(sorted(hit["term"] for hit in hits), ["any", "latest"])


if __name__ == "__main__":
    unittest.main()
