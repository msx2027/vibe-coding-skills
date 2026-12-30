import assert from "node:assert/strict";
import { execFileSync, spawn, spawnSync } from "node:child_process";
import fs from "node:fs";
import { tmpdir } from "node:os";
import { join, dirname } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";
import { append, normalizeEvent, parseLog, review } from "../skills/product/dev-builder/tools/workflow_events.mjs";
import { recoverTargetTransaction, sha256 } from "../skills/event/experience-elevator/tools/target-doc-transaction.mjs";

const tool = fileURLToPath(new URL("../skills/product/dev-builder/tools/workflow.mjs", import.meta.url));
const dir = ".vibe-coding-skills/workflow";
const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));

function booking(t, ignore = true) {
  const cwd = fs.mkdtempSync(join(tmpdir(), "vibe booking "));
  t.after(() => fs.rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
  const file = name => join(cwd, name);
  function put(name, value) {
    fs.mkdirSync(dirname(file(name)), { recursive: true });
    fs.writeFileSync(file(name), value);
  }
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  git("init", "-q");
  git("config", "core.hooksPath", "unused-hooks");
  git("config", "core.autocrlf", "false");
  put(".gitignore", ignore ? "/" + dir + "/\n" : "");
  function run(action, data = {}, pilot = true, status = 0) {
    const result = spawnSync(process.execPath, [tool, cwd, action, ...(pilot ? ["--pilot"] : [])],
      { cwd, env, input: JSON.stringify(data), encoding: "utf8" });
    assert.ifError(result.error);
    assert.equal(result.status, status, result.stderr + result.stdout);
    return JSON.parse(result.stdout);
  }
  return { cwd, file, put, git, run };
}

test("开发入口可定位试点。停用、未排除、已跟踪或路径重定向时只预演", t => {
  const entry = fs.readFileSync(new URL("../SKILL.md", import.meta.url), "utf8");
  assert.match(entry, /skills\/product\/dev-builder\/tools\/workflow\.mjs/u);
  const { run, file, put, git } = booking(t, false);
  assert.equal(run("record").reason, "not-ignored");
  put(".gitignore", "/" + dir + "/*\n!/" + dir + "/log.md\n");
  assert.equal(run("record").reason, "not-ignored");
  put(".gitignore", "/" + dir + "/\n");
  assert.equal(run("resume").state.head, null);
  assert.equal(run("record", {}, false).reason, "disabled");
  assert.ok(!fs.existsSync(file(dir)));
  put(dir + "/tracked", "历史文件");
  git("add", "-f", dir + "/tracked");
  assert.equal(run("record").reason, "tracked");
  const other = booking(t);
  fs.mkdirSync(other.file(".vibe-coding-skills"));
  fs.symlinkSync(file(dir), other.file(dir), "junction");
  assert.equal(other.run("record").reason, "unsafe-path");
  assert.deepEqual(fs.readdirSync(file(dir)), ["tracked"]);
});

const paths = {
  currentExecution: "计划/执行.md", devPlan: "计划/进度.md",
  productSpec: "计划/规格.md", manualAcceptance: "计划/验收.md",
};
const manifest = {
  schemaVersion: 2, ...paths, documents: Object.entries(paths).map(([role, path]) => ({ role, path })),
};
const cursor = [
  "- **Current Task ID**: T-2", "- **Status**: done", "- **Last Checkpoint**: 改期测试通过",
  "- **Resume Next Step**: 继续下一个阶段", "- **Manual Acceptance Status**: 用户已确认",
  "- 设计依据：D2", "- 实施授权与下一验收节点：免费预约和改期", "- TDD Stage: GREEN",
  "- GREEN Evidence: 预约回归通过", "- 审查依据：代码复核已完成", "- 规格依据：AC-2",
].join("\n");
function project(t) {
  const b = booking(t);
  b.put(".vibe-docs.json", JSON.stringify(manifest));
  b.put(paths.currentExecution, cursor);
  b.put(paths.productSpec, "AC-2 改期成功后原时段可再次预约。");
  b.put(paths.manualAcceptance, [
    "## 已确认记录", "- AC-1 免费预约已验收。", "## 待验收记录",
    "- AC-2 改期仍待验。把周二的预约改到周三，确认原时段已经释放。",
  ].join("\n"));
  b.put(paths.devPlan, "## 当前状态\n- 当前阶段：改期\n- 下一步：验证改期。\n");
  b.git("add", ".");
  b.git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid",
    "-c", "commit.gpgSign=false", "commit", "-qm", "预约样例");
  return b;
}

const designCursor = [
  "## 当前任务", "- **状态**：blocked", "- **阻塞原因**：预约范围待确认", "- **下一步**：讨论是否开放周末",
].join("\n");

test("规划前设计简报按需留痕，遵守读取禁令和版本边界", t => {
  const b = booking(t);
  const designBrief = "计划/设计.md";
  const docs = { ...manifest, designBrief, documents: [...manifest.documents, { role: "designBrief", path: designBrief }] };
  b.put(".vibe-docs.json", JSON.stringify(docs));
  b.put(paths.productSpec, "确认免费预约。");
  b.put(paths.manualAcceptance, "待验证。");
  b.put(designBrief, "确认采用日历选择。");
  const item = event(1, "decision", "designBrief:1", { task: null, acceptance: null });
  assert.equal(records(b).record(item, 1).reason, "invalid-event");
  const request = { includeDesign: true };
  const draft = () => ({ ...request, revision: b.run("resume", request).state.revision, event: item });
  const old = draft();
  b.put(designBrief, "确认日历采用周视图。");
  assert.equal(b.run("record", old, true, 1).reason, "stale");
  assert.equal(b.run("record", draft()).status, "recorded");
  assert.deepEqual(b.run("review", request).review.unconfirmed, []);
  assert.deepEqual(b.run("review").review.unconfirmed, ["E-1"]);
  b.put(".vibe-docs.json", JSON.stringify({ ...docs, loadPolicy: { never: ["designBrief"] } }));
  assert.equal(b.run("resume", request).state.stop, "unknown");
  assert.ok(b.run("resume").state.revision);
});

