import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync, existsSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const tool = fileURLToPath(new URL("../skills/product/dev-builder/tools/check-project-rules.mjs", import.meta.url));

function fixture(t) {
  const root = mkdtempSync(join(tmpdir(), "project rules "));
  t.after(() => rmSync(root, { recursive: true, force: true, maxRetries: 3 }));
  const env = { ...process.env };
  for (const key of Object.keys(env)) if (key.startsWith("GIT_")) delete env[key];
  const git = (...args) => execFileSync("git", args, { cwd: root, env });
  function put(file, content) {
    mkdirSync(dirname(join(root, file)), { recursive: true });
    writeFileSync(join(root, file), typeof content === "string" ? content : JSON.stringify(content));
  }
  function run(...args) {
    const child = spawnSync(process.execPath, [tool, root, ...args], { encoding: "utf8", env });
    assert.equal(child.stderr, "");
    return { exit: child.status, ...JSON.parse(child.stdout) };
  }
  return { put, git, run, root, env };
}

test("发现已有命令并生成待核草案，只有命令名不算通过", t => {
  const { put, run, root } = fixture(t);
  put("package.json", { scripts: { "check:architecture": "exit 1", build: "exit 0" } });
  put("src/ui/Button.tsx", "export function Button() { return <button/> }");
  put("src/page.tsx", "export default 1");
  const result = run();
  assert.equal(result.status, "draft");
  assert.deepEqual(result.existing, ["check:architecture"]);
  assert.deepEqual(result.draft.roots, ["src"]);
  assert.equal(result.draft.cycles, false);
  assert.deepEqual(result.draft.components, [{ name: "Button", file: "src/ui/Button.tsx" }]);
  assert.equal(existsSync(join(root, "rules.json")), false);
});

const policy = { roots: ["src"], cycles: true, forbidden: [["src/page", "src/store"]],
  aliases: { "@/": "src/" }, contracts: [{ file: "src/store/data.ts", name: "read" }] };

test("按项目禁向和公开方法核对运行时图，区分类型、转导出和真实环", t => {
  const { put, run } = fixture(t);
  put("rules.json", policy);
  put("src/page/main.ts", "import type { Row } from '@/store/data'; // import './bad'");
  put("src/store/data.ts", "export function read() {}");
  assert.equal(run("--rules", "rules.json").status, "pass");
  put("src/page/main.ts", "export { load } from '@/store/data'");
  put("src/store/data.ts", "export function load() { return import('../page/main.js') }");
  const report = run("--rules", "rules.json");
  assert.equal(report.exit, 0);
  assert.equal(report.status, "findings");
  assert.deepEqual([...new Set(report.findings.map(item => item.kind))].sort(), ["contract", "cycle", "forbidden"]);
  assert.equal(run("--rules", "rules.json", "--strict").exit, 1);
});

const ui = { roots: ["src"], components: [
  { id: "card-primary", name: "Card", file: "src/ui/Card.tsx", pages: ["src/Home.tsx"], locked: ["height", "style"] },
] };

test("母件须有实际导出并在对应页使用，别名合法，拦截重复实现、替换与布局覆盖", t => {
  const { put, run } = fixture(t);
  put("rules.json", ui);
  const check = () => run("--rules", "rules.json");
  put("src/ui/Card.tsx", "export function Card() { return <article/> }");
  const prefix = "import { Card as Shell } from './ui/Card';";
  put("src/Home.tsx", prefix + "export const Home = () => <Shell label='Hello'/>");
  assert.equal(check().status, "pass");
  put("src/Home.tsx", prefix + "export const Home = () => <Shell height={50}/>");
  assert.deepEqual(check().findings.map(f => f.kind), ["override"]);
  put("src/Home.tsx", prefix + "const Card = () => <article/>; export const Home = () => <Card/>");
  assert.deepEqual(check().findings.map(f => f.kind).sort(), ["bypass", "duplicate"]);
  put("src/ui/Card.tsx", "export const Card = 1");
  assert.ok(check().findings.some(f => f.kind === "component"));
  put("src/ui/Card.tsx", "export function Card() { return <article/> }");
  put("src/Home.tsx", prefix + "export const Home = () => <Shell {...props}/>");
  assert.equal(check().status, "unverified");
});

