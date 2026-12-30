export function within(file, prefix) {
  return prefix === "." || file === prefix || file.startsWith(prefix + "/");
}

function record(value, fields) {
  if (!value || typeof value !== "object" || Array.isArray(value) ||
      Object.keys(value).some(key => !fields.includes(key))) throw Error("规则字段无效");
}

function text(value) {
  return typeof value === "string" && value.trim() === value && value.length > 0;
}

function relative(value) {
  return text(value) && !/[:\\\0]/.test(value) && value.split("/").every(part => part && ![".", ".."].includes(part));
}

export function validate(rules) {
  record(rules, ["roots", "cycles", "aliases", "external", "contracts", "components", "forbidden"]);
  const { roots, cycles = false, aliases = {}, external = [], contracts = [], components = [], forbidden = [] } = rules;
  if (!Array.isArray(roots) || !roots.length || !roots.every(dir => dir === "." || relative(dir))) throw Error("源码范围无效");
  if (typeof cycles !== "boolean" || ![components, contracts, forbidden, external].every(Array.isArray) ||
      !(cycles || components.length || contracts.length || forbidden.length)) throw Error("未指定有效检查项");
  record(aliases, Object.keys(aliases));
  if (!external.every(relative)) throw Error("外部包名无效");
  for (const [prefix, target] of Object.entries(aliases)) {
    if (!text(prefix) || !text(target) || prefix.endsWith("/") !== target.endsWith("/") ||
        !relative(target.replace(/\/$/, ""))) throw Error("别名无效");
  }
  for (const edge of forbidden) {
    if (!Array.isArray(edge) || edge.length !== 2 || !edge.every(relative)) throw Error("禁止方向无效");
  }
  const inScope = file => relative(file) && roots.some(dir => within(file, dir));
  for (const contract of contracts) {
    record(contract, ["file", "name"]);
    if (!inScope(contract.file) || !text(contract.name)) throw Error("接口登记不完整");
  }
  const ids = new Set();
  const names = new Set();
  for (const component of components) {
    record(component, ["id", "file", "name", "pages", "locked"]);
    const { id, file, name, pages, locked } = component;
    if (!text(id) || !text(name) || !/^[A-Z]/.test(name) || !inScope(file) || !Array.isArray(pages) ||
        !pages.length || !pages.every(inScope) || !Array.isArray(locked) || !locked.every(text) ||
        ids.has(id) || names.has(name)) throw Error("母件登记重复或不完整");
    ids.add(id);
    names.add(name);
  }
}

// 同一强连通分量内的每条边都属于环，保留具体边便于逐项比较。
function cyclicEdges(modules, report) {
  let index = 0;
  const entered = new Map();
  const low = new Map();
  const active = new Set();
  const stack = [];
  function visit(file) {
    entered.set(file, index);
    low.set(file, index++);
    stack.push(file);
    active.add(file);
    for (const target of modules.get(file).edges) {
      if (!entered.has(target)) {
        visit(target);
        low.set(file, Math.min(low.get(file), low.get(target)));
      } else if (active.has(target)) low.set(file, Math.min(low.get(file), entered.get(target)));
    }
    if (low.get(file) !== entered.get(file)) return;
    const group = new Set();
    do {
      const member = stack.pop();
      group.add(member);
      active.delete(member);
    } while (!group.has(file));
    for (const member of group) {
      for (const target of modules.get(member).edges) {
        if (group.has(target)) report("cycle", member, target);
      }
    }
  }
  for (const file of modules.keys()) if (!entered.has(file)) visit(file);
}

function hasExport(module, name) {
  if (module?.exported.has(name)) return true;
  if (module?.forwarded.has(name) || module?.forwarded.has("*")) throw Error(module.file + " 转导出待核 " + name);
  return false;
}

function checkComponent(modules, { file, name, id, pages, locked }, report) {
  const owner = modules.get(file);
  if (!hasExport(owner, name) || !owner.definitions.has(owner.renamed.get(name) ?? name)) {
    report("component", file, id);
  }
  for (const module of modules.values()) {
    if (module.file !== file && module.definitions.has(name)) report("duplicate", module.file, id);
    const uses = module.usages.filter(use => use.name === name && use.file === file);
    if (pages.includes(module.file) && !uses.length) report("bypass", module.file, id);
    for (const use of uses) {
      if (module.locals.has(use.local)) throw Error(module.file + " 同名局部绑定待核 " + use.local);
      for (const key of use.attributes) {
        if (!key && locked.length) throw Error(module.file + " 展开属性待核 " + id);
        if (locked.includes(key)) report("override", module.file, id + "." + key);
      }
    }
  }
  for (const page of pages) if (!modules.has(page)) report("bypass", page, id);
}

export function evaluate(modules, rules) {
  if (!modules.size) throw Error("没有可检查的源码");
  for (const prefix of [...rules.roots, ...(rules.forbidden ?? []).flat()]) {
    if (![...modules.keys()].some(file => within(file, prefix))) throw Error("范围未命中 " + prefix);
  }
  const findings = [];
  function report(kind, file, detail) {
    if ((kind === "forbidden" || kind === "cycle") && modules.get(file).uncertain.has(detail)) {
      throw Error(file + " → " + detail + " 须按项目编译选项核实类型导入");
    }
    findings.push({ kind, file, detail });
  }
  for (const [from, to] of rules.forbidden ?? []) {
    for (const { file, edges } of modules.values()) {
      if (!within(file, from)) continue;
      for (const target of edges) if (within(target, to)) report("forbidden", file, target);
    }
  }
  for (const { file, name } of rules.contracts ?? []) {
    if (!hasExport(modules.get(file), name)) report("contract", file, name);
  }
  for (const component of rules.components ?? []) checkComponent(modules, component, report);
  if (rules.cycles) cyclicEdges(modules, report);
  return findings;
}