test("首次启用时已跟踪的规划双缺必须对账，暂存删除仍以当前提交核实", t => {
  const b = project(t);
  fs.unlinkSync(b.file(paths.devPlan));
  fs.unlinkSync(b.file(paths.currentExecution));
  const check = () => {
    const { resume, record } = records(b);
    assert.ok(resume().state.gaps.includes("devPlan"));
    const item = event(1, "decision", "productSpec:1", { task: null, acceptance: null });
    assert.equal(record(item, 1).reason, "invalid-event");
  };
  check();
  b.git("add", "-u");
  check();
});

test("从正式需求到无阻塞设计、开工与验收连续记录，计划丢失不得退回需求阶段", t => {
  const b = booking(t);
  const template = new URL("../skills/product/dev-builder/templates/project-scaffolds/" +
    "_target-docs/_vibe-docs.json.template", import.meta.url);
  const docs = JSON.parse(fs.readFileSync(template, "utf8"));
  b.put(".vibe-docs.json", JSON.stringify(docs));
  b.put(docs.productSpec, "确认免费预约。\n改期后保留原备注。\n待确认");
  b.put(docs.manualAcceptance, "## 待验收记录\n- AC-2 改期保留备注。");
  b.put(docs.interfaceContracts, "暂无业务接口。");
  b.put(docs.documentIndex, docs.documents.map(item => item.path).join("\n"));
  const early = { task: null, acceptance: null };
  const decision = event(1, "decision", "productSpec:1", early);
  const spec = records(b);
  assert.equal(spec.record(decision).status, "recorded");
  const earlyState = spec.resume().state;
  assert.deepEqual(earlyState.gaps, []);
  assert.equal(earlyState.stop, "reconcile");
  assert.deepEqual(earlyState.pending, ["manualAcceptance:2"]);
  assert.equal(spec.record(event(2, "change", "productSpec:3", early), 1).reason, "invalid-event");
  assert.equal(spec.record(event(2, "handoff", "productSpec:1", early), 1).reason, "invalid-event");
  assert.equal(spec.record(event(2, "change", "productSpec:2", early)).status, "recorded");
  b.put(docs.devPlan, "预约页面采用日历选择。");
  const design = event(3, "decision", "devPlan:1", early);
  assert.equal(records(b).record(design, 1).reason, "invalid-event");
  b.put(docs.currentExecution, "- 状态：ready\n- 下一步：验证改期");
  assert.equal(records(b).record(design).status, "recorded");
  b.put(docs.currentExecution, cursor);
  assert.equal(spec.record(decision, 1).reason, "stale");
  const task = records(b);
  task.record(event(4, "checkpoint", "currentExecution:3"));
  b.put(docs.manualAcceptance, "## 已确认记录\n- AC-2 用户已确认改期后原备注保留。");
  const accepted = event(5, "acceptance", "manualAcceptance:2");
  assert.equal(task.record(accepted, 1).reason, "stale");
  records(b).record(accepted);
  const audit = b.run("review").review;
  assert.deepEqual(audit.events.map(item => item.kind), ["decision", "change", "decision", "checkpoint", "acceptance"]);
  assert.deepEqual(audit.unconfirmed, []);
  assert.doesNotMatch(task.read("log.md"), /免费预约|保留原备注/);
  fs.unlinkSync(b.file(docs.devPlan));
  fs.unlinkSync(b.file(docs.currentExecution));
  const lost = records(b);
  assert.ok(lost.resume().state.gaps.includes("devPlan"));
  assert.equal(lost.record({ ...decision, id: "E-6" }, 1).reason, "invalid-event");
});

test("设计交接保留阻塞和下一步，决定与需求变化可追溯，进入正式任务后旧窗口失效", t => {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  b.put(paths.productSpec, "确认免费预约。\n用户追加改期提醒。");
  const { record, resume, read } = records(b);
  const unassigned = { task: null, acceptance: null };
  const handoff = event(1, "handoff", "currentExecution:3", unassigned);
  assert.equal(record(handoff).status, "recorded");
  assert.equal(record(handoff).status, "replayed");
  const saved = JSON.parse(read("state.json"));
  assert.equal(saved.task, null);
  assert.equal(saved.stop, "blocked");
  assert.equal(saved.next, "currentExecution:3");
  assert.equal(saved.resumeNext, "currentExecution:4");
  assert.deepEqual(resume().state, saved);
  record(event(2, "decision", "productSpec:1", unassigned));
  record(event(3, "change", "productSpec:2", unassigned));
  const review = b.run("review").review;
  assert.deepEqual(review.events.map(item => item.kind), ["handoff", "decision", "change"]);
  assert.deepEqual(review.changes, ["E-3"]);
  assert.deepEqual(review.unconfirmed, []);
  assert.deepEqual(review.incidents, []);
  assert.doesNotMatch(read("log.md") + read("state.json"), /预约范围|开放周末|改期提醒/u);
  b.put(paths.currentExecution, cursor);
  const old = { ...handoff, id: "E-4" };
  assert.equal(record(old, 1).reason, "stale");
  assert.equal(records(b).record(old, 1).reason, "stale");
  assert.equal(records(b).record(event(4, "checkpoint", "devPlan:2")).status, "recorded");
  assert.equal(resume().state.task, "T-2");
  assert.equal(resume().state.stop, "pending");
  assert.deepEqual(b.run("review").review.unconfirmed, ["E-1"]);
});

