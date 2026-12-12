# 发布候选总门的红/绿语义分离（2026-12-12）

起因：owner 看到 `control-plane-gate` 在 main 上又一个红 X，问「那怎么办呢」。本文件记录
定性、查证、裁决、红测与残余风险。

**一句话**：总门的**判定**一字未改（仍是 exit 2 / "Not a pass"），改的是 CI 的**信号**——
红只由真失败触发；那 7 条已裁决未验证条目被钉成一份精确名单，任何第 8 条出现即红。

---

## 一、问题定性：一个退出码被当成两种信号用

| | 语义 | 谁在读 |
|---|---|---|
| 总门退出码 | **判定**：0 = 全过；2 = 有 UNVERIFIED，即 "Not a pass"；1 = 真失败 | 发布候选流程 |
| CI 红/绿 | **变更检测**：这次推送有没有弄坏东西、有没有人要处理 | 人（扫一眼） |

本仓登记态下 7 条未验证绑定的是两个**在本仓库从未存在过**的 Git 对象，任何许可手段都取不回，
于是总门永远返回 2、main 永远红。照搬「非 0 即红」的后果是：**永久红等于没有红**——
第 8 条真失败出现时，它和今天的红长得一模一样，要丢的正是这个信号。

工作流头注自己写着「本工作流不做的事：不判定发布授权」。也就是说，它的红/绿本来就该是信号，
而不是判词。

## 二、查清的事实（都不是回忆，是读代码 + 读产物得到的）

1. **`exit 2` 有四个出口，不止基线那条**：`validate_release_candidate.py` 的 378（参数误用）、
   393（full 档缺结果包）、457（本次命中：聚合门跑完、0 失败、7 未验证）、498（live 缺口未闭）、
   536（无受信信任根）。因此判定器**不能把 exit 2 当成一个类**，必须能证明这个 2 来自哪条路径。
2. **本次 run 的 7 条同因**：`F:\skiils\_audit\cp-gate-c655c39\gate-output.txt`（run 48913334675
   的 artifact，zip sha256 `a938d94c584eed6b1e47f38a976dae7b915bbf5b6d09b7a79e3bff822ead66ad`）
   里所有 `UNVERIFIED` 成因行只涉及 `29695fe0…` 与 `fff62091…` 两个对象 id + `unavailable-declared`，
   没有第二种成因。contract-only 档下不存在「证据还没产出、但产得出」的条目。
3. **这条豁免不是白名单**：`governance_baseline.py:402 assertion_unavailable()` 要求
   「manifest 声明 `unavailable-declared`」**且**「对象确实取不到」；声明不可得而对象在 → `BaselineError`
   硬红。即豁免由总门**每次运行自己重新证明**，对象一旦出现自动回到被求值。
4. **真回归永远压得住这 7 条**：`validate_release_candidate.py:443` 先判 `failed`（返回 1），
   才轮到 `unverified`（返回 2）。

## 三、裁决内容

新增 `scripts/ci-release-candidate-verdict.mjs`：判定依据是**总门的输出文本**，退出码只作自洽交叉校验。

判绿需同时满足：

- 无 `ENTRY … FAIL` 行、无 `FAILED (` 聚合行、无 `FAIL: ` 行；
- 无 `SKIPPED (re-entrancy guard)`（**跳过不是通过**，此前无人检查这一点）；
- 出现总门那条聚合声明（`… entries were not evaluated (their bound baseline Git object never existed …)`）
  —— 它是「这个 2 来自基线不可得」的指纹；
- `ENTRY … UNVERIFIED` 行恰好 7 条，且去掉解释器前缀后的标签集合**精确等于**登记名单；
- 退出码自洽：给 0 却有未验证条目、或给 2 却一条未验证都没有 → 红。

名单写在判定器里（改名单必须走一次可见 diff），共 7 条：两个 `governance_baseline.py --verify`、
`governance_semantic_projection.py`、`compare_capability_baseline.py`、`bundle:codex`、
`bundle:claude-code`、`bundle:gemini-cli`。

`.github/workflows/control-plane-gate.yml` 相应改动：捕获退出码后判定交给新步骤；summary 里写明
「红只由真失败触发、总门判定语义未变、未验证条目不是通过」；`push.paths` 加上判定器自身。

## 四、红测（先证明它抓得住该红的情形）

