#!/usr/bin/env node
import { readFileSync, readdirSync } from "node:fs";
import path from "node:path";
import { listCodeFiles } from "../../hotspot-governor/tools/hotspot-files.mjs";
import { assertSafeTargetRoot, inspectTargetFile } from "../../hotspot-governor/tools/safe-target-fs.mjs";
import { parseModules } from "./project-modules.mjs";
import { stagedFiles } from "../../hotspot-governor/tools/hotspot-git.mjs";
import { execTrustedGit, splitNullUtf8 } from "../../hotspot-governor/tools/trusted-git.mjs";
import { validate, within, evaluate } from "./project-rules.mjs";
import { toPosix, shouldSkipDirectory, isGeneratedOrThirdPartyPath } from "../../hotspot-governor/tools/hotspot-policy.mjs";

function discover(root) {
  const pkg = inspectTargetFile(root, "package.json");
  const scripts = pkg.exists ? JSON.parse(readFileSync(pkg.path, "utf8")).scripts : {};
  const existing = Object.keys(scripts ?? {}).filter(key => /arch|ui.reuse|contract|boundar|lint|cycle/i.test(key));
  const { files, unsafe } = listCodeFiles(root);
  const names = files.map(file => toPosix(path.relative(root, file)));
  const modules = names.filter(file => /\.[cm]?[jt]sx?$/.test(file));
  const roots = [...new Set(modules.map(file => file.includes("/") ? file.split("/")[0] : "."))];
  const components = modules.filter(file => /(?:^|\/)(?:ui|components)\/.*[jt]sx$/i.test(file))
    .map(file => ({ name: path.parse(file).name, file }))
    .filter(item => /^[A-Z]/.test(item.name));
  return {
    status: "draft", existing, unsafe: unsafe.length,
    extensions: [...new Set(names.map(file => path.extname(file)))],
    draft: { roots: roots.includes(".") ? ["."] : roots, cycles: false, components },
  };
}

function isSource(file) {
  return /\.[cm]?[jt]sx?$/.test(file) && !/\.d\.[cm]?ts$/.test(file);
}

function sources(root, roots) {
  const files = new Set();
  function walk(dir) {
    for (const entry of readdirSync(path.join(root, dir), { withFileTypes: true })) {
      const file = path.posix.join(dir, entry.name);
      if (shouldSkipDirectory(entry.name) || isGeneratedOrThirdPartyPath(file)) continue;
      if (entry.isSymbolicLink()) throw Error("链接待核 " + file);
      if (entry.isDirectory()) walk(file);
      if (entry.isFile() && isSource(file)) files.add(file);
    }
  }
  for (const dir of roots) {
    if (dir !== ".") inspectTargetFile(root, dir + "/package.json");
    walk(dir);
  }
  return files;
}

// 一次枚举对象编号，按编号读取同版内容；检查期间工作区和索引互不借用。
function snapshot(root, base) {
  const args = base ? ["ls-tree", "-r", "-z", "HEAD"] : ["ls-files", "--stage", "-z"];
  const records = execTrustedGit(root, args, { encoding: null, maxBuffer: 32 * 1024 * 1024 });
  const entries = new Map();
  for (const row of splitNullUtf8(records)) {
    const tab = row.indexOf("\t");
    const [mode, second, third] = row.slice(0, tab).split(" ");
    const file = row.slice(tab + 1);
    if (tab < 0 || (!base && third !== "0") || entries.has(file)) throw Error("版本冲突，无法核对");
    entries.set(file, { mode, hash: base ? third : second });
  }
  function read(files) {
    const hashes = files.map(file => {
      const entry = entries.get(file);
      if (!entry || !["100644", "100755"].includes(entry.mode)) throw Error("缺失或非常规文件 " + file);
      return entry.hash;
    });
    if (!hashes.length) return new Map();
    const data = execTrustedGit(root, ["cat-file", "--batch"], {
      encoding: null, input: hashes.join("\n") + "\n", maxBuffer: 128 * 1024 * 1024,
    });
    let cursor = 0;
    const bodies = new Map();
    for (const [index, file] of files.entries()) {
      const end = data.indexOf(10, cursor);
      const [hash, type, size] = data.toString("ascii", cursor, end).split(" ");
      if (hash !== hashes[index] || type !== "blob" || !/^\d+$/.test(size)) throw Error("快照对象不完整");
      cursor = end + 1 + Number(size);
      if (data[cursor] !== 10) throw Error("快照内容不完整");
      bodies.set(file, data.toString("utf8", end + 1, cursor));
      cursor++;
    }
    return bodies;
  }
  return { entries, read };
}