test("无编号设计记录必须有真实依据，缺件、假编号、故障或验收均拒写", t => {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  const item = event(1, "handoff", "currentExecution:3", { task: null, acceptance: null });
  const { record } = records(b);
  for (const change of [{ kind: "report" }, { kind: "verified" }, { kind: "acceptance" },
    { issue: "I-1" }, { target: "E-2" }, { after: "E-2" }, { acceptance: "AC-1" }, { task: "T-2" },
    { evidence: "currentExecution:4" }, { kind: "decision", evidence: "productSpec:99" }]) {
    assert.equal(record({ ...item, ...change }, 1).reason, "invalid-event");
  }
  for (const invalid of [designCursor.replace("blocked", "doing"), designCursor + "\n- 任务编号：错误编号",
    designCursor.replace("下一步", "备注"), designCursor.replace("阻塞原因", "备注")]) {
    b.put(paths.currentExecution, invalid);
    assert.equal(records(b).record(item, 1).reason, "invalid-event");
  }
  b.put(paths.currentExecution, designCursor);
  fs.unlinkSync(b.file(paths.devPlan));
  assert.equal(records(b).record(item, 1).reason, "invalid-event");
  assert.ok(!fs.existsSync(b.file(dir)));
});

test("设计决定和变化不能引用光标控制字段或占位内容", t => {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  b.put(paths.productSpec, "- 暂无。\n- **说明**：待填写");
  const { record } = records(b);
  for (const ref of ["currentExecution:2", "currentExecution:3", "currentExecution:4", "productSpec:1", "productSpec:2"]) {
    for (const kind of ["decision", "change"]) {
      assert.equal(record(event(1, kind, ref, { task: null, acceptance: null }), 1).reason, "invalid-event");
    }
  }
  assert.ok(!fs.existsSync(b.file(dir)));
});

test("设计交接须有实际的阻塞与下一步，不能用占位符", t => {
  const b = project(t);
  const handoff = event(1, "handoff", "currentExecution:3", { task: null, acceptance: null });
  for (const text of [designCursor.replace("预约范围待确认", "暂无。"), designCursor.replace("讨论是否开放周末", "无")]) {
    b.put(paths.currentExecution, text);
    assert.equal(records(b).record(handoff, 1).reason, "invalid-event");
  }
  assert.ok(!fs.existsSync(b.file(dir)));
});

test("复盘按同一文档中唯一的原文定位移行证据，保留原卡，重复、改写、跨文档或示例均待核", t => {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  const { record, read } = records(b);
  const item = event(1, "handoff", "currentExecution:3", { task: null, acceptance: null });
  record(item);
  const before = [read("state.json"), read("log.md")];
  const moved = designCursor.replace("- **阻塞原因**", "- 预约时间待核\n- **阻塞原因**");
  b.put(paths.currentExecution, moved);
  const result = b.run("review").review;
  assert.deepEqual(result.unconfirmed, []);
  assert.equal(result.events[0].evidence, "currentExecution:3");
  assert.deepEqual(result.relocated, { "E-1": "currentExecution:4" });
  const original = designCursor.split("\n")[2];
  const changed = moved.replace("预约范围待确认", "营业时间待确认");
  b.put(paths.productSpec, original);
  for (const text of [changed, moved + "\n  " + original, changed + "\n~~~\n" + original + "\n~~~"]) {
    b.put(paths.currentExecution, text);
    const report = b.run("review").review;
    assert.deepEqual(report.unconfirmed, ["E-1"]);
    assert.deepEqual(report.relocated, {});
  }
  assert.deepEqual([read("state.json"), read("log.md")], before);
});

function splitSpec(t, original) {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  b.put(paths.productSpec, original);
  const { record, read } = records(b);
  record(event(1, "decision", "productSpec:1", { task: null, acceptance: null }));
  const before = [read("state.json"), read("log.md")];
  const index = [
    "<!-- vibe-markdown-facade: 计划/规格 -->", "# 规格",
    "[预约](规格/001-预约.md) · [改期](规格/002-改期.md#改期)",
    "[重复导航](规格/001-预约.md#预约)", "## 验收标准",
  ].join("\n");
  b.put(paths.productSpec, index);
  const first = "计划/规格/001-预约.md";
  const second = "计划/规格/002-改期.md";
  const putFirst = line => b.put(first, "<!-- vibe-section:SPEC-001 -->\n# 预约\n" + line);
  const putSecond = line => b.put(second, "<!-- vibe-section:SPEC-002 -->\n# 改期\n" + line);
  putSecond("允许改期。");
  function check(matched) {
    const report = b.run("review").review;
    assert.deepEqual(report.unconfirmed, matched ? [] : ["E-1"]);
    assert.deepEqual(report.relocated, matched ? { "E-1": "productSpec:SPEC-001:3" } : {});
    assert.equal(report.events[0].evidence, "productSpec:1");
    assert.deepEqual([read("state.json"), read("log.md")], before);
  }
  return { b, index, putFirst, putSecond, second, check };
}

test("分卷复盘只定位目录内唯一有效正文，重号、缺卷与跨角色引用待核", t => {
  const line = "预约成功后可以改期。";
  const { b, index, putFirst, putSecond, second, check } = splitSpec(t, line);
  putFirst(line);
  putSecond("~~~\n" + line + "\n~~~");
  check(true);
  putSecond(line);
  check(false);
  putSecond("已改写。");
  putFirst("<!-- " + line + " -->");
  check(false);
  putFirst(line);
  b.put(second, "<!-- vibe-section:SPEC-001 -->\n# 改期");
  check(false);
  fs.unlinkSync(b.file(second));
  check(false);
  putSecond("仅供参考。");
  b.put(paths.productSpec, index.replace("[预约](规格/001-预约.md)", "").replace("[重复导航](规格/001-预约.md#预约)", ""));
  check(false);
  b.put(paths.productSpec, index);
  b.put(".vibe-docs.json", JSON.stringify({ ...manifest, documents: [...manifest.documents,
    { role: "privateNotes", path: "计划/规格/001-预约.md", loadPolicy: "never" }] }));
  check(false);
});

