import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import test from "node:test";
import "./test-workflow.mjs";

// 检查真正给宿主读取的规则，防止模板或恢复入口把旧指令带回来。
const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const planner = "skills/product/dev-planner/";
const builder = "skills/product/dev-builder/";
const execution = read(builder + "references/workflow-continuous-development.md");
const closure = read(builder + "references/phase-completion.md");

test("代码检索顺序由统一入口约定，六个技能沿用同一规则", () => {
  const entry = read("SKILL.md");
  assert.match(entry, /代码检索.*\.codegraph\/.*先用 `CodeGraph`.*无索引.*`rg`/);
  const skills = ["architecture-foundation", "bug-fixer", "dev-builder", "dev-planner", "hotspot-governor", "test-automation"];
  for (const skill of skills) {
    const instructions = read(`skills/product/${skill}/SKILL.md`);
    assert.match(instructions, /总入口的“代码检索”/, skill);
    assert.doesNotMatch(instructions, /先用 `rg`|代码图工具时再用/, skill);
  }
});

test("开发派工需要项目和当前任务双重授权，独立审查只读", () => {
  const entry = read("SKILL.md");
  assert.match(entry, /子 Agent 默认只读/);
  assert.match(entry, /用户明确授权本项目使用开发子 Agent.*当前任务已获准实施/);
  assert.match(entry, /可写文件和测试产物.*互不重叠.*串行/);
  assert.match(entry, /未参与实现.*只读审查.*总指挥.*复验/);
});

test("沿用有依据的决定，确认目标与批准实施分别处理", () => {
  const entry = read("SKILL.md");
  assert.match(entry, /确认依据.*适用范围/);
  assert.match(entry, /只.*变化.*部分/);
  assert.match(read("skills/product/product-spec-builder/SKILL.md"), /一页纸.*需求澄清记录/);
  const implementation = read(builder + "SKILL.md");
  assert.match(implementation, /按这版做.*冻结/);
  assert.match(implementation, /只确认目标.*授权实施/);
  assert.doesNotMatch(read(planner + "references/workflow-iteration.md"), /需要我直接更新吗/);
});

test("阶段依赖与产品验收分开安排，计划里可定位授权和节点", () => {
  const plan = read(planner + "templates/dev-plan-template.md");
  assert.match(plan, /授权范围.*确认依据/);
  assert.match(plan, /产品验收节点.*可体验成果.*操作路径.*预期结果/);
  assert.match(plan, /Phase 1.*Phase 2.*验收节点/);
  assert.doesNotMatch(plan, /验收标准(?:通过)?即停止|切换可用即停止/);
  const generation = read(planner + "references/workflow-generation.md");
  assert.match(generation, /产品验收节点/);
  assert.doesNotMatch(generation, /提示用户先补充或确认可以跳过/);
  assert.match(plan, /外部模型调用.*费用.*授权/);
  assert.match(plan, /重启应用后会话和消息仍可见/);
  assert.doesNotMatch(read(planner + "references/analysis-strategy.md"), /你想要粗粒度/);
});

test("普通阶段可自检，多项改动合起来复杂时独立审查，风险只升不降", () => {
  const sync = read("skills/product/doc-sync-guardian/references/document-surfaces.md");
  assert.ok(!/Phase 收口至少使用|四步走和独立审查|与两个 review receipt/i.test(execution + closure + sync));
  assert.ok(/普通 T2.*split-self-review.*Spec Compliance.*Code Quality/.test(closure));
  assert.ok(/复杂.*高影响 T2.*T3.*independent-two-stage/.test(closure));
  assert.ok(/T3\+.*hazard-review.*独立双审/.test(closure));
  assert.ok(/累计.*跨任务.*最高.*升级/.test(closure));
  assert.ok(/任一.*高影响.*至少.*independent-two-stage/.test(closure));
  const bugFix = read("skills/product/bug-fixer/SKILL.md");
  assert.ok(!bugFix.includes("execution tier = T3 strict"));
  assert.ok(/dev-builder.*phase-completion\.md/.test(bugFix));
  assert.ok(/行为缺陷修复强制.*RED-GREEN-REFACTOR/.test(bugFix));
  assert.ok(/同版.*复用.*跨任务/.test(closure));
  assert.ok(!/同一消息中执行|所有四步重新来/.test(closure));
  assert.ok(/证据.*失效.*重跑.*集成验证/.test(closure));
  assert.ok(/累计.*phase-completion\.md/.test(execution));
  assert.ok(/普通.*自检.*复杂.*高风险.*独立审查/.test(read("SKILL.md")));
});

