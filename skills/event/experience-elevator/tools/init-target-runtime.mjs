#!/usr/bin/env node
// DocMap:
// Layer: L3 / target-project setup script
// Module: tools
// Depends on: AGENTS.md, CLAUDE.md
// Syncs with: tools/INDEX.md, README.md, DOC-MAP.md（原并行的 setup 技能已退役，本脚本即唯一 target runtime 生成器）
// Initializes target-project AGENTS.md and CLAUDE.md with lightweight vibe-coding-skills runtime rules.

import crypto from "node:crypto";
import fs from "node:fs";
import path from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";
import { assertSafeTargetRoot, inspectTargetFile } from "./safe-target-fs.mjs";
import { commitTargetTransaction } from "./target-doc-transaction.mjs";
import { parseLedger } from "./experience-ledger-core.mjs";
import {
  assertL1RegistryAnchorMatches,
  isL1RegistryAnchorAdoptionRequiredError,
} from "./experience-anchor-contract.mjs";
import {
  applyExperienceProjectionToPlan,
  EXPERIENCE_PROJECTION_VERSION,
  experienceHash,
  loadExperienceRegistry,
  parseExperienceProjection,
  renderExperienceProjectionBlock,
} from "./experience-managed-blocks.mjs";

const SCRIPT_DIR = path.dirname(fileURLToPath(import.meta.url));
const RUNTIME_TOOL = "skills/event/experience-elevator/tools/init-target-runtime.mjs";
const PROJECTIONS = ["shared", "codex", "claude"].map(name => ({
  file: name + "-projection-manifest.json",
  host: name === "shared" ? "shared-neutral" : name,
  schema: "feisheng-" + name + "-runtime-projection/v1",
}));
function findProjection(root) {
  return PROJECTIONS.find(item => fs.existsSync(path.join(root, item.file)));
}
const SOURCE_CATALOG = "provenance/CANONICAL-CATALOG.json";
const LEGACY_FILES = ["skills/INDEX.md", "tools/init-target-runtime.mjs"];
// 共享包只带投影清单和工具本体。先定位，再由 validateSkillsRoot 核实实际布局。
const DEFAULT_SKILLS_ROOT = (() => {
  const legacyRoot = path.dirname(SCRIPT_DIR);
  if (LEGACY_FILES.every((file) => fs.existsSync(path.join(legacyRoot, file)))) return legacyRoot;
  let dir = SCRIPT_DIR;
  for (let depth = 0; depth < 8; depth += 1) {
    if (findProjection(dir) || fs.existsSync(path.join(dir, SOURCE_CATALOG))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return legacyRoot;
})();
export const TARGET_RUNTIME_BLOCK_VERSION = "32";
const CODEX_PROJECT_DOC_MAX_BYTES = 32 * 1024;
const RUNTIME_REGISTRY_FILE = ".vibe-runtime.json";
const SETUP_JOURNAL = ".vibe-runtime-setup.json";
const RUNTIME_REGISTRY_VERSION = 1;
const START_PREFIX = "<!-- vibe-coding-skills:target-runtime:start";
const END_MARKER = "<!-- vibe-coding-skills:target-runtime:end -->";
const TARGET_FILES = [
  { file: "AGENTS.md", runtime: "Codex", entry: "AGENTS.md" },
  { file: "CLAUDE.md", runtime: "Claude", entry: "CLAUDE.md" },
];

function usage() {
  console.error(`Usage:
  node "${RUNTIME_TOOL}" "<target-root>" [--skills-root <path>] [--dry-run|--write|--check|--upgrade] [--json]

Modes:
  --dry-run   Preview changes only. This is the default.
  --write     Create or update managed blocks.
  --upgrade   Same as --write; intended for refreshing older valid blocks.
  --check     Verify managed blocks are present and current; writes nothing.

Notes:
  - Existing AGENTS.md / CLAUDE.md user content is preserved.
  - Only the managed block between vibe-coding-skills markers may be updated.
  - The target root must not be the vibe-coding-skills package root.`);
}

function parseArgs(argv) {
  const args = {
    targetRoot: "",
    skillsRoot: "",
    mode: "dry-run",
    json: false,
    help: false,
  };
  let explicitMode = false;

  for (let index = 0; index < argv.length; index += 1) {
    const item = argv[index];
    if (item === "--skills-root") {
      args.skillsRoot = argv[index + 1] || "";
      index += 1;
    } else if (item === "--dry-run" || item === "--write" || item === "--check" || item === "--upgrade") {
      if (explicitMode) throw new Error("Only one mode flag is allowed.");
      args.mode = item.slice(2);
      explicitMode = true;
    } else if (item === "--json") {
      args.json = true;
    } else if (item === "-h" || item === "--help") {
      args.help = true;
    } else if (!item.startsWith("-") && !args.targetRoot) {
      args.targetRoot = item;
    } else {
      throw new Error(`Unknown argument: ${item}`);
    }
  }

  return args;
}

function normalizeText(value) {
  return String(value).replace(/\r\n/g, "\n").replace(/\r/g, "\n");
}

function isLineBreak(char) {
  return char === "\r" || char === "\n";
}

function findLineEnd(content, start, end) {
  for (let offset = start; offset < end; offset += 1) {
    if (isLineBreak(content[offset])) return offset;
  }
  return -1;
}

function skipLineBreak(content, offset) {
  if (content[offset] === "\r" && content[offset + 1] === "\n") return offset + 2;
  return isLineBreak(content[offset]) ? offset + 1 : offset;
}

function normalizeBody(value) {
  return normalizeText(value).replace(/\n$/u, "");
}

function normalizeManagedBody(value) {
  const normalized = normalizeBody(value);
  return normalized.startsWith("\n") ? normalized.slice(1) : normalized;
}

function checksum(body) {
  return crypto.createHash("sha256").update(normalizeBody(body), "utf8").digest("hex");
}

// 已装块版本与本生成器版本的偏序：只在两边都是整数时给出方向，其余（含 `2.5`、非数字）返回 0 视为不可比。
// 不可比时沿用原口径（当普通 update），不为此发明第二套升级协议。
function blockVersionOrder(installed, generator) {
  const a = Number(installed);
  const b = Number(generator);
  if (!Number.isInteger(a) || !Number.isInteger(b)) return 0;
  return Math.sign(a - b);
}

function readJson(filePath) {
  return JSON.parse(fs.readFileSync(filePath, "utf8").replace(/^\uFEFF/u, ""));
}

function writeJson(value) {
  return `${JSON.stringify(value, null, 2)}\n`;
}

function validateSkillsRoot(skillsRoot, source = "默认根（本包自证）") {
  const projection = findProjection(skillsRoot);
  const invalid = (reason) => Object.assign(
    new Error(`Invalid skills root (来源: ${source}): ${skillsRoot}. ${reason}`),
    { exitCode: 2 },
  );
  if (!projection) {
    const missing = LEGACY_FILES.filter((file) => !fs.statSync(path.join(skillsRoot, file), { throwIfNoEntry: false })?.isFile());
    if (missing.length) throw invalid(`Missing: ${missing.join(", ")}`);
    return;
  }
  let manifest;
  try {
    manifest = readJson(path.join(skillsRoot, projection.file));
  } catch (error) {
    throw invalid(`${projection.file}: ${error.message}`);
  }
  const toolPath = path.join(skillsRoot, RUNTIME_TOOL);
  const registration = Array.isArray(manifest?.files) && manifest.files.find(
    (file) => file?.id === "experience-elevator" && file.path === RUNTIME_TOOL,
  );
  if (
    manifest?.schema !== projection.schema ||
    manifest.host !== projection.host ||
    manifest.projectEntry?.path !== "SKILL.md" ||
    manifest.projectEntry.unique !== true ||
    !fs.statSync(path.join(skillsRoot, "SKILL.md"), { throwIfNoEntry: false })?.isFile() ||
    !registration ||
    !fs.statSync(toolPath, { throwIfNoEntry: false })?.isFile() ||
    registration.outputSha256 !== crypto.createHash("sha256").update(fs.readFileSync(toolPath)).digest("hex") ||
    registration.outputSha256 !== crypto.createHash("sha256").update(fs.readFileSync(fileURLToPath(import.meta.url))).digest("hex")
  ) {
    throw invalid(`请核对 ${projection.file}、SKILL.md 和 ${RUNTIME_TOOL} 的登记与文件内容。`);
  }
}

function validateTargetRoot(targetRoot, skillsRoot) {
  let target;
  try {
    target = assertSafeTargetRoot(targetRoot);
  } catch (error) {
    throw Object.assign(error, { exitCode: 2 });
  }

  const packageMarkers = ["AGENTS.md", "Product-Spec.md", "DEV-PLAN.md", "skills", "tools"];
  const looksLikePackageRoot = packageMarkers.every((item) => fs.existsSync(path.join(targetRoot, item)));
  if (
    looksLikePackageRoot ||
    target.realRoot === fs.realpathSync(skillsRoot) ||
    findProjection(targetRoot) ||
    fs.existsSync(path.join(targetRoot, SOURCE_CATALOG))
  ) {
    throw Object.assign(
      new Error("Refusing to initialize the vibe-coding-skills package root as a target project."),
      { exitCode: 2 },
    );
  }
}

function resolveRoots(args) {
  const targetRoot = path.resolve(args.targetRoot || ".");
  // 2026-09-29 F1 第二批（owner 拍板删字条）：VIBE_CODING_SKILLS_HOME 从解析链整体删除。
  // 环境变量是他人张贴、会过时、不可见、进程/注册表两份会打架的字条（E2E 实测陈旧值
  // 阻断裸调用）；真包根由脚本自证（向上找发布账本标记），临时指向其他副本用 --skills-root。
  const configuredSkillsRoot = args.skillsRoot || DEFAULT_SKILLS_ROOT;
  const skillsRootSource = args.skillsRoot ? "--skills-root 参数" : "默认根（本包自证）";
  const skillsRoot = path.resolve(configuredSkillsRoot);
  validateSkillsRoot(skillsRoot, skillsRootSource);
  validateTargetRoot(targetRoot, skillsRoot);
  return { targetRoot, skillsRoot };
}

export function renderBody({ runtime, entry }, skillsRoot) {
  return [
    `## Agent 宪法`,
    ``,
    `此块由 vibe-coding-skills 管理。自写规则放块外，刷新用末尾命令。`,
    ``,
    `- 运行时：${runtime} 会读取本项目根目录的 \`${entry}\`。`,
    `- 工具自定位包根，忽略环境变量。临时指定副本用 \`--skills-root\`。`,
    `- 真源入口：先读已有 \`.vibe-docs.json\`，无映射沿用已确认路径。按任务显式角色和预算仅读所需文档与 selector，T2/T3 也不固定读全套。集合从 documentIndex 选一份。旧解析器未分发，有等价工具按其输出，否则 rg 定位、查门面、取单份正文。启用 markdownGovernance 后非生命周期 Markdown 先用 \`rg --files -g '*.md'\` 定位再申请单份读取。`,
    `- 项目事实查 \`.vibe-docs.json.projectProfile\`（新项目默认 docs/项目治理/项目画像.md）。画像、源码、配置、命令输出或用户确认无据时，禁假设技术栈、命令、接口或 schema 存在。`,
    `- 宪法设计依 \`.vibe-docs.json.constitutionDesign\`（新项目默认 docs/项目治理/宪法设计.md）。证据、职责映射、验证命令、停止条件缺任一项，标未验证，禁称接入完成。`,
    `- 文件落位：根目录 Markdown 白名单仅 \`AGENTS.md\`、\`CLAUDE.md\`、\`文档索引.md\`；其他新建 Markdown 必须进入 \`docs/\` 并按职责分类。已有文档先沿用 manifest 映射，不擅自移动。`,
    ``,
    `> 项目须自带下列规则。刷新后独立可用，个人全局规则可叠加。`,
    ``,
    `### 通用思维与沟通习惯（面向用户表达，所有项目适用）`,
    `- 默认用户零基础。朴素中文讲重点，术语用生活比喻。动手前说明场景、操作和前后感受，纯内部可说无感，拿不准给对比。删无关信息，保留必要确认。`,
    `- 从原始需求和根因出发，不套惯例、不打补丁。动机或目标不清先停下讨论，路径绕远直接给更优解，每项决策讲理由。`,
    `- AI 在已确认目标和授权内依证据决定可逆的技术实现，包括模块边界、抽象和配置。涉及体验、成本、资金、权限、数据、交付与上线范围、故障处置、重大风险或不可逆取舍，先说明影响和主推荐，由用户决定。遵守已确认的约束及专项审批。`,
    ``,
    `### 工程生死线（项目层必须自带，与用户全局若有配置则冗余）`,
    `- 事实据复现、源码、配置、日志、命令输出或用户确认。根因、接口、结构、权限、部署等禁猜。禁编命令、API、schema、环境变量、负责人、测试与验收。无实跑命令、截图、日志、报告或用户验收路径禁称完成、通过、修好。`,
    `- 严格 TDD：按已审验收项及规格修订逐个验证。新增或改变行为、修缺陷先证实因目标差异失败（RED），再最小实现（GREEN），回归通过才整理并复验。纯重构先取通过基线再同查。留本轮证据，规格变化重验受影响项。原型、生成代码、配置仅用户明确批准可例外；难自动化、缺框架、成本高或后补测试不豁免。`,
    `- 先查同职责实现、标准库、平台、已装依赖，新增依赖须授权。保留外部输入、权限、资金与数据安全检查，避免内部重复校验、兜底或重试掩盖根因、假想抽象和配置。`,
    `- Git 本地或远程提交标题正文准确中文，禁英文前缀及说明，版本、路径、命令、包名、SHA 等标识除外。`,
    `- API、schema、认证、权限、支付、部署、迁移、密钥、删数据或公开访问先确认负责人、真源和验证路径。`,
    `- 禁覆盖已有规则、未提交改动、密钥、生成物、迁移历史或外部状态，受管校验冲突即停。Markdown 禁因命名或分卷删内容。仅当完整迁至可定位目标、门面链接索引核实、源无需求设计决议、无并发写且有审计记录才可删冗余源文件。`,
    `- 改代码、测试、审查、提交、合并或清理前，核物理路径与 Git 工区登记一致、分支、HEAD 和改动，git -C 成功不足为证。动手前冻结记录上述信息、可改范围与关键指纹。单任务单会话仅用一个已确认工区，禁擅建第二实现目录、分支或工区，身份、归属或授权不清停报。禁 reset、stash、checkout、clean 或覆盖未知改动。`,
    `- 临时产物、验证副本、临时工区和生成物标用途与生命周期，禁充当前源码、提交或作最终证据。清理先查路径、进程、硬链接、重解析点和共享依赖，不明保留并报告。`,
    ``,
    `### 严格 TDD 的 T1 受控例外`,
    `- 仅同组件或容器内呈现微调，禁改用户路径、信息层级、响应式结构、全局 token / theme、UI 包契约或业务行为。无现成测试或视觉回归入口，留可复现基线、改后同路径视觉与副作用证据，不为此新建测试框架。有入口仍按 RED-GREEN-REFACTOR 执行；越界退出例外并重新分级。`,
    ``,
    `### 分层审查与收口`,
    `- 开工、恢复、派发和收口先核版本、环境、范围与风险。同版、同范围、强度足够且可追溯的证据可复用；变化时复验受影响项，影响不明重验全部适用项。行为变更须有本轮失败、通过与回归证据，阶段交付在最终版本做集成验证和完整回归。单凭关键词不升级，实际改动危险边界或影响不明从严。`,
    `- 审查分层：先判 \`execution tier\`，再独立计算 \`review profile\`；默认 T0=\`none\`、T1=\`directed-check\`、T2=\`split-self-review\`、T3=\`independent-two-stage\`、T3+=\`hazard-review\`，两者只能按风险单向升级。`,
    `- 双阶段审查：普通 T2 可自检，分开核对 \`Spec Compliance\`（需求、漏项、越界和契约）与 \`Code Quality\`（正确性、可维护性、严格 TDD 证据和测试质量）。`,
    `- 独立 Reviewer：复杂或高风险、高影响 T2、T3 及以上必须由两位未参与实现的只读 Reviewer 独立审查，各交一份回执，禁止递归派发。按统一包 dev-builder 的高影响条件核对任务和累计改动，命中任一项至少独立双审。T3+ 另核危险边界与回滚。`,
    `- 完成证据：子 Agent 的 \`DONE\` 不是完成证据；主 Agent 亲自核验实际差异及所选测试分支的本轮验证和回归证据，按审查分级维护适用台账与回执。`,
    `- Finding 闭环：Critical / Important finding 必须修复后由原方向 fresh reverify，或由用户明确接受具体风险；Minor 也必须修复、明确接受或记录 deferred，不能静默丢弃。`,
    `- Phase 收口：按累计风险与各任务最高审查强度取更严者。汇总实际改动、适用台账和审查结论，复用同版同范围且强度足够的证据，另查跨任务影响并执行集成验证。`,
    ``,
    `### 文档真源与 Markdown 治理`,
    `- 按 .vibe-docs.json.documentIndex 或既有约定查角色、负责人、状态和位置。索引仅导航，禁复制需求、计划、契约或验收正文。`,
    `- Claude/Codex 改 .vibe-docs.json.documents[] 登记文档后刷新映射元数据和索引，提交前硬查正文、元数据、索引、任务胶囊漂移。同步及治理有项目对应工具须执行，否则人工同项核对。本包不带旧同步、提交核对和治理检查器。仅更新可再生元数据和索引，禁改正文、暂存区、旧胶囊 sourceRevision。正文变更后重验受影响证据。`,
    `- 分卷正文中文短编号加主题（062-输出式学习.md、附录-001-术语说明.md），本项目正文文件名唯一，机器编号限 vibe-section 和索引。X.md 每级正文仅放同名 X/，一级目录优先四字中文，必要时加“补充”，与门面同步同名。`,
    `- 启用 markdownGovernance 时，先读门面再精准读一份正文。新建、修改、移动、拆分 Markdown 后交付前查超长、失链、重号等。只报告与拦截，禁自行拆分、移动、合并或删除，结构整理等停写且用户明确确认。`,
    `- 项目内链接须指向现存文件。用户删移备份同步清除 archiveDirectories 对应登记和全部相关引用，禁恢复。`,
    `- 治理和台账检索默认只给索引和计数，按需查明细，禁全文灌入。登记清扫政策，条目或体积异常增长先提议清扫。`,
    ``,
    `### 加载策略与任务续接`,
    `- 小任务快车道优先：当用户已经明确文件、路径、组件、当前选区、查询范围或非破坏性命令，且任务可判为 T0/T1 时，直接做定向读写和定向验证；快车道仍必须遵守本宪法。`,
    `- 非快车道任务：只加载当前任务需要的技能正文 \`<skills-root>/skills/<分类>/<技能>/SKILL.md\`（本包技能目录固定两级：先分类、后技能，没有更浅的一层写法），再按需读取同一技能目录下的 reference。`,
    `- \`.vibe-docs.json\` 必须使用 schema v2，并由 \`loadPolicy\` 区分 always / onDemand / never；always 默认只含 \`documentIndex\`，最多 3 个角色、合计不超过 12,000 token。`,
    `- 加载策略硬边界：onDemand 仅按当前任务解析结果选读。never 禁绕过，仅用户明确授权的迁移、归档或审计可读，交付说明须记授权凭据和理由。旧解析器未分发，项目有等价工具用 \`--allow-never --reason <理由>\`，无工具禁止静默读取。`,
    `- 继续任务探针：用户说“继续 / 下一步 / 当前做到哪”时，按 currentExecution 映射或项目既有约定找执行光标，用 \`rg -n --max-count 4 "^(## 当前任务|- [*]{0,2}(状态|Status|下一步|Resume Next Step|实施授权与下一验收节点)[*]{0,2}[:：])" "<执行光标>"\` 定位后小块读取。核对当前任务、授权、验收节点和停止条件。光标不足时按角色补读相关计划和记录，先对账再续做。`,
    ``,
    `### 任务上下文`,
    `- 任务胶囊：如果 \`.vibe-docs.json.taskContext.enabled = true\`，非快车道 T2/T3 任务优先读取 \`taskContext.currentTaskCapsule\` 指向的任务胶囊；实现阶段读取 \`实现上下文.jsonl\`，验收 / 测试 / review 阶段读取 \`验收上下文.jsonl\`。`,
    `- 会话记录：如果 \`.vibe-docs.json.taskContext.sessionJournal\` 指向 \`会话记录.md\`，恢复或交接时只按需读取最近会话记录；不要把会话日志当作需求、计划或验收真源。`,
    `- 经验治理受控例外：如果项目通过 \`.vibe-docs.json.experienceGovernance\` 启用 \`docs/项目治理/经验治理.md\`，它是 L0 唯一计数与状态真源；显性纠错事件只能进入一个 scope（global-codex / target-project / package-feedback），禁止自动跨域双写。自动检测与 eventId 幂等计数可以执行，升档、删除、退役和 L3 硬化必须有用户确认凭据；L1 registry 确定性生成 AGENTS/CLAUDE 第二受管投影，Skill 本身不等于 L3 checker。`,
    ``,
    `### 结构与耦合门禁`,
    `- 热点扫描器检查文件及函数/组件行数。参数数、圈复杂度、嵌套和循环依赖另核项目实际检查，按开发技能的 project-checks.md 补缺，缺证据标未验证。运行 \`node <skills-root>/skills/product/hotspot-governor/tools/check-hotspots.mjs <目标项目根> --strict\`，项目有等价门禁从其阈值。`,
    `- 生成代码、纯声明配置、类型、协议、映射表可登记例外，含分支或业务规则即按生产代码检查。`,
    `- 不硬限调用深度。一次需求稳定影响至少三个独立业务边界时复审职责。生产模块零循环，改依赖先查。`,
    `- 圈复杂度合规但难读也须审查并说明拆留理由。旧热点不挡无关改动，不经审查不得扩大，需长期跟踪时才建账。`,
    ``,
    `### 接口契约与 UI 复用`,
    `- UI 精修或复刻禁加业务、接口、状态管理、持久化、权限或后端协议。未实现只占位、禁用、mock 或 TODO。`,
    `- 全部运行时以接口契约台账为唯一真源，禁自创名称或未登记接口。增改前端网络入口（HTTP、typed client、schema、WebSocket、preload IPC）先查台账复用能力 ID。`,
    `- 新接口先登记能力ID、入口类型、契约入口、调用方、状态再实现。变更名称、参数、返回结构、schema 或事件负载先查调用方列全部下游，同步改契约和调用方。状态按 planned → 实现中 → 已实现 → 已废弃，标注废弃并处理所有旧引用。`,
    `- UI 与 token 按 ui-system-guardian，有项目自备扫描脚本须执行，本包不带脚本，真实路径登记在块外。缺脚本须按清单人工核查留证，禁称已安装或已扫描。`,
    `- 待生效：建立统一 UI 组件库后正式前端复用组件与设计 token，按钮、输入、弹窗、导航、标签、列表行、卡片、状态、颜色、圆角、阴影等禁自造。组件、slot、variant、token 不足先扩统一包和设计文档再复用，块外登记包名和 token 前缀。`,
    `- 待生效：有统一网络客户端后正式前端禁绕开它直接 fetch 或 new WebSocket，块外或契约台账登记名称与入口路径。台账有统一错误封装（入口类型 schema 的错误 envelope）后，跨运行时统一对外错误形状，登记字段和能力 ID。`,
    `- 读到或涉及待生效条款先核触发条件。满足时先在块外项目规则或 .vibe-docs.json.interfaceContracts 指定台账登记真实包名、路径、名称，再据此执行。用户也可点名激活。受管块含待生效标注均禁止手改，更新须改生成器并按末尾命令刷新。`,
    ``,
    `### 发布与合规门禁（商业级上线必守，任何要真实交付 / 收费的项目适用）`,
    `- 引入开源依赖、代码、字体、图标、AI 模型或权重前分别查商用、传染性许可（GPL/AGPL/LGPL 等）、分发及收费限制，代码与权重分查。收费或分发项目须建开源资产许可证台账，登记资产名、用途、许可证、商用、传染性、来源链接、状态后再使用。商用不明标未验证，停止打包引入。`,
    `- 面向普通用户分发桌面应用，Windows 须签名，macOS 须签名和公证。证书采购列入上线清单由用户决定。无证说明未知发布者、启动受阻等告警，禁称可直接分发。`,
    `- 按项目真实技术栈确认打包命令、产物路径和运行依赖（如 WebView2），不明先查配置与官方文档。发布前逐语言扫描依赖漏洞，严重或高危未处理禁止称可发布。`,
    `- 自动更新强制验证签名来源，禁拉取执行未验签远程代码。无自动更新须说明手动升级方法。`,
    `- 本地持久数据结构变化须版本标记、升级迁移、失败回滚和迁移前自动备份，确保旧数据可读不丢失，最小实现，不引重型迁移框架。`,
    ``,
    `### runtime 版本与入口保护`,
    `- runtime 版本追踪：本 managed block 的版本和 checksum 由 \`.vibe-runtime.json\` 记录；\`--check\` 发现 registry 缺失或漂移时必须刷新，不得口头声明当前。`,
    `- 目标项目 runtime 入口保护：不要把 \`AGENTS.md\` 或 \`CLAUDE.md\` 写入 \`.vibe-docs.json\` 当生命周期文档。`,
    `- 刷新本块：先用 \`--dry-run\` 预览，获授权后运行 \`node "<skills-root>/${RUNTIME_TOOL}" "<target-root>" --skills-root "<skills-root>" --upgrade\`，再换成 \`--check\` 复查。将占位符分别替换为实际技能包根和项目根。`,
  ].join("\n");
}

function renderBlock(targetFile, skillsRoot) {
  const body = renderBody(targetFile, skillsRoot);
  const hash = checksum(body);
  const start = `${START_PREFIX} file=${targetFile.file} version=${TARGET_RUNTIME_BLOCK_VERSION} checksum=sha256:${hash} -->`;
  return `${start}\n\n${body}\n${END_MARKER}`;
}

function findManagedBlock(content) {
  const startIndexes = [];
  let searchFrom = 0;
  while (true) {
    const found = content.indexOf(START_PREFIX, searchFrom);
    if (found === -1) break;
    startIndexes.push(found);
    searchFrom = found + START_PREFIX.length;
  }

  const endIndexes = [];
  searchFrom = 0;
  while (true) {
    const found = content.indexOf(END_MARKER, searchFrom);
    if (found === -1) break;
    endIndexes.push(found);
    searchFrom = found + END_MARKER.length;
  }

  if (startIndexes.length === 0 && endIndexes.length === 0) return null;
  if (startIndexes.length !== 1 || endIndexes.length !== 1 || endIndexes[0] < startIndexes[0]) {
    return { conflict: "Expected exactly one complete managed block." };
  }

  const start = startIndexes[0];
  const end = endIndexes[0] + END_MARKER.length;
  if (start > 0 && !isLineBreak(content[start - 1])) {
    return { conflict: "Managed block start marker must begin on its own line." };
  }
  if (endIndexes[0] > 0 && !isLineBreak(content[endIndexes[0] - 1])) {
    return { conflict: "Managed block end marker must begin on its own line." };
  }
  const startLineEnd = findLineEnd(content, start, endIndexes[0]);
  if (startLineEnd === -1 || startLineEnd > endIndexes[0]) {
    return { conflict: "Managed block start marker must be on its own line." };
  }

  const startLine = content.slice(start, startLineEnd).trim();
  const marker = startLine.match(
    /^<!-- vibe-coding-skills:target-runtime:start file=(?<file>[^ ]+) version=(?<version>[^ ]+) checksum=sha256:(?<checksum>[a-f0-9]{64}) -->$/u,
  );
  if (!marker?.groups) {
    return { conflict: "Managed block start marker is malformed." };
  }

  const rawBody = content.slice(skipLineBreak(content, startLineEnd), endIndexes[0]);
  return {
    start,
    end,
    file: marker.groups.file,
    version: marker.groups.version,
    checksum: marker.groups.checksum,
    body: normalizeManagedBody(rawBody),
  };
}

function planFile(targetRoot, targetFile, skillsRoot) {
  let state;
  try {
    state = inspectTargetFile(targetRoot, targetFile.file);
  } catch (error) {
    return {
      file: targetFile.file,
      action: "conflict",
      status: "fail",
      reason: error.message,
      exitCode: error?.code === "UNSAFE_TARGET_PATH" ? 2 : 1,
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: "",
      nextContent: "",
    };
  }
  const current = state.exists ? fs.readFileSync(state.path, "utf8") : "";
  const desiredBlock = renderBlock(targetFile, skillsRoot);
  const desiredBody = renderBody(targetFile, skillsRoot);
  const desiredChecksum = checksum(desiredBody);

  if (!state.exists) {
    return {
      file: targetFile.file,
      action: "create",
      status: "pending",
      reason: "file missing",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: `# ${targetFile.file}\n\n${desiredBlock}\n`,
      expectedContent: null,
    };
  }

  const block = findManagedBlock(current);
  if (!block) {
    const separator = current.endsWith("\n") ? "\n" : "\n\n";
    return {
      file: targetFile.file,
      action: "append",
      status: "pending",
      reason: "managed block missing",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: `${current}${separator}${desiredBlock}\n`,
      expectedContent: current,
    };
  }

  if (block.conflict) {
    return {
      file: targetFile.file,
      action: "conflict",
      status: "fail",
      reason: block.conflict,
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: current,
    };
  }

  if (block.file !== targetFile.file) {
    return {
      file: targetFile.file,
      action: "conflict",
      status: "fail",
      reason: `managed block belongs to ${block.file}`,
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: current,
    };
  }

  if (checksum(block.body) !== block.checksum) {
    return {
      file: targetFile.file,
      action: "conflict",
      status: "fail",
      reason: "managed block checksum mismatch; preserve user edits and resolve manually",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: current,
    };
  }

  // 降级硬拦：已装块版本高于本生成器，说明用的是陈旧的 skills 副本。此前这条与正常升级同形
  // （--check 只打一行 `version 25 -> 23` 的 pending），--write 会把新代条款静默写回旧文本，
  // 且下游卡点（目标项目自己的 pre-commit 文档门禁）照样放行——陈旧副本因此可以无声降级别人。
  // 只有自证完整的块才走到这里：上一分支已用 checksum 排除了手改内容。
  if (blockVersionOrder(block.version, TARGET_RUNTIME_BLOCK_VERSION) > 0) {
    return {
      file: targetFile.file,
      action: "conflict",
      status: "fail",
      reason:
        `降级刷新被阻断：目标项目已装受管块 version=${block.version} 高于本生成器 version=${TARGET_RUNTIME_BLOCK_VERSION}。` +
        "当前 skills 副本比目标项目的宪法旧，照此 --write 会把新代条款写回旧文本。" +
        "请改用不低于该版本的 skills-root（先在本包 git pull 或核对副本来源）；确认目标项目确实要退回这代时，在 block 外留审计记录后再由人工处理。",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: current,
    };
  }

  if (
    block.version !== TARGET_RUNTIME_BLOCK_VERSION ||
    block.checksum !== desiredChecksum ||
    block.body !== desiredBody
  ) {
    return {
      file: targetFile.file,
      action: "update",
      status: "pending",
      reason:
        block.version !== TARGET_RUNTIME_BLOCK_VERSION
          ? `version ${block.version} -> ${TARGET_RUNTIME_BLOCK_VERSION}`
          : "rendered block changed",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: desiredChecksum,
      nextContent: `${current.slice(0, block.start)}${desiredBlock}${current.slice(block.end)}`,
      expectedContent: current,
    };
  }

  return {
    file: targetFile.file,
    action: "none",
    status: "pass",
    reason: "managed block current",
    version: TARGET_RUNTIME_BLOCK_VERSION,
    checksum: desiredChecksum,
    nextContent: current,
  };
}

function desiredRegistryFromPlans(plans, currentRegistry, generatedAt, experienceProjection) {
  const currentBlocks =
    currentRegistry?.runtimeBlocks && typeof currentRegistry.runtimeBlocks === "object"
      ? currentRegistry.runtimeBlocks
      : {};
  const plansByFile = new Map(plans.map((plan) => [plan.file, plan]));
  const runtimeBlocks = { ...currentBlocks };
  let changed = false;

  // 只接管 TARGET_FILES 的受管字段，其他文件、用户扩展和判定失败的上一轮记录原样保留。
  for (const targetFile of TARGET_FILES) {
    const plan = plansByFile.get(targetFile.file);
    const current = currentBlocks[targetFile.file] || {};
    // 判定失败的文件本次不落盘，也不得改写已登记的状态：照抄上一轮的已装记录。
    // 此前这里凭空写 version=<本代>＋checksum=<失败计划带的空串>，实测（2026-10-02）
    // AGENTS.md 路径判定失败时登记计划把上一轮的真 checksum 抹成空串，
    // 而 --check 会把它当成「registry 待刷新」打印出来——承诺一份永远装不出来的登记。
    if (!plan || plan.status === "fail") continue;
    const next = {
      ...current,
      kind: "target-runtime",
      version: TARGET_RUNTIME_BLOCK_VERSION,
      checksum: plan.checksum,
      source: RUNTIME_TOOL,
      updatedAt:
        current.kind === "target-runtime" &&
        current.version === TARGET_RUNTIME_BLOCK_VERSION &&
        current.checksum === plan.checksum &&
        current.source === RUNTIME_TOOL &&
        typeof current.updatedAt === "string"
          ? current.updatedAt
          : generatedAt,
    };
    if (
      current.kind !== next.kind ||
      current.version !== next.version ||
      current.checksum !== next.checksum ||
      current.source !== next.source ||
      current.updatedAt !== next.updatedAt
    ) {
      changed = true;
    }
    runtimeBlocks[targetFile.file] = next;
  }

  const desired = {
    ...currentRegistry,
    schemaVersion: RUNTIME_REGISTRY_VERSION,
    generatedBy: "vibe-coding-skills",
    updatedAt:
      !changed && typeof currentRegistry?.updatedAt === "string" ? currentRegistry.updatedAt : generatedAt,
    runtimeBlocks,
  };
  if (experienceProjection) {
    // 同上：判定失败的文件本次没渲染出投影（applyExperienceProjectionToPlan 对 fail 计划一律返回
    // projection:null，所以 outputs 里必然没有它这一条），但盘上仍是上一轮那一份。registry 的自校验
    // 要求 outputs 键集恰为 TARGET_FILES，删条目会让 --check 把「这个文件读不了」读成「投影登记面漂移」。
    // 注意这里只改读数：`--write` 有失败即整笔不落盘，删了的条目不会先落盘再在下一轮变成漂移。
    const recordedOutputs = currentRegistry?.experienceProjection?.outputs;
    const outputs = { ...experienceProjection.outputs };
    for (const targetFile of TARGET_FILES) {
      if (plansByFile.get(targetFile.file)?.status !== "fail") continue;
      const recorded = recordedOutputs?.[targetFile.file];
      if (recorded && typeof recorded === "object" && !Array.isArray(recorded)) outputs[targetFile.file] = recorded;
    }
    desired.experienceProjection = { ...experienceProjection, outputs };
  }
  return desired;
}

// 本轮判定失败、却把上一轮登记照抄下来的文件清单（受管块与投影登记两类都算）。
// 照抄本身是对的（盘上仍是那一份），但 --check 只剩一个 action=none 会把「这个文件读不了」
// 显示成「一切正常」；这里把它单独点名出来，让降级在读数面可见（2026-10-02 路 A 复核第 4 条）。
function carriedForwardRegistryEntries(runtimePlans, currentRegistry, experienceProjection) {
  const plansByFile = new Map(runtimePlans.map((plan) => [plan.file, plan]));
  const blocks = currentRegistry?.runtimeBlocks;
  const outputs = experienceProjection ? currentRegistry?.experienceProjection?.outputs : null;
  const carried = [];
  for (const targetFile of TARGET_FILES) {
    const plan = plansByFile.get(targetFile.file);
    if (plan && plan.status !== "fail") continue;
    const hasBlock = blocks?.[targetFile.file]?.kind === "target-runtime";
    const recorded = outputs?.[targetFile.file];
    const hasProjection = !!recorded && typeof recorded === "object" && !Array.isArray(recorded);
    if (hasBlock || hasProjection) carried.push(targetFile.file);
  }
  return carried;
}

function planRuntimeRegistry(targetRoot, runtimePlans, generatedAt, experienceProjection) {
  let state;
  try {
    state = inspectTargetFile(targetRoot, RUNTIME_REGISTRY_FILE);
  } catch (error) {
    return {
      file: RUNTIME_REGISTRY_FILE,
      action: "conflict",
      status: "fail",
      reason: error.message,
      nextContent: "",
    };
  }
  let current = null;
  let currentContent = "";

  if (state.exists) {
    try {
      currentContent = fs.readFileSync(state.path, "utf8");
      current = readJson(state.path);
    } catch (error) {
      return {
        file: RUNTIME_REGISTRY_FILE,
        action: "conflict",
        status: "fail",
        reason: `invalid runtime registry JSON: ${error.message}`,
        nextContent: currentContent,
      };
    }
  }

  const desired = desiredRegistryFromPlans(runtimePlans, current, generatedAt, experienceProjection);
  const nextContent = writeJson(desired);
  const carried = carriedForwardRegistryEntries(runtimePlans, current, experienceProjection);
  const carriedNote = carried.length === 0 ? "" : `（沿用上一轮：${carried.join("、")} 本轮判定失败未核对）`;
  if (!state.exists) {
    return {
      file: RUNTIME_REGISTRY_FILE,
      action: "create",
      status: "pending",
      reason: "runtime registry missing",
      nextContent,
      expectedContent: null,
    };
  }
  if (normalizeText(currentContent) === nextContent) {
    return {
      file: RUNTIME_REGISTRY_FILE,
      action: "none",
      status: "pass",
      reason: `runtime registry current${carriedNote}`,
      nextContent: currentContent,
    };
  }
  return {
    file: RUNTIME_REGISTRY_FILE,
    action: "update",
    status: "pending",
    reason: `runtime registry changed${carriedNote}`,
    nextContent,
    expectedContent: currentContent,
  };
}

function resolveConstitutionPath(targetRoot) {
  const state = inspectTargetFile(targetRoot, ".vibe-docs.json");
  if (!state.exists) return "docs/项目治理/宪法设计.md";
  const manifest = readJson(state.path);
  return typeof manifest.constitutionDesign === "string" && manifest.constitutionDesign !== ""
    ? manifest.constitutionDesign
    : "docs/项目治理/宪法设计.md";
}

function resolveExperienceLedgerPath(targetRoot) {
  const state = inspectTargetFile(targetRoot, ".vibe-docs.json");
  if (!state.exists) return null;
  const manifest = readJson(state.path);
  return typeof manifest.experienceGovernance === "string" && manifest.experienceGovernance !== ""
    ? manifest.experienceGovernance
    : null;
}

// 清扫日志（contract v7 sweepJournal）：与台账同目录、同名去掉 .md 加「-清扫.md」。被清扫
// 经验的 id 只存在于日志（重放幂等要求其事件留在 processedEvents），ledger-core 的绑定规则
// 需要调用方把这些 id 传入（2026-09-29 契约对齐）。日志缺失 = 无清扫，返回空集。
function readSweptExperienceIds(targetRoot, ledgerPath) {
  const normalized = String(ledgerPath).split("\\").join("/");
  const dir = normalized.includes("/") ? normalized.slice(0, normalized.lastIndexOf("/")) : "";
  const base = (normalized.split("/").pop() || "").replace(/\.md$/u, "");
  const journalRelative = `${dir ? dir + "/" : ""}${base}-清扫.md`;
  const journalPath = path.join(targetRoot, journalRelative);
  if (!fs.existsSync(journalPath)) return new Set();
  const ids = new Set();
  for (const match of fs.readFileSync(journalPath, "utf8").matchAll(/^## (EXP-\d+) ·/gmu)) {
    ids.add(match[1]);
  }
  return ids;
}

function l1AnchorFailureState(targetRoot, currentRegistryInfo) {
  const ledgerPath = resolveExperienceLedgerPath(targetRoot);
  if (!ledgerPath) return null;
  const state = inspectTargetFile(targetRoot, ledgerPath);
  if (!state.exists) {
    return { file: ledgerPath, action: "conflict", status: "fail", reason: "experience ledger missing for L0 anchor validation", nextContent: "" };
  }
  const content = fs.readFileSync(state.path, "utf8");
  try {
    const ledger = parseLedger(content, readSweptExperienceIds(targetRoot, ledgerPath));
    if (ledger.vibeExperienceLedger !== "v2") throw new Error("L0 anchor validation requires ledger schema v2");
    assertL1RegistryAnchorMatches(ledger.l1RegistryAnchor, currentRegistryInfo, "l1RegistryAnchor");
    return null;
  } catch (error) {
    const adoptionRequired = currentRegistryInfo?.registry.rules.length > 0 && isL1RegistryAnchorAdoptionRequiredError(error);
    return {
      file: ledgerPath,
      action: "conflict",
      status: "fail",
      reason: adoptionRequired ? `anchor-adoption-required: ${error.message}` : error.message,
      nextContent: content,
    };
  }
}

function establishedExperienceProjectionState(targetRoot, currentRegistryInfo) {
  const state = inspectTargetFile(targetRoot, RUNTIME_REGISTRY_FILE);
  let projectionBlockExists = false;
  try {
    for (const targetFile of TARGET_FILES) {
      const targetState = inspectTargetFile(targetRoot, targetFile.file);
      if (!targetState.exists) continue;
      if (parseExperienceProjection(fs.readFileSync(targetState.path, "utf8"), targetFile.file)) projectionBlockExists = true;
    }
  } catch (error) {
    return { established: true, failure: { file: RUNTIME_REGISTRY_FILE, action: "conflict", status: "fail", reason: error.message, nextContent: state.exists ? fs.readFileSync(state.path, "utf8") : "" } };
  }
  if (!state.exists && !projectionBlockExists) return { established: false, failure: null };
  let registry;
  try {
    registry = state.exists ? readJson(state.path) : null;
  } catch {
    return { established: projectionBlockExists, failure: projectionBlockExists ? { file: RUNTIME_REGISTRY_FILE, action: "conflict", status: "fail", reason: "experienceProjection runtime registry is invalid", nextContent: fs.readFileSync(state.path, "utf8") } : null };
  }
  if (!Object.prototype.hasOwnProperty.call(registry || {}, "experienceProjection")) {
    if (!projectionBlockExists) return { established: false, failure: null };
    return { established: true, failure: { file: RUNTIME_REGISTRY_FILE, action: "conflict", status: "fail", reason: "experience projection blocks exist but runtime registry evidence is missing", nextContent: state.exists ? fs.readFileSync(state.path, "utf8") : "" } };
  }
  try {
    const projection = registry.experienceProjection;
    if (!projection || typeof projection !== "object" || Array.isArray(projection)) {
      throw new Error("experienceProjection must be an object");
    }
    if (!currentRegistryInfo) throw new Error("experienceProjection exists but current L1 registry is missing");
    if (projection.version !== EXPERIENCE_PROJECTION_VERSION) throw new Error("experienceProjection version drift");
    if (projection.source !== currentRegistryInfo.file) throw new Error("experienceProjection source path drift");
    if (projection.sourceHash !== currentRegistryInfo.sourceHash) throw new Error("experienceProjection sourceHash drift");
    if (!projection.outputs || typeof projection.outputs !== "object" || Array.isArray(projection.outputs)) {
      throw new Error("experienceProjection outputs must be an object");
    }
    const expectedFiles = TARGET_FILES.map((item) => item.file).sort();
    const outputFiles = Object.keys(projection.outputs).sort();
    if (outputFiles.join("\n") !== expectedFiles.join("\n")) throw new Error("experienceProjection outputs set drift");
    for (const targetFile of TARGET_FILES) {
      const output = projection.outputs[targetFile.file];
      if (!output || typeof output !== "object" || Array.isArray(output)) {
        throw new Error(`experienceProjection output missing: ${targetFile.file}`);
      }
      if (output.sourceHash !== projection.sourceHash) {
        throw new Error(`experienceProjection output sourceHash drift: ${targetFile.file}`);
      }
      const targetState = inspectTargetFile(targetRoot, targetFile.file);
      if (!targetState.exists) throw new Error(`experience projection file missing: ${targetFile.file}`);
      const actual = parseExperienceProjection(fs.readFileSync(targetState.path, "utf8"), targetFile.file);
      if (!actual) throw new Error(`experience projection block missing: ${targetFile.file}`);
      if (actual.sourceHash !== projection.sourceHash) {
        throw new Error(`experience projection block sourceHash drift: ${targetFile.file}`);
      }
      if (output.outputHash !== actual.outputHash) {
        throw new Error(`experience projection outputHash drift: ${targetFile.file}`);
      }
      const expectedBlock = renderExperienceProjectionBlock(targetFile.file, currentRegistryInfo);
      const actualBlock = fs.readFileSync(targetState.path, "utf8").slice(actual.block.start, actual.block.end);
      if (normalizeText(actualBlock) !== normalizeText(expectedBlock)) {
        throw new Error(`experience projection body does not match current L1 registry: ${targetFile.file}`);
      }
      if (output.outputHash !== experienceHash(expectedBlock)) {
        throw new Error(`experience projection stored outputHash does not match current L1 registry: ${targetFile.file}`);
      }
    }
    return { established: true, failure: null };
  } catch (error) {
    return {
      established: true,
      failure: {
        file: RUNTIME_REGISTRY_FILE,
        action: "conflict",
        status: "fail",
        reason: error.message,
        nextContent: fs.readFileSync(state.path, "utf8"),
      },
    };
  }
}

export function assertCurrentExperienceProjectionState(targetRoot, currentRegistryInfo) {
  const state = establishedExperienceProjectionState(targetRoot, currentRegistryInfo);
  if (state.failure) throw new Error(state.failure.reason);
  return state;
}

// 经验条款追加后按 Codex 默认上限检查整份文件，保留更早发现的冲突。
function checkProjectDocSize(plan) {
  if (plan.file !== "AGENTS.md" || plan.status === "fail") return plan;
  const bytes = Buffer.byteLength(plan.nextContent, "utf8");
  if (bytes <= CODEX_PROJECT_DOC_MAX_BYTES) return plan;
  return {
    ...plan,
    action: "conflict",
    status: "fail",
    reason: `AGENTS.md 共 ${bytes} 字节，超过 Codex 默认上限 ${CODEX_PROJECT_DOC_MAX_BYTES} 字节，请先精简规则。`,
  };
}

export function planTargetRuntimeUpdate(targetRoot, skillsRoot, generatedAt = new Date().toISOString(), options = {}) {
  const basePlans = TARGET_FILES.map((targetFile) => planFile(targetRoot, targetFile, skillsRoot));
  let currentRegistryInfo = null;
  let registryInfo = null;
  let registryFailure = null;
  try {
    currentRegistryInfo = loadExperienceRegistry(targetRoot, resolveConstitutionPath(targetRoot));
    registryInfo = options.registryInfo || currentRegistryInfo;
  } catch (error) {
    registryFailure = {
      file: resolveConstitutionPath(targetRoot),
      action: "conflict",
      status: "fail",
      reason: error.message,
      nextContent: "",
    };
  }
  const anchorFailure = registryFailure ? null : l1AnchorFailureState(targetRoot, currentRegistryInfo);
  const establishedProjection = establishedExperienceProjectionState(targetRoot, currentRegistryInfo);
  const requireExperienceProjection = options.requireExperienceProjection === true || establishedProjection.established;

  const projectionOutputs = {};
  const runtimePlans = basePlans.map((plan) => {
    const projected = applyExperienceProjectionToPlan(plan, registryInfo, {
      requireExisting: requireExperienceProjection,
    });
    if (projected.projection) {
      projectionOutputs[plan.file] = {
        sourceHash: projected.projection.sourceHash,
        outputHash: projected.projection.outputHash,
      };
    }
    return checkProjectDocSize(projected.plan);
  });
  const experienceProjection = registryInfo
    ? {
        version: EXPERIENCE_PROJECTION_VERSION,
        source: registryInfo.file,
        sourceHash: registryInfo.sourceHash,
        outputs: projectionOutputs,
      }
    : null;
  const registryPlan = planRuntimeRegistry(targetRoot, runtimePlans, generatedAt, experienceProjection);
  const plans = [
    ...runtimePlans,
    registryPlan,
    ...(registryFailure ? [registryFailure] : []),
    ...(anchorFailure ? [anchorFailure] : []),
    ...(establishedProjection.failure ? [establishedProjection.failure] : []),
  ];
  const failures = plans.filter((plan) => plan.status === "fail");
  const changes = plans.filter((plan) => plan.action !== "none" && plan.status !== "fail");
  const exitCode = failures.some((plan) => plan.exitCode === 2) ? 2 : 1;
  return { plans, failures, changes, registryInfo, exitCode };
}

function run(args) {
  const { targetRoot, skillsRoot } = resolveRoots(args);
  if (inspectTargetFile(targetRoot, SETUP_JOURNAL).exists) {
    throw new Error(`unfinished transaction exists; recover first: ${SETUP_JOURNAL}`);
  }
  const generatedAt = new Date().toISOString();
  const { plans, failures, changes, exitCode } = planTargetRuntimeUpdate(targetRoot, skillsRoot, generatedAt);

  if ((args.mode === "write" || args.mode === "upgrade") && failures.length === 0) {
    commitTargetTransaction(targetRoot, {
      journalPath: SETUP_JOURNAL,
      kind: "target-runtime-setup",
      operations: changes.map((plan) => ({
        file: plan.file,
        content: plan.nextContent,
        expectedContent: plan.expectedContent,
      })),
    });
    for (const plan of changes) plan.status = "written";
  }

  const ok = failures.length === 0 && (args.mode !== "check" || changes.length === 0);

  return {
    ok,
    mode: args.mode,
    version: TARGET_RUNTIME_BLOCK_VERSION,
    targetRoot,
    skillsRoot,
    files: plans.map(({ file, action, status, reason }) => ({ file, action, status, reason })),
    summary: {
      changes: changes.length,
      failures: failures.length,
    },
    exitCode: failures.length > 0 ? exitCode : ok ? 0 : 1,
  };
}

function printText(result) {
  console.log(`Target runtime setup: mode=${result.mode} target=${result.targetRoot}`);
  console.log(`Skills root: ${result.skillsRoot}`);
  for (const file of result.files) {
    const mark = file.status.toUpperCase().padEnd(7);
    console.log(`[${mark}] ${file.file}: ${file.action} (${file.reason})`);
  }
  console.log(`Result: ${result.ok ? "PASS" : "FAIL"}`);
}

// 取宪法正文（不含 marker）。规则名不依赖 skillsRoot 路径，这里用占位参数即可稳定提取规则清单。
// 供 constitution-rules.mjs / check-constitution-rules.mjs 提取规则、做双向校验用。
export function getConstitutionBody() {
  return renderBody({ runtime: "Claude", entry: "CLAUDE.md" }, "<skills-root>");
}

// isMain 守卫：只有直接 `node init-target-runtime.mjs` 执行时才跑 CLI；
// 被 import（如校验器提取正文）时不触发，避免误报缺参数。
const isMain = process.argv[1] && fs.existsSync(process.argv[1]) &&
  fs.realpathSync(process.argv[1]) === fs.realpathSync(fileURLToPath(import.meta.url));
if (isMain) {
  try {
    const args = parseArgs(process.argv.slice(2));
    if (args.help) {
      usage();
      process.exitCode = 0;
    } else {
      if (!args.targetRoot) throw Object.assign(new Error("Missing target root."), { exitCode: 2 });
      const result = run(args);
      if (args.json) console.log(JSON.stringify(result, null, 2));
      else printText(result);
      process.exitCode = result.ok ? 0 : result.exitCode;
    }
  } catch (error) {
    if (process.argv.includes("--json")) {
      console.log(JSON.stringify({ ok: false, error: error.message }, null, 2));
    } else {
      console.error(`[FAIL] ${error.message}`);
    }
    process.exitCode = error.exitCode || 2;
  }
}