test("分卷复盘拒绝原样照搬却已指向其他位置的页内链接", t => {
  const original = "申请[改期](#改期)。";
  const { b, putFirst } = splitSpec(t, original);
  putFirst(original);
  assert.deepEqual(b.run("review").review.unconfirmed, ["E-1"]);
});

test("分卷复盘拒绝原样照搬却已指向其他位置的图片", t => {
  const original = "查看[图示](原型/图.png)。";
  const { b, putFirst } = splitSpec(t, original);
  putFirst(original);
  assert.deepEqual(b.run("review").review.unconfirmed, ["E-1"]);
});

test("分卷复盘还原同一目标的相对链接，改写、错卷、重复和改指其他目标仍待核", t => {
  const original = "按[改期](#改期)、[图示](原型/图.png)和[验收](#验收标准)办理。";
  const { putFirst, putSecond, check } = splitSpec(t, original);
  const moved = "按[改期](002-改期.md#改期)、[图示](../原型/图.png)和[验收](../规格.md#验收标准)办理。";
  putFirst(moved);
  check(true);
  for (const changed of [
    moved.replace("办理", "撤回"), moved.replace("图.png", "另图.png"),
    moved.replace("002-改期", "001-预约"), moved.replace("#改期", "#取消"),
    moved.replace("../规格.md", "../其他.md"),
  ]) {
    putFirst(changed);
    check(false);
  }
  putFirst(moved);
  putSecond(moved.replace("002-改期.md", ""));
  check(false);
});

test("开发证据移行后仍能追溯复验和复发，原位置出现重复正文时不能误认", t => {
  const b = project(t);
  const items = scenario(b);
  const { record } = records(b);
  for (const index of [1, 4, 5, 6]) record(items[index]);
  const plan = fs.readFileSync(b.file(paths.devPlan), "utf8");
  b.put(paths.devPlan, "项目更新\n" + plan);
  const moved = b.run("review").review;
  assert.deepEqual(moved.unconfirmed, []);
  assert.deepEqual(moved.relocated, {
    "E-2": "devPlan:6", "E-5": "devPlan:8", "E-6": "devPlan:9", "E-7": "devPlan:10",
  });
  assert.equal(moved.incidents[1].recurrenceOf, "E-2");
  b.put(paths.devPlan, plan + "\n  " + plan.split("\n")[7]);
  const repeated = b.run("review").review;
  assert.deepEqual(repeated.unconfirmed, ["E-6", "E-7"]);
  assert.equal(repeated.incidents.length, 1);
  assert.deepEqual(repeated.relocated, {});
});

test("正文和示例同文时只认真实行号，交接与复盘都能找到它", t => {
  const b = project(t);
  const original = designCursor.split("\n")[2];
  const example = ["~~~", original, "~~~", "<!--", original, "-->", "    " + original].join("\n");
  b.put(paths.currentExecution, designCursor);
  records(b).record(event(1, "handoff", "currentExecution:3", { task: null, acceptance: null }));
  b.put(paths.currentExecution, example + "\n" + designCursor);
  const { state, review } = b.run("review");
  assert.deepEqual(review.unconfirmed, []);
  assert.deepEqual(review.relocated, { "E-1": "currentExecution:10" });
  assert.equal(state.blocker, "currentExecution:10");
  assert.equal(state.resumeNext, "currentExecution:11");
  const { record } = records(b);
  const next = event(2, "handoff", "currentExecution:10", { task: null, acceptance: null });
  assert.equal(record({ ...next, evidence: "currentExecution:2" }, 1).reason, "invalid-event");
  assert.equal(record(next).status, "recorded");
});

test("开发阶段原有正文失配时，非故障记录也逐项待核", t => {
  const b = project(t);
  const { record } = records(b);
  const kinds = ["checkpoint", "handoff", "decision", "acceptance", "change", "blocked", "red"];
  for (const [index, kind] of kinds.entries()) record(event(index + 1, kind, "devPlan:2"));
  b.put(paths.devPlan, "## 当前状态\n- 当前阶段：修改计划");
  const result = b.run("review").review;
  assert.deepEqual(result.unconfirmed, ["E-1", "E-2", "E-3", "E-4", "E-5", "E-6", "E-7"]);
  assert.deepEqual(result.incidents, []);
});

test("设计交接中断后可以原单补写，开工后的进度取新任务", t => {
  const b = project(t);
  b.put(paths.currentExecution, designCursor);
  const { resume, revision, read } = records(b);
  const handoff = event(1, "handoff", "currentExecution:3", { task: null, acceptance: null });
  interrupt(b, { revision, event: handoff }, "renameSync", "log.md");
  b.put(paths.currentExecution, cursor);
  const { retry } = resume();
  assert.equal(retry.event.task, null);
  assert.equal(b.run("record", retry).lastEvent, handoff.id);
  assert.equal(JSON.parse(read("state.json")).task, "T-2");
  assert.equal(parseLog(read("log.md")).length, 1);
});