test("外部输入和权益保留保护，内部不为假想需求加防御", () => {
  const rules = read(builder + "references/development-rules.md");
  assert.ok(!/可能变化的值抽为|依赖抽象（TypeScript interface）|组件层 catch.*服务层 catch/.test(rules));
  for (const body of [read("SKILL.md"), rules]) {
    assert.ok(/外部输入.*权限.*资金.*数据/.test(body));
    assert.ok(/重复校验/.test(body) && /兜底.*重试.*根因/.test(body) && /假想.*抽象/.test(body));
  }
  assert.ok(/幂等.*上限/.test(rules));
});

test("打包统计由能力索引承载，按需资料随包分发", () => {
  const catalog = JSON.parse(read("provenance/CANONICAL-CATALOG.json"));
  const runtime = catalog.records.filter(record => catalog.decisionPolicy.acceptedStatuses.includes(record.status));
  const files = runtime.flatMap(record => record.bundle?.files ?? [record]);
  const index = read("docs/CAPABILITY-INDEX.md");
  assert.ok(index.includes(`共 **${catalog.records.length}** 项来源技能 —— 可用 ${runtime.length}、`));
  assert.ok(index.includes(`运行时文件合计 **${files.length}**`));
  for (const file of [builder + "references/workflow-pilot.md", "governance/sliver-core/references/ui-design-lifecycle.md"]) {
    assert.ok(files.some(item => item.path === file), file);
  }
});