function inspect(root, config, version) {
  const disk = file => readFileSync(inspectTargetFile(root, file).path, "utf8");
  const raw = version ? version.read([config]).get(config) : disk(config);
  const rules = JSON.parse(raw);
  validate(rules);
  let files, read;
  if (version) {
    files = new Set();
    for (const [file, { mode }] of version.entries) {
      if (!rules.roots.some(dir => within(file, dir))) continue;
      if (file.split("/").some(shouldSkipDirectory) || isGeneratedOrThirdPartyPath(file)) continue;
      if (mode === "120000" || mode === "160000") throw Error("链接或子模块待核 " + file);
      if (isSource(file)) files.add(file);
    }
    const bodies = version.read([...files]);
    read = file => bodies.get(file);
  } else {
    files = sources(root, rules.roots);
    read = disk;
  }
  const findings = evaluate(parseModules(root, files, read, rules), rules);
  return { scanned: files.size, findings };
}

function subtract(findings, previous) {
  const counts = new Map();
  for (const item of previous) {
    const key = JSON.stringify(item);
    counts.set(key, (counts.get(key) ?? 0) + 1);
  }
  return findings.filter(item => {
    const key = JSON.stringify(item);
    if (!counts.get(key)) return true;
    counts.set(key, counts.get(key) - 1);
    return false;
  });
}

function suggest(root) {
  const result = discover(root);
  const { roots } = result.draft;
  if (!roots.length || result.unsafe) throw Error("源码范围需要核实");
  const files = sources(root, roots);
  const pkg = inspectTargetFile(root, "package.json");
  const meta = pkg.exists ? JSON.parse(readFileSync(pkg.path, "utf8")) : {};
  const deps = { ...meta.dependencies, ...meta.devDependencies, ...meta.peerDependencies };
  const external = Object.keys(deps).filter(key => !/^(?:workspace|link|file):/.test(deps[key]));
  const modules = parseModules(root, files, file => readFileSync(inspectTargetFile(root, file).path, "utf8"), { external });
  const candidates = [];
  const components = [];
  for (const { file, exported, definitions, renamed } of modules.values()) {
    for (const name of exported) {
      candidates.push({ file, name });
      if (!definitions.has(renamed.get(name) ?? name) || !/^[A-Z]/.test(name) || !/(?:^|\/)(ui|components)\//i.test(file)) continue;
      const pages = [];
      for (const mod of modules.values()) {
        if (mod.usages.some(use => use.file === file && use.name === name)) pages.push(mod.file);
      }
      components.push({ name, file, pages, locked: [] });
    }
  }
  return { ...result, candidates, draft: { roots, cycles: false, components, forbidden: [], external } };
}

function main([target, flag, config, ...args]) {
  if (!target) throw Error("需要项目根目录");
  const { root } = assertSafeTargetRoot(target);
  if (!flag) return discover(root);
  if (flag === "--suggest" && !config) return suggest(root);
  const staged = args.includes("--staged");
  const incremental = args.includes("--new-only");
  if (flag !== "--rules" || !config || args.some(arg => !["--strict", "--staged", "--new-only"].includes(arg)) ||
      (incremental && !staged)) throw Error("检查参数错误");
  if (staged && !stagedFiles(root)) throw Error("需要 Git 根目录");
  const current = staged ? snapshot(root, false) : null;
  const result = inspect(root, config, current);
  let findings = result.findings;
  if (incremental) {
    const previous = snapshot(root, true);
    if (previous.entries.get(config)?.hash !== current.entries.get(config)?.hash) throw Error("规则变化，须重新校验");
    findings = subtract(findings, inspect(root, config, previous).findings);
  }
  if (findings.length && args.includes("--strict")) process.exitCode = 1;
  return { status: findings.length ? "findings" : "pass", scanned: result.scanned,
    historical: result.findings.length - findings.length, findings };
}

try {
  console.log(JSON.stringify(main(process.argv.slice(2))));
} catch (error) {
  console.log(JSON.stringify({ status: "unverified", reason: error.message }));
  process.exitCode = 2;
}