test("继续按实际映射恢复，代码 done 仍停在改期，坏摘要、旧分支和未提交修改都要对账", t => {
  const b = project(t);
  const scope = ["booking.js"];
  b.put(scope[0], "version one");
  const probe = () => b.run("resume", { scope });
  const first = probe();
  assert.equal(first.state.task, "T-2");
  assert.equal(first.state.stop, "pending");
  assert.deepEqual(first.state.pending, ["manualAcceptance:4"]);
  assert.equal(first.state.next, "manualAcceptance:4");
  assert.equal(first.state.authorization, "currentExecution:7");
  assert.equal(first.state.review, "currentExecution:10");
  assert.equal(first.state.tdd, "GREEN");
  assert.ok(!fs.existsSync(b.file(dir)));
  b.put(dir + "/state.json", "{");
  assert.deepEqual(probe().state, first.state);
  b.put(dir + "/state.json", JSON.stringify({ ...first.state, stop: "approved" }));
  assert.equal(probe().state.stop, "pending");
  b.git("switch", "-qc", "alternate");
  const switched = probe();
  assert.notEqual(switched.state.revision, first.state.revision);
  b.put(scope[0], "version two");
  assert.notEqual(probe().state.revision, switched.state.revision);
  assert.equal(fs.readFileSync(b.file(dir + "/state.json"), "utf8"), JSON.stringify({ ...first.state, stop: "approved" }));
  const form = fs.readFileSync(new URL("../skills/product/dev-builder/templates/project-scaffolds/" +
    "_target-docs/docs/项目治理/验收记录.md.template", import.meta.url), "utf8");
  for (const status of ["待用户验收", "需回归复验"]) {
    const text = form.replace("状态：待用户验收", "状态：用户已确认")
      .replace(/\| 待关联 .*/, "| AC-1 | 已核 | 通过 | 已试 | 通过 | 用户已确认 |\n" +
        "| AC-2 | 已核 | 通过 | 待试 | 通过 | " + status + " |");
    b.put(paths.manualAcceptance, text);
    const result = probe().state;
    assert.equal(result.stop, "pending");
    assert.equal(result.next, "manualAcceptance:" + (text.split("\n").findIndex(line => line.includes("AC-2")) + 1));
  }
});

test("旧项目沿用自己的路径，缺失、读取禁令、重复映射均不能被旧路径或任务范围绕过", t => {
  const b = project(t);
  const probe = (data = {}) => b.run("resume", { legacy: paths, ...data }).state;
  fs.unlinkSync(b.file(".vibe-docs.json"));
  b.put(paths.currentExecution, "- 状态：blocked\n- 下一步：核对版本\n- 当前任务编号：T-8\n- 阻断项：证据缺失");
  assert.equal(probe().stop, "blocked");
  assert.equal(probe().next, "currentExecution:4");
  b.put(".vibe-docs.json", JSON.stringify({ ...manifest, loadPolicy: { never: ["manualAcceptance"] } }));
  assert.equal(probe({ scope: [paths.manualAcceptance] }).stop, "unknown");
  b.put(".vibe-docs.json", JSON.stringify({ ...manifest, documents: [...manifest.documents, manifest.documents[0]] }));
  assert.equal(probe().stop, "unknown");
  b.put(".vibe-docs.json", JSON.stringify(manifest));
  fs.unlinkSync(b.file(paths.currentExecution));
  const missing = probe();
  assert.equal(missing.stop, "pending");
  assert.ok(missing.gaps.includes("currentExecution"));
  assert.equal(missing.task, null);
  b.put(paths.currentExecution, cursor.replace("T-2", "P1-T2"));
  const task = probe().task;
  assert.equal(task, "P1-T2");
  assert.equal(records(b).record({ ...event(1, "checkpoint", "devPlan:2"), task }).status, "recorded");
});

function event(id, kind, evidence, extra = {}) {
  return { id: "E-" + id, occurredAt: new Date(Date.UTC(2026, 11, 12, 8, id)).toISOString(),
    kind, task: "T-2", acceptance: "AC-2", source: "builder", evidence, ...extra };
}

function records(b) {
  const read = name => fs.readFileSync(b.file(dir + "/" + name), "utf8");
  const resume = () => b.run("resume");
  const revision = resume().state.revision;
  const record = (item, status = 0) => b.run("record", { revision, event: item }, true, status);
  return { read, resume, record, revision };
}

// 仅在样例进程中模拟已经完成一次文件操作、尚未来得及返回的中断。
function interrupt(b, data, method, suffix) {
  b.put("exit.cjs", [
    "const fs = require('node:fs');",
    "const method = " + JSON.stringify(method) + ";",
    "const original = fs[method];",
    "fs[method] = (...args) => {",
    "  const result = original(...args);",
    "  if (args.at(-1).endsWith(" + JSON.stringify(suffix) + ")) process.exit(71);",
    "  return result;",
    "};",
  ].join("\n"));
  const crashed = spawnSync(process.execPath, ["--require", b.file("exit.cjs"), tool, b.cwd, "record", "--pilot"],
    { cwd: b.cwd, env, input: JSON.stringify(data), encoding: "utf8" });
  assert.equal(crashed.status, 71, crashed.stderr + crashed.stdout);
}

test("关键节点只追加一次，拒绝撞号和旧进度，删除摘要可重建，两份文件均不进入普通暂存", t => {
  const b = project(t);
  const { read, resume, record } = records(b);
  const first = event(1, "checkpoint", "devPlan:2");
  assert.equal(record(first).status, "recorded");
  const original = read("log.md");
  assert.match(original, /检查点.*E-1/);
  const saved = JSON.parse(read("state.json"));
  assert.equal(saved.lastEvent, "E-1");
  assert.equal(saved.stop, "pending");
  assert.equal(saved.status, "done");
  assert.equal(record(first).status, "replayed");
  assert.equal(record({ ...first, kind: "decision" }, 1).reason, "event-conflict");
  assert.equal(read("log.md"), original);
  fs.unlinkSync(b.file(dir + "/state.json"));
  assert.deepEqual(resume().state, saved);
  assert.equal(record(first).status, "replayed");
  assert.deepEqual(JSON.parse(read("state.json")), saved);
  assert.equal(record(event(2, "handoff", "currentExecution:3")).status, "recorded");
  assert.ok(read("log.md").startsWith(original));
  b.put(paths.devPlan, "## 当前状态\n- 当前阶段：新决定");
  const stale = record(event(3, "checkpoint", "devPlan:2"), 1);
  assert.equal(stale.reason, "stale");
  assert.equal(stale.lastEvent, "E-2");
  assert.equal(JSON.parse(read("state.json")).lastEvent, "E-2");
  assert.deepEqual(fs.readdirSync(b.file(dir)).sort(), ["log.md", "state.json"]);
  b.git("add", "-A");
  assert.equal(b.git("ls-files", "--", dir), "");
});

