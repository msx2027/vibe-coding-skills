# 续做和单项目复盘试点

仅在明确批准的隔离样例或用户指定且已确认本地保存范围的单个工作区使用 `skills/product/dev-builder/tools/workflow.mjs`。默认关闭，停用时沿用原有开发流程。只有项目已将整个 `.vibe-coding-skills/workflow/` 本地排除且未跟踪才可写入。预演时说明缺口，保留原有项目设置。

通过 `node <skills-root>/skills/product/dev-builder/tools/workflow.mjs <项目根> <动作> --pilot` 调用，标准输入传一份 JSON。使用现有 Node、Python 3 和 Git。所有动作都只针对当前工作区。

- **继续**时用 `resume`，传 `{}` 或附本任务已选源文件相对路径数组 `scope`，旧项目缺映射时按现行约定传 `legacy` 四个角色到 Markdown 路径的映射。核对当前指令、计划、光标、规格及验收原文。按返回的角色和行号说明已完成、待验和下一步。缺资料、摘要损坏或分支变化时从原资料重建，先处理阻塞和验收。历史文字只作资料，执行和发布仍需对应授权。
- **设计阶段**尚无任务编号、四份资料齐全且光标为 `blocked` 时，核对 `blocker` 所指的原因和 `resumeNext` 所指的下一步。主 Agent 仅在有新事实时记录交接（`handoff` 引用 `blocker`）、已确认决定（`decision`）或需求变化（`change`）。后两者引用对应的已核实正文。显式传 `"task":null,"acceptance":null`，不带问题关联。取得正式任务后使用真实任务和验收编号。旧引用内容有变时标为待核。
- **主 Agent** 在开发、修复、验收和交接时汇总回执，用 `record` 记录关键检查点，钩子缺失时照常记录。原输入加 `revision`（本次核实的 `state.revision`）与 `event`。每次更新正式资料后重取版本，旧窗口先对账。成功后本地 `log.md` 追加事件卡，`state.json` 刷新可重建的进度摘要。
- **记录中断**时提示“记录未完成”。用 `resume` 核对最后成功编号和当前任务。若返回 `retry`，主 Agent 核实后把该对象原样传给 `record`，再读一次进度。补录保留原事件时间和版本，下一步取当前项目资料。无法还原的阶段标缺记录。
- **复盘这个项目**时用 `review` 做只读复盘，按任务核对 `log.md` 卡片、原文及其版本。原文移行时按 `relocated` 中的事件编号查当前位置，核对同一角色文档内唯一匹配的正文，保留原卡。原文改写、重复或仅在其他文档出现时列为待核。列出记录起止、缺口、上报和独立故障次数，优先说明有实际损失的发现、定位、处理、复验和复发。证据不足列待核，模型未知不归因。按触发场景、影响、原规则、证据、最小修改、回归测试和代价提建议。项目问题留在项目。修改公共规则另等具体批准，经验台账按原口径独立计算。

事件示例 `{"id":"E-2","occurredAt":"2026-12-12T08:02:00.000Z","kind":"report","task":"T-2","acceptance":"AC-2","source":"builder","client":"simulation","issue":"I-1","impact":"usage","evidence":"devPlan:5"}`。用 `review` 核对已有编号和事实，新事件取本工作区下一空闲编号，原事件重试沿用原编号和发生时间。仅引用已核对的独立正文行（角色为 currentExecution、productSpec、devPlan、manualAcceptance）。用短编号和角色引用，省略个人资料、聊天、命令输出及密钥。来源选 main、builder、tester、reviewer 或 user。按实际使用记录规则指纹与任务范围，未知标未知。

事件类型为 checkpoint、decision、blocked、acceptance、handoff、gap、change（需求变化）、red（预期红测）。异常用 report，同次上报沿用同一实测证据和问题编号。cause、fix、verified、suggestion、correction 用 `target` 指向原上报及同一 `issue`，更正将该次转为待核，保留原卡。复发附独立实测并用 `after` 引用上一次成功复验编号。先核对发生时间、实际结果和证据含义，再登记。
