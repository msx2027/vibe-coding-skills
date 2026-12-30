import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { copyFileSync, existsSync, linkSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join, sep } from "node:path";
import test from "node:test";

const installer = "scripts/install-vibe-hooks.ps1";
const installDir = ".vibe-coding-skills/vibe-hooks";
const manifest = installDir + "/install-manifest.json";
const settings = { claude: ".claude/settings.json", zcode: ".zcode/config.json", codex: ".codex/hooks.json" };
const events = ["SessionStart", "UserPromptSubmit", "Stop"];
const byHost = { claude: events, zcode: events, codex: events.slice(0, 2) };

function fixture(t) {
  const temp = mkdtempSync(join(tmpdir(), "vibe hosts "));
  t.after(() => rmSync(temp, { recursive: true, force: true, maxRetries: 3 }));
  const target = join(temp, "project");
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("GIT_")) delete env[key];
  execFileSync("git", ["init", "-q", target], { cwd: temp, env });
  for (const file of [installer, "scripts/invoke-vibe-hook-adapter.ps1",
    "adapters/vibe-hooks/contract.json", "adapters/vibe-hooks/experience-recorder.mjs"]) {
    mkdirSync(dirname(join(temp, file)), { recursive: true });
    copyFileSync(new URL("../" + file, import.meta.url), join(temp, file));
  }
  function put(file, value) {
    mkdirSync(dirname(join(target, file)), { recursive: true });
    writeFileSync(join(target, file), typeof value === "string" ? value : JSON.stringify(value));
  }
  const read = file => JSON.parse(readFileSync(join(target, file), "utf8"));
  const invoke = (...args) => spawnSync("pwsh", ["-NoProfile", "-File", join(temp, installer),
    "-TargetRoot", target, ...args], { cwd: temp, env, encoding: "utf8" });
  function run(...args) {
    const child = invoke(...args);
    assert.equal(child.status, 0, child.stderr);
    return JSON.parse(child.stdout);
  }
  return { target, read, put, invoke, run };
}

for (const host of ["codex", "claude", "zcode", "all"]) {
  test(host + " 逐宿主核对预演、配置、清单、回执和只读检查", t => {
    const { run, read, target } = fixture(t);
    const args = host === "claude" ? [] : ["-HostAdapter", host];
    const expected = host === "all" ? byHost : { [host]: byHost[host] };
    const combined = host === "all" ? events : byHost[host];
    const plan = run(...args, "-DryRun");
    assert.deepEqual(readdirSync(target), [".git"]);
    const installed = run(...args);
    for (const [name, path] of Object.entries(settings)) {
      if (!expected[name]) {
        assert.equal(existsSync(join(target, path)), false);
        continue;
      }
      const { hooks } = read(path);
      if (name === "zcode") assert.equal(hooks.enabled, true);
      const groups = name === "zcode" ? hooks.events : hooks;
      assert.deepEqual(Object.keys(groups), expected[name]);
      for (const event of expected[name]) {
        assert.equal(groups[event].length, 1);
        assert.ok(groups[event][0].hooks[0].command.endsWith("-Event " + event));
      }
    }
    const recorded = read(manifest);
    assert.deepEqual(plan.wouldRegister, combined);
    assert.deepEqual(installed.events, combined);
    assert.deepEqual(recorded.events, combined);
    const check = run(...args, "-Check");
    assert.equal(check.status, "READY");
    for (const report of [plan, installed, recorded, check]) {
      assert.deepEqual(report.hosts, host === "all" ? Object.keys(settings) : host);
      assert.deepEqual(report.eventsByHost, expected);
      assert.equal(report.hostLoaded, "UNVERIFIED");
      assert.equal(report.freshSession, "UNVERIFIED");
    }
  });
}