`node scripts/ci-release-candidate-verdict.test.mjs` → **16 / 16 格与预期一致**，含：
多一条未验证、未验证条目改名、少一条、真失败条目、缺聚合声明、`FAILED` 聚合行、`FAIL:` 行、
有条目被跳过、退出码 1 / 3、退出码 0 却有未验证（不自洽）、退出码 2 却无未验证行（不自洽）、
输出文件缺失。

另用**真实 artifact**（run 48913334675 的 `gate-output.txt`，24522 字节）复核：
`--exit-code 2` → **判定绿、退出 0**。合成样本与真实输出同形，两侧都过。

### 一处自身失误（如实记下）

首版测试把 `-B` 传给了 node（那是 python 的旗标），16 格全部 `exit=9`、全报 FAIL。
这个失败是**测试脚手架自己的 bug**，不是判定器的。修法是去掉该参数。

## 五、顺带修掉一个真缺陷：退出码从来没被捕获过

旧脚本（GitHub 默认 shell 是 `bash -e`）：

```bash
set -o pipefail
python3 … | tee "$RUNNER_TEMP/gate-output.txt"
echo "exit_code=${PIPESTATUS[0]}" >> "$GITHUB_OUTPUT"
```

推断链：若 `-e` 没有终止脚本，最后一条命令（`echo`）成功 ⇒ 该步应 `exit 0` ⇒ job 不会红。
但实测该步的注解是 `Process completed with exit code 2` ⇒ 脚本确实在 `echo` 之前就被 `-e` 终止
⇒ **`steps.gate.outputs.exit_code` 一直是空的**，summary 里的「退出码：``」也是空的。

修法：脚本开头 `set +e`，再 `set -o pipefail` 捕获 `PIPESTATUS[0]`，显式 `exit 0`，判定交给下一步。
（本机无 bash，无法离线复现这条；依据是上述推断链与 runner 默认 shell 的既定语义。）

## 六、没有改的东西

- 总门的判定逻辑、退出码语义、输出文本：**一字未动**（`governance/sliver-core/**` 零改动，
  保真树 hash 登记不受影响）。
- 没有加白名单、没有 `continue-on-error`、没有跳过任何条目。
- `verify.ps1` 步数仍 35（未新增步骤，故文档锚点不变）。

## 七、验证

- `node scripts/ci-release-candidate-verdict.test.mjs` → **16 / 16 格，退出 0**。
- 真实 artifact 复核（`--exit-code 2`）→ **判定绿、退出 0**。
- `pwsh scripts/verify.ps1` → **`verify: 35/35 steps passed`、`all gates passed`、退出码 0**。
  首次跑出 34/35：本批新增 1 份证据文与 2 个脚本，触发「文档数字与实测一致」步，
  `docs/HANDOFF-NEXT.md` 的存量锚点 `evidence/` 102→103、`scripts/` 40→42 已同步。
- CI 上的实际结果（补记，2026-12-12 14:19 +08:00）：
  - `control-plane-gate` run 48938472564 → **success**（27m38s，六个步骤全通过）。
    这是该工作流自 2026-12-10 接线以来的**第一次绿**。
  - 同一次 run 的 artifact 实测 `32 verified / 0 failed / 7 unverified / 39 total`；
    逐条 `ENTRY` 与改动前那次（run 48913334675 / c655c39）**差异 0 条** —— 判定确实一字未动。
  - 判定步骤日志：`判定：绿 —— 0 条失败；7 条未验证精确等于已裁决名单`；同时留下一条
    **warning 注解**逐条列出那 7 条（可见，但不判红）。
  - 退出码捕获修复已实证：日志出现 `gate exit code: 2`。旧版此处为空 —— 脚本在 `bash -e`
    下于 `echo` 之前就被终止，这正是第五节推断链的现场确认。
  - `release-gate` run 48938472600 → **success**（1m39s）。

## 八、残余风险

- **绿灯首次出现本身就是一次语义变更**：它意味着「main 绿」不再等价于「总门全过」。
  判定器、workflow 头注与 summary 三处都写明了这一点，避免被误读成发布授权。
- 名单是**静态**的：若某条已裁决条目将来变成 PASS（对象重现或条目移除），集合不等 → 红，
  需要人重新裁决后改名单。这是刻意的摩擦。
- 判定器只读总门输出文本；若总门将来改变输出措辞（聚合声明那句），判定器会判红而非静默放行——
  失败方向是安全的那一侧。
