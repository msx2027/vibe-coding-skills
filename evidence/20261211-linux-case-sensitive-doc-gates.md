# 证据：Linux 大小写敏感把两个文档治理门判红（2026-12-11）

本文记录一次**首次真跑即红**的发现：仓库存量检查器把「比较键」当「文件系统路径」用，
在 Windows 上永远为真、在 ubuntu runner 上把每个门面链接都判成悬空。
它不是新引入的缺陷——是**接线之前没人按过开关**（同一台机器上 35/35 全绿）。

## 症状（CI 实测）

- 触发：2026-12-11 推送 `9a94e15` 到 `main`，`release-gate` 运行 [48684711852](https://github.com/msx2027/vibe-coding-skills/actions/runs/48684711852)。
- 结果：`static release gates` 失败，`verify: 33/35 steps passed`，两个失败步同源：
  - `治理单测（文档治理 + 经验治理 4 套）` — `tests/test-check-doc-governance.mjs` 18 例中 5 例红。
  - `文档治理与归档候选` — 真实仓库报 4 项 error：
    `docs/archive.md：E5 门面链接悬空：archive/HANDOFF.md` 及其反向「实体卷未登记」。
- 特征：报错文件名**全带 ASCII 大写**（`HANDOFF.md`、`MIGRATION-PLAN.md`），而中文名案例也红；
  本机（Windows 11）同一提交、同一脚本 **35/35 全绿**。

## 根因

`scripts/doc-gov-shared.mjs` 的 `resolveTarget()` 返回 `normKey(resolve(...))`：

```js
export const normKey = (p) => toPosix(p).toLowerCase();   // 比较键（小写折叠）
```

`normKey` 的用途是**相等比较**（集合成员、前缀归属），它把整条路径小写折叠。
但 `check-doc-governance.mjs` 的 E5 把它的返回值直接喂给 `existsSync` / `statSync`：

```js
const resolved = resolveTarget(mdAbsPath, target);   // 实际拿到的是小写路径
if (!existsSync(resolved) || !statSync(resolved).isFile()) { … 判悬空 … }
```

- Windows NTFS 大小写不敏感：`handoff.md` 照样命中 `HANDOFF.md` → 本机永远绿。
- Linux ext4 大小写敏感：折成小写后文件真的不存在 → 每个链接都「悬空」。

同一根因还解释了夹具用例为何全红：`beforeEach` 用 `mkdtempSync(join(tmpdir(), 'doc-gov-'))`，
随机后缀含大写字母的概率 ≈ 97%（36/62 的字符集），整个临时根路径被折成小写后连
`docs/需求文档/001-产品概述.md` 都找不到——所以**中文名用例也红**，与文件名无关。

## 复现（不依赖 CI，本地可跑）

```bash
docker run --rm -v "$PWD:/repo:ro" -w /repo node:24-alpine \
  sh -c "apk add --no-cache git >/dev/null 2>&1; node --test tests/test-check-doc-governance.mjs"
```

改前实测：`tests 18 / pass 13 / fail 5`（与 CI 报错逐字一致）。
真实仓库检查 `node scripts/check-doc-governance.mjs --root .` 同样报 `4 项 error`。

## 修法（两种语义分开，不合并返回值）

| 文件 | 改动 |
|---|---|
| `scripts/doc-gov-shared.mjs` | `resolveTarget()` 改为返回**真实大小写**的绝对路径（`resolve(dirname(...), decodeURIComponent(target))`），不再套 `normKey`；并在 `normKey` 上方写死约束「只作比较键，绝不作为文件系统路径」 |
| `scripts/check-doc-governance.mjs` | E5 的归属判定改为两侧都走 `normKey` 比较（`resolvedKey` vs `dirKey`），`registered` 里存的仍是折叠键——**比较用键、取文件用真实路径** |
| `tests/test-check-doc-governance.mjs` | 新增 2 例：⑲ 夹具含大写文件名/目录（Linux 上稳定咬住本回归）；⑳ `resolveTarget` 必须保留真实大小写（Windows 上也会红，故不依赖 Linux CI 才能发现） |

`doc-gov-archive.mjs:63` 的同类写法**未改**：它那次 `normKey(resolve(...))` 只用于与
`oldKey` 做相等比较，从未进过 `existsSync`——两种语义在那里没有被混用。

## 实测读数

| 对象 | 改前（Linux） | 改后（Linux） | 改后（Windows） |
|---|---|---|---|
| `tests/test-check-doc-governance.mjs` | 18 例：13 过 / 5 红 | **20 例：20 过 / 0 红** | 20 例：20 过 / 0 红 |
| `scripts/check-doc-governance.mjs --root .` | 4 项 error | **0 error / 0 warn / 0 候选** | 0 error / 0 warn / 0 候选 |
| `scripts/verify.ps1` | Windows 35/35（假绿） | — | **35/35，all gates passed** |

顺带一条：本批新增本文后，第二道门「文档数字与实测一致」**立刻红了一次**
（`docs/HANDOFF-NEXT.md` 登记 `evidence/` 94、实测 95）。这不是事故，是锚点集按设计工作——
自增的文件数被人写死过，就得跟着改，否则「自称实测的数字」又变成靠人记。改登记后复跑即绿。

## 负向对照（证明新用例真的会咬）

把 `resolveTarget` 改回 `normKey(...)` 后重跑新用例（容器内独立副本，不动仓库）：

| 环境 | ⑲ 大小写集成用例 | ⑳ `resolveTarget` 单测 |
|---|---|---|
| Linux（node:24-alpine） | ✖ 红 | ✖ 红 |
| Windows | ✔ 绿（大小写不敏感，本就看不见） | ✖ 红 |

即：⑲ 是 Linux 侧的现场守卫，⑳ 是本机侧也能咬住的跨平台棘轮——两者互补，缺一就会在对应平台漏掉回归。

## 这证明了什么、没证明什么

- 证明：这两个门在 ubuntu 上**从红转绿**，且回归会被新用例挡住（负向对照实测）。
- 证明：本机 35/35 的绿**曾经不代表 Linux 的绿**——同一条单入口在两平台语义不同。
- 未证明：`release-gate` 的后续步骤（`build-release-package.ps1` 静态候选包装配）在 ubuntu 上能过；
  该步在本次失败中被 verify 的失败挡住了，**尚未得到一次真实执行**。
- 未证明：仓内其他检查器没有同类「键/路径混用」；本次只逐处看了 `docs` 治理链的三个脚本。