test("独立窗口争写同一工作区，全部上报可追溯，进程中断后可恢复", async t => {
  const b = project(t);
  const { read, resume, record, revision } = records(b);
  function submit(id) {
    return new Promise((resolve, reject) => {
      const child = spawn(process.execPath, [tool, b.cwd, "record", "--pilot"], { cwd: b.cwd, env });
      let out = "";
      child.stdout.on("data", chunk => { out += chunk; });
      child.on("error", reject);
      child.on("exit", code => resolve({ code, out }));
      child.stdin.end(JSON.stringify({ revision, event: event(id, "handoff", "devPlan:2") }));
    });
  }
  const replies = await Promise.all([submit(1), submit(2), submit(3), submit(4)]);
  for (const reply of replies) assert.equal(reply.code, 0, reply.out);
  for (let id = 1; id <= 4; id++) assert.ok(read("log.md").includes("交接 E-" + id));
  const last = JSON.parse(read("state.json")).lastEvent;
  const item = event(5, "handoff", "devPlan:2");
  interrupt(b, { revision, event: item }, "renameSync", "log.md");
  assert.equal(resume().state.lastEvent, last);
  assert.ok(resume().state.gaps.includes("interrupted"));
  const interrupted = read("transaction.json");
  assert.equal(record(event(6, "decision", "devPlan:2"), 1).reason, "interrupted");
  assert.equal(read("transaction.json"), interrupted);
  const invalid = JSON.parse(interrupted);
  invalid.operations[0].file = dir + "/log.md," + dir + "/state.json";
  invalid.operations.pop();
  b.put(dir + "/transaction.json", JSON.stringify(invalid));
  assert.equal(record(item, 1).reason, "invalid-journal");
  b.put(dir + "/transaction.json", interrupted);
  b.git("add", "-A");
  assert.equal(b.git("ls-files", "--", dir), "");
  const before = read("log.md");
  b.put(paths.currentExecution, cursor.replace("T-2", "T-3"));
  const pending = resume().retry;
  assert.equal(pending.event.id, item.id);
  assert.equal(pending.revision, revision);
  assert.equal(b.run("record", pending).lastEvent, "E-5");
  assert.equal(read("log.md"), before);
  assert.equal(JSON.parse(read("state.json")).task, "T-3");
  assert.equal(read("log.md").match(/交接 E-5/g).length, 1);
  assert.deepEqual(fs.readdirSync(b.file(dir)).sort(), ["log.md", "state.json"]);
});

test("补写时二次中断，已落盘的原回执仍可追溯", t => {
  const b = project(t);
  const { read, resume, revision } = records(b);
  const item = event(1, "handoff", "devPlan:2");
  interrupt(b, { revision, event: item }, "renameSync", "transaction.json");
  const pending = resume().retry;
  assert.equal(pending.event.id, item.id);
  b.put(paths.currentExecution, cursor.replace("T-2", "T-3"));
  interrupt(b, pending, "unlinkSync", "transaction.json");
  const after = resume();
  assert.equal(after.state.lastEvent, item.id);
  assert.equal(after.state.task, "T-3");
  assert.deepEqual(after.state.gaps, []);
  assert.equal(read("log.md").match(/交接 E-1/g).length, 1);
});

test("原有事务调用仍默认回滚，传入过期事务时拒绝补写", t => {
  const b = project(t);
  const { read, record, revision } = records(b);
  record(event(1, "checkpoint", "devPlan:2"));
  const baseline = [read("log.md"), read("state.json")];
  interrupt(b, { revision, event: event(2, "handoff", "devPlan:2") }, "renameSync", "state.json");
  const journal = dir + "/transaction.json";
  assert.throws(() => recoverTargetTransaction(b.cwd, journal, { completeJournal: "旧事务" }), /journal changed/);
  assert.equal(JSON.parse(read("state.json")).lastEvent, "E-2");
  assert.equal(recoverTargetTransaction(b.cwd, journal).recovered, true);
  assert.deepEqual([read("log.md"), read("state.json")], baseline);
  assert.ok(!fs.existsSync(b.file(journal)));
});

test("旧项目补写沿用本次核实的文档路径和源文件范围", t => {
  const b = project(t);
  fs.unlinkSync(b.file(".vibe-docs.json"));
  b.put("booking.js", "v1");
  const options = { legacy: paths, scope: ["booking.js"] };
  const { revision } = b.run("resume", options).state;
  interrupt(b, { ...options, revision, event: event(1, "handoff", "devPlan:2") }, "renameSync", "log.md");
  b.put(paths.currentExecution, cursor.replace("T-2", "T-3"));
  b.put("booking.js", "v2");
  const current = b.run("resume", { ...options, detail: "与试点无关的内容" });
  assert.ok(!JSON.stringify(current.retry).includes("与试点无关的内容"));
  b.run("record", current.retry);
  const saved = JSON.parse(fs.readFileSync(b.file(dir + "/state.json"), "utf8"));
  assert.equal(saved.task, "T-3");
  assert.equal(saved.scope, current.state.scope);
  assert.equal(saved.revision, current.state.revision);
});

