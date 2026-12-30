#!/usr/bin/env node
import path from "node:path";
import fs from "node:fs";
import net from "node:net";
import { setTimeout as delay } from "node:timers/promises";
import { spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";
import {
  commitTargetTransaction, readTargetText, recoverTargetTransaction, sha256,
} from "../../../event/experience-elevator/tools/target-doc-transaction.mjs";
import { append, normalizeEvent, parseLog, review, reviewHistory } from "./workflow_events.mjs";
import { assertSafeTargetRoot, inspectTargetDirectory, inspectTargetFile } from "../../../event/experience-elevator/tools/safe-target-fs.mjs";
import {
  execTrustedGit, resolveTrustedExecutable, spawnTrustedGit, splitNullUtf8,
} from "../../../event/experience-elevator/tools/trusted-git.mjs";

const dir = ".vibe-coding-skills/workflow";
const log = dir + "/log.md";
const state = dir + "/state.json";
const journal = dir + "/transaction.json";
const gitOptions = {
  env: { ...Object.fromEntries(Object.entries(process.env).filter(([name]) => !/^(GIT_|path$)/i.test(name))),
    PATH: process.env.PATH },
  timeout: 10000,
};

// 确认目录本身已排除，单独排除两个文件不能保护事务及原子写临时文件。
function previewReason(root, historyOnly = false) {
  try {
    const { realRoot } = assertSafeTargetRoot(root);
    if (path.relative(realRoot, path.resolve(root)) || realRoot.startsWith("\\\\")) return "unsafe-path";
    const git = (...args) => execTrustedGit(root, args, gitOptions).trim();
    if (path.relative(realRoot, git("rev-parse", "--show-toplevel"))) return "not-root";
    if (historyOnly) return null;
    inspectTargetDirectory(root, dir);
    for (const file of [log, state, journal]) {
      if (inspectTargetFile(root, file).stat?.nlink > 1) return "unsafe-path";
    }
    if (git("ls-files", "-z", "--", dir)) return "tracked";
    const paths = [dir + "/", log, state, journal];
    const ignored = spawnTrustedGit(root, ["check-ignore", "-v", "-z", "--no-index", "--stdin"], {
      ...gitOptions, input: paths.join("\0") + "\0",
    });
    const fields = splitNullUtf8(ignored.stdout);
    // 路径还不存在时，末尾斜杠也可能命中仅针对子文件的通配符。
    if (ignored.status !== 0 || !fields[2] || /[!*?\[]/u.test(fields[2])
      || paths.some((file, i) => fields[i * 4 + 3] !== file || fields[i * 4 + 2] !== fields[2])) {
      return "not-ignored";
    }
    return null;
  } catch (error) {
    return error.code === "UNSAFE_TARGET_PATH" ? "unsafe-path" : "unverified";
  }
}

function ruleVersion() {
  const bundle = fileURLToPath(new URL("../../../../", import.meta.url));
  const loaded = ["SKILL.md", "skills/product/dev-builder/tools/workflow.mjs",
    "skills/product/dev-builder/tools/workflow_events.mjs", "skills/product/dev-builder/tools/workflow_truth.py"];
  for (const script of ["check_project_guardrails", "runtime_governance_contract", "runtime_decision_contract",
    "stage_contract", "validation_support"]) {
    loaded.push("governance/sliver-core/scripts/" + script + ".py");
  }
  for (const script of ["target-doc-transaction", "safe-target-fs", "trusted-git"]) {
    loaded.push("skills/event/experience-elevator/tools/" + script + ".mjs");
  }
  const hashes = loaded.map(file => [file, sha256(fs.readFileSync(path.join(bundle, file)))]);
  const version = sha256(JSON.stringify(hashes));
  for (const host of ["shared", "codex", "claude", "omp"]) {
    const raw = readTargetText(bundle, host + "-projection-manifest.json");
    if (!raw) continue;
    const files = JSON.parse(raw).files;
    const match = hashes.every(([file, hash]) =>
      files.find(entry => entry.path === file)?.outputSha256?.toLowerCase() === hash.slice(7));
    return { version, manifest: match ? host : "mismatch" };
  }
  return { version, manifest: "unknown" };
}

function snapshot(root, request, evidence, lookup = []) {
  const scope = request.scope ?? [];
  if (!Array.isArray(scope) || scope.length > 64 || scope.some(file =>
    typeof file !== "string" || /(^|[\\/])\.|[:\\]/u.test(file))) throw new Error("invalid-scope");
  const python = resolveTrustedExecutable({
    targetRoot: root, env: gitOptions.env,
    pathNames: process.platform === "win32" ? ["python.exe", "python3.exe"] : ["python3", "python"],
  });
  const helper = fileURLToPath(new URL("./workflow_truth.py", import.meta.url));
  const result = spawnSync(python, ["-I", "-B", "-X", "utf8", helper, root], {
    ...gitOptions, cwd: path.dirname(helper), encoding: "utf8", windowsHide: true,
    input: JSON.stringify({ legacy: request.legacy, includeDesign: request.includeDesign, scope, evidence, lookup }),
  });
  if (result.status !== 0) return { stop: "unknown", task: null, gaps: ["truth-unavailable"], evidence: {} };
  const { evidence: proofs, inputs, designBody, ...facts } = JSON.parse(result.stdout);
  const git = (...args) => execTrustedGit(root, args, gitOptions).trim();
  const files = scope.map(file => {
    const info = inspectTargetFile(root, file);
    if (info.stat?.nlink > 1 || info.stat?.size > 8_000_000) throw new Error("invalid-scope");
    return [sha256(file), info.exists ? sha256(fs.readFileSync(info.path)) : null];
  });
  const head = spawnTrustedGit(root, ["rev-parse", "--verify", "-q", "HEAD"], gitOptions);
  if (![0, 1].includes(head.status)) throw new Error("unverified");
  const branch = spawnTrustedGit(root, ["symbolic-ref", "-q", "HEAD"], gitOptions);
  if (![0, 1].includes(branch.status) || (branch.status && head.status)) throw new Error("unverified");
  if (facts.versions.devPlan === null && facts.versions.currentExecution === null) {
    // 即使删除已暂存，也要核对当前提交；首次启用时本地日志可能完全为空。
    const tree = head.status === 0 ? ["--with-tree=HEAD"] : [];
    if (git("--literal-pathspecs", "ls-files", "-z", ...tree, "--", inputs.devPlan, inputs.currentExecution)) {
      facts.gaps.push("currentExecution", "devPlan");
    }
  }
  const current = {
    schemaVersion: 1, workspace: sha256(root), project: sha256(git("rev-parse", "--path-format=absolute", "--git-common-dir")),
    branch: sha256(branch.stdout.trim() || "detached"), head: head.stdout.trim() || null,
    scope: files.length ? sha256(JSON.stringify(files)) : null, rules: ruleVersion(), ...facts,
  };
  return { ...current, revision: sha256(JSON.stringify(current)), evidence: proofs, inputs, designBody };
}

// 工作区级本机互斥。命名管道和 Linux 抽象套接字随进程退出自动释放，不留锁文件。
async function acquire(root) {
  const identity = process.platform === "win32" ? root.toLowerCase() : root;
  const key = "vibe-workflow-" + sha256(identity).slice(7);
  const endpoint = process.platform === "win32" ? "\\\\.\\pipe\\" + key : "\0" + key;
  if (!["win32", "linux"].includes(process.platform)) throw new Error("lock-unavailable");
  for (let attempt = 0; attempt < 200; attempt++) {
    const server = net.createServer(socket => socket.destroy());
    try {
      await new Promise((resolve, reject) => {
        server.once("error", reject);
        server.listen({ path: endpoint, exclusive: true }, resolve);
      });
      return server;
    } catch (error) {
      if (!["EADDRINUSE", "EACCES"].includes(error.code)) throw error;
      await delay(50);
    }
  }
  throw new Error("busy");
}

// 只允许恢复本工作流自身的两份文件，保留已经核实的待补写卡片。
function history(root) {
  const raw = readTargetText(root, log);
  const transaction = readTargetText(root, journal);
  if (transaction === null) return { raw, interrupted: false };
  const data = JSON.parse(transaction);
  if (data.kind !== "workflow-v1" || data.schemaVersion !== 1 || data.status !== "applying"
    || !Array.isArray(data.operations) || ![1, 2].includes(data.operations.length)
    || data.operations.at(-1)?.file !== state || (data.operations.length === 2 && data.operations[0]?.file !== log)) {
    throw new Error("invalid-journal");
  }
  let beforeLog = raw;
  let afterLog = raw;
  for (const op of data.operations) {
    const before = op.beforeBase64 === null ? null : Buffer.from(op.beforeBase64, "base64").toString("utf8");
    const after = Buffer.from(op.afterBase64, "base64").toString("utf8");
    const actual = readTargetText(root, op.file);
    if ((before === null ? null : sha256(before)) !== op.beforeHash || sha256(after) !== op.afterHash
      || (actual !== before && actual !== after)) throw new Error("invalid-journal");
    if (op.file === log) {
      beforeLog = before;
      afterLog = after;
      if (!after.startsWith(before ?? "") || parseLog(after).length !== parseLog(before).length + 1) {
        throw new Error("invalid-journal");
      }
    } else {
      const saved = JSON.parse(after);
      const entry = parseLog(afterLog).at(-1);
      if (!entry || saved.schemaVersion !== 1 || saved.logHash !== sha256(afterLog)
        || saved.workspace !== entry.workspace || saved.lastEvent !== entry.event.id
        || (data.operations.length === 2 && saved.revision !== entry.revision)) {
        throw new Error("invalid-journal");
      }
    }
  }
  return { raw: beforeLog, interrupted: true, retry: afterLog, transaction };
}

function readCache(root) {
  const raw = readTargetText(root, state);
  try {
    const cached = JSON.parse(raw);
    if (cached?.schemaVersion === 1 && /^sha256:[a-f0-9]{64}$/u.test(cached.logHash)) return cached;
  } catch {
    // 摘要始终从原资料重建。只有结构有效的旧摘要能用来发现日志缺口。
  }
  return null;
}

let lastEvent = null;
function run(root, action, request) {
  const { raw, interrupted, retry, transaction } = history(root);
  const cache = readCache(root);
  const gaps = [];
  let entries = [];
  try {
    entries = parseLog(raw);
  } catch {
    gaps.push("invalid-log");
  }
  lastEvent = entries.at(-1)?.event.id ?? null;
  if (!interrupted && cache && cache.logHash !== sha256(raw ?? "")) gaps.push("history-mismatch");
  const event = action === "record" ? normalizeEvent(request.event) : null;
  const refs = event?.evidence ? [event.evidence] : [];
  const lookup = action === "review"
    ? entries.filter(entry => entry.proof && entry.event.evidence).map(entry => [entry.event.evidence, entry.proof])
    : [];
  const { evidence, inputs, designBody, ...facts } = snapshot(root, request, refs, lookup);
  const current = { ...facts, lastEvent, logHash: sha256(raw ?? "") };
  const original = interrupted && retry !== raw ? parseLog(retry).at(-1) : null;
  if (current.workspace && (entries.some(item => item.workspace !== current.workspace)
    || (original && original.workspace !== current.workspace))) gaps.push("workspace-mismatch");
  // 曾经进入规划或开发时，丢失资料不能让旧项目回到需求阶段。
  const beforePlan = current.versions?.devPlan === null && current.versions.currentExecution === null;
  if (beforePlan && !current.gaps.length && (cache?.versions?.devPlan || entries.some(({ event }) =>
    event.task !== null || event.kind === "handoff" || event.evidence?.startsWith("devPlan:")))) {
    current.gaps.push("currentExecution", "devPlan");
  }
  current.gaps.push(...gaps);
  if (action === "resume" || action === "review") {
    if (interrupted) current.gaps.push("interrupted");
    if (action === "review") {
      const selected = gaps.includes("workspace-mismatch") ? [] : entries;
      return { status: "read-only", state: current, review: review(selected, evidence, current) };
    }
    const result = { status: "read-only", state: current };
    // 新窗口只取已校验的原回执。原任务的事件可补写，但进度以当前项目资料为准。
    if (original && current.revision && !gaps.length) {
      result.retry = { revision: original.revision, event: original.event, scope: request.scope };
      if (request.includeDesign === true) result.retry.includeDesign = true;
      if (!inputs.mapping) result.retry.legacy = request.legacy;
    }
    return result;
  }
  if (action !== "record") throw new Error("invalid-action");
  if (gaps.length) throw new Error(gaps[0]);
  const found = entries.find(record => record.event.id === event.id);
  if (found && JSON.stringify(found.event) !== JSON.stringify(event)) throw new Error("event-conflict");
  if (original && JSON.stringify(original.event) !== JSON.stringify(event)) {
    throw new Error("interrupted");
  }
  const requestedRevision = original?.revision ?? current.revision;
  if (!current.revision || requestedRevision !== request.revision || (!original && event.task !== current.task)) {
    throw new Error("stale");
  }
  if (!original && event.evidence?.startsWith("designBrief:")
    && (!["decision", "change"].includes(event.kind) || !designBody.includes(event.evidence))) {
    throw new Error("invalid-event");
  }
  // 尚无开发任务时只收有依据的设计记录，旧事务则按原版本补写。
  if (!original && event.task === null) {
    const supported = event.kind === "handoff"
      ? current.stop === "blocked" && current.resumeNext && event.evidence === current.blocker
      : designBody.includes(event.evidence) && (beforePlan
        ? /^(productSpec|designBrief):/u.test(event.evidence)
        : ["ready", "idle", "todo", "blocked"].includes(current.status));
    if (current.gaps.length || !evidence[event.evidence] || !supported) {
      throw new Error("invalid-event");
    }
  }
  // 中断重试保留原始时间、规则、项目和证据版本。新摘要始终取当前光标。
  const updated = original ? retry : found ? raw : append(raw, event, current, evidence);
  current.logHash = sha256(updated);
  if (snapshot(root, request, []).revision !== current.revision || previewReason(root)) throw new Error("stale");
  const preconditions = [];
  for (const [role, file] of Object.entries(inputs)) {
    if (current.versions[role] === null) {
      preconditions.push({ file, expectedContent: null });
      continue;
    }
    if (!current.versions[role]) continue;
    const expectedContent = readTargetText(root, file);
    if (expectedContent === null || sha256(expectedContent) !== current.versions[role]) throw new Error("stale");
    preconditions.push({ file, expectedContent });
  }
  if (interrupted) {
    // 先完成旧事务再刷新摘要。即使中途再次退出，也有完整回执或可重试的事务。
    recoverTargetTransaction(root, journal, { completeJournal: transaction });
    lastEvent = current.lastEvent = parseLog(retry).at(-1).event.id;
  }
  if (!found) current.lastEvent = event.id;
  const operations = [
    { file: log, expectedContent: interrupted ? retry : raw, content: updated },
    { file: state, expectedContent: readTargetText(root, state), content: JSON.stringify(current, null, 2) + "\n" },
  ];
  commitTargetTransaction(root, { kind: "workflow-v1", journalPath: journal, operations, preconditions });
  for (const op of operations) {
    if (readTargetText(root, op.file) !== op.content) throw new Error("readback");
  }
  return { status: found ? "replayed" : "recorded", lastEvent: current.lastEvent };
}

async function main([target, action, flag, ...extra]) {
  const historyOnly = action === "history";
  const inspectOnly = action === "inspect";
  const expectedFlag = historyOnly || inspectOnly ? "--read-only" : "--pilot";
  if (!target || extra.length || flag !== expectedFlag) {
    return { status: "preview", reason: "disabled" };
  }
  const root = path.resolve(target);
  const reason = previewReason(root, historyOnly);
  if (inspectOnly) {
    // 盘点只检查保护条件和文件存在性，读取历史另按单项目授权执行。
    if (reason) return { status: "UNVERIFIED", reason };
    if (inspectTargetFile(root, journal).exists) return { status: "INTERRUPTED" };
    if (inspectTargetFile(root, log).exists) return { status: "PRESENT" };
    if (inspectTargetFile(root, state).exists) return { status: "MISSING", reason: "missing-log" };
    return { status: "EMPTY" };
  }
  if (reason) return { status: "preview", reason };
  if (historyOnly) return reviewHistory(root, gitOptions);
  const request = JSON.parse(fs.readFileSync(0, "utf8").replace(/^\uFEFF/u, "") || "{}");
  const lock = await acquire(root);
  try {
    const changed = action === "record" && previewReason(root);
    if (changed) return { status: "preview", reason: changed };
    return run(root, action, request);
  } finally {
    lock.close();
  }
}

try {
  console.log(JSON.stringify(await main(process.argv.slice(2))));
} catch (error) {
  process.exitCode = 1;
  const reason = ["event-conflict", "invalid-log", "invalid-event", "stale", "invalid-scope",
    "invalid-action", "readback", "invalid-journal", "busy", "lock-unavailable", "interrupted",
    "history-mismatch", "workspace-mismatch"]
    .includes(error.message) ? error.message : "unverified";
  console.log(JSON.stringify({ status: "记录未完成", reason, lastEvent }));
}