test("缺解析器、无有效规则、空范围、动态导入或未核实的组件绑定均不能报绿", t => {
  const { put, run, env } = fixture(t);
  const check = () => run("--rules", "rules.json", "--strict");
  put("src/a.ts", "export const a = 1");
  for (const rules of [{ roots: ["src"] }, { roots: ["src"], cycles: "false" },
    { roots: ["src"], cycles: true, forbid: [] }, { roots: ["src"], forbidden: [["bad", "src"]] },
    { roots: ["src"], components: [{ name: "Card", file: "src/a.ts" }] }]) {
    put("rules.json", rules);
    assert.equal(check().exit, 2, JSON.stringify(rules));
  }
  put("rules.json", { roots: ["src"], cycles: true });
  for (const source of ["import(variable)", "import thing = require('./a')", "import './missing'", "export const = 1"]) {
    put("src/a.ts", source);
    assert.equal(check().exit, 2, source);
  }
  put("rules.json", ui);
  put("src/ui/Card.tsx", "export function Card(){ return <article/> }");
  put("src/Home.tsx", "import { Card } from './ui/Card'; export function Home(Card) {return <Card/>}");
  assert.equal(check().exit, 2);
  env.VIBE_BABEL_PARSER = join(tmpdir(), "no-parser-for-project-rules.cjs");
  assert.equal(check().exit, 2);
});

test("按待提交版本核对，历史违规不挡无关改动，等量换位仍拦，工作区修复不能冲抵", t => {
  const { put, git, run } = fixture(t);
  git("init", "--quiet");
  put("rules.json", { ...policy, aliases: {} });
  put("src/store/data.ts", "export function read() {}");
  put("src/page/main.ts", "import '../store/data'");
  git("add", ".");
  git("-c", "user.name=Fixture", "-c", "user.email=fixture@example.invalid", "-c", "commit.gpgSign=false",
    "-c", "core.hooksPath=unused-hooks", "commit", "-qm", "base");
  const check = () => run("--rules", "rules.json", "--staged", "--strict", "--new-only");
  put("src/page/next.ts", "export const next = 1");
  git("add", ".");
  assert.equal(check().exit, 0);
  assert.equal(check().historical, 1);
  put("src/page/next.ts", "import '../store/data'");
  put("src/page/main.ts", "export const main = 1");
  git("add", ".");
  put("src/page/next.ts", "export const next = 1");
  put("rules.json", { roots: ["src"], cycles: true });
  assert.equal(check().exit, 1);
  assert.equal(check().findings[0].file, "src/page/next.ts");
  git("add", "rules.json");
  assert.equal(check().exit, 2);
});

test("从实际导出与别名使用生成可校对的项目规则，不猜设计编号或禁止方向", t => {
  const { put, run } = fixture(t);
  put("src/ui/index.tsx", "export const Card = () => <article/>");
  put("src/Page.tsx", "import { Card as Shell } from './ui'; export function Page(){return <Shell/>}");
  put("src/api/read.ts", "export function read() {}");
  const { status, draft, candidates } = run("--suggest");
  assert.equal(status, "draft");
  assert.deepEqual(draft.components, [{ name: "Card", file: "src/ui/index.tsx", pages: ["src/Page.tsx"], locked: [] }]);
  assert.ok(candidates.some(item => item.name === "read" && item.file === "src/api/read.ts"));
  assert.equal(draft.forbidden.length, 0);
  put("rules.json", draft);
  assert.equal(run("--rules", "rules.json").exit, 2);
  draft.components[0].id = "known-card";
  put("rules.json", draft);
  assert.equal(run("--rules", "rules.json").status, "pass");
});

