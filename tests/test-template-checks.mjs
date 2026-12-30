import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { test } from "node:test";

const scaffolds = new URL("../skills/product/dev-builder/templates/project-scaffolds/", import.meta.url);

for (const template of ["cli", "next", "vite", "electron-next"]) {
  test(template + " 首次暂存排除本地环境文件和会话记录，保留公开配置示例", t => {
    const cwd = mkdtempSync(join(tmpdir(), "vibe-ignore-"));
    t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
    const env = Object.fromEntries(Object.entries(process.env).filter(([key]) => !/^GIT_/i.test(key)));
    env.GIT_CONFIG_NOSYSTEM = "1";
    env.GIT_CONFIG_GLOBAL = join(cwd, "empty.gitconfig");
    const git = (...params) => execFileSync("git", params, { cwd, env, encoding: "utf8" });
    git("init", "-q");
    const source = new URL(template + "-feature-first/_gitignore.template", scaffolds);
    writeFileSync(join(cwd, ".gitignore"), readFileSync(source));
    for (const name of [".env", ".env.local", ".env.production", ".env.example"]) {
      writeFileSync(join(cwd, name), "fixture");
    }
    for (const dir of [".claude/feedback", ".vibe-coding-skills/vibe-hook-state"]) {
      mkdirSync(join(cwd, dir), { recursive: true });
      writeFileSync(join(cwd, dir, "fixture.json"), "{}");
    }
    writeFileSync(join(cwd, ".claude", "rules.md"), "shared");
    git("add", "-A");
    assert.deepEqual(git("ls-files", "-z").split("\0").filter(Boolean), [".claude/rules.md", ".env.example", ".gitignore"]);
  });

  const checks = ["api-contracts", "runtime-sync"];
  if (template !== "cli") checks.push("ui-reuse");

  for (const name of checks) {
    test(template + " 显式检查 " + name + " 缺工具报未验证，已有工具保留参数和退出码", t => {
      const cwd = mkdtempSync(join(tmpdir(), "vibe check "));
      t.after(() => rmSync(cwd, { recursive: true, force: true, maxRetries: 3 }));
      const source = new URL(template + "-feature-first/package.json.template", scaffolds);
      const manifest = readFileSync(source, "utf8").replaceAll("__NPM_PACKAGE_NAME__", "vibe-check");
      writeFileSync(join(cwd, "package.json"), manifest);
      const run = expected => {
        const result = spawnSync("npm run --silent check:" + name, { cwd, shell: true, encoding: "utf8" });
        assert.ifError(result.error);
        assert.equal(result.status, expected, result.stdout + result.stderr);
        return result.stdout.trim();
      };

      const tool = "tools/check-" + name + ".mjs";
      assert.ok(run(2).includes("[未验证] " + tool));
      mkdirSync(join(cwd, "tools"));
      const path = join(cwd, tool);
      writeFileSync(path, "console.log(JSON.stringify(process.argv.slice(2)))");
      assert.deepEqual(JSON.parse(run(0)), name === "ui-reuse" ? [".", "--all"] : ["."]);
      writeFileSync(path, "console.log('fixture failed'); process.exitCode = 7");
      assert.equal(run(7), "fixture failed");
    });
  }
}
