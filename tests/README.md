# Tests

验证分为结构合同、来源/许可证、清单重建、runtime smoke、Hook fresh-session 和技能行为 smoke。缺失证据保持 `UNVERIFIED`。

`pwsh -NoProfile -File scripts/verify.ps1` 默认执行以下三组检查，可在仓库根目录单跑。

- `node tests/test-development-flow.mjs` 核对开发规则、示例及模板命令，包含 `node tests/test-workflow.mjs` 的隔离预约样例。后者用模拟回执复核待验停点、跨进程记录、中断重试、证据归并和只读复盘。
- `python -X utf8 -B tests/test-development-journeys.py` 用模拟输入调用实际判断器，验证预约授权和满额证明、接手资料和已知阻塞、改期待验与试稿变更、漏单核对与收退款授权层级。真实宿主如何提问、识别启动故障、跨会话选稿和执行操作仍须另行取证。
- `node tests/test-commit-snapshot.mjs` 在临时 Git 仓库演练只提交登记、遗漏生成物、提交脚本漏选或缺执行权限、临时索引及提交后读回。

复核已提交版本可运行 `node scripts/githooks/check-commit-snapshot.mjs --commit <提交号>`。用当前校验器读取该版本的 Git 原始内容，输出确切提交号与树摘要。

