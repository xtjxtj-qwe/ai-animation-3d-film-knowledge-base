# VALIDATION_REPORT — 阶段 A～C 只读验收（EXEC-04-LOCAL-EXEC-01）

## 验证口径

脚本：`scripts/validate_local_exec_01.mjs`（9 项，只读）。
状态：PASS / FAIL / NOT_TESTED；未执行的项目不标 PASS。
默认严格最终 HEAD 模式；提交前可用 `--pre-commit`（仅豁免未提交差异）。

## 提交前验证结果

| 项 | 值 |
|---|---|
| 分支 | `tools/sculta-foundation-02-agent-exec-04-local-exec-01` |
| 基线 | `7ec7d8ea211815fd19b89ff1a253f4b3978f95ee`（祖先校验通过）|
| 命令 | `node scripts/validate_local_exec_01.mjs --pre-commit` |
| 退出码 | 0 |
| PASS / FAIL | **9 / 0** |
| 索引 | 8 项（提交前集合），四集合 0 问题 |
| 保护目录 | 提交差异 + 工作区 + 暂存区 0 命中目录外 |

## 状态明细（9 项）

| ID | 检查项 | 状态 | 依据 |
|---|---|---|---|
| 1 | 基线与分支正确 | PASS | 分支为 local-exec-01，基线为 HEAD 祖先，非 main |
| 2 | 输入副本与源文件 SHA256 一致 | PASS | 两侧均 `f3264343…3b9dd31edd3` |
| 3 | Sculta CLI 0.4.7 存在且版本匹配 | PASS | `sculta.mjs` 存在，package.version=0.4.7 |
| 4 | 执行脚本安全可读 | PASS | 纯 ASCII；无安装/下载/凭据/其他引擎调用；含已核实命令 |
| 5 | 阶段 A～C 未生成 GLB | PASS | 目录内无 `.glb`；Agent 未执行建模 |
| 6 | 索引四集合双向完整 | PASS | 索引/本地/Git索引/HEAD 一致 |
| 7 | 保护目录无修改 | PASS | 变更全部位于本任务目录 |
| 8 | 无敏感凭据 | PASS | 已跟踪文件无凭据模式 |
| 9 | 阶段 D 未提前开展 | PASS | 无几何/Blender/Three.js/执行产物 |

## 重要说明

- 阶段 A～C 仅做基线与输入检查、Sculta 只读环境检查、执行包准备；**Agents 未执行 `sculta eval`、未重跑 Agent、未消耗 Token、未生成 GLB**。
- 静态分析/lint 只证明语法匹配，不替代任何实际建模或渲染结果。

---

## 阶段 D 追加验收（用户手动执行后）

用户在本机终端手动执行成功（exit 0，GLB `8b681a2d…49262837`，70520B）。阶段 D 三项独立验证：

| 验证 | 脚本 | 结果 |
|---|---|---|
| GLB 结构 + 几何 | `scripts/validate_glb_geometry.mjs` | PASS 13 / NOT_TESTED 1（WebGL）；`evidence/geometry/glb_validation.json` |
| Blender 4.5.10 导入 | `scripts/import_blender.py` | PASS，exit 0，1 mesh；`evidence/blender/import_result.json` |
| Three.js 0.160 解析 | `scripts/parse_threejs.mjs` | PASS，parse_success=true，0 warnings；`evidence/threejs/parse_result.json` |

- 三方一致：1 mesh / 2304 顶点 / 2328 三角面；bbox 100×100×12 mm；watertight、非流形 0、边界 0、退化 0、连通组件 1。
- **WebGL 渲染 NOT_TESTED**（未启动浏览器）。
- 汇总：`evidence/stage_d_summary.json`。
- 说明：阶段 D 验证脚本修复了 3 处自身 bug（stdout UTF-16LE 解码、glTF 米单位换算、Three.js 路径层级）与 run 脚本 `Out-File` 管道 bug；均为验证侧脚本，不改变用户生成的 GLB 或原始日志。

---

## FIX-01 原始证据补交自动验收（本提交）

未重新执行任何建模或验证流程；仅对已落盘的原始产物做只读校验并补交入库。

### 原始证据校验 `scripts/validate_raw_evidence.mjs`

exit 0，`overall=PASS`，8/8 检查 PASS，`missing=[]`，`problems=[]`。

| 检查 | 状态 | 依据 |
|---|---|---|
| 1 必需原始文件齐全 | PASS | 5 项必需 + 2 项可选日志全部存在 |
| 2 字节数与 SHA256 重算 | PASS | 7 项哈希由真实字节重算 |
| 3 GLB 魔数 `glTF` / 版本 2 | PASS | magic=glTF, version=2 |
| 4 GLB 头长度 = 实际字节数 | PASS | declared=70520, actual=70520 |
| 5 `run_meta.input_sha256` = 原始 `.sculta` | PASS | 三方均 `f3264343…3b9dd31edd3` |
| 6 执行退出码为 0 | PASS | `exit_code.txt` = 0 |
| 7 stdout/stderr 存在（stderr 可空）| PASS | stdout 2114B、stderr 0B |
| 8 缺失证据明确状态 | PASS | 无缺失；可选日志按实际文件记录 |

结果 JSON：`evidence/raw/raw_evidence_validation.json`（确定性输出，无时间戳，纳入索引）。7 项原始证据复制前后 `cmp` 逐字节一致。

### Blender 脚本静态修正

`scripts/import_blender.py`：GLB 缺失 exit 2、导入异常/未 FINISH exit 1 并保留 traceback、无网格 exit 3、成功 exit 0。`py_compile` 静态通过；**未重跑 Blender，未覆盖 `evidence/blender/run.log` 或 `import_result.json`**。

### 索引与脚本同步

- `gen_evidence_index.mjs`：索引新增「证据类型 / 来源说明」列，区分原始执行证据 / 自动生成校验结果 / 人工说明报告 / 原始输入。
- `validate_local_exec_01.mjs` 第 5 项：允许 `output/` 与 `evidence/raw/sculta/` 两个已知 GLB 副本，均需 SHA=`8b681a2d…49262837`，防伪造新增副本。

### 口径

原始证据校验 PASS 仅表示原始产物真实、完整、可审核；建模结论不变——Sculta 本机 exit 0、GLB 真实生成、几何/Blender/Three.js 阶段 D PASS、**WebGL 渲染 NOT_TESTED**。
