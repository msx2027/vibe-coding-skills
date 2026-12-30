// 事件只存枚举、受限编号和已选资料的行引用，原文由项目保留。
import { sha256 } from "../../../event/experience-elevator/tools/target-doc-transaction.mjs";
import { execTrustedGit, spawnTrustedGit, splitNullUtf8 } from "../../../event/experience-elevator/tools/trusted-git.mjs";

const labels = {
  checkpoint: "检查点", decision: "决定", change: "需求变化", blocked: "阻塞", handoff: "交接",
  red: "预期红测", acceptance: "人工验收", report: "发现", cause: "定位", fix: "处理",
  verified: "复验通过", gap: "缺记录", correction: "更正", suggestion: "建议",
};
const header = "# 工作流记录 v1\n";
const idPattern = /^E-\d{1,9}$/u;
const refPattern = /^(devPlan|manualAcceptance|currentExecution|productSpec|designBrief):[1-9]\d{0,5}$/u;
const matches = (value, pattern) => typeof value === "string" && pattern.test(value);

export function normalizeEvent(item) {
  if (!item || !matches(item.id, idPattern) || typeof item.kind !== "string" || !Object.hasOwn(labels, item.kind)
    || !Number.isFinite(Date.parse(item.occurredAt)) || new Date(item.occurredAt).toISOString() !== item.occurredAt) {
    throw new Error("invalid-event");
  }
  if (item.task === null && item.acceptance === null) {
    if (!["handoff", "decision", "change"].includes(item.kind) || !matches(item.evidence, refPattern)
      || item.issue != null || item.target != null || item.after != null) {
      throw new Error("invalid-event");
    }
  } else if (!matches(item.task, /^(?:P\d{1,5}-T\d{1,6}|[a-zA-Z]{1,10}[-.0-9]{1,16})$/u)
    || !matches(item.acceptance, /^AC-\d{1,8}$/u)) {
    throw new Error("invalid-event");
  }
  return {
    id: item.id, occurredAt: item.occurredAt, kind: item.kind, task: item.task, acceptance: item.acceptance,
    source: ["builder", "reviewer", "tester", "user", "main"].includes(item.source) ? item.source : "unknown",
    client: ["codex", "claude", "omp", "simulation"].includes(item.client) ? item.client : "unknown",
    model: "unknown",
    evidence: matches(item.evidence, refPattern) ? item.evidence : null,
    issue: matches(item.issue, /^I-\d{1,8}$/u) ? item.issue : null,
    target: matches(item.target, idPattern) ? item.target : null,
    after: matches(item.after, idPattern) ? item.after : null,
    impact: ["data", "usage", "delivery", "minor"].includes(item.impact) ? item.impact : "unknown",
    attribution: ["project", "execution", "rules", "environment"].includes(item.attribution)
      ? item.attribution : "unknown",
  };
}

function card(record) {
  return "\n## " + labels[record.event.kind] + " " + record.event.id + "\n\n    " + JSON.stringify(record) + "\n";
}

export function parseLog(raw) {
  if (raw === null) return [];
  const records = [];
  const seen = new Set();
  const hash = /^sha256:[a-f0-9]{64}$/u;
  let rebuilt = header;
  let previous = sha256(header);
  for (const line of raw.split("\n")) {
    if (!line.startsWith("    ")) continue;
    const record = JSON.parse(line);
    if (JSON.stringify(normalizeEvent(record.event)) !== JSON.stringify(record.event)
      || seen.has(record.event.id) || record.previous !== previous
      || Object.keys(record).join() !== "event,proof,revision,head,scope,workspace,branch,rules,previous"
      || (record.head !== null && !matches(record.head, /^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u))
      || ![record.revision, record.workspace, record.branch, record.rules.version].every(value => matches(value, hash))
      || ![record.scope, record.proof].every(value => value === null || matches(value, hash))
      || (record.event.task === null && !record.proof)
      || Object.keys(record.rules).join() !== "version,manifest"
      || !["codex", "claude", "omp", "shared", "unknown", "mismatch"].includes(record.rules.manifest)) {
      throw new Error("invalid-log");
    }
    seen.add(record.event.id);
    previous = sha256(line);
    rebuilt += card(record);
    records.push(record);
  }
  if (rebuilt !== raw) throw new Error("invalid-log");
  return records;
}

export function append(raw, event, current, evidence) {
  const prior = raw ?? header;
  const record = {
    event, proof: evidence[event.evidence] ?? null, revision: current.revision, head: current.head, scope: current.scope,
    workspace: current.workspace, branch: current.branch, rules: current.rules,
    previous: sha256(raw === null ? header : raw.trimEnd().split("\n").at(-1)),
  };
  return prior + card(record);
}

