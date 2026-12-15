#!/usr/bin/env node
// Git 钩子在工作树根运行。保留 Git 指定的索引，包括 commit --only 的临时索引。
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { stagedPathSet } from "../caliber-ledger-core.mjs";

const generators = ["scripts/build-canonical-catalog.ps1", "scripts/build-capability-index.ps1"];
const managed = ["provenance", "sources", "skills", "governance/sliver-core",
  "SKILL.md", "docs/CAPABILITY-INDEX.md", ...generators];
const verifier = fileURLToPath(new URL("../verify.ps1", import.meta.url));

function git(args, options = {}) {
  return execFileSync("git", args, { maxBuffer: 128 * 1024 * 1024, ...options });
}

function selectedTree(mode, revision) {
  if (mode === "--staged" && !revision) {
    const { set, error } = stagedPathSet(process.cwd());
    if (error) throw error;
    const touched = [...set].some(file => managed.some(base => file === base || file.startsWith(base + "/")));
    if (!touched) return null;
    return { label: "暂存区", tree: git(["write-tree"]).toString().trim() };
  }
  if (mode === "--post-commit" && !revision) {
    revision = "HEAD";
  } else if (mode !== "--commit" || !revision) {
    throw new Error("请指定 --staged、--post-commit 或 --commit <revision>");
  }
  const commit = git(["rev-parse", "--verify", "--end-of-options", revision + "^{commit}"]).toString().trim();
  if (mode === "--post-commit") {
    const changes = git(["diff-tree", "--root", "-m", "-r", "--no-commit-id", "--name-only", "-z", commit, "--", ...managed]);
    if (changes.length === 0) return null;
  }
  const tree = git(["rev-parse", commit + "^{tree}"]).toString().trim();
  return { label: commit, tree };
}

// 一次批量读原始字节。按大小切分，避免换行、检出过滤器和归档属性改变正文。
function exportTree(tree, destination) {
  const listing = git(["ls-tree", "-rz", tree, "--", ...managed]).toString("utf8");
  const entries = listing.split("\0").filter(Boolean).map(line => {
    const match = /^100(?:644|755) blob ([a-f0-9]+)\t(.+)$/u.exec(line);
    if (!match || match[2].split("/").some(part => !part || part === "." || part === ".." || /[\\:\uFFFD]/u.test(part))) {
      throw new Error("受管路径必须为普通文件，无法导出 " + line);
    }
    return { oid: match[1], file: match[2] };
  });
  // 生成器来自可信的当前仓库。分开报告版本差异，避免把并行修改误诊成目录漂移。
  for (const file of generators) {
    const version = entries.find(entry => entry.file === file);
    if (!version) throw new Error("快照缺少 " + file);
    const localPath = join(dirname(verifier), "..", file);
    const local = git(["hash-object", "--no-filters", "--", localPath]).toString().trim();
    if (local !== version.oid) throw new Error("快照与当前生成器版本不同，请核对 " + file);
  }
  const paths = new Set(entries.map(entry => entry.file));
  for (const required of ["provenance/LOCAL-PATCHES.json", "SKILL.md"]) {
    if (!paths.has(required)) throw new Error("快照缺少 " + required);
  }
  const bytes = git(["cat-file", "--batch"], { input: entries.map(entry => entry.oid).join("\n") + "\n" });
  let offset = 0;
  for (const { oid, file } of entries) {
    const newline = bytes.indexOf(10, offset);
    const [id, type, size] = bytes.toString("ascii", offset, newline).split(" ");
    const end = newline + 1 + Number(size);
    if (newline < 0 || id !== oid || type !== "blob" || !/^\d+$/.test(size) || bytes[end] !== 10) {
      throw new Error("Git 对象读取不完整 " + file);
    }
    const target = join(destination, file);
    mkdirSync(dirname(target), { recursive: true });
    writeFileSync(target, bytes.subarray(newline + 1, end), { flag: "wx" });
    offset = end + 1;
  }
  if (offset !== bytes.length) throw new Error("Git 对象与路径清单不一致");
}

function verify(snapshot) {
  if (!snapshot) {
    console.log("[提交快照] 未触及受管文件");
    return;
  }
  console.log("[提交快照]", snapshot.label, "tree", snapshot.tree);
  const dir = mkdtempSync(join(tmpdir(), "vibe-snapshot-"));
  try {
    exportTree(snapshot.tree, dir);
    // 仅使用当前校验器和生成器，快照只提供数据。
    const run = spawnSync("pwsh", ["-NoProfile", "-File", verifier, "-RepositoryRoot", dir, "-SnapshotOnly"],
      { cwd: dir, encoding: "utf8" });
    if (run.error) throw run.error;
    if (run.status !== 0 || !run.stdout.includes("提交快照核对通过")) {
      console.error(run.stdout, run.stderr);
      throw new Error("请核对同一版本的正文、登记和生成物");
    }
    console.log(run.stdout.trim().split(/\r?\n/).at(-1));
  } finally {
    rmSync(dir, { recursive: true, force: true, maxRetries: 3 });
  }
}

try {
  if (process.argv.length > 4) throw new Error("提交快照参数过多");
  verify(selectedTree(process.argv[2], process.argv[3]));
} catch (error) {
  console.error("[提交快照]", error.message);
  process.exitCode = 1;
}