function scenario(b) {
  b?.put(paths.devPlan, [
    "## 当前状态", "- 当前阶段：改期", "- 下一步：验证改期。",
    "## 运行回执",
    "R1 实测周二改周三，原时段仍显示占用，另一位顾客无法预约。",
    "查到改期只写入新时段，旧时段的占用记录仍在。仅有项目实现证据。",
    "改期保存时同步释放原时段，失败时保留原预约。",
    "R2 复验通过，周三只有一个预约，周二原时段可再次预约，失败时原预约仍可用。",
    "R3 与 R2 相同版本，连续第二次改期后原时段再次被占用，原因待核。",
    "早期交接回执缺失。",
    "用户追加节假日提醒需求。",
    "先补改期用例，尚未实现时按预期失败。",
  ].join("\n"));
  const issue = { issue: "I-1", impact: "usage" };
  const first = event(2, "report", "devPlan:5", issue);
  const items = [
    event(1, "red", "devPlan:12"), first,
    event(3, "report", "devPlan:5", { ...issue, source: "reviewer" }),
    event(4, "cause", "devPlan:6", { ...issue, target: "E-2", attribution: "project" }),
    event(5, "fix", "devPlan:7", { ...issue, target: "E-2" }),
    event(6, "verified", "devPlan:8", { ...issue, target: "E-2", source: "tester" }),
    event(7, "report", "devPlan:9", { ...issue, after: "E-6" }),
    { ...first, id: "E-8", source: "tester" },
    event(9, "report", null, issue),
    event(10, "gap", "devPlan:10"),
    event(11, "change", "devPlan:11"),
  ];
  return items.map(item => ({ ...item, client: "simulation" }));
}

function summarize(events) {
  const version = sha256("fixture");
  const current = { revision: version, head: null, scope: null, branch: version, workspace: version,
    rules: { version, manifest: "unknown" }, gaps: [] };
  const proofs = Object.fromEntries(events.map(item => [item.evidence, sha256(item.evidence)]));
  const log = events.reduce((raw, item) => append(raw, normalizeEvent(item), current, proofs), null);
  return review(parseLog(log), proofs, current);
}

test("开工后不能复用设计交接、决定或变化作为故障、修复和复验证据", () => {
  const [, first, , , fix, verified, again] = scenario();
  for (const kind of ["handoff", "decision", "change"]) {
    const ref = kind === "handoff" ? "currentExecution:3" : "productSpec:1";
    const design = event(1, kind, ref, { task: null, acceptance: null });
    for (const step of [first, fix, verified]) {
      const events = [design, first, fix, verified, again].map(item =>
        item === step ? { ...step, evidence: ref } : item);
      const result = summarize(events);
      assert.ok(result.unconfirmed.includes(step.id));
      assert.equal(result.incidents.length, step === first ? 0 : 1);
    }
  }
});

test("同一问题跨验收项只建一条复发链，修复和复验不能复用定位、预期失败或需求变化", () => {
  const [red, first, duplicate, cause, fix, verified, again, , , , change] = scenario();
  const other = { ...duplicate, acceptance: "AC-3" };
  const recurrence = { ...again, acceptance: other.acceptance };
  assert.equal(summarize([first, other, { ...recurrence, after: null }]).incidents.length, 1);
  const reports = [first, other, fix, verified, recurrence];
  assert.equal(summarize(reports).incidents[1]?.recurrenceOf, first.id);
  const correction = event(13, "correction", "devPlan:10",
    { acceptance: other.acceptance, issue: other.issue, target: other.id });
  assert.equal(summarize([...reports, correction]).incidents.length, 0);
  for (const excluded of [red, change, cause]) {
    for (const step of [fix, verified]) {
      const misleading = [first, fix, verified, again, excluded].map(item =>
        item === step ? { ...step, evidence: excluded.evidence } : item);
      const result = summarize(misleading);
      assert.equal(result.incidents.length, 1);
      assert.ok(result.unconfirmed.includes(step.id));
      assert.ok(result.unconfirmed.includes(again.id));
    }
  }
});

test("多项验收各自复验后可以引用任一有效回执，再次修复后旧回执失效", () => {
  const [, first, duplicate, cause, fix, verified, again] = scenario();
  const other = { ...duplicate, acceptance: "AC-3" };
  const additional = { ...verified, id: "E-12", target: other.id, acceptance: other.acceptance,
    evidence: "devPlan:13", occurredAt: "2026-12-12T08:06:10.000Z" };
  const history = [first, other, cause, fix, verified, additional];
  for (const receipt of [verified, additional]) {
    const report = { ...again, after: receipt.id, acceptance: receipt.acceptance };
    const result = summarize([...history, report]);
    assert.equal(result.incidents[1]?.recurrenceOf, first.id);
    assert.deepEqual(result.unconfirmed, []);
  }
  const newer = { ...fix, id: "E-13", evidence: "devPlan:14", occurredAt: "2026-12-12T08:06:20.000Z" };
  const stale = summarize([...history, newer, again]);
  assert.equal(stale.incidents.length, 1);
  assert.deepEqual(stale.unconfirmed, [again.id]);
});

test("只读复盘按实际发生证据归并，复验后同版复发，迟报仍归原次，缺证据和正常变化单列", t => {
  const b = project(t);
  const items = scenario(b);
  const { record, read } = records(b);
  for (const item of items.slice(0, 3)) record(item);
  const review = () => b.run("review").review;
  const first = review();
  assert.equal(first.incidents.length, 1);
  assert.deepEqual(first.incidents[0].reports, ["E-2", "E-3"]);
  for (const item of items.slice(3)) record(item);
  const before = [read("state.json"), read("log.md")];
  const result = review();
  assert.equal(result.incidents.length, 2);
  assert.deepEqual(result.incidents[0].reports, ["E-2", "E-3", "E-8"]);
  assert.deepEqual(result.incidents[0].steps, ["E-4", "E-5", "E-6"]);
  assert.equal(result.incidents[1].recurrenceOf, "E-2");
  assert.deepEqual(result.unconfirmed, ["E-9"]);
  assert.deepEqual(result.expected, ["E-1"]);
  assert.deepEqual(result.changes, ["E-11"]);
  assert.deepEqual(result.coverage.gaps, ["E-10"]);
  assert.equal(result.coverage.lastEvent, "E-11");
  assert.deepEqual(result.events.map(item => item.source), items.map(item => item.source));
  assert.deepEqual([read("state.json"), read("log.md")], before);
  record({ ...items[1], id: "E-12", acceptance: "AC-3" });
  record(event(13, "report", "devPlan:12", { issue: "I-2" }));
  const across = review();
  assert.equal(across.incidents.length, 2);
  assert.ok(across.unconfirmed.includes("E-13"));
  record(event(14, "correction", "devPlan:10", { issue: "I-1", target: "E-2" }));
  const corrected = review();
  assert.equal(corrected.incidents.length, 0);
  assert.ok(corrected.unconfirmed.includes("E-2"));
  assert.ok(corrected.unconfirmed.includes("E-7"));
});

