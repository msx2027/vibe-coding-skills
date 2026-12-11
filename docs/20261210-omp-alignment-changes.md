# 20261210-omp-alignment-changes — 与 OMP 对齐的减法批次（变更单）

**一句话**：把入口从「任何项目请求先读 178KB 编排协议」改成「先取事实 → 一句话判活 → 高风险才加载控制面」；退役 3 条白造技能、瘦身 4 条、清掉约 10 MB 死重；并让 OMP 真正加载到主入口（此前一个技能都加载不到）。

**本批次的可测判据（2026-12-10 当日口径）**：`scripts/verify.ps1` 默认档 **32/32 all gates passed**（本批开始前实测 21/32）。控制面 D0 加载体积 **66,839 B ≤ 67,000 B 预算**。OMP 技能面 **0 → 70 条**。

> **2026-12-10 后续更新（同日稍晚的接线修复批）**：默认档已增至 **35/35**（新增「密钥面全仓扫描」与「治理单测 4 套共 154 例」两步，并把本地提交关卡接上并加部署自证）。本行 32/32 保留为**本批当时的时点读数**，不是现状；D0 与 OMP 技能面两项未变。（2026-12-11：文档治理套件 +2 例大小写敏感回归，4 套合计 **156 例**。）

---

## 一、入口行为（根 `SKILL.md`）

启动动作由 4 步改为 6 步：

1. 取当前事实（规则入口、目录、相关代码与测试），**不预读本仓库任何协议或投影**。
2. 一句话回复用户：路径 / 验收方式 / 不碰的边界。常规任务到此即可作答或动手。
3. **只有高风险才加载控制面**（授权与权限、支付与计费、数据迁移或删除、发布与部署、Hook 与规则文件、不可逆影响）。未命中则不读 `governance/`、不跑路由投影、不做深度分档。
4. 编排层（路由投影 / `D0`–`D3` 深度分档 / Studio / Stage 契约）降为**可选层**；目标项目可在自己 `AGENTS.md` 里一句话关闭，`governance/sliver-core/references/**` 的专业资料不受影响。
5. 向目标项目安装门禁、Hook 等运行件**归宿主适配层**，缺失时**输出一行装配计划并请示**；不得静默改写目标项目 `git config`。
6. 编排层关闭时，即使因高风险加载了控制面，也只取风险与授权纪律。

入口体积 4,849 B → 5,902 B（+1,053 B），换取每个常规请求不再必读约 19.8 KB 控制面协议。

## 二、OMP 接入（`~/.omp/agent/config.yml`）

| 项 | 处置 | 依据 |
|---|---|---|
| `includeSkills: [vibe-coding-skills-omp]` | **删** | 硬白名单（非空＝只留匹配名，空＝全要，`src/extensibility/skills.ts:417-419,666`），点名一个全盘不存在的名字 → **技能面清空** |
| `customDirectories: F:/skiils/_adapters/omp/skills` | **删** | 该目录实测 0 文件 |
| `ignoredSkills: [vibe-coding-skills]` | **删** | 入口启动动作改瘦后放开 |

实测：技能面 **0 → 70 条**（含主入口 `vibe-coding-skills`；嵌套的 `sliver-vibe-coding` 因宿主只认单层目录而不可见，入口唯一性在 OMP 下天然成立）。

## 三、退役 3 条（走 `scripts/retire-capability.ps1`，非手改登记册）

`skills/engineering/{handoff,research,setup-pre-commit}` —— 物理目录已删，原因与证据写入 `reasonsById`。

- `handoff`：宿主原生已内置交接与回滚（memory / context_notes / checkpoint / rewind / `--restore`），本技能只剩重复编排。
- `research`：真方法仅剩「用一手来源、每条 claim 标注 source」一句，随退役原因留痕，不另设新技能。
- `setup-pre-commit`：husky/lint-staged/prettier 固定配方，零判断标准，且与本仓既有提交护栏职责重叠。

引用同步清理 4 处：`governance/sliver-core/references/engineering-execution.md`（3 行）、`adapters/omp/SKILL.md`（2 行）、`adapters/omp/execution.md`（1 行）。

## 四、瘦身 4 条

| 技能 | 改动 | 行数 |
|---|---|---|
| `engineering/code-review` | 删并行 sub-agent 编排与两段 prompt 模板（宿主 `task` 已内置），保留 smell baseline 与双轴理由 | 87 → 71 |
| `engineering/codebase-design` | 「≥3 个差异化约束 + 按 depth/locality/seam 比较」取代整节配方；`DESIGN-IT-TWICE.md` 同批压 | 44 → 5 |
| `engineering/grilling` | 「派 sub-agent 去查」→「自己能查的事实绝不问用户」 | 22 → 22 |
| `engineering/resolving-merge-conflicts` | 删「跑 typecheck/tests」（宿主已强制改后自验） | 14 → 12 |

