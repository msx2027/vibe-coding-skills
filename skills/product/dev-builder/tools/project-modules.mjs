import path from "node:path";
import { realpathSync } from "node:fs";
import { createRequire } from "node:module";

const extensions = [".ts", ".tsx", ".js", ".jsx", ".mts", ".cts", ".mjs", ".cjs"];
const posix = path.posix;

function resolveLocal(file, source, files, aliases, external) {
  const alias = Object.keys(aliases).sort((a, b) => b.length - a.length)
    .find(key => source === key || (key.endsWith("/") && source.startsWith(key)));
  let base;
  if (alias) base = posix.normalize(aliases[alias] + source.slice(alias.length));
  else if (source.startsWith(".")) base = posix.join(posix.dirname(file), source);
  else if (source.startsWith("node:") || external.some(key => source === key || source.startsWith(key + "/"))) return null;
  else throw Error(file + " 未确认外部包或别名 " + source);
  const stem = base.replace(/\.([mc]?)js(x?)$/, ".$1ts$2");
  const possible = new Set([base, stem]);
  if (base.endsWith(".js")) possible.add(base.slice(0, -3) + ".tsx");
  const matches = [...possible].filter(candidate => files.has(candidate));
  if (matches.length > 1) throw Error(file + " 引用不唯一 " + source);
  if (matches.length) return matches[0];
  const choices = extensions.flatMap(ext => [base + ext, posix.join(base, "index" + ext)]);
  const hits = choices.filter(candidate => files.has(candidate));
  if (hits.length !== 1) throw Error(file + " 引用缺失或不唯一 " + source);
  return hits[0];
}

function visit(node, callback) {
  if (!node?.type) return;
  if (callback(node) === false) return;
  for (const value of Object.values(node)) {
    if (Array.isArray(value)) {
      for (const child of value) visit(child, callback);
    } else if (typeof value?.type === "string") visit(value, callback);
  }
}

function onlyTypes(node) {
  return node.importKind === "type" || node.exportKind === "type" ||
    (node.specifiers?.length && node.specifiers.every(s => s.importKind === "type" || s.exportKind === "type"));
}

function bindingNames(node, names) {
  if (!node) return;
  switch (node.type) {
    case "Identifier": names.add(node.name); break;
    case "ObjectPattern":
      for (const prop of node.properties) bindingNames(prop.value ?? prop.argument, names);
      break;
    case "ArrayPattern":
      for (const item of node.elements) bindingNames(item, names);
      break;
    case "AssignmentPattern": bindingNames(node.left, names); break;
    case "RestElement": bindingNames(node.argument, names); break;
    case "TSParameterProperty": bindingNames(node.parameter, names); break;
  }
}

function collectBindings(tree, resolve) {
  const values = new Set();
  const pending = new Set();
  const renamed = new Map();
  const forwarded = new Set();
  const exported = new Set();
  const locals = new Set();
  const definitions = new Set();
  const imports = new Map();
  const usages = [];
  for (const statement of tree.program.body) {
    if (statement.type === "ImportDeclaration" && !onlyTypes(statement)) {
      for (const item of statement.specifiers) {
        if (onlyTypes(item)) continue;
        imports.set(item.local.name, {
          file: resolve(statement.source.value),
          name: item.imported?.name ?? (item.type === "ImportDefaultSpecifier" ? "default" : "*"),
        });
      }
    }
    const assignment = statement.expression;
    if (statement.type === "ExpressionStatement" && assignment.type === "AssignmentExpression" &&
        assignment.operator === "=" && pending.delete(assignment.left.name)) {
      values.add(assignment.left.name);
    }
    const declaration = statement.declaration ?? statement;
    const direct = statement.type === "ExportNamedDeclaration" && !onlyTypes(statement);
    if (statement.type === "ExportAllDeclaration" && !onlyTypes(statement)) forwarded.add("*");
    if (direct) {
      for (const item of statement.specifiers) {
        if (onlyTypes(item)) continue;
        const name = item.exported.name ?? item.exported.value;
        if (statement.source) forwarded.add(name);
        else renamed.set(name, item.local.name);
      }
    }
    if (statement.type === "ExportDefaultDeclaration") {
      if (declaration.type === "Identifier") renamed.set("default", declaration.name);
      else if (!declaration.type.startsWith("TS")) exported.add("default");
    }
    if (declaration.declare) continue;
    if (["FunctionDeclaration", "ClassDeclaration"].includes(declaration.type) && declaration.id) {
      definitions.add(declaration.id.name);
      values.add(declaration.id.name);
      if (direct) exported.add(declaration.id.name);
    }
    for (const item of declaration.declarations ?? []) {
      const names = new Set();
      bindingNames(item.id, names);
      for (const name of names) {
        if (item.init) values.add(name);
        else pending.add(name);
        if (direct) renamed.set(name, name);
      }
      if (["ArrowFunctionExpression", "FunctionExpression"].includes(item.init?.type)) definitions.add(item.id.name);
    }
  }
  for (const [name, local] of renamed) {
    if (values.has(local)) exported.add(name);
    else if (imports.has(local) || pending.has(local)) forwarded.add(name);
  }
  visit(tree, node => {
    for (const param of node.params ?? []) bindingNames(param, locals);
    if (["VariableDeclarator", "FunctionDeclaration", "FunctionExpression", "ClassExpression", "ClassDeclaration"].includes(node.type)) {
      bindingNames(node.id, locals);
    }
    if (node.type === "CatchClause") bindingNames(node.param, locals);
    if (node.type !== "JSXOpeningElement") return;
    if (node.name.type === "JSXIdentifier" && /^[A-Z]/.test(node.name.name)) {
      const binding = imports.get(node.name.name);
      if (binding) usages.push({ ...binding, local: node.name.name, attributes: node.attributes.map(prop => prop.name?.name) });
    }
  });
  return { definitions, usages, locals, exported, forwarded, renamed };
}

