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
const SHARED_MANIFEST = "shared-projection-manifest.json";
const SOURCE_CATALOG = "provenance/CANONICAL-CATALOG.json";
const LEGACY_FILES = ["skills/INDEX.md", "tools/init-target-runtime.mjs"];
// 共享包只带投影清单和工具本体。先定位，再由 validateSkillsRoot 核实实际布局。
const DEFAULT_SKILLS_ROOT = (() => {
  const legacyRoot = path.dirname(SCRIPT_DIR);
  if (LEGACY_FILES.every((file) => fs.existsSync(path.join(legacyRoot, file)))) return legacyRoot;
  let dir = SCRIPT_DIR;
  for (let depth = 0; depth < 8; depth += 1) {
    if (fs.existsSync(path.join(dir, SHARED_MANIFEST)) || fs.existsSync(path.join(dir, SOURCE_CATALOG))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return legacyRoot;
})();
export const TARGET_RUNTIME_BLOCK_VERSION = "29";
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
  const manifestPath = path.join(skillsRoot, SHARED_MANIFEST);
  const invalid = (reason) => Object.assign(
    new Error(`Invalid skills root (来源: ${source}): ${skillsRoot}. ${reason}`),
    { exitCode: 2 },
  );
  if (!fs.existsSync(manifestPath)) {
    const missing = LEGACY_FILES.filter((file) => !fs.statSync(path.join(skillsRoot, file), { throwIfNoEntry: false })?.isFile());
    if (missing.length) throw invalid(`Missing: ${missing.join(", ")}`);
    return;
  }
  let manifest;
  try {
    manifest = readJson(manifestPath);
  } catch (error) {
    throw invalid(`${SHARED_MANIFEST}: ${error.message}`);
  }
  const toolPath = path.join(skillsRoot, RUNTIME_TOOL);
  const registration = Array.isArray(manifest?.files) && manifest.files.find(
    (file) => file?.id === "experience-elevator" && file.path === RUNTIME_TOOL,
  );
  if (
    manifest?.schema !== "feisheng-shared-runtime-projection/v1" ||
    manifest.host !== "shared-neutral" ||
    manifest.projectEntry?.path !== "SKILL.md" ||
    manifest.projectEntry.unique !== true ||
    !fs.statSync(path.join(skillsRoot, "SKILL.md"), { throwIfNoEntry: false })?.isFile() ||
    !registration ||
    !fs.statSync(toolPath, { throwIfNoEntry: false })?.isFile() ||
    registration.outputSha256 !== crypto.createHash("sha256").update(fs.readFileSync(toolPath)).digest("hex") ||
    registration.outputSha256 !== crypto.createHash("sha256").update(fs.readFileSync(fileURLToPath(import.meta.url))).digest("hex")
  ) {
    throw invalid(`请核对 ${SHARED_MANIFEST}、SKILL.md 和 ${RUNTIME_TOOL} 的登记与文件内容。`);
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
    fs.existsSync(path.join(targetRoot, SHARED_MANIFEST)) ||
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
    `此块由 vibe-coding-skills 管理。项目自己的规则请写在本块外；需要刷新本块时，按本块末尾「刷新本块」那条给出的完整命令重跑。`,
    ``,
    `- 运行时：${runtime} 会读取本项目根目录的 \`${entry}\`。`,
    `- Skills 包位置：由本包根目录自证（工具自动定位，环境变量不参与）；如需临时指向其他副本，用 \`--skills-root\` 显式指定。`,
    `- 真源入口：已有映射时先读 \`.vibe-docs.json\`，否则沿用项目已确认路径，再按「当前任务显式角色 + 本轮预算」精准取读文档：集合文档先从项目的 \`documentIndex\` 选定文件，再精确取一份。旧代 resolver 未随本包分发，本块也不写它的脚本名（写进来就成了下游仓库的死引用）：项目自备等价工具时按其输出执行，未自备时由协作方按同一口径人工执行（rg 定位 → 门面索引 → 单份正文）。启用 \`markdownGovernance\` 后，非生命周期 Markdown 先用 \`rg --files -g '*.md'\` 定位，再申请单份读取。只读取所需文档与 selector，不因进入 T2/T3 固定全文读取画像、需求、计划或契约。`,
    `- 项目画像：当前项目事实以 \`.vibe-docs.json.projectProfile\` 实际指向的文件为准（新项目默认 \`docs/项目治理/项目画像.md\`）；未在项目画像、源码、配置、命令输出或用户确认中出现的技术栈、命令、接口、schema 不得假设存在。`,
    `- 宪法设计：规则来源以 \`.vibe-docs.json.constitutionDesign\` 实际指向的文件为准（新项目默认 \`docs/项目治理/宪法设计.md\`）；缺少 evidence、owner map、停止条件或验证命令时，标记 \`未验证\`，不得声明接入完成。`,
    `- 文件落位：根目录 Markdown 白名单仅 \`AGENTS.md\`、\`CLAUDE.md\`、\`文档索引.md\`；其他新建 Markdown 必须进入 \`docs/\` 并按职责分类。已有文档先沿用 manifest 映射，不擅自移动。`,
    ``,
    `> 以下规则随本 managed block 写入每个项目，确保任何人（含未配置用户全局规则的新用户）拿到项目跑一次刷新即可开箱即用；用户全局规则（\`~/.claude/CLAUDE.md\`、\`~/.codex/AGENTS.md\`）作为个人可选补充，有则叠加、无则不影响。`,
    ``,
    `### 通用思维与沟通习惯（面向用户表达，所有项目适用）`,
    `- 大白话回复：默认用户完全不懂技术，只用最朴素的中文解释，必要术语用生活化比喻讲清，不堆英文单词和专业术语。`,
    `- 体感对比：讲需求或改动方案时，动手前先用大白话把"改动前后的真实体感"讲清楚——什么场景、做什么操作、以前什么感受、改后什么感受，让人先看懂再拍板；不用"更快 / 更好 / 更方便"这类空话糊弄。纯内部无感改动可如实说明"用户无感"，拿不准就默认给体感对比。`,
    `- 输出精简：只说重点，砍掉不改变决策的信息；但消除歧义的必要确认仍要说。`,
    `- 第一性原理：从原始需求和问题本质出发思考，不从管理惯例或模板出发。`,
    `- 动机澄清：不假设用户清楚自己要什么；动机或目标不清晰时先停下讨论，不带模糊需求往下做。`,
    `- 根因优先：追根因不打补丁，每个决策都要能回答"为什么"。`,
    `- 最短路径：目标清晰但路径非最短时，直接指出并给出更优办法。`,
    `- AI 产出归人掌控：AI 能把写代码变快，但不自动定架构边界、不自动判断什么该硬编码/配置化、不自动设计灰度回滚可观测；模块边界、是否全量上线、出问题先保命还是先重构由人拍板，不交给 AI 自动决定。`,
    ``,
    `### 工程生死线（项目层必须自带，与用户全局若有配置则冗余）`,
    `- 证据纪律：没有复现、源码、配置、日志、命令输出或用户确认，不得断言 bug 根因、接口存在、schema 存在、权限模型存在或部署状态存在。`,
    `- 验收纪律：没有实际运行过的命令、截图、日志、报告或用户验收路径，不得说“完成 / 通过 / 修好”。`,
    `- 禁止编造：不得编造不存在的 package script、API route、schema、环境变量、测试结果、部署状态、owner 或已验收结论。`,
    `- 严格 TDD：按已审查的验收项和规格修订逐个验证。新增或改变行为、修复缺陷先确认因目标差异正确失败（RED），再做最小实现（GREEN），回归通过后整理代码并复验。纯重构先取得通过基线，改后用同一检查对比。保留本轮证据，规格变化后重验受影响项。`,
    `- TDD 例外：原型、生成代码、配置文件只有用户明确批准可例外；难以自动化、缺测试框架、自动化成本高或后补测试不自动豁免。`,
    `- 最小实现：先查同职责实现、标准库、平台能力和已装依赖。保留外部输入、权限、资金和数据安全检查，避免内部重复校验、用兜底或重试掩盖根因、为假想需求加抽象或配置。新增依赖须先获授权。`,
    `- Git 提交语言：保存到本地 Git 或推送到远程 Git 的提交标题和正文必须使用中文准确描述；禁止使用 \`feat\`、\`fix\`、\`chore\` 等英文提交前缀或英文说明。版本号、文件路径、命令、包名、提交 SHA 等不可替代的技术标识可保留原样。`,
    `- 高风险停止：涉及 API、schema、auth、permission、payment、deployment、migration、secret、数据删除或公开访问时，必须先确认 owner、真源和验证路径。`,
    `- 用户内容保护：不得覆盖用户已有规则、未提交改动、密钥、生成物、迁移历史或外部状态；managed block checksum 冲突时停止处理。Markdown 已记录内容不得因命名或分卷而删除；只有内容完整迁入可定位目标、门面/链接/索引已验证、源文件不再含需求/设计/决议内容、没有并发写入且留有审计记录时，才可删除冗余源文件。`,
    `- Git worktree 身份核对与单任务单工区：涉及代码修改、测试、审查、提交、合并或清理前，先核对当前物理路径是否为目标 Git worktree 注册路径、当前分支、HEAD 和 dirty 状态；git -C 能解析仓库不等于该目录是独立 worktree。一个任务 / 会话只使用一个已确认工区，不得擅自创建第二个实现目录、分支或 worktree；身份、归属或授权不明时停止并报告。`,
    `- 临时产物、验证副本和 Git 基线保护：动手前冻结并记录目标工区的分支、HEAD、status、允许改动范围和关键文件指纹；不得 reset、stash、checkout、clean 或覆盖未知归属改动。验证副本、临时 worktree、生成物必须明确标记用途和生命周期，不能冒充当前源码、纳入提交或作为最终证据；清理前核对准确路径、进程、hardlink / reparse point 和共享依赖，无法确认则保留并报告。`,
    ``,
    `### 严格 TDD 的 T1 受控例外`,
    `- visual-only T1 受控例外：仅限同一组件 / 容器内、不改变用户路径、信息层级、响应式结构、全局 token / theme、UI 包契约或真实业务行为的呈现微调。没有既有测试 / visual regression seam 时，先留可复现的改前基线，再取得改后同路径定向视觉证据与副作用检查；不为本次微调新建测试框架。已有 seam 仍执行 RED-GREEN-REFACTOR，任一边界被触发就退出例外并重新分级。`,
    ``,
    `### 分层审查与收口`,
    `- 审查分层：先判 \`execution tier\`，再独立计算 \`review profile\`；默认 T0=\`none\`、T1=\`directed-check\`、T2=\`split-self-review\`、T3=\`independent-two-stage\`、T3+=\`hazard-review\`，两者只能按风险单向升级。`,
    `- 双阶段审查：普通 T2 可自检，分开核对 \`Spec Compliance\`（需求、漏项、越界和契约）与 \`Code Quality\`（正确性、可维护性、严格 TDD 证据和测试质量）。`,
    `- 独立 Reviewer：复杂或高风险、高影响 T2、T3 及以上必须由两位未参与实现的只读 Reviewer 独立审查，各交一份回执，禁止递归派发。按统一包 dev-builder 的高影响条件核对任务和累计改动，命中任一项至少独立双审。T3+ 另核危险边界与回滚。`,
    `- 完成证据：子 Agent 的 \`DONE\` 不是完成证据；主 Agent 亲自核验实际差异及所选测试分支的本轮验证和回归证据，按审查分级维护适用台账与回执。`,
    `- Finding 闭环：Critical / Important finding 必须修复后由原方向 fresh reverify，或由用户明确接受具体风险；Minor 也必须修复、明确接受或记录 deferred，不能静默丢弃。`,
    `- Phase 收口：按累计风险与各任务最高审查强度取更严者。汇总实际改动、适用台账和审查结论，复用同版同范围且强度足够的证据，另查跨任务影响并执行集成验证。`,
    ``,
    `### 文档真源与 Markdown 治理`,
    `- 文档索引：按 \`.vibe-docs.json.documentIndex\` 或既有约定从实际索引 获取角色、owner、状态和定位；索引只负责导航，不复制需求、计划、契约或验收正文。`,
    `- 受管文档一致性：Claude / Codex 修改 \`.vibe-docs.json.documents[]\` 已登记文档后，须同步刷新 manifest metadata 与 \`documentIndex\` 指向的索引，并在提交前对受管正文、metadata、索引和任务胶囊漂移做硬检查。旧代的 PostToolUse 自动同步与 pre-commit 文档核对工具未随本包分发，本块也不写它们的脚本名（写进来就成了下游仓库的死引用）：项目自备等价工具（如本地文档索引门禁）时按其执行，未自备时由协作方在交付前人工完成同口径核对。同步与核对只更新可再生 metadata / index，绝不改写正文、Git 暂存区或旧任务胶囊的 \`sourceRevision\`；正文变化使旧证据过期时必须重新核对。`,
    `- Markdown 分卷命名：正文文件名使用中文短编号加主题（如 \`062-输出式学习.md\`、\`附录-001-术语说明.md\`）；机器编号只留在 \`vibe-section\` 和索引，不得出现在人看的文件名中，且全项目正文不得重复。`,
    `- Markdown 专属文件夹：每个导航门面 \`X.md\` 的正文只能放入同名 \`X/\` 文件夹；正文再次拆分时仍用该子门面的完整同名文件夹，不得散落到别处。一级总目录优先用四个中文概括并与文档同名；确实无法概括时可加“补充”，但文档和文件夹必须同步同名。`,
    `- Markdown 治理：启用 \`markdownGovernance\` 的项目中，每次新建、改写、移动或拆分 Markdown 后，交付前须完成超长、失链、重复编号等项检查；本包不下发 Markdown 治理检查器，本块也不写它的脚本名（写进来就成了下游仓库的死引用）：项目自备等价工具时按其执行，未自备时由协作方按同一清单人工核对。检查只报告和拦截问题，不得自行拆分、移动、合并或删除。结构性整理必须等写入停止并取得用户明确确认；读取仍先取门面、再精确取一份正文。`,
    `- Markdown 链接与备份：项目内 Markdown 链接必须指向实际存在的文件；用户删掉或移出备份时，必须同步删除 \`archiveDirectories\` 登记和所有指向该路径的项目内链接，不得恢复用户移出的备份。`,
    `- 治理账本预算（2026-09-29 登记）：治理/台账类 Markdown 的 LLM 消费面必须有界——检索类工具默认只出索引与计数，条目明细按需定向获取，禁止全量 dump 进上下文；账本类真源须登记衰减（清扫）政策，条目数或体积异常增长时先向用户提议衰减，不得静默堆叠。`,
    ``,
    `### 加载策略与任务续接`,
    `- 小任务快车道优先：当用户已经明确文件、路径、组件、当前选区、查询范围或非破坏性命令，且任务可判为 T0/T1 时，直接做定向读写和定向验证；快车道仍必须遵守本宪法。`,
    `- 非快车道任务：只加载当前任务需要的技能正文 \`<skills-root>/skills/<分类>/<技能>/SKILL.md\`（本包技能目录固定两级：先分类、后技能，没有更浅的一层写法），再按需读取同一技能目录下的 reference。`,
    `- \`.vibe-docs.json\` 必须使用 schema v2，并由 \`loadPolicy\` 区分 always / onDemand / never；always 默认只含 \`documentIndex\`，最多 3 个角色、合计不超过 12,000 token。`,
    `- 加载策略硬边界：\`loadPolicy = onDemand\` 的文档只有在被当前任务的解析结果选中时才读，未选中不读；\`never\` 文档不得由 Skill 自行绕过，只有用户明确授权的迁移 / 归档 / 审计任务才可读，且授权凭据与理由要写在交付说明里。旧代解析器用 \`--allow-never --reason <理由>\` 承载这条授权，该工具未随本包分发：项目自备等价解析器时按其同名开关执行，未自备时不得静默读取 never 文档。`,
    `- 继续任务探针：用户说“继续 / 下一步 / 当前做到哪”时，按 currentExecution 映射或项目既有约定找执行光标，用 \`rg -n --max-count 4 "^(## 当前任务|- [*]{0,2}(状态|Status|下一步|Resume Next Step|实施授权与下一验收节点)[*]{0,2}[:：])" "<执行光标>"\` 定位后小块读取。核对当前任务、授权、验收节点和停止条件。光标不足时按角色补读相关计划和记录，先对账再续做。`,
    ``,
    `### 任务上下文`,
    `- 任务胶囊：如果 \`.vibe-docs.json.taskContext.enabled = true\`，非快车道 T2/T3 任务优先读取 \`taskContext.currentTaskCapsule\` 指向的任务胶囊；实现阶段读取 \`实现上下文.jsonl\`，验收 / 测试 / review 阶段读取 \`验收上下文.jsonl\`。`,
    `- 会话记录：如果 \`.vibe-docs.json.taskContext.sessionJournal\` 指向 \`会话记录.md\`，恢复或交接时只按需读取最近会话记录；不要把会话日志当作需求、计划或验收真源。`,
    `- 经验治理受控例外：如果项目通过 \`.vibe-docs.json.experienceGovernance\` 启用 \`docs/项目治理/经验治理.md\`，它是 L0 唯一计数与状态真源；显性纠错事件只能进入一个 scope（global-codex / target-project / package-feedback），禁止自动跨域双写。自动检测与 eventId 幂等计数可以执行，升档、删除、退役和 L3 硬化必须有用户确认凭据；L1 registry 确定性生成 AGENTS/CLAUDE 第二受管投影，Skill 本身不等于 L3 checker。`,
    ``,
    `### 结构与耦合门禁`,
    `- 结构阈值真源：文件行数、函数 / 组件行数、参数个数、圈复杂度、嵌套层数、循环依赖的硬拦阈值以本包热点扫描器为唯一真源，不另设冲突数字，只补其未覆盖的判断维度；对目标项目的跑法是 \`node <skills-root>/skills/product/hotspot-governor/tools/check-hotspots.mjs <目标项目根> --strict\`，项目自备等价门禁时按自己的阈值执行。`,
    `- 阈值例外：生成代码、纯声明式配置、类型、协议、映射表可登记为结构阈值例外，但例外不得容纳业务逻辑；一旦出现分支或业务规则即按生产代码计入门禁。`,
    `- 耦合边界：不以调用链深度设硬限；一次需求稳定传播到 3 个以上独立业务边界时，审计职责边界是否切错。`,
    `- 循环依赖：生产模块循环依赖目标为零；改依赖前先确认不引入新循环。`,
    `- 认知复杂度：圈复杂度未超阈值但控制流难读时补审认知复杂度，并在变更说明给出拆分或保留理由。`,
    `- 存量热点：既有超阈值热点不因无关改动被阻断，也不得无审计继续膨胀；需长期跟踪时再建热点台账，无存量时不预建。`,
    ``,
    `### 接口契约与 UI 复用`,
    `- UI 精修不夹带：UI 精修 / 复刻不得新增业务逻辑、接口、状态管理、持久化、权限或后端协议；未实现能力只做占位、禁用态、mock 或 TODO。`,
    `- 网络入口先查契约：新增或修改任何前端网络入口（HTTP endpoint、typed client、schema、WebSocket、preload IPC）前，先查接口契约台账复用既有能力 ID。`,
    `- 接口唯一真源：所有运行时（Claude、Codex 等）都以接口契约台账为接口唯一真源；不得创建台账中不存在的接口，不得脱离台账私自命名。`,
    `- 先契约后代码：新增接口先登记 \`能力ID / 入口类型 / 契约入口 / 调用方 / 状态\` 再写实现。`,
    `- 改接口先查调用方：改已存在接口的形状（入口名、参数、返回结构、schema 字段、事件负载）前，先读台账 \`调用方\` 列确认全部下游，同步更新契约与调用方，不只改一端。`,
    `- 接口状态流转：能力状态按 \`planned → 实现中 → 已实现 → 已废弃\` 流转；废弃旧接口要标注并处理调用方，不留悬空契约。`,
    `- UI 复用：UI / token 复用口径以本包 \`ui-system-guardian\` 为准，本宪法只定项目级边界不重复其检查项；机器化扫描按目标项目自备的 UI 复用门禁脚本执行——该脚本不随本包分发，本块也不写它的路径（写进来就成了下游仓库的死引用），项目已自备的把真实路径登记到本块之外的项目规则区再按该路径跑；项目未自备时不得声称「已安装」或「已扫描」，改按 \`ui-system-guardian\` 清单人工核对并留证据；项目建立统一 UI 组件库后，正式前端优先复用它与设计 token，基础件（按钮、输入、弹窗、导航、标签、列表行、卡片、状态、颜色、圆角、阴影）不在页面层手搓第二套（待生效：项目出现统一 UI 组件库，如根目录 \`package.json\` 引入 UI 包或建立组件库目录时激活，在 block 外的项目规则区登记真实包名与 token 前缀）。`,
    `- 扩展优先：组件、slot、variant、token 不够用时先扩展统一 UI 包与设计文档再复用，不在页面层临时造（待生效：随统一 UI 组件库一起激活）。`,
    `- 统一网络客户端：正式前端不绕过统一网络客户端直接 \`fetch(\` 或 \`new WebSocket\`（待生效：项目建立统一网络客户端，如 typed client / api-client 类封装入口时激活，在 block 外的项目规则区或接口契约台账登记其真实名称与入口路径）。`,
    `- 接口错误结构统一：对外接口层错误结构在各运行时之间保持统一形状（待生效：接口契约台账出现统一对外错误封装能力，即 \`入口类型 = schema\` 的错误 envelope 时激活，在接口契约台账登记错误结构字段与能力 ID）。`,
    `- 待生效条款自助激活：本 managed block 由脚本管理、受 checksum 保护，任何运行时都不得手改 block 内文字（含删除“（待生效：…）”标注）。读到含“（待生效：…）”的条款、或改动涉及其领域时，先判断触发条件是否满足；满足则在 block 外登记激活——把项目真实的包名 / 路径 / 名称写入本文件 managed block 之外的项目规则区，或写入 \`.vibe-docs.json.interfaceContracts\` 指向的接口契约台账，再继续原任务，此后按已登记的真实名称执行该条款。需要同时更新 block 内措辞时，改本包生成器，再按本块末尾「刷新本块」那条的完整命令重跑，不手改目标文件。用户也可手动点名激活。`,
    ``,
    `### 发布与合规门禁（商业级上线必守，任何要真实交付 / 收费的项目适用）`,
    `- 开源许可证合规：引入任何开源依赖、代码片段、字体、图标或 AI 模型 / 权重前，必须先确认其许可证是否允许商用、是否为 copyleft（GPL/AGPL/LGPL 等）传染性协议、是否对分发或收费有限制；\`代码开源许可 ≠ 模型权重可商用\`，两者分别确认。要真实收费 / 分发的项目须建立一张“开源资产许可证台账”（仿接口契约台账：资产名 / 用途 / 许可证 / 是否可商用 / 是否 copyleft / 来源链接 / 状态），登记后再使用；无法确认可商用的一律标 \`未验证\` 并停止打包引入。`,
    `- 桌面代码签名：面向普通用户分发的桌面应用（尤其浏览器下载、不走应用商店），Windows 必须做代码签名，否则用户下载后触发 SmartScreen “未知发布者 / 不受信任、无法启动”告警而流失；macOS 必须签名 + 公证。签名属需采购证书的商业决策，须纳入上线清单并向用户明示；无证书时如实告知用户会遇到的告警，不谎报“可直接分发”。`,
    `- 打包链路按真实技术栈：发布打包必须匹配项目真实技术栈识别产物路径与命令（如 Tauri = \`tauri build\` + \`src-tauri/target/release/bundle/\`，Electron = electron-builder，不得默认套单一框架）；识别不出时先查项目配置与官方文档，不硬套。桌面分发须一并处理运行时依赖（如 Windows 目标机可能缺 WebView2）。`,
    `- 依赖漏洞扫描按语言齐全：发布前依赖漏洞扫描必须覆盖项目所有语言的依赖，不能只扫一种（如 JS 侧 \`npm audit\` / \`pnpm audit\` 之外，Rust 侧须 \`cargo audit\`，Python 侧 \`pip-audit\` 等）；有 critical / 高危未处理不得声明可发布。`,
    `- 自动更新与远程代码验签：桌面应用若做自动更新，更新包必须校验签名来源（如 Tauri updater 强制签名，不可关闭），未验签不得拉取执行远程代码；不做自动更新则如实告知用户如何手动升级，不留“发出去就改不了”的死角。`,
    `- 本地数据迁移必须可回滚：应用凡有本地持久化数据（账本 / 配置 / 状态等），数据结构随版本变化时，必须有“版本号标记 + 升级迁移 + 迁移失败回滚 + 迁移前自动备份”的最小流程，绝不允许用户升级后旧数据读不出或被清空；用最小可回滚迁移，不引重型 ORM 迁移框架。`,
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
    return projected.plan;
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