test("Codex 旧键与旧目录迁移只清自有条目，保留同组及引用相同路径的用户命令", t => {
  const { run, read, put, target } = fixture(t);
  const args = ["-HostAdapter", "codex"];
  run(...args);
  const command = join(target, installDir, "invoke-vibe-hook-adapter.ps1");
  const own = Object.values(read(settings.codex).hooks)[0][0].hooks[0];
  const contract = JSON.parse(readFileSync(new URL("../adapters/vibe-hooks/contract.json", import.meta.url), "utf8"));
  const oldDir = /state store (\.[^/]+)\/ →/.exec(contract.contractVersion)?.[1];
  assert.ok(oldDir && oldDir !== ".vibe-coding-skills");
  const old = { ...own, command: own.command.replaceAll(".vibe-coding-skills", oldDir) };
  const user = { type: "command", command: 'echo "' + command + '"' };
  const group = { matcher: "startup", hooks: [user] };
  const foreign = { hooks: { session_start: [group], Stop: [{ hooks: [user] }] }, custom: "kept" };
  const config = structuredClone(foreign);
  config.hooks.session_start[0].hooks.push(old);
  config.hooks.SessionStart = [{ hooks: [own, own] }];
  config.hooks.user_prompt_submit = [{ hooks: [{ ...old, command: old.command.replace("SessionStart", "UserPromptSubmit") }] }];
  put(settings.codex, config);
  run(...args, "-Force");
  const migrated = read(settings.codex);
  assert.deepEqual(migrated.hooks.session_start, [group]);
  assert.equal(migrated.hooks.user_prompt_submit, undefined);
  assert.deepEqual(migrated.hooks.SessionStart.flatMap(g => g.hooks), [own]);
  assert.deepEqual(migrated.hooks.Stop, foreign.hooks.Stop);
  migrated.hooks.SessionStart[0].hooks.push(user);
  put(settings.codex, migrated);
  run("-Uninstall");
  foreign.hooks.SessionStart = [{ matcher: "startup|resume", hooks: [user] }];
  assert.deepEqual(read(settings.codex), foreign);
});

test("只读检查分别识别未装、错键、重复命令、禁用和副本漂移", t => {
  const { run, read, put, target } = fixture(t);
  const args = ["-HostAdapter", "all"];
  const check = () => run(...args, "-Check");
  assert.equal(check().status, "MISSING");
  assert.deepEqual(readdirSync(target), [".git"]);
  run(...args);
  const codex = read(settings.codex);
  codex.hooks.session_start = codex.hooks.SessionStart;
  delete codex.hooks.SessionStart;
  put(settings.codex, codex);
  const zcode = read(settings.zcode);
  zcode.hooks.enabled = false;
  put(settings.zcode, zcode);
  const claude = read(settings.claude);
  claude.hooks.Stop.push(claude.hooks.Stop[0]);
  put(settings.claude, claude);
  const result = check();
  assert.equal(result.status, "MISSING");
  assert.ok(result.missingByHost.codex.includes("SessionStart"));
  assert.ok(result.missingByHost.claude.includes("Stop"));
  assert.ok(result.missingByHost.zcode.includes("enabled"));
  assert.deepEqual(read(settings.codex), codex);
  assert.deepEqual(read(settings.zcode), zcode);
  assert.deepEqual(read(settings.claude), claude);
  run(...args, "-Force");
  assert.equal(check().status, "READY");
  put(installDir + "/experience-recorder.mjs", "changed");
  assert.equal(check().status, "MISSING");
});

test("配置文件损坏时整批安装在写入前停止", t => {
  const { put, target, invoke } = fixture(t);
  put(settings.codex, "{broken");
  const failed = invoke("-HostAdapter", "all");
  assert.notEqual(failed.status, 0);
  assert.deepEqual(readdirSync(target).sort(), [".codex", ".git"]);
});

test("重装时识别旧命令目标目录的末尾分隔符", t => {
  const { target, read, put, run } = fixture(t);
  const args = ["-HostAdapter", "codex"];
  run(...args);
  const { hooks } = read(settings.codex);
  const old = hooks.SessionStart[0].hooks[0];
  old.command = old.command.replace(target + '" -Event', target + sep + '" -Event');
  put(settings.codex, { hooks: { session_start: hooks.SessionStart } });
  run(...args, "-Force");
  assert.equal(read(settings.codex).hooks.session_start, undefined);
});

test("清单记录的目标或文件与实际安装不符时只读检查报告缺项", t => {
  const { read, put, run, invoke } = fixture(t);
  run();
  const recorded = read(manifest);
  const readHash = recorded.files[0].sha256;
  recorded.files[0].sha256 = "stale";
  put(manifest, recorded);
  assert.equal(run("-Check").status, "MISSING");
  assert.notEqual(invoke("-Force").status, 0);
  recorded.files[0].sha256 = readHash;
  put(manifest, { ...recorded, targetRoot: "other" });
  assert.equal(run("-Check").status, "MISSING");
});