// 普通导入只出现在类型位置时，实际是否保留由项目编译选项决定。
function valueReferences(tree) {
  const names = new Set();
  visit(tree, node => {
    if (node.type === "ImportDeclaration" || onlyTypes(node)) return false;
    if (node.type.startsWith("TS")) {
      if (node.expression) visit(node.expression, collect);
      return false;
    }
    collect(node);
  });
  function collect(node) {
    if (node.type === "Identifier" || node.type === "JSXIdentifier") names.add(node.name);
  }
  return names;
}

function describe(file, tree, resolve) {
  const edges = new Set();
  const uncertain = new Set();
  const values = /\.[cm]?tsx?$/.test(file) ? valueReferences(tree) : null;
  visit(tree, node => {
    if (onlyTypes(node)) return;
    if (node.type === "TSImportEqualsDeclaration") throw Error(file + " 特殊导入待核");
    if (["ImportDeclaration", "ExportNamedDeclaration", "ExportAllDeclaration"].includes(node.type) && node.source) {
      const target = resolve(node.source.value);
      if (target) {
        const bindings = node.specifiers?.filter(item => !onlyTypes(item));
        if (values && node.type === "ImportDeclaration" && bindings.length &&
            !bindings.some(item => values.has(item.local.name))) uncertain.add(target);
        else edges.add(target);
      }
    }
    const loader = node.type === "CallExpression" && (node.callee.type === "Import" || node.callee.name === "require");
    if (loader || node.type === "ImportExpression") {
      const source = loader ? node.arguments[0] : node.source;
      if (source?.type !== "StringLiteral") throw Error(file + " 动态引用待核");
      const target = resolve(source.value);
      if (target) edges.add(target);
    }
  });
  for (const target of edges) uncertain.delete(target);
  for (const target of uncertain) edges.add(target);
  return { file, edges, uncertain, ...collectBindings(tree, resolve) };
}

function loadParser(root) {
  const require = createRequire(import.meta.url);
  const configured = process.env.VIBE_BABEL_PARSER;
  if (configured && !path.isAbsolute(configured)) throw Error("解析器须指定可信绝对路径");
  // 只查技能侧和当前 Node 安装下已有的共享工具，避免从目标项目解析。
  const globalDir = path.join(path.dirname(process.execPath), "node_modules");
  const sharedParser = path.join(globalDir, "@oh-my-pi/pi-coding-agent/node_modules/@babel/parser");
  let entry;
  if (configured) entry = require.resolve(configured);
  else {
    try {
      entry = require.resolve("@babel/parser");
    } catch {
      try {
        entry = require.resolve(sharedParser);
      } catch {
        throw Error("缺少可信 @babel/parser，请核实已装解析器入口");
      }
    }
  }
  const real = realpathSync(entry);
  const relative = path.relative(realpathSync(root), real);
  if (!path.isAbsolute(relative) && !relative.startsWith(".." + path.sep)) throw Error("禁止加载待查项目内的解析器");
  return require(real).parse;
}

export function parseModules(root, files, read, { aliases = {}, external = [] }) {
  const parse = loadParser(root);
  const modules = new Map();
  for (const file of files) {
    const plugins = [];
    if (/\.([mc]?ts|tsx)$/.test(file)) plugins.push("typescript");
    if (/\.[jt]sx$/.test(file)) plugins.push("jsx");
    const tree = parse(read(file), { sourceType: "unambiguous", plugins, sourceFilename: file });
    const resolve = source => resolveLocal(file, source, files, aliases, external);
    modules.set(file, describe(file, tree, resolve));
  }
  return modules;
}
