import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { test } from "node:test";
import { fileURLToPath } from "node:url";

const repo = fileURLToPath(new URL("../", import.meta.url));
const checker = join(repo, "scripts/githooks/check-commit-snapshot.mjs");
const registry = "provenance/LOCAL-PATCHES.json";
const catalog = "provenance/CANONICAL-CATALOG.json";
const body = "skills/product/dev-builder/references/phase-completion.md";

function fixture(t) {
  const cwd = mkdtempSync(join(tmpdir(), "vibe commit "));
  t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
  const env = { ...process.env };
  // 即使从其他仓库的提交钩子里运行，也只写本夹具的对象库和索引。
  for (const key of Object.keys(env)) {
    if (key.startsWith("GIT_")) delete env[key];
  }
  const git = (...args) => execFileSync("git", args, { cwd, env, encoding: "utf8" }).trim();
  const check = (...args) => {
    const run = spawnSync(process.execPath, [checker, ...args], { cwd, env, encoding: "utf8" });
    assert.ifError(run.error);
    return { status: run.status, log: run.stdout + run.stderr };
  };
  git("init", "-q");
  git("config", "core.hooksPath", "unused-hooks");
  git("config", "core.autocrlf", "false");
  git("config", "user.name", "Fixture");
  git("config", "user.email", "fixture@example.invalid");
  git("config", "commit.gpgSign", "false");
  return { cwd, git, check, env };
}

test("无关提交走轻量路径，受管目录移出和无效版本不能静默放行", t => {
  const { cwd, git, check } = fixture(t);
  writeFileSync(join(cwd, "notes.md"), "草稿");
  git("add", "notes.md");
  const skipped = check("--staged");
  assert.equal(skipped.status, 0, skipped.log);
  assert.match(skipped.log, /未触及/);
  git("mv", "notes.md", "SKILL.md");
  git("commit", "-qm", "root");
  git("mv", "SKILL.md", "notes.md");
  const missing = check("--staged");
  assert.equal(missing.status, 1, missing.log);
  assert.match(missing.log, /快照缺少/);
  const generator = "scripts/build-canonical-catalog.ps1";
  mkdirSync(join(cwd, "scripts"));
  writeFileSync(join(cwd, generator), "# 另一个版本的生成器");
  git("add", generator);
  const different = check("--staged");
  assert.equal(different.status, 1, different.log);
  assert.match(different.log, /生成器版本不同/);
  assert.notEqual(check("--commit", "unknown-revision").status, 0);
});

test("提交关卡变更时必须选齐可执行钩子和检查器，无关提交可独立进行", t => {
  const { cwd, git, env } = fixture(t);
  const pre = "scripts/githooks/pre-commit";
  const post = "scripts/githooks/post-commit";
  const snapshot = "scripts/githooks/check-commit-snapshot.mjs";
  const selfTest = "scripts/githooks/pre-commit.test.mjs";
  for (const file of [pre, post, snapshot, selfTest, "README.md", "scripts/caliber-ledger-core.mjs",
    "scripts/check-caliber-ledger.mjs", "skills/product/hotspot-governor/tools/secret-scan.mjs"]) {
    const dest = join(cwd, file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(repo, file), dest);
  }
  delete env.CI;
  delete env.GITHUB_ACTIONS;
  git("config", "core.hooksPath", "scripts/githooks");
  function verifyHooks(expected, reason) {
    const result = spawnSync(process.execPath, [selfTest, cwd], { cwd, env, encoding: "utf8" });
    assert.ifError(result.error);
    const log = result.stdout + result.stderr;
    assert.equal(result.status, expected, log);
    if (reason) assert.ok(log.includes(reason), log);
  }
  writeFileSync(join(cwd, "notes.md"), "只提交笔记");
  git("add", "notes.md");
  verifyHooks(0);
  git("add", "--chmod=+x", "--", pre);
  verifyHooks(1, post);
  git("add", "--chmod=-x", "--", post);
  verifyHooks(1, "git add --chmod=+x -- " + post);
  git("add", "--chmod=+x", "--", post);
  verifyHooks(1, snapshot);
  git("add", "--", snapshot, selfTest);
  verifyHooks(0);
});

test("联查实际暂存的登记、目录和正文，按提交版本复读，保留并行草稿", t => {
  const { cwd, git, check, env } = fixture(t);
  // 取当前待验证的受管文件，浅克隆和未提交的新规则都能演练。
  const files = git("-C", repo, "ls-files", "-z", "--cached", "--others", "--exclude-standard",
    "--", "provenance", "governance/sliver-core", "sources", "skills", "SKILL.md",
    ".gitattributes", "docs/CAPABILITY-INDEX.md", "scripts/build-canonical-catalog.ps1",
    "scripts/build-capability-index.ps1").split("\0").filter(Boolean);
  for (const file of files) {
    const dest = join(cwd, file);
    mkdirSync(dirname(dest), { recursive: true });
    copyFileSync(join(repo, file), dest);
  }
  // 基线保留旧正文和旧目录，工作区三者已匹配，故意只把登记放入索引。
  const original = readFileSync(join(cwd, body));
  const generated = readFileSync(join(cwd, catalog));
  writeFileSync(join(cwd, body), "旧正文\n");
  writeFileSync(join(cwd, catalog), "{}\n");
  git("add", "--all");
  git("rm", "--cached", "-q", registry);
  git("commit", "-qm", "incomplete baseline");
  writeFileSync(join(cwd, body), original);
  writeFileSync(join(cwd, catalog), generated);
  git("add", registry);
  const partial = git("write-tree");
  const blocked = check("--staged");
  assert.equal(blocked.status, 1, blocked.log);
  assert.ok(blocked.log.includes(body), blocked.log);
  assert.match(blocked.log, /catalog 与 SKILL-CLASSIFICATION/);
  assert.equal(git("write-tree"), partial);
  assert.equal(git("diff", "--cached", "--name-only"), registry);

  env.GIT_INDEX_FILE = join(cwd, ".git", "partial-index");
  git("read-tree", partial);
  git("add", body);
  const stale = check("--staged");
  assert.equal(stale.status, 1, stale.log);
  assert.match(stale.log, /catalog 与 SKILL-CLASSIFICATION/);
  git("add", catalog);
  const ready = git("write-tree");
  const draft = "下一个会话的定金页试稿";
  writeFileSync(join(cwd, body), draft);
  const pass = check("--staged");
  assert.equal(pass.status, 0, pass.log);
  assert.ok(pass.log.includes(ready), pass.log);
  const commit = git("commit-tree", ready, "-p", "HEAD", "-m", "verified");
  delete env.GIT_INDEX_FILE;
  git("update-ref", "HEAD", commit);
  const reread = check("--post-commit");
  assert.equal(reread.status, 0, reread.log);
  assert.ok(reread.log.includes(commit) && reread.log.includes(ready), reread.log);
  assert.equal(git("write-tree"), partial);
  const previous = check("--commit", "HEAD^");
  assert.equal(previous.status, 1, previous.log);
  assert.match(previous.log, /LOCAL-PATCHES/);
  assert.equal(readFileSync(join(cwd, body), "utf8"), draft);
});
