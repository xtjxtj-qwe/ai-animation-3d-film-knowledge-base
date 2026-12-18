# TASK_REPORT — TASK-SCULTA-02-AGENT-EXEC-04-LOCAL-EXEC-01（阶段 A～D 交付）

## 结论

阶段 A～C 准备包已交付；用户在本机 PowerShell 手动执行 Sculta CLI **成功生成 GLB**（exit 0）；
阶段 D 已完成文件结构、几何、Blender 4.5.10 导入、Three.js 0.160 解析四项独立验收，全部 PASS。
**WebGL 实际渲染 = NOT_TESTED**（解析≠渲染，未启动浏览器）。

GLB：70520 字节，SHA256 `8b681a2dc840b502fa47b94170d381a83815c76b511286e4511cf07649262837`。
这是本任务链首次取得真实 GLB；Agent 全程未执行建模命令、未消耗 Token。

## 一、仓库与分支

| 项 | 值 |
|---|---|
| 基线 | `7ec7d8ea211815fd19b89ff1a253f4b3978f95ee`（EXEC-04-FIX-02 最终 HEAD，远程核对一致）|
| 新分支 | `tools/sculta-foundation-02-agent-exec-04-local-exec-01` |
| 新目录 | `tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01/` |
| 提交 | 见 Git 历史（本任务单一准备提交）|

## 二、阶段 A：基线与输入

- 远程/本地基线一致，工作区与暂存区干净。
- 源文件：EXEC-04 `evidence/agent/flange_model.sculta`，1037 字节，SHA256 `f3264343…3b9dd31edd3`，UTF-8 无 BOM。
- 副本 `input/flange_model.sculta` 与源文件 SHA256 一致、`cmp` 逐字节相同；未重新生成或改写。

## 三、阶段 B：Sculta 只读环境

- Windows NT 10.0.19045.0，AMD64。
- Sculta CLI 不在 PATH；隔离环境入口 `tools/ScultaFoundation01/.sculta-env/node_modules/sculta-3d/bin/sculta.mjs`，版本 0.4.7（node 入口与 cmd shim 双路径实测）。
- `--help`、`help eval`、`spec --gbnf`、`spec --topic scene` 已只读检查；GLB 导出命令格式由帮助 + 历史 `REF-SCULTA-FLANGE-01` 双重确认。
- 对副本做 `lint --unit mm --strict --json --critique`（无 `--out`）：0 findings，语法与 0.4.7 匹配，未导出任何模型。
- 未安装软件、未改 PATH、未读凭据、未请求安全中心放行。

## 四、阶段 C：准备包

| 文件 | 用途 |
|---|---|
| `README.md` | 目标、来源、边界、状态 |
| `ENVIRONMENT.md` | OS、CLI 路径/版本、帮助检查、限制 |
| `INPUT_INTEGRITY.md` | 源/副本 SHA256、字节数、一致性 |
| `EXECUTION_COMMAND.md` | 已核实命令、路径、预期输出、失败留证 |
| `run_sculta_local.ps1` | 纯 ASCII 封装；校验 SHA → 执行 eval → 落盘 stdout/stderr/退出码/元数据 |
| `scripts/gen_evidence_index.mjs` | 基于 `git ls-files` 生成索引与真实 SHA256 |
| `scripts/validate_local_exec_01.mjs` | 9 项只读验证 |
| `EVIDENCE_INDEX.md` / `VALIDATION_REPORT.md` / `TASK_REPORT.md` | 索引与报告 |
| `input/flange_model.sculta` | 逐字节一致性副本 |
| `.gitignore` | 排除动态/执行产物 |

## 五、用户手动执行步骤（摘要）

1. PowerShell 进入新任务目录。
2. 审查 `run_sculta_local.ps1`，确认命令与 `EXECUTION_COMMAND.md` 一致。
3. 运行 `powershell -ExecutionPolicy Bypass -File .\run_sculta_local.ps1`。
4. 若安全中心拦截：停止，不绕过。
5. 将 `output/flange_model.glb`、`run/stdout.txt`、`run/stderr.txt`、`run/exit_code.txt`、`run/run_meta.json` 保留在本目录，回传后进入阶段 D。

## 六、阶段 D：用户执行与验收结果

| 层 | 状态 | 证据 |
|---|---|---|
| 用户手动 Sculta eval | PASS（exit 0）| `run/stdout.txt`、`run/exit_code.txt`、`run/run_meta.json`（用户本机）|
| GLB 文件结构 | PASS | `evidence/geometry/glb_validation.json` 检查 1–4 |
| 几何指标 | PASS | 同上检查 5–13；`GEOMETRY_VALIDATION.md` |
| Blender 4.5.10 导入 | PASS | `evidence/blender/import_result.json`；`BLENDER_VALIDATION.md` |
| Three.js 0.160 解析 | PASS | `evidence/threejs/parse_result.json`；`THREEJS_VALIDATION.md` |
| WebGL 实际渲染 | NOT_TESTED | 未启动浏览器/canvas |
| 汇总 | `evidence/stage_d_summary.json` |