for (const initial of ["all", "claude"]) {
  test("分次安装保留清单，操作回执只列本次宿主 " + initial + " → codex", t => {
    const { run, read } = fixture(t);
    run("-HostAdapter", initial);
    const claude = read(settings.claude);
    const receipt = run("-HostAdapter", "codex", "-Force");
    assert.equal(receipt.hosts, "codex");
    assert.deepEqual(receipt.eventsByHost, { codex: byHost.codex });
    assert.deepEqual(receipt.events, byHost.codex);
    assert.deepEqual(read(settings.claude), claude);
    const expected = initial === "all" ? byHost : { claude: events, codex: byHost.codex };
    assert.deepEqual(read(manifest).eventsByHost, expected);
    assert.deepEqual(read(manifest).hosts, Object.keys(expected));
    assert.deepEqual(read(manifest).events, events);
    assert.equal(run("-HostAdapter", initial, "-Check").status, "READY");
  });
}

for (const linked of [".codex", ".claude", ".zcode", ".vibe-coding-skills", installDir]) {
  test("目录联接写入前拒绝 " + linked, t => {
    const { target, invoke } = fixture(t);
    const outside = join(dirname(target), "outside");
    mkdirSync(outside);
    mkdirSync(dirname(join(target, linked)), { recursive: true });
    symlinkSync(outside, join(target, linked), "junction");
    const result = invoke("-HostAdapter", "all", "-Force");
    assert.notEqual(result.status, 0, result.stdout);
    assert.deepEqual(readdirSync(outside), []);
    for (const file of Object.values(settings)) assert.equal(existsSync(join(target, file)), false);
  });
}

test("安装副本硬链接指向外部时拒绝强制重装", t => {
  const { target, invoke } = fixture(t);
  const external = join(dirname(target), "outside");
  writeFileSync(external, "keep");
  mkdirSync(join(target, installDir), { recursive: true });
  linkSync(external, join(target, installDir, "experience-recorder.mjs"));
  const result = invoke("-Force");
  assert.notEqual(result.status, 0, result.stdout);
  assert.equal(readFileSync(external, "utf8"), "keep");
  assert.deepEqual(readdirSync(join(target, installDir)), ["experience-recorder.mjs"]);
});

test("卸载前拒绝安装状态目录联接，保留已有配置和外部数据", t => {
  const { target, invoke, run, read } = fixture(t);
  run();
  const prior = read(settings.claude);
  const outside = join(dirname(target), "outside");
  mkdirSync(outside);
  writeFileSync(join(outside, "data"), "keep");
  symlinkSync(outside, join(target, ".vibe-coding-skills/vibe-hook-state"), "junction");
  assert.notEqual(invoke("-Uninstall").status, 0);
  assert.deepEqual(read(settings.claude), prior);
  assert.equal(readFileSync(join(outside, "data"), "utf8"), "keep");
});

test("Windows PowerShell 5.1 可直接预演", { skip: process.platform !== "win32" }, t => {
  const { target } = fixture(t);
  const child = spawnSync("powershell", ["-NoProfile", "-ExecutionPolicy", "Bypass", "-File",
    join(dirname(target), installer), "-TargetRoot", target, "-HostAdapter", "codex", "-DryRun"],
    { encoding: "utf8", cwd: dirname(target) });
  assert.equal(child.status, 0, child.stderr.slice(0, 400));
  assert.deepEqual(JSON.parse(child.stdout).eventsByHost, { codex: byHost.codex });
  assert.deepEqual(readdirSync(target), [".git"]);
});

test("卸载保留安装目录中用户另存的文件", t => {
  const { target, run } = fixture(t);
  run();
  const note = join(target, installDir, "用户.txt");
  writeFileSync(note, "保留");
  run("-Uninstall");
  assert.equal(readFileSync(note, "utf8"), "保留");
  assert.ok(!existsSync(join(target, manifest)));
});

test("安装副本仅忽略自身，用户文件仍可见，已跟踪副本提示复核", t => {
  const { target, run } = fixture(t);
  const args = ["-HostAdapter", "codex"];
  const plan = run(...args, "-DryRun");
  run(...args);
  const git = (...params) => execFileSync("git", params, { cwd: target, encoding: "utf8" });
  writeFileSync(join(target, installDir, "用户.txt"), "保留");
  git("add", "-A");
  assert.deepEqual(git("ls-files", "-z", installDir).split("\0").filter(Boolean), [installDir + "/用户.txt"]);
  assert.ok(plan.wouldInstall.includes(installDir + "/.gitignore"));
  git("add", "-f", manifest);
  assert.ok(git("ls-files", manifest).trim());
  const check = run(...args, "-Check");
  assert.equal(check.status, "MISSING");
  assert.ok(check.trackedCopies.includes(manifest));
});