test("回执只保留可核实字段，证据漂移、日志截断和损坏不能冒充完整记录", t => {
  const b = project(t);
  const items = scenario(b);
  const { record, read, resume } = records(b);
  const extra = "样例中的个人联系内容";
  const first = { ...items[1], source: [extra], model: extra, detail: extra, client: extra };
  record(first);
  record({ ...items[2], evidence: "../" + extra });
  assert.doesNotMatch(read("log.md") + read("state.json"), /个人联系内容|[A-Za-z]:[\\/]/u);
  const review = () => b.run("review").review;
  assert.equal(review().events[0].model, "unknown");
  assert.deepEqual(review().unconfirmed, ["E-3"]);
  b.put(paths.devPlan, "## 当前状态\n- 当前阶段：修改计划");
  assert.deepEqual(review().unconfirmed, ["E-2", "E-3"]);
  const log = read("log.md");
  b.put(dir + "/log.md", log.slice(0, log.indexOf("\n## 发现 E-3")));
  assert.ok(resume().state.gaps.includes("history-mismatch"));
  const stale = records(b);
  assert.equal(stale.record(event(4, "checkpoint", "devPlan:2"), 1).reason, "history-mismatch");
  b.put(dir + "/log.md", log.replace('"head":"', '"detail":"' + extra + '","head":"'));
  assert.ok(resume().state.gaps.includes("invalid-log"));
  assert.equal(resume().state.stop, "pending");
  assert.ok(!JSON.stringify(review()).includes(extra));
});

test("复验须有独立证据，时间相同、缺依据及失实更正不抬高故障数", t => {
  const b = project(t);
  const items = scenario(b);
  const { record } = records(b);
  for (const index of [1, 4]) record(items[index]);
  record({ ...items[5], evidence: "devPlan:5" });
  record(items[6]);
  const result = b.run("review").review;
  assert.equal(result.incidents.length, 1);
  assert.deepEqual(result.unconfirmed, ["E-6", "E-7"]);
  record(event(12, "correction", "devPlan:10", { issue: "I-1", target: "E-2" }));
  const corrected = b.run("review").review;
  assert.equal(corrected.incidents.length, 0);
  assert.deepEqual(corrected.corrections, ["E-12"]);
  assert.ok(corrected.events.some(item => item.id === "E-2"));
});

test("上次复验、修复和文档示例均不能充当独立复发证据，顺序不明时待核", t => {
  const b = project(t);
  const items = scenario(b);
  fs.appendFileSync(b.file(paths.devPlan), "\n<!-- 样例 -->\n~~~\n文档示例\n~~~\n");
  const { record } = records(b);
  for (const index of [1, 4, 5]) record(items[index]);
  const repeat = items[6];
  for (const n of [8, 7, 13, 15]) record({ ...repeat, id: "E-" + n, evidence: "devPlan:" + n });
  record({ ...repeat, id: "E-20", occurredAt: items[5].occurredAt });
  const result = b.run("review").review;
  assert.equal(result.incidents.length, 1);
  assert.deepEqual(result.unconfirmed.sort(), ["E-13", "E-15", "E-20", "E-7", "E-8"]);
});

test("读取进度后至提交前正式资料被改动，本次记录作废", t => {
  const b = project(t);
  const { revision } = records(b);
  b.put("change.cjs", [
    "const child = require('node:child_process');",
    "const spawn = child.spawnSync;",
    "let once = true;",
    "child.spawnSync = (...args) => {",
    "  const result = spawn(...args);",
    "  if (once && args[1].some(arg => arg.endsWith('workflow_truth.py'))) {",
    "    once = false;",
    "    require('node:fs').appendFileSync('计划/进度.md', '新决定');",
    "  }",
    "  return result;",
    "};",
    "require('node:module').syncBuiltinESMExports();",
  ].join("\n"));
  const changed = spawnSync(process.execPath, ["--require", b.file("change.cjs"), tool, b.cwd, "record", "--pilot"],
    { cwd: b.cwd, env, input: JSON.stringify({ revision, event: event(1, "handoff", "devPlan:2") }), encoding: "utf8" });
  assert.equal(JSON.parse(changed.stdout).reason, "stale");
  assert.ok(!fs.existsSync(b.file(dir + "/log.md")));
});

test("统一入口连接续做、检查点与只读复盘，默认校验覆盖本套件", () => {
  const read = file => fs.readFileSync(new URL("../" + file, import.meta.url), "utf8");
  const entry = read("SKILL.md");
  const guide = "skills/product/dev-builder/references/workflow-pilot.md";
  assert.ok(entry.includes(guide) && /默认关闭.*批准.*单个工作区/.test(entry));
  assert.ok(!entry.includes("occurredAt"));
  const pilot = read(guide);
  assert.match(pilot, /继续.*resume.*待验/);
  assert.match(pilot, /主 Agent.*record.*检查点/);
  assert.match(pilot, /复盘这个项目.*review.*只读/);
  assert.match(pilot, /触发场景.*原规则.*证据.*回归测试.*代价/);
  assert.match(pilot, /本地排除.*未跟踪/);
  assert.match(pilot, /记录未完成.*retry/);
  assert.match(read("tests/test-development-flow.mjs"), /import .*from "\.\/test-workflow\.mjs";/);
  assert.match(read("scripts/verify.ps1"), /test-development-flow\.mjs'; Minimum = 64\b/);
});

export { booking, project, event, records, dir, tool, env };