四条此前与源项目快照逐字节一致、从未登记；编辑后首次偏离，按先例新建登记 `vibe-engineering-orchestration-slim`。

## 五、删掉的死重

- 退役投影整包：456 文件 / **9.85 MB**（先留 7 个活树没有或更优的文件，逐个 SHA256 核对后删其余）
- `_adapters/omp/skills`（空）、`_adapters/shared/entry/`（2 重复链接 + 1 空壳）、`retained-preexisting-cache`（1 缓存件）
- 仓库内非 OMP 宿主接线：`.claude/`、`.zcode/`、`.qoder/`、`.rivet` 的宿主数据库（保留 `.rivet/skills/` 两条真技能）
- `skills/event/experience-elevator/tools/` 3 个测试件 → `tests/`（相对引用与路径推导同批修正，**136 个测试全过**）

## 六、门禁与登记

1. **控制面加载体积预算**：本批曾在控制面加字，触发 `FAIL: D0 68460 > 67000`、`bounded D1 75670 > 75000`。按「不得上调预算、零净增」法条**整段撤回**，规则改收唯一 owner（入口）。撤回后 `UI_D0=66839 / bounded_D1_UI=74049` 转绿。**该预算当前余量仅 161 B（0.24%）**。
2. **补登一笔历史欠账**：`7951af2` 曾改动 `sources/vibe-coding-skills/` 下 36 个文件（删 7、改 25）并留债。经三重凭据确认为有意的一批后，按 annotations 通道补登快照树摘要（553→546 文件）并同步 `provenance/SKILL-INVENTORY.json` 唯一一行过期记录。catalog 恢复生成（82 records）。
3. **退役引用扫描判据收窄**（owner 2026-12-10 拍板）：原判据 `'/'+id+'\b'` 只卡后边界，退役数 23→26 后显影 5 处假阳性（字体分类名 `Academic/Research`、英文散文 `final/handoff`、`degradation/handoff`、`plan/handoff owner`）。改为 `(?<![A-Za-z0-9_/])/'+id+'\b'`——**不是放宽，是把命令形态与路径死引用还给各自 owner**（后者归 `check-skill-references.mjs` 的 R4，实测残留 0）。
4. 锚点同批更新 23 处：runtime 52→49、bundle 453→447、退役 23→26、安装/部署态 455→449、快照 553→546、tests 11→14 等。

## 七、未做 / 待决（如实留报）

1. ~~**全开档剩 1 盏红**：宿主证据门（`-IncludeHostEvidence`）所依据的 `provenance/HOST-DISCOVERY-EVIDENCE.json` 采于 2026-09-29、已超 7 天。~~ **2026-12-10 已闭合**：该文件已由 `scripts/collect-host-skill-evidence.ps1` 重采，实测 `capturedAt = 2026-12-10T07:01:28Z`、新鲜度 **0.51 天**（阈值 7 天），且重采口径已覆盖 OMP 宿主；原「证据以哪个宿主为准」的口径问题随之落地。
2. **`adapters/omp/**` 已冗余**（主入口在 OMP 实测可用，不再需要第二条投影线）。**2026-12-10 更新**：本条原先记的「未提交在途」**已不成立**——`git ls-files` 实测三者**均已入库**：`adapters/omp/**` 3 个文件、`scripts/build-omp-runtime-projection.ps1`、`tests/test-omp-runtime-projection.mjs` 各 1 个。接线审计另实测**它的产物无人消费**：其声明的安装根 `F:\skiils\_adapters\omp\skills\` **不存在**（2026-11-24 已退役），而 `verify.ps1` 每次仍跑这个 builder、单测也仍盯着它。故本条由「未动」升级为**明确的退役候选**，按审计的退役批统一处理（删除不可逆，仍不擅动）。
3. `provenance/VIBE-IMPORT.json` 仍是导入期记录（7 个路径已不存在、25 个哈希已变），当前无门禁消费，按历史件保留并在 `PROVENANCE-INTEGRITY.json` annotation 中记明残余。
4. `docs/20261210-{simplification-plan,external-audit-claim-ledger,ai-governance-benchmark-and-audit}.md`（合计约 148 KB）已移入 `docs/archive/`，作为本批次的输入与过程记录。