// 同一次实测可以有多份回执。只有独立实测晚于关联的成功复验才能算复发。
export function review(records, evidence, current) {
  const events = records.map(record => record.event);
  // 旧卡可能在不同版本引用同一行号，按文档角色和原文指纹逐卡核对。
  const locations = new Map();
  for (const [ref, proof] of Object.entries(evidence)) {
    locations.set(ref.split(":")[0] + "/" + proof, ref);
  }
  const relocated = {};
  const incidents = [];
  const byReport = new Map();
  const byProof = new Map();
  const verifications = new Map();
  const latest = new Map();
  const unconfirmed = [];
  const corrections = [];
  const ids = kind => events.filter(event => event.kind === kind).map(event => event.id);
  const designProofs = new Set(records.filter(({ event }) => event.task === null).map(({ proof }) => proof));
  const nonFailures = new Set(records
    .filter(({ event }) => ["red", "change"].includes(event.kind))
    .map(({ event, proof }) => event.task + "/" + proof));
  const ordered = [...records].sort((a, b) => a.event.occurredAt.localeCompare(b.event.occurredAt));
  for (const { event, proof } of ordered) {
    const { id, kind, issue, task, occurredAt, target, after } = event;
    const ref = proof && event.evidence && locations.get(event.evidence.split(":")[0] + "/" + proof);
    if (ref && ref !== event.evidence) relocated[id] = ref;
    if (proof && !ref) {
      unconfirmed.push(id);
      continue;
    }
    if (task === null) continue;
    if (!["report", "cause", "fix", "verified", "suggestion", "correction"].includes(kind)) continue;
    if (!issue || !ref || designProofs.has(proof)) {
      unconfirmed.push(id);
      continue;
    }
    // 验收项描述影响范围。同一任务的同一问题共用修复、复验与复发链。
    const group = task + "/" + issue;
    const key = task + "/" + proof;
    if (kind === "report") {
      if (nonFailures.has(key)) {
        unconfirmed.push(id);
        continue;
      }
      let incident = byProof.get(key);
      if (!incident) {
        const prior = latest.get(group);
        // 同一次修复可有多项复验。只认上一轮故障当前修复对应的回执。
        const receipt = verifications.get(after);
        if ((prior && (!receipt || receipt.fixId !== prior.fix?.id || receipt.at >= occurredAt))
          || (!prior && after)) {
          unconfirmed.push(id);
          continue;
        }
        incident = {
          group, id, proof, at: occurredAt, impact: event.impact, reports: [], steps: [],
          recurrenceOf: prior?.id ?? null,
        };
        incidents.push(incident);
        latest.set(group, incident);
        byProof.set(key, incident);
      }
      byReport.set(id, incident);
      continue;
    }
    const incident = byReport.get(target);
    if (!incident || incident.group !== group || occurredAt <= incident.at
      || (["fix", "verified"].includes(kind) && (nonFailures.has(key) || byProof.has(key)))
      || (kind === "verified" && (!incident.fix || incident.fix.at >= occurredAt
        || incident.fix.proof === proof || incident.proof === proof))) {
      unconfirmed.push(id);
      continue;
    }
    if (["cause", "fix", "verified"].includes(kind) && !byProof.has(key)) nonFailures.add(key);
    if (kind === "fix") {
      incident.fix = { id, at: occurredAt, proof };
      delete incident.verified;
    }
    if (kind === "verified") {
      incident.verified = { id, at: occurredAt, proof };
      verifications.set(id, { fixId: incident.fix.id, at: occurredAt });
    }
    if (kind === "correction") {
      incident.disputed = true;
      corrections.push(id);
    }
    incident.steps.push(id);
  }
  for (const { id } of events) byReport.get(id)?.reports.push(id);
  for (const item of incidents) {
    if (byReport.get(item.recurrenceOf)?.disputed) item.disputed = true;
    if (item.disputed) unconfirmed.push(...item.reports);
  }
  return {
    events, relocated, incidents: incidents.filter(item => !item.disputed), unconfirmed, corrections,
    expected: ids("red"), changes: ids("change"),
    coverage: {
      start: ordered[0]?.event.occurredAt ?? null, end: ordered.at(-1)?.event.occurredAt ?? null,
      lastEvent: current.lastEvent, gaps: ids("gap"), missing: current.gaps,
      sources: [...new Set(events.map(event => event.source))],
    },
  };
}

// 对照提交寻找漏记线索。标题留在进程内，不能直接认定故障或授权。
export function reviewHistory(root, options) {
  const head = spawnTrustedGit(root, ["rev-parse", "--verify", "-q", "HEAD"], options);
  if (head.status === 1) return { status: "preview", reason: "no-commits" };
  if (head.status !== 0) throw new Error("unverified");
  const revision = head.stdout.trim();
  const limit = 500;
  const shallow = execTrustedGit(root, ["rev-parse", "--is-shallow-repository"], options).trim() === "true";
  const fields = splitNullUtf8(execTrustedGit(root, [
    "log", "-z", "--no-notes", "--no-show-signature", "--no-decorate", "--no-color",
    "--format=%H%x00%s", "-n", String(limit + 1), revision, "--",
  ], options));
  if (fields.length % 2 || fields[0] !== revision) throw new Error("unverified");
  const scanned = Math.min(limit, fields.length / 2);
  const leads = [];
  for (let index = 0; index < scanned; index++) {
    const commit = fields[2 * index];
    const subject = fields[2 * index + 1];
    if (!/^(?:[a-f0-9]{40}|[a-f0-9]{64})$/u.test(commit)) throw new Error("unverified");
    const decision = /退役|废弃|取代|否决|纠偏|决议|(?:撤销|撤回|取消).{0,32}(?:要求|规则|方案|流程)|^(?:revert|rollback|deprecate)\b/iu;
    if (decision.test(subject)) {
      leads.push({ commit, kind: "decision" });
    } else if (/修复|修正|返工|漏计|误报|误拦|\b(?:fix|fixes|hotfix|bugfix)\b/iu.test(subject)) {
      leads.push({ commit, kind: "fix" });
    }
  }
  return { status: "read-only", head: revision, scanned, truncated: fields.length > limit * 2, shallow, leads };
}
