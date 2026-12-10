# archive — 历史留档

> 本目录为历史留档区（2026-09-12 起）：使命已完结的文档迁入冻结，正文一字不改、不再承接新内容；以本门面为唯一导航。

| 卷 | 原位置 | 归档原因 | 日期 |
| --- | --- | --- | --- |
| [HANDOFF](archive/HANDOFF.md) | `docs/HANDOFF.md` | 交接叙事已由 `HANDOFF-NEXT.md` 承接，旧卷冻结留证 | 2026-09-12 |
| [MIGRATION-PLAN](archive/MIGRATION-PLAN.md) | `docs/MIGRATION-PLAN.md` | 三源项目迁移计划已执行完毕（2026-09-11 完成快照与全量校验），计划卷冻结留证 | 2026-09-12 |
| [20261210-simplification-plan](archive/20261210-simplification-plan.md) | `docs/20261210-simplification-plan.md` | 该批减法方案已执行完毕（2026-12-10 落地并验证 32/32），方案卷冻结留证 | 2026-12-10 |
| [20261210-external-audit-claim-ledger](archive/20261210-external-audit-claim-ledger.md) | `docs/20261210-external-audit-claim-ledger.md` | 外部指控逐条核实账本，结论已并入变更单，账本冻结留证 | 2026-12-10 |
| [20261210-ai-governance-benchmark-and-audit](archive/20261210-ai-governance-benchmark-and-audit.md) | `docs/20261210-ai-governance-benchmark-and-audit.md` | 同类治理方案横评，结论已并入变更单，报告冻结留证 | 2026-12-10 |

## 怎么让一份文档进入归档候选

回收的触发信号只有一个：文档自己 frontmatter 里的 `status` 字段。

```yaml
---
status: completed        # 三选一：completed | resolved | deprecated
closed: 2026-12-10       # 可选：完结日期，会显示在候选提示里
---
```

写了它之后，`scripts/verify.ps1` 的「文档治理与归档候选」步会在每次收工验证时报出「待归档 N 份」并给出命令；确认使命确已完结，再执行：

```text
node scripts/check-doc-governance.mjs --archive <docs/路径.md> --reason <原因>
```

**机器只负责提名。**「这份文档的使命是否已经结束」按归位规范第八节（2026-09-17）由人确认，检查器不替你判断；`--archive` 在目标文件有未提交改动时会拒绝执行（防止归档掉在途工作）。