说明：`run/run_meta.json` 由用户回传的误命名文件 `System.Collections.Specialized.OrderedDictionary`（脚本 `Out-File` 管道 bug 产物）归位而来，内容为真实执行元数据（命令、时间、exit 0、input SHA256）；脚本 bug 已修复（`($meta | ConvertTo-Json) | Out-File`）。原始 GLB/日志保留在 `output/`、`run/`，由 `.gitignore` 排除不提交，避免产生第二个 GLB 副本。

## 七、状态口径

- 阶段 A～C：`PASS`（9/9 只读检查）。
- 阶段 D：文件结构/几何/Blender/Three.js `PASS`；**WebGL 渲染 NOT_TESTED**。
- 中心孔/螺栓孔直径、PCD、60° 间距为**间接证据**（`.sculta` 参数 + section loops=8 + genus=7），stdout 无独立数值字段，未编造。
- 本任务链首次取得真实 GLB，但**不等于 WebGL 渲染通过**。

## 八、禁止事项复核

未重跑 Agent、未消耗新 Token、未重新生成 `.sculta`、未用其他引擎、未用历史 GLB、未修改 EXEC-01～04 原始证据、未改 ScultaFoundation01 / DoubaoWorkFoundation01-02 / Stage26～32 / main、未归档 TASK-SCULTA-02、未启动 Stage33 或 12/36 次实验。

---

## 九、FIX-01：原始执行证据补交（本提交）

目标：让独立审核能直接检查 GLB 二进制、执行日志与运行元数据。仅补交已有证据，未重新执行任何建模或验证流程。

### 9.1 补交的原始证据（`evidence/raw/`，逐字节复制，未改动内容）

| 文件 | 字节数 | SHA256 | 来源 |
|---|---:|---|---|
| `evidence/raw/sculta/flange_model.glb` | 70520 | `8b681a2d…49262837` | `output/flange_model.glb`（用户本机执行产物，二进制原件）|
| `evidence/raw/sculta/stdout.txt` | 2114 | `6eda23c5…c253452d` | `run/stdout.txt`（UTF-16LE 原始 stdout）|
| `evidence/raw/sculta/stderr.txt` | 0 | `e3b0c442…7852b855` | `run/stderr.txt`（空，合法）|
| `evidence/raw/sculta/exit_code.txt` | 2 | `9a271f2a…e3ab86aa` | `run/exit_code.txt`（内容 `0`）|
| `evidence/raw/sculta/run_meta.json` | 1056 | `ebe6bd01…791b5776` | `run/run_meta.json`（真实执行元数据）|
| `evidence/raw/blender/run.log` | 1035 | `c1fed1dc…412110fe` | `evidence/blender/run.log`（阶段 D 原始运行日志，存在）|
| `evidence/raw/threejs/run.log` | 616 | `1e278feb…749411fe` | `evidence/threejs/run.log`（阶段 D 原始运行日志，存在）|

`evidence/raw/` 下无 `UNAVAILABLE` 项；7 项原始证据全部真实存在，复制前后 `cmp` 逐字节一致。

### 9.2 校验与脚本修正

- 新增 `scripts/validate_raw_evidence.mjs`：存在性 / 字节数 / SHA256 / GLB 魔数 `glTF`+版本 2+头长度 / `run_meta.input_sha256` 与原始 `.sculta` 一致 / exit 0 / stdout+stderr 存在（stderr 可空）/ 缺失明确 `UNAVAILABLE`；输出 `evidence/raw/raw_evidence_validation.json`（确定性，无时间戳，纳入索引）。
- 修正 `scripts/import_blender.py`：GLB 缺失 exit 2、导入异常/未 FINISH exit 1 并保留 traceback、无网格 exit 3、成功 exit 0。**仅静态修正，未重跑 Blender，未覆盖历史日志。**
- 同步更新 `scripts/gen_evidence_index.mjs`（索引新增「证据类型 / 来源说明」列）与 `scripts/validate_local_exec_01.mjs` 第 5 项（允许 2 个已知 GLB 副本，仍锁定同一 SHA，防伪造）。

### 9.3 自动验收结果

`validate_raw_evidence.mjs`：exit 0，`overall=PASS`，8 项检查全 PASS，missing=[]，problems=[]，glb_header/input_hash/exit_code 全部一致。

### 9.4 状态口径（未改变）

Raw 证据通过仅表示原始执行产物真实、完整、可审核；不改变建模结论：Sculta 用户本机执行 exit 0、GLB 真实生成、几何/Blender/Three.js 阶段 D PASS、**WebGL 渲染 NOT_TESTED**。本任务链首次取得真实 GLB，但不等于 WebGL 渲染通过。

### 9.5 FIX-01 禁止事项复核

在原分支 `tools/sculta-foundation-02-agent-exec-04-local-exec-01` 上新增提交，未 squash / rebase / force push；未重跑 Agent、未调用其他模型、未消耗 Token、未再次执行 Sculta/Blender/Three.js、未修改 `.sculta` 输入、未改 EXEC-01～04 历史证据、未改 ScultaFoundation01 / DoubaoWorkFoundation01-02 / Stage26～32 / main、未归档 TASK-SCULTA-02、未启动 Stage33 或 12/36 次实验。