test("导出的实现必须是对应母件，具名表达式的同名局部绑定不能充当导入", t => {
  const { put, run } = fixture(t);
  put("rules.json", ui);
  const check = () => run("--rules", "rules.json");
  const prefix = "import { Card } from './ui/Card';";
  put("src/Home.tsx", prefix + "export const Home = () => <Card/>");
  put("src/ui/Card.tsx", "function Card(){return <article/>} const n=1; export {n as Card}");
  assert.notEqual(check().status, "pass");
  put("src/ui/Card.tsx", "function Card(){return <article/>} export {Card}");
  assert.equal(check().status, "pass");
  put("src/Home.tsx", prefix + "export const Home = function Card(){ return <Card/> }");
  assert.equal(check().status, "unverified");
});

test("按实际运行时导出核接口，类型声明和缺失实现不能冒充，转导出待核", t => {
  const { put, run } = fixture(t);
  put("rules.json", { roots: ["src"], contracts: [{ file: "src/api.ts", name: "read" }] });
  put("src/b.ts", "export const missing = 1");
  const check = () => run("--rules", "rules.json", "--strict");
  for (const body of ["type read = string; export {read}", "declare function read():string; export {read}",
    "export {read} from './b'", "import {read} from './b'; export {read}"]) {
    put("src/api.ts", body);
    assert.notEqual(check().status, "pass", body);
  }
  put("src/b.ts", "export function read() {}");
  put("src/api.ts", "export * from './b'");
  assert.equal(check().status, "unverified");
  put("src/api.ts", "function fetchOne() {} export {fetchOne as read}");
  assert.equal(check().status, "pass");
});

test("架构检查放行类型标注，同名 JS 和 TS 解析歧义须复核", t => {
  const { put, run } = fixture(t);
  put("rules.json", { roots: ["src"], cycles: true });
  put("src/user.ts", "export type User = string");
  put("src/a.ts", "import { User } from './user'; export function get(user: User) { return user; }");
  const check = () => run("--rules", "rules.json");
  assert.equal(check().status, "pass");
  put("src/user.js", "export const user = 1");
  put("src/a.ts", "import './user.js'");
  assert.equal(check().status, "unverified");
});

test("待查项目中的解析器不可作为工具执行", t => {
  const { put, run, env, root } = fixture(t);
  put("rules.json", { roots: ["src"], cycles: true });
  put("src/a.ts", "export const a = 1");
  put("parser.cjs", "throw Error('fixture executed')");
  env.VIBE_BABEL_PARSER = join(root, "parser.cjs");
  const result = run("--rules", "rules.json");
  assert.equal(result.exit, 2);
  assert.match(result.reason, /项目内/);
});

test("解构导出和先声明后赋值的接口有实际运行时绑定", t => {
  const { put, run } = fixture(t);
  put("rules.json", { roots: ["src"], contracts: [{ file: "src/api.ts", name: "read" }] });
  for (const body of ["const api={read(){}}; export const {read}=api;",
    "export let read; read=()=>1;", "const {load: read} = api; export {read};"]) {
    put("src/api.ts", body);
    assert.equal(run("--rules", "rules.json", "--strict").status, "pass", body);
  }
  put("src/api.ts", "export let read;");
  assert.equal(run("--rules", "rules.json").status, "unverified");
});

test("跨目录区分显式类型、编译选项相关的类型用法与真实调用", t => {
  const { put, run } = fixture(t);
  put("rules.json", { roots: ["src"], forbidden: [["src/page","src/data"]] });
  put("src/data/user.ts", "export class User {}");
  const check = () => run("--rules", "rules.json", "--strict");
  const typed = "export function get(user: User) { return user; }";
  put("src/page/home.ts", "import type { User } from '../data/user';" + typed);
  assert.equal(check().exit, 0);
  put("src/page/home.ts", "import { User } from '../data/user';" + typed);
  assert.equal(check().exit, 2);
  put("src/page/home.ts", "import { User } from '../data/user';" + typed + "new User()");
  assert.equal(check().exit, 1);
});
