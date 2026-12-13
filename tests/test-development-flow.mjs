import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";

// 检查真正给宿主读取的规则，防止模板或恢复入口把旧指令带回来。
const root = new URL("../", import.meta.url);
const read = path => readFileSync(new URL(path, root), "utf8");
const planner = "skills/product/dev-planner/";
const builder = "skills/product/dev-builder/";
const execution = read(builder + "references/workflow-continuous-development.md");
const closure = read(builder + "references/phase-completion.md");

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

test("内部阶段验证和独立审查通过后自动续做，节点等用户确认", () => {
  assert.doesNotMatch(execution + closure, /用户确认 OK → Phase 完成|用户确认 → Phase 完成|Phase N\+1。继续？/);
  assert.match(closure, /independent-two-stage/);
  assert.match(closure, /暂存.*未暂存.*新增文件/);
  assert.match(closure, /四步走.*全部通过/);
  assert.match(closure, /自动进入下一.*Phase/);
  assert.match(closure, /到达.*验收节点.*暂停/);
  assert.match(closure, /用户明确确认.*验收记录/);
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
