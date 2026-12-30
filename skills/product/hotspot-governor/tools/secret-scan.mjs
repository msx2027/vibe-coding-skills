#!/usr/bin/env node
// node tools/guardrails/secret-scan.mjs <项目根> [--staged]
// 首检同时检查工作区和暂存版本，提交只查暂存版本。高置信或未验证均退出 1。
// 高置信例外只认已提交基线与同路径历史正文共同证实的存量，不自动新增。
// 通用赋值型保持警告档。首检只记历史，提交先警告再记，覆盖过的已修项剔除。
import { spawnSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, lstatSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { execTrustedGit, spawnTrustedGit, splitNullUtf8 } from './trusted-git.mjs';

const BASELINE = 'tools/guardrails/secret-baseline.json';
const MAX_FILE_BYTES = 512 * 1024;
const SKIP_PATH = /(?:^|\/)(?:\.git|node_modules|dist|build|vendor|coverage|target|tools\/guardrails)\//i;

// 内置轻量正则兜底（保守初值；误报数据回传 evidence，为「连续 2 次误拦降级」攒预算）。
// 此五类为兜底实现、非上游模板的一部分；上游 gitleaks 可用时以官方规则集为准。
// AWS 键字母表对齐官方 v8.30.1 aws-access-token（[A-Z2-7]，2026-09-19 审计整改）：
// 官方放行的含 0/1/8/9 形态不再兜底告警，省「2 次误拦降级」预算。
const FALLBACK_RULES = [
  { id: 'FALLBACK-AWS-KEY', re: /\b(?:A3T[A-Z0-9]|AKIA|ASIA|ABIA|ACCA)[A-Z2-7]{16}\b/g },
  { id: 'FALLBACK-GITHUB-TOKEN', re: /\bgh[pousr]_[A-Za-z0-9]{36,255}\b/g },
  { id: 'FALLBACK-SLACK-TOKEN', re: /\bxox[baprs]-[0-9A-Za-z-]{10,}\b/g },
  { id: 'FALLBACK-PRIVATE-KEY', re: /-----BEGIN (?:RSA |EC |DSA |OPENSSH |PGP )?PRIVATE KEY(?: BLOCK)?-----/g },
  {
    // 通用赋值型：变量名含 key/secret/token/password 且值 ≥20 位、同时含字母与数字；
    // 排除占位形态（全同字符、your*/example*/changeme 等前缀、纯数字、纯符号重复）。
    id: 'FALLBACK-GENERIC-SECRET-ASSIGNMENT',
    re: /\b(?:api[_-]?key|apikey|access[_-]?key|secret|access[_-]?token|auth[_-]?token|client[_-]?secret|private[_-]?token|password|passwd)\b["']?\s*[:=]\s*["']?([A-Za-z0-9+/_\-=]{20,})["']?/gi,
    value: (m) => m[1],
    plausible: (v) => /[A-Za-z]/.test(v) && /[0-9]/.test(v) && !isPlaceholder(v),
  },
];

const BLOCKING_RULES = new Set([
  'FALLBACK-AWS-KEY',
  'FALLBACK-GITHUB-TOKEN',
  'FALLBACK-SLACK-TOKEN',
  'FALLBACK-PRIVATE-KEY',
]);

function isPlaceholder(v) {
  if (/^(.)\1{19,}$/.test(v) || /^\d+$/.test(v)) return true;
  if (/^(?:your|my|example|sample|dummy|fake|placeholder|changeme|change-me|redacted|removed|todo|tbd|fixme|insert|replace)/i.test(v)) return true;
  return false;
}

function gitFiles(root, args) {
  return splitNullUtf8(execTrustedGit(root, args, { encoding: null }));
}

// 禁用改名折叠，让旧路径按删除处理。初次提交尚无 HEAD，--cached 直接列出整个索引。
function stagedFiles(root) {
  const fields = gitFiles(root, ['diff', '--cached', '--raw', '--no-abbrev', '--no-renames', '-z', '--']);
  const staged = new Map();
  for (let i = 0; i < fields.length; i += 2) {
    const [, mode, , hash, status] = fields[i].split(' ');
    const file = fields[i + 1];
    if (!file || !['A', 'M', 'D', 'T'].includes(status)) throw Error('暂存区冲突或清单不完整');
    if (!SKIP_PATH.test(file)) staged.set(file, ['000000', '160000'].includes(mode) ? null : hash);
  }
  return staged;
}

function diskFiles(root) {
  const files = gitFiles(root, ['ls-files', '-co', '-z', '--exclude-standard']);
  return new Set(files.filter(file => !SKIP_PATH.test(file)));
}

function readDisk(root, file) {
  const abs = path.join(root, file);
  try {
    const stat = lstatSync(abs);
    if (!stat.isFile() || stat.size > MAX_FILE_BYTES) return null;
    return readFileSync(abs);
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw error;
  }
}

// 沿用提交快照的 cat-file 批读协议。先查大小，避免把超限文件和整个仓库一次装进内存。
function readBlobs(root, files) {
  const items = [...files].filter(([, hash]) => hash);
  const bodies = new Map();
  if (!items.length) return bodies;
  const input = items.map(([, hash]) => hash).join('\n') + '\n';
  const sizes = execTrustedGit(root, ['cat-file', '--batch-check'], { input }).split('\n');
  const small = items.filter(([, hash], i) => {
    const [oid, type, size] = sizes[i].split(' ');
    if (oid !== hash || type !== 'blob' || !/^\d+$/.test(size)) throw Error('Git 对象信息不完整');
    return Number(size) <= MAX_FILE_BYTES;
  });
  for (let i = 0; i < small.length; i += 30) {
    const batch = small.slice(i, i + 30);
    const data = execTrustedGit(root, ['cat-file', '--batch'], {
      encoding: null, input: batch.map(([, hash]) => hash).join('\n') + '\n',
    });
    let cursor = 0;
    for (const [file, hash] of batch) {
      const newline = data.indexOf(10, cursor);
      const [id, type, size] = data.toString('ascii', cursor, newline).split(' ');
      cursor = newline + 1 + Number(size);
      if (newline < 0 || id !== hash || type !== 'blob' || data[cursor] !== 10) throw Error('Git 对象读取不完整');
      bodies.set(file, data.subarray(newline + 1, cursor));
      cursor++;
    }
  }
  return bodies;
}

function fallbackScanFiles(files, read) {
  const findings = [];
  for (const file of files) {
    const body = read(file);
    if (!body || body.subarray(0, 8192).includes(0)) continue;
    const lines = body.toString('utf8').split('\n');
    for (let i = 0; i < lines.length; i += 1) {
      const lineValues = new Set(); // 同一位置的多条规则只报最具体的一条
      for (const rule of FALLBACK_RULES) {
        rule.re.lastIndex = 0;
        let m;
        while ((m = rule.re.exec(lines[i])) !== null) {
          const value = rule.value ? rule.value(m) : m[0];
          if (rule.plausible && !rule.plausible(value)) continue;
          const position = m.index + m[0].indexOf(value);
          if (lineValues.has(position)) continue;
          lineValues.add(position);
          findings.push({ rule: rule.id, file, line: i + 1, secret: value });
        }
      }
    }
  }
  return findings;
}

function gitleaksAvailable() {
  const r = spawnSync('gitleaks', ['version'], { encoding: 'utf8' });
  if (r.error?.code === 'ENOENT') return false;
  if (r.error || r.status !== 0) throw Error('gitleaks 版本检查失败');
  return true;
}

function gitleaksScan(root, staged) {
  const work = mkdtempSync(path.join(tmpdir(), 'secret-scan-'));
  const report = path.join(work, 'report.json');
  try {
    const args = staged ? ['git', '--pre-commit', '--staged'] : ['directory', root];
    args.push('--exit-code', '0', '--config', path.join(root, 'tools/guardrails/gitleaks.toml'),
      '--report-format', 'json', '--report-path', report);
    const r = spawnSync('gitleaks', args, { cwd: root, encoding: 'utf8' });
    if (r.error || r.status !== 0) throw Error();
    const raw = JSON.parse(readFileSync(report, 'utf8'));
    return raw.map(f => {
      const secret = f.Secret || f.Match;
      if (!f.RuleID || !f.File || !secret) throw Error();
      const file = path.isAbsolute(f.File) ? path.relative(root, f.File) : f.File;
      return { rule: f.RuleID, file: file.replaceAll('\\', '/'), line: f.StartLine || 0, secret };
    });
  } catch {
    throw Error('gitleaks 扫描失败或报告无效');
  } finally {
    rmSync(work, { recursive: true, force: true });
  }
}

function fingerprint(f) {
  return `${f.rule}|${f.file}|${createHash('sha256').update(f.secret).digest('hex').slice(0, 16)}`;
}

export function parseBaseline(text) {
  try {
    const data = JSON.parse(text);
    if (data.version === 1 && data.entries && typeof data.entries === 'object' && !Array.isArray(data.entries)) {
      const valid = Object.entries(data.entries).every(([key, entry]) =>
        typeof entry?.rule === 'string' && typeof entry.file === 'string'
        && key.startsWith(entry.rule + '|' + entry.file + '|') && /\|[a-f0-9]{16}$/.test(key));
      if (valid) return data;
    }
  } catch { /* 错误中可能有原文，统一脱敏 */ }
  throw Error('基线格式错误，请复核后重试');
}

function history(root, findings) {
  const files = new Set(findings.map(f => f.file));
  if (!files.size) return { entries: {}, bodies: new Map() };
  const result = spawnTrustedGit(root, ['rev-parse', '--verify', '--quiet', 'HEAD']);
  if (result.status === 1) return { entries: {}, bodies: new Map() };
  if (result.status !== 0) throw Error('无法核对历史版本');
  const hashes = new Map();
  let entries = {};
  for (const row of gitFiles(root, ['ls-tree', '-rz', result.stdout.trim()])) {
    const tab = row.indexOf('\t');
    const [, type, hash] = row.slice(0, tab).split(' ');
    const file = row.slice(tab + 1);
    if (type !== 'blob') continue;
    if (file === BASELINE) entries = parseBaseline(execTrustedGit(root, ['cat-file', 'blob', hash])).entries;
    if (files.has(file)) hashes.set(file, hash);
  }
  return { entries, bodies: readBlobs(root, hashes) };
}

function counts(findings) {
  const result = new Map();
  for (const finding of findings) {
    const key = fingerprint(finding);
    result.set(key, (result.get(key) || 0) + 1);
  }
  return result;
}

function scan() {
  const root = path.resolve(process.argv[2] ?? '.');
  const staged = process.argv.includes('--staged');
  if (execTrustedGit(root, ['rev-parse', '--show-prefix']).trim()) throw Error('请指定 Git 工作树根目录');
  const baselinePath = path.join(root, BASELINE);
  const baseline = existsSync(baselinePath)
    ? parseBaseline(readFileSync(baselinePath, 'utf8')) : { version: 1, entries: {} };
  const pending = stagedFiles(root);
  const disk = staged ? new Set() : diskFiles(root);
  const external = gitleaksAvailable();
  const blobs = external ? null : readBlobs(root, pending);
  const indexHits = external ? gitleaksScan(root, true) : fallbackScanFiles(pending.keys(), file => blobs.get(file));
  const findings = [...indexHits];
  if (!staged) {
    const workHits = external ? gitleaksScan(root, false) : fallbackScanFiles(disk, file => readDisk(root, file));
    // 同一项在两版都出现时只计一次，单版内多次出现仍按实际次数核对。
    const indexed = counts(indexHits);
    for (const f of workHits) {
      const key = fingerprint(f);
      const left = indexed.get(key) || 0;
      if (left) indexed.set(key, left - 1);
      else findings.push(f);
    }
  }
  const prior = history(root, findings);
  const old = external ? new Map() : counts(fallbackScanFiles(prior.bodies.keys(), file => prior.bodies.get(file)));
  let blockers = 0;
  let warned = 0;
  let added = 0;
  for (const f of findings) {
    const key = fingerprint(f);
    const known = baseline.entries[key];
    // gitleaks 暂存报告只含增量；全仓报告才允许抵扣已登记的历史出现次数。
    if (external && !old.has(key)) {
      const body = prior.bodies.get(f.file)?.toString('utf8') ?? '';
      old.set(key, body.split(f.secret).length - 1);
    }
    const historical = old.get(key) > 0 && !(external && indexHits.includes(f));
    if (historical) old.set(key, old.get(key) - 1);
    if (external || BLOCKING_RULES.has(f.rule)) {
      if (known && prior.entries[key] && historical) continue;
      blockers++;
      console.log('ERROR [' + f.rule + '] ' + f.file + ':' + f.line + ' 高置信命中，请修复或单独复核历史记录。');
    } else if (!known) {
      warned++;
      console.log('WARNING [' + f.rule + '] ' + f.file + ':' + f.line + ' 疑似凭据，请复核。');
      if (staged || historical) {
        added++;
        baseline.entries[key] = { rule: f.rule, file: f.file, line: f.line, absorbedAt: new Date().toISOString() };
      }
    }
  }

  const seen = counts(findings);
  let dropped = 0;
  for (const [key, entry] of Object.entries(baseline.entries)) {
    // 外部引擎的暂存报告只有增量，无法证明未报告的历史项已经消失。
    const deleted = pending.get(entry.file) === null;
    const covered = (!external && pending.has(entry.file)) || disk.has(entry.file);
    const sameEngine = external !== entry.rule.startsWith('FALLBACK-');
    if (!seen.has(key) && (deleted || (covered && sameEngine))) {
      delete baseline.entries[key];
      dropped++;
    }
  }
  if (!blockers && (added || dropped || !existsSync(baselinePath))) {
    mkdirSync(path.dirname(baselinePath), { recursive: true });
    writeFileSync(baselinePath, JSON.stringify(baseline, null, 2) + '\n');
  }
  console.log('[secret-scan] ' + (staged ? '暂存区' : '全仓') + '扫描（引擎：' + (external ? 'gitleaks' : 'fallback')
    + '），新增疑似 ' + warned + '，阻断 ' + blockers + '，修复剔除 ' + dropped + '，基线存量 '
    + Object.keys(baseline.entries).length + '。');
  process.exitCode = blockers ? 1 : 0;
}

try {
  if (process.argv[1] && realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)) scan();
} catch (error) {
  console.log('[secret-scan] 扫描器异常，检查未通过。' + (error.result ? 'Git 读取失败' : error.message));
  process.exitCode = 1;
}