test("常规路径跳过编排，高风险仍核对授权，原型细则按需取用", () => {
  const entry = read("SKILL.md");
  const core = read("governance/sliver-core/SKILL.md");
  assert.ok(!/## 当前阶段|条来源技能已登记|未记录的手改/.test(entry));
  assert.ok(/编排层.*默认关闭.*显式启用/.test(entry));
  assert.ok(/高风险.*一页纸.*governance\/sliver-core\/SKILL\.md/.test(entry));
  assert.ok(/编排.*关闭.*授权.*跳过.*投影.*分档/.test(core));
  assert.ok(/编排.*关闭.*risk-control-gates\.md.*effect-recovery-gates\.md/.test(core));
  assert.ok(!core.includes("The protocol always makes the route and cost decision"));
  assert.ok(/明确要求.*原型.*ui-design-lifecycle\.md/.test(entry));
  const design = read("governance/sliver-core/references/ui-design-lifecycle.md");
  assert.ok(/未记录的手改.*并发修改/.test(design));
  assert.ok(/需求.*验收.*workflow-iteration\.md/.test(design));
  assert.ok(!design.includes("skills/product/design-maker/SKILL.md"));
  assert.ok(entry.includes("skills/product/design-maker/SKILL.md"));
});

test("内部阶段验证和相应审查通过后自动续做，节点等用户确认", () => {
  assert.doesNotMatch(execution + closure, /用户确认 OK → Phase 完成|用户确认 → Phase 完成|Phase N\+1。继续？/);
  assert.match(closure, /independent-two-stage/);
  assert.match(closure, /暂存.*未暂存.*新增文件/);
  assert.match(closure, /四步走.*全部通过/);
  assert.match(closure, /自动进入下一.*Phase/);
  assert.match(closure, /到达.*验收节点.*暂停/);
  assert.match(closure, /保持暂停直至用户明确确认.*验收记录/);
  assert.match(closure, /部分确认只结清对应项.*验收通过不扩大实施授权/);
  assert.match(execution, /phase-completion\.md/);
});

test("重开会话、旧计划、提前停止和新增授权都不能跳过边界", () => {
  const cursor = read(planner + "templates/current-execution-template.md");
  assert.doesNotMatch(cursor, /it is safe to move to the next planned task/);
  assert.match(cursor, /done.*idle.*验收节点/);
  assert.match(execution, /恢复.*验收节点/);
  assert.match(closure, /旧计划.*授权范围/);
  assert.match(closure, /active_substage/);
  assert.match(closure, /新授权.*暂停/);
  assert.match(closure, /验收.*不.*授权/);
});

test("规格驱动先核对用户原意和反例，既有项目按本次范围补缺", () => {
  const spec = "skills/product/product-spec-builder/";
  const entry = read("SKILL.md");
  assert.ok(/SDD.*TDD.*新项目.*旧项目.*缺陷/.test(entry));
  assert.ok(/规格审查.*用户原话.*反例/.test(read(spec + "SKILL.md")));
  assert.ok(/前置条件.*操作.*预期结果.*失败.*恢复/.test(read(spec + "templates/product-spec-template.md")));
  assert.ok(/已有代码.*本次.*最小规格/.test(read(spec + "references/startup-check.md")));
  assert.ok(/无计划.*生成模式/.test(read(planner + "SKILL.md")));
  assert.ok(/原规格.*变更.*RED/.test(read("skills/product/bug-fixer/SKILL.md")));
});

test("新手用业务场景确认取舍，技术清单由 AI 核对", () => {
  const spec = "skills/product/product-spec-builder/";
  const checklist = read(spec + "references/requirement-dimensions.md");
  assert.ok(/AI.*核对.*已有/.test(checklist));
  assert.ok(!/不用会死吗|至少问清这是新项目/.test(checklist));
  const intake = read(spec + "references/workflow-zero-to-one.md");
  assert.ok(!intake.includes("同步确认 language adapter"));
  assert.ok(/AI.*技术.*使用场景/.test(intake));
});

test("规划和恢复开发都按已批准设计版本核对规格", () => {
  for (const body of [read(planner + "references/workflow-generation.md"),
    read(planner + "references/workflow-iteration.md"), execution]) {
    assert.ok(/已批准.*版本/.test(body));
    assert.ok(/(草稿|探索稿).*待确认/.test(body));
    assert.ok(!/读取最新设计稿|直接决定 Phase 的文件清单/.test(body));
  }
});

test("单人上线沿用短反馈，首轮只问会改变预约结果的业务问题", () => {
  const spec = "skills/product/product-spec-builder/";
  const dialogue = read(spec + "references/conversation-strategy.md");
  const intake = read(spec + "references/workflow-zero-to-one.md");
  const firstReply = intake.match(/首轮可说“([^”]+)”/)?.[1];
  assert.ok(firstReply, "缺少预约首轮演示");
  assert.match(firstReply, /^顾客扫码.*选时间.*预约结果。[^？]+？建议.+代价.+/);
  assert.equal(firstReply.match(/[？?]/g)?.length, 1, "首轮只问一个业务问题");
  assert.ok(/建议.*代价/.test(intake) && /只问一个.*已确认/.test(dialogue));
  assert.ok(!/1-2\s*个问题|正式排期、多人协作、生产上线/.test(intake + dialogue + read(spec + "SKILL.md")));
  for (const file of [spec + "SKILL.md", planner + "references/analysis-dimensions.md"]) {
    assert.ok(/单人.*上线.*短.*生产检查/.test(read(file)), file);
  }
  assert.ok(!read(spec + "templates/product-spec-template.md").includes("先问清平台、语言或部署目标"));
  assert.ok(!read(planner + "references/analysis-strategy.md").includes("确认是 `vibe` 还是 `standard`"));
  assert.ok(!/多个合理选项.*让用户选/.test(read(planner + "references/analysis-dimensions.md")));
});

test("新稿获批保留实施历史，切换前只暂停受影响项并核对授权", () => {
  const core = "governance/sliver-core/";
  const lifecycle = read(core + "references/ui-design-lifecycle.md");
  const template = read(core + "assets/project-design/dev-docs/design/prototypes/_template/prototype.md");
  assert.ok(/preserve.*implementation_version.*implementation_status/i.test(lifecycle));
  assert.ok(/pause.*affected.*cost.*risk.*acceptance.*authorization/i.test(lifecycle));
  assert.ok(!lifecycle.includes("keep implementation unstarted"));
  assert.ok(!template.split("atomic approval transition")[1].includes("implementation_version: `pending`"));
  assert.ok(/implementation_version.*implementation_status/.test(template.split("atomic approval transition")[1]));
  for (const file of [planner + "references/workflow-generation.md", planner + "references/workflow-iteration.md",
    builder + "references/workflow-continuous-development.md", builder + "references/development-strategy.md",
    planner + "templates/current-execution-template.md", builder + "references/phase-completion.md",
    core + "references/routes-validation.md"]) {
    assert.ok(read(file).includes("implementation_version"), file);
  }
  const strategy = read(builder + "references/development-strategy.md");
  assert.ok(!/以设计稿为准|未连接或无文件则仅依据文字描述/.test(strategy + read(planner + "SKILL.md")));
  assert.ok(/归档.*暂停/.test(strategy));
});

test("零新提交也审查实际变更，任务与阶段按各自范围保留双轴结果", () => {
  const review = read("skills/engineering/code-review/SKILL.md");
  const internal = review.slice(0, review.indexOf("Issue tracker"));
  assert.ok(/内部.*Task.*Phase.*双轴/.test(internal));
  assert.ok(/跳过.*固定.*工单/.test(internal));
  assert.ok(review.includes("git diff <fixed-point>...HEAD") && review.includes("diff 非空"));
  assert.ok(/开工基线.*未跟踪.*内容/.test(execution));
  assert.ok(/内部审查/.test(read("skills/engineering/tdd/SKILL.md")));
  assert.ok(/零新提交.*片段.*归属/.test(closure));
  assert.ok(/验收项.*测试证据.*历史/.test(closure));
  assert.ok(/partial.*review-unavailable/.test(closure));
  assert.ok(/按原.*review profile.*复验.*独立审查.*Reviewer/.test(execution));
  assert.ok(!/两个必要审查阶段|修复后交回对应 fresh Reviewer/.test(execution));
});

test("跨入口沿用验收项的测试判定，错字、重构、重复扣费和设备故障各有证据", () => {
  const strategy = read("governance/sliver-core/references/testing-strategy.md");
  for (const file of ["SKILL.md", builder + "SKILL.md", "skills/product/bug-fixer/SKILL.md",
    "skills/product/test-automation/SKILL.md", "skills/engineering/diagnosing-bugs/SKILL.md"]) {
    assert.ok(read(file).includes("testing-strategy.md"), file);
  }
  assert.ok(/已确认.*严格.*验收项.*测试判定.*依据.*证据/.test(read("SKILL.md")));
  assert.ok(/visual-only.*T1.*T0/.test(strategy));
  assert.ok(/重复扣费.*RED.*核对/.test(strategy));
  assert.ok(/设备.*诊断.*停止.*生产/.test(strategy));
  assert.ok(/纯错字.*回读.*差异.*结束/.test(read("skills/product/bug-fixer/SKILL.md")));
  assert.ok(!read("skills/engineering/diagnosing-bugs/SKILL.md").includes("或记录缺少 seam"));
  assert.ok(!read("skills/engineering/diagnosing-bugs/SKILL.md").includes("已写进 commit / PR message"));
  for (const file of ["templates/current-execution-template.md", "templates/phase-detail-template.md"]) {
    const body = read(planner + file);
    assert.ok(body.includes("BASELINE") && body.includes("DIRECTED-CHECK"), file);
  }
});

test("只补测试或仅运行时发现真实失败，交还主任务并保留原始失败", () => {
  for (const file of ["SKILL.md", "references/workflow.md"]) {
    const body = read("skills/product/test-automation/" + file);
    assert.ok(/只补测试.*仅运行.*禁止.*生产代码.*失败.*交回主任务/.test(body), file);
  }
});

test("开发计划必须给出可验证的验收项，避免用编译和启动替代产品结果", () => {
  const sufficiency = read(planner + "references/sufficiency-check.md");
  assert.ok(/每个 Phase.*验收项.*规格修订/.test(sufficiency.split("尽量满足")[0]));
  for (const file of ["references/sufficiency-check.md", "references/analysis-dimensions.md",
    "templates/dev-plan-template.md"]) {
    const body = read(planner + file);
    assert.ok(!/能编译.*能启动.*新功能可用/.test(body), file);
    assert.ok(/预期结果.*失败.*恢复/.test(body), file);
  }
});

test("规格变更使旧结论失效，续做和交付逐条核验", () => {
  const specChange = read("skills/product/product-spec-builder/references/workflow-iteration.md");
  assert.ok(/修订.*影响.*测试.*实现/.test(specChange));
  assert.ok(/已完成.*修订任务.*需回归复验/.test(read(planner + "references/workflow-iteration.md")));
  assert.ok(/规格修订.*实现.*测试.*验收/.test(read(planner + "templates/dev-plan-template.md")));
  assert.ok(/恢复.*规格修订.*过期/.test(execution));
  assert.ok(/逐条.*实现.*测试.*验收/.test(closure));
  assert.ok(/spec_trace/.test(read("skills/product/release-builder/SKILL.md")));
  const docs = builder + "templates/project-scaffolds/_target-docs/docs/";
  for (const file of ["需求文档", "项目治理/开发计划", "项目治理/验收记录"]) {
    assert.ok(read(docs + file + ".md.template").includes("规格修订"), file);
  }
});

test("普通行为开发也先验证失败，保留已有行为的基线和他人改动", () => {
  const core = "governance/sliver-core/";
  for (const file of ["SKILL.md", "references/development-execution-core.md",
    "references/testing-strategy.md", "references/routes-feature.md", "references/testing-execution-gates.md"]) {
    const body = read(core + file);
    assert.ok(body.includes("SDD"), file);
    assert.ok(!/RED is welcome|otherwise add no new test code|instead of strict TDD|forced into `T2`/.test(body), file);
  }
  for (const file of [builder + "SKILL.md", "skills/product/test-automation/SKILL.md"]) {
    const body = read(file);
    assert.ok(/仅撤回.*本轮.*本人/.test(body), file);
    assert.ok(/纯重构.*基线/.test(body), file);
  }
  const loop = read("skills/engineering/tdd/SKILL.md");
  assert.ok(!loop.includes("未经确认的 seam 不写"));
  assert.ok(/仅撤回.*本轮.*本人/.test(loop));
  assert.ok(/规格修订.*RED/.test(read(builder + "references/workflow-initialization.md")));
  const release = read(core + "references/routes-release.md");
  for (const field of ["sliver-release-readiness/v3", "expected_spec_trace", "acceptance_plane",
    "spec_review_ref", "red_reason", "basis_ref", "exception_kind"]) {
    assert.ok(release.includes(field), field);
  }
});

test("单模块复杂任务也核对计划，纯重构从通过基线开始", () => {
  const implementation = read(builder + "SKILL.md");
  for (const body of [implementation, execution]) {
    assert.ok(/T2\/T3.*首个 RED 或纯重构基线验证前.*预实现一致性分析/.test(body));
    assert.ok(!/T3 .*影响面.*RED.*GREEN.*REFACTOR|首个 RED 前读取/.test(body));
  }
  assert.ok(/单模块.*T2\/T3.*一致性分析/.test(implementation));
  assert.ok(/12\. .*严格 TDD.*RED 用例/.test(execution));
  assert.ok(!read(planner + "templates/dev-plan-template.md").includes("每个 Task 先写最小失败测试"));
  const isolation = execution.indexOf("T3+ 编码前检查隔离");
  assert.ok(isolation >= 0 && isolation < execution.indexOf("13. RED"));
});

test("规格、计划、实施和测试按同一套例外边界执行", () => {
  const spec = "skills/product/product-spec-builder/";
  for (const file of [
    spec + "SKILL.md", spec + "references/conversation-strategy.md", spec + "references/skill-scope.md",
    spec + "references/sufficiency-check.md", spec + "templates/product-spec-template.md",
    planner + "SKILL.md", planner + "references/analysis-dimensions.md", planner + "references/workflow-generation.md",
    planner + "templates/dev-plan-template.md", builder + "references/workflow-continuous-development.md",
    "skills/product/test-automation/SKILL.md",
  ]) {
    const body = read(file);
    assert.ok(!/除(?:已满足全部边界的 )?(?:visual-only T1 受控例外|受控 T1)外/.test(body), file);
    assert.ok(/事前批准|事前获批/.test(body), file);
  }
});

test("可复用直接验证目标差异的检查，通用冒烟检查只能补充", () => {
  for (const file of [builder + "SKILL.md", planner + "SKILL.md", planner + "templates/dev-plan-template.md",
    "skills/product/product-spec-builder/templates/product-spec-template.md"]) {
    const body = read(file);
    assert.ok(/直接.*目标差异.*RED/.test(body), file);
    assert.ok(/通用.*smoke.*补充/.test(body), file);
  }
});

test("自用和免费产品在交付节点也要核对真实体验和可维护性", () => {
  const plan = read(planner + "templates/dev-plan-template.md");
  assert.ok(!read(planner + "SKILL.md").includes("只验收 happy path"));
  for (const rules of [plan, closure]) {
    assert.ok(/产品质量.*失败.*恢复/.test(rules));
    assert.ok(/代码质量.*边界.*回归/.test(rules));
  }
  assert.ok(/自用.*免费.*交付/.test(closure));
  assert.ok(/成品交付.*本地自用/.test(read("SKILL.md")));
  assert.ok(read("governance/sliver-core/references/routes-validation.md").includes("--kind release"));
  const docs = builder + "templates/project-scaffolds/_target-docs/docs/项目治理/";
  assert.ok(/自动化已覆盖范围：未验证/.test(read(docs + "验收记录.md.template")));
  assert.ok(/tests \| 未验证/.test(read(docs + "项目画像.md.template")));
  assert.ok(/交付.*不得延后/.test(read(builder + "references/development-rules.md")));
  assert.ok(/索引.*漂移.*预算.*未验证/.test(read(builder + "SKILL.md")));
});

test("核心承诺的高损失反例进入首个可体验节点，核对业务结果再交付", () => {
  assert.ok(/每个核心承诺.*首个可体验.*损失最大/.test(read("SKILL.md")));
  const designer = "skills/product/requirements-test-designer/";
  const spec = read("skills/product/product-spec-builder/SKILL.md");
  assert.match(spec, /每个核心承诺.*损失最大.*验收项/);
  for (const file of ["SKILL.md", "references/sufficiency-check.md", "templates/dev-plan-template.md"]) {
    assert.ok(/首个可体验.*高损失.*恢复/.test(read(planner + file)), file);
  }
  assert.doesNotMatch(read(planner + "templates/dev-plan-template.md"), /失败直接报错/);
  assert.match(read(designer + "SKILL.md"), /高损失.*首个可体验/);
  const domain = read(designer + "references/domain-risk-catalog.md");
  for (const outcome of ["最后一个名额", "一笔有效预约", "断线", "重选", "两端"]) {
    assert.ok(domain.includes(outcome), outcome);
  }
  assert.match(closure, /首个可体验.*高损失.*实测/);
  for (const file of [builder + "references/phase-completion.md", "skills/product/release-builder/SKILL.md",
    "governance/sliver-core/references/routes-validation.md", "governance/sliver-core/references/routes-release.md"]) {
    assert.ok(read(file).includes("expected_recovery_pairs"), file);
  }
});

test("发布、首次修复、救援和交接共同核对受损旧单与恢复证据", () => {
  const refs = "governance/sliver-core/references/";
  assert.ok(/疑似.*受损.*effect-recovery-gates\.md/.test(read("SKILL.md")));
  const release = read("skills/product/release-builder/SKILL.md");
  assert.match(release.slice(release.indexOf("[第八步：发布后验证]")), /受损.*旧单.*--kind recovery/);
  const bug = read("skills/product/bug-fixer/SKILL.md");
  assert.ok(bug.indexOf("effect-recovery-gates.md") >= 0);
  assert.match(bug, /业务恢复.*--kind recovery/);
  for (const file of ["routes-release", "routes-rescue", "monetization-and-entitlements", "context-handoff"]) {
    assert.ok(read(refs + file + ".md").includes("effect-recovery-gates.md"), file);
  }
  const owner = read(refs + "effect-recovery-gates.md");
  assert.match(owner, /--kind recovery/);
  assert.match(owner, /routes-rescue\.md/);
  const rescue = read(refs + "routes-rescue.md");
  for (const field of ["sliver-incident-recovery/v1", "expected_items", "`authority`", "new_journey", "observation",
    "evidence_ref", "next_check", "follow_up", "verdict=open", "verdict=recovered"]) {
    assert.ok(rescue.includes(field), field);
  }
  assert.match(read(refs + "context-handoff.md"), /逐笔.*负责人.*期限.*证据/);
});

test("各平台共用一次授权顺序，发布前核对产品、代码和文档证据", () => {
  const release = read("skills/product/release-builder/SKILL.md");
  assert.ok(!/git push --tags|vercel --prod|netlify deploy --prod|npm unpublish/.test(release));
  const stages = ["隔离验证", "交付判定", "核对授权并执行", "发布后验证"];
  const positions = stages.map(step => release.indexOf("步：" + step + "]"));
  assert.ok(positions.every((n, i) => n >= 0 && (i === 0 || n > positions[i - 1])));
  assert.ok(/只打包.*本地结束.*artifact_only.*对外发布动作数为零/.test(release));
  const actions = release.slice(positions[2], positions[3]);
  assert.ok(/仅内测.*生产动作数为零/.test(actions));
  assert.ok(/指定版本和渠道仅执行一次/.test(actions));
  assert.ok(release.includes("--kind release"));
  for (const term of ["只打包", "受众", "仅内测", "产品质量", "代码质量", "未验证", "发布后验证"]) {
    assert.ok(release.includes(term), term);
  }
  const route = read("governance/sliver-core/references/routes-release.md");
  for (const term of ["product_journey", "product_recovery", "code_review", "regression",
    "docs_index", "docs_drift", "docs_budget", "expected_target", "expected_funds_mode"]) {
    assert.ok(route.includes(term), term);
  }
});

test("项目导航逐项匹配真实模板，需求与变更示例沿用同一映射", () => {
  const docs = builder + "templates/project-scaffolds/_target-docs/";
  const manifest = JSON.parse(read(docs + "_vibe-docs.json.template"));
  const index = read(docs + manifest.documentIndex + ".template");
  const rows = index.split("\n").filter(line => /^\| \w+ \|/.test(line))
    .map(line => line.split("|").slice(1, -1).map(cell => cell.trim().replaceAll("`", "")));
  const documents = manifest.documents.filter(doc => doc.role !== "documentIndex");
  assert.deepEqual(rows.map(row => row.slice(0, 4)), documents.map(doc =>
    [doc.role, doc.path, doc.owner, doc.authority]));
  for (const { role, path } of documents) {
    assert.equal(manifest[role], path);
    assert.ok(read(docs + path + ".template").trim().length > 0);
  }
  for (const role of ["productSpec", "manualAcceptance", "interfaceContracts", "productSpecChangelog"]) {
    const name = role === "productSpecChangelog" ? "changelog" : "product-spec";
    const example = read("skills/product/product-spec-builder/templates/" + name + "-template.md");
    assert.ok(example.includes(role + ' = "' + manifest[role] + '"'), role);
  }
});

test("项目导航只要求本阶段到期项，旧项目沿用已确认路径", () => {
  const spec = "skills/product/product-spec-builder/";
  const intake = read(spec + "references/workflow-zero-to-one.md");
  const change = read(spec + "references/workflow-iteration.md");
  const init = read(builder + "references/workflow-initialization.md");
  for (const body of [read(spec + "SKILL.md"), intake, change, read(builder + "SKILL.md"),
    read(builder + "templates/project-scaffolds/_target-docs/文档索引.md.template")]) {
    assert.ok(!/缺文件即阻塞|--require-existing|必须迁移到四字/.test(body));
    assert.ok(body.includes("到期"));
  }
  assert.ok(intake.includes("--docs-phase spec"));
  assert.ok(change.includes("--require-role productSpecChangelog"));
  assert.ok(init.includes("--docs-phase execute"));
  assert.ok(/保留.*需求.*计划/.test(init));
  assert.ok(/原位|原路径/.test(read(spec + "references/startup-check.md")));
  assert.ok(!read(spec + "references/startup-check.md").includes("必须迁移"));
});

test("共享包的实际初始化入口先预演再授权写入并核对", () => {
  const tool = "skills/event/experience-elevator/tools/init-target-runtime.mjs";
  assert.ok(read(tool).includes("validateSkillsRoot"));
  for (const body of [read(builder + "SKILL.md"), read(builder + "references/workflow-initialization.md")]) {
    assert.ok(body.includes(tool));
    assert.ok(!body.includes("<skills-root>/tools/init-target-runtime.mjs"));
    assert.ok(/--dry-run.*授权.*--write.*--check/.test(body));
  }
});

const docTools = ["build-target-doc-index", "check-target-doc-drift", "check-lifecycle-doc-budget"];
for (const template of ["cli", "next", "vite", "electron-next"]) {
  test(`${template} 文档检查逐项识别缺失，开发构建仍能运行并保留真实失败`, t => {
    const cwd = mkdtempSync(join(tmpdir(), "vibe-doc-check-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true }));
    const path = builder + `templates/project-scaffolds/${template}-feature-first/package.json.template`;
    const manifest = read(path).replaceAll("__NPM_PACKAGE_NAME__", "vibe-doc-check");
    const { scripts } = JSON.parse(manifest);
    writeFileSync(join(cwd, "package.json"), manifest);
    const run = script => {
      const result = spawnSync(script, { cwd, shell: true, encoding: "utf8" });
      assert.ifError(result.error);
      return result;
    };
    const check = () => run(scripts["check:docs"]);
    // CLI 无第三方构建依赖，走完整构建。其余模板仅执行框架编译前的检查。
    if (template === "cli") {
      mkdirSync(join(cwd, "src"));
      const source = read(builder + "templates/project-scaffolds/cli-feature-first/src/index.mjs.template");
      writeFileSync(join(cwd, "src", "index.mjs"), source);
    }
    const checks = scripts.build.split(" && ").filter(step => step.startsWith("npm run check:"));
    assert.equal(checks.length, 2);
    const buildCheck = () => run(template === "cli" ? "npm run build" : checks.join(" && "));
    const missing = check();
    assert.equal(missing.status, 2, missing.stdout + missing.stderr);
    for (const name of docTools) assert.ok(missing.stdout.includes("[未验证] tools/" + name));
    assert.equal(run("npm run check:health").status, 2);
    assert.equal(buildCheck().status, 0);
    mkdirSync(join(cwd, "tools"));
    const fixture = (name, code) => writeFileSync(join(cwd, "tools", name + ".mjs"), code);
    fixture(docTools[0], "console.log('index checked')");
    assert.equal(check().status, 2);
    fixture(docTools[2], "process.exit(7)");
    assert.equal(check().status, 7);
    assert.equal(buildCheck().status, 7);
    fixture(docTools[1], "console.log('drift checked')");
    fixture(docTools[2], "console.log('budget checked')");
    const complete = check();
    assert.equal(complete.status, 0);
    for (const name of ["index", "drift", "budget"]) assert.ok(complete.stdout.includes(name + " checked"));
    assert.equal(run("npm run check:health").status, 2);
    fixture("vibe-health-check", "process.exit(8)");
    assert.equal(buildCheck().status, 8);
    fixture("vibe-health-check", "console.log('health checked')");
    assert.equal(run("npm run check:health").status, 0);
  });
}

test("旧项目接手先查可运行基线，分别处理无计划、有效、过期和不能运行", () => {
  const entry = read(planner + "SKILL.md");
  assert.ok(/实跑.*基线.*已实现.*缺口/.test(entry));
  assert.ok(/无计划.*生成模式.*本次缺口/.test(entry));
  assert.ok(/计划有效.*复用.*授权.*验收节点/.test(entry));
  assert.ok(/计划过期.*修订.*受影响.*保留.*历史/.test(entry));
  assert.ok(/不能运行.*命令.*错误.*恢复.*重试.*暂停.*RED/.test(entry));
  const iteration = read(planner + "references/workflow-iteration.md");
  assert.ok(/计划有效.*交接.*跳过更新/.test(iteration));
  assert.ok(/计划过期.*规格修订.*代码.*执行光标/.test(iteration));
});

test("旧项目接手从分析到生成只规划本轮差距，复用已验证能力", () => {
  for (const file of ["analysis-strategy", "analysis-dimensions", "sufficiency-check", "workflow-generation"]) {
    const body = read(planner + "references/" + file + ".md");
    assert.ok(/本轮.*复用.*缺口/.test(body), file);
    assert.ok(!/列出所有功能点|所有核心功能都被覆盖|每个核心功能都有对应 Phase|全部 X 个功能/.test(body), file);
  }
});

test("规划文档先定位角色，沿用旧约定，按规划阶段校验实际路径", () => {
  const entry = read(planner + "SKILL.md");
  assert.ok(/无映射.*既有.*路径/.test(entry));
  assert.ok(/冲突.*缺失.*核对.*覆盖/.test(entry));
  assert.ok(/devPlan.*currentExecution.*manualAcceptance.*planDetails.*productSpecChangelog/.test(entry));
  assert.ok(entry.includes('python -B "<sliver-runtime-root>/scripts/check_project_guardrails.py" "<project-root>" --mode bootstrap --docs-phase plan --json'));
  assert.ok(entry.includes("--mode adoption"));
  for (const role of ["designBrief", "productSpecChangelog"]) assert.ok(entry.includes("--require-role " + role));
  const generation = read(planner + "references/workflow-generation.md");
  assert.ok(/未拆.*currentExecution.*idle/.test(generation));
  const iteration = read(planner + "references/workflow-iteration.md");
  assert.ok(iteration.includes("productSpecChangelog"));
  for (const body of [generation, iteration]) {
    assert.ok(/写回.*devPlan.*currentExecution/.test(body));
    assert.ok(/读回.*索引.*映射/.test(body));
    assert.ok(/交接.*实际路径.*下一任务.*验收节点/.test(body));
    assert.ok(!/固定为 `docs\/|保存(?:更新后)?(?:为|的) `docs\/|默认 `(?:需求文档|接口契约)\.md|= "(?:验收记录|接口契约)\.md"/.test(body));
  }
});

test("规划文档模板按真实映射恢复光标与验收，示例也沿用中文目录", () => {
  for (const file of ["dev-plan", "current-execution", "phase-detail"]) {
    const body = read(planner + "templates/" + file + "-template.md");
    assert.ok(body.includes("currentExecution"), file);
    assert.ok(body.includes("manualAcceptance"), file);
    assert.ok(!/(^|[^/])(?:验收记录|需求文档|开发计划|接口契约)\.md/m.test(body), file);
  }
});

test("旧项目接手只要求到期文档，缺光标先对账再交接", () => {
  const entry = read(planner + "SKILL.md");
  assert.ok(/到期.*devPlan.*currentExecution/.test(entry));
  const iteration = read(planner + "references/workflow-iteration.md");
  const missing = iteration.indexOf("光标缺失");
  assert.ok(missing >= 0 && missing < iteration.indexOf("跳过更新"));
  assert.ok(/光标缺失.*对账.*进度.*恢复/.test(iteration));
});

test("已开工项目重规划与续做按执行阶段核对，优先恢复映射的光标", () => {
  assert.match(read(planner + "SKILL.md"), /已开工.*--docs-phase execute/);
  assert.ok(execution.includes("开工文档核验"));
  assert.ok(/currentExecution.*doing.*blocked/.test(execution));
  assert.ok(!execution.includes("如 `docs/plans/执行光标.md`"));
});

test("设计简报、跨会话恢复和验收写回沿用同一角色路径", () => {
  const strategy = read(builder + "references/development-strategy.md");
  assert.ok(/恢复顺序.*currentExecution.*devPlan.*manualAcceptance/.test(strategy));
  assert.ok(!/(?:如|写入|同步更新).*?`docs\/plans\/执行光标\.md`/.test(strategy));
  assert.ok(/写入.*manualAcceptance/.test(closure));
  const brief = read("skills/product/design-brief-builder/SKILL.md");
  assert.ok(/写回.*designBrief.*原路径/.test(brief));
  assert.ok(brief.includes("--require-role designBrief"));
  assert.ok(!/保存为 `docs\/设计简报.md`\s*$|必须登记 `designBrief =/m.test(brief));
});

test("仅替换名称的需求与设计示例仍须填写项目内容", () => {
  const dir = builder + "templates/project-scaffolds/_target-docs/docs/";
  for (const role of ["需求文档", "设计简报"]) {
    const text = read(dir + role + ".md.template").replaceAll("__PROJECT_TITLE__", "预约");
    assert.ok(text.includes("待填写"), role);
  }
});