test("Claude 禁用钩子时保留用户选择并标出缺项", t => {
  const { read, put, run } = fixture(t);
  put(settings.claude, { disableAllHooks: true });
  run();
  assert.equal(read(settings.claude).disableAllHooks, true);
  const result = run("-Check");
  assert.equal(result.status, "MISSING");
  assert.ok(result.missingByHost.claude.includes("disableAllHooks"));
});

test("Codex 字符串超时值应判为未就绪", t => {
  const { read, put, run } = fixture(t);
  const args = ["-HostAdapter", "codex"];
  run(...args);
  const config = read(settings.codex);
  config.hooks.SessionStart[0].hooks[0].timeout = "10";
  put(settings.codex, config);
  const result = run(...args, "-Check");
  assert.equal(result.status, "MISSING");
  assert.ok(result.missingByHost.codex.includes("SessionStart"));
});

test("同名用户文件在未安装时卸载也保留", t => {
  const { target, put, run } = fixture(t);
  put(installDir + "/contract.json", "custom");
  put(manifest, "user manifest");
  run("-Uninstall");
  assert.equal(readFileSync(join(target, installDir, "contract.json"), "utf8"), "custom");
  assert.equal(readFileSync(join(target, manifest), "utf8"), "user manifest");
});

test("同名文件或已编辑副本阻止强制安装，卸载只移除其余自有副本", t => {
  const { target, put, invoke, run } = fixture(t);
  const contract = installDir + "/contract.json";
  put(contract, "custom");
  assert.notEqual(invoke("-Force").status, 0);
  assert.deepEqual(readdirSync(join(target, installDir)), ["contract.json"]);
  rmSync(join(target, contract));
  run("-Force");
  put(contract, "changed");
  assert.notEqual(invoke("-Force").status, 0);
  run("-Uninstall");
  assert.deepEqual(readdirSync(join(target, installDir)), ["contract.json"]);
  assert.equal(readFileSync(join(target, contract), "utf8"), "changed");
});

test("同名清单内容无法验证时拒绝覆盖", t => {
  const { put, read, invoke } = fixture(t);
  put(manifest, { custom: true });
  assert.notEqual(invoke("-Force").status, 0);
  assert.deepEqual(read(manifest), { custom: true });
});

test("已登记旧版副本可以升级及卸载", t => {
  const { target, run } = fixture(t);
  run();
  const source = join(dirname(target), "adapters/vibe-hooks/experience-recorder.mjs");
  writeFileSync(source, "// version 2");
  run("-Force");
  assert.equal(readFileSync(join(target, installDir, "experience-recorder.mjs"), "utf8"), "// version 2");
  writeFileSync(source, "// version 3");
  run("-Uninstall");
  assert.equal(existsSync(join(target, installDir)), false);
});

test("跟踪规则文件本身也报告缺项", t => {
  const { run, target } = fixture(t);
  run();
  const file = installDir + "/.gitignore";
  execFileSync("git", ["add", "-f", file], { cwd: target });
  const result = run("-Check");
  assert.equal(result.status, "MISSING");
  assert.deepEqual(result.trackedCopies, [file]);
});

test("强制预演与正式安装同样拒绝未选宿主损坏配置", t => {
  const { target, put, invoke } = fixture(t);
  put(settings.claude, "{broken");
  const args = ["-HostAdapter", "codex", "-Force"];
  assert.notEqual(invoke(...args, "-DryRun").status, 0);
  assert.notEqual(invoke(...args).status, 0);
  assert.deepEqual(readdirSync(target).sort(), [".claude", ".git"]);
});

test("卸载保留状态目录中的用户文件和子目录", t => {
  const { target, put, run } = fixture(t);
  run();
  const file = ".vibe-coding-skills/vibe-hook-state/notes/user.txt";
  put(file, "keep");
  run("-Uninstall");
  assert.equal(readFileSync(join(target, file), "utf8"), "keep");
  assert.equal(existsSync(join(target, installDir)), false);
});
