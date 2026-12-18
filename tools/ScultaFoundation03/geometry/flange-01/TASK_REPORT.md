# TASK_REPORT — TASK-SCULTA-03-GEOMETRY-01（阶段 A + 阶段 B 完成）

## 结论

按两阶段模式完成法兰基础几何复现与验收：
- 阶段 A：Agent 准备可复用验证模板（模型脚本 + 4 个校验脚本 + 本机执行入口 + 文档）；未建模、未跑 Blender/Three.js、未重跑 Agent、未消耗 Token。
- 阶段 B：用户在本机 PowerShell 执行 `run_local.ps1`，真实生成 GLB 并跑完几何/Blender/Three.js/证据校验链；Agent 补交原始证据、复跑只读校验脚本并完成验收。

**最终结果：PASS（WebGL 渲染 NOT_TESTED）。** 等待独立审核，不自动启动轴承座测试。

## 基线与环境

| 项 | 值 |
|---|---|
| 研究基线 | `2a150c0cd121a4e2049d8d1a7f0aca7e1e99a65d`（Foundation03 FIX-01 HEAD，创建分支前核对远程一致）|
| main | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未改动）|
| 分支 | `tools/sculta-foundation-03-flange-01`（新建，远程原不存在）|
| 工作区 | 阶段 A 开始前 tracked 干净；阶段 B 仅新增本任务证据 |
| 研究依据 | `tools/ScultaFoundation03/`（0.4.7 能力矩阵/API 参考/测试计划 FIX-01）|
| Sculta | `sculta-3d@0.4.7`，用户本机 `--version` 实测 `sculta 0.4.7` |
| Blender | 4.5.10 LTS（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）|
| Three.js | 0.160.0（隔离 env `tools/ScultaFoundation01/.sculta-env`）|
| Node | v22.23.4 |

## 执行过程

### 阶段 A（准备，Agent）

1. 核对远程基线、main、新分支不存在、工作区干净；从基线创建分支与目录。
2. 读 `SCULTA_047_API_REFERENCE.md` 确认 0.4.7 语法：`cyl`/`cut`/`def` 列表推导/`section`/`mat`/`units("mm")`。
3. 编写 `flange_model.sculta`：OD100、thk12、中心 Ø30、6×Ø10 @ PCD72、60° 均布、全部布尔贯穿。authored SHA256 `1e5966c5bcc777d4fa9d3563ab768dc0a4c645513ad65a2bbba851da615a2373`。
4. 编写独立几何观测脚本：从 **Sculta stdout observation** 读 bbox/size/拓扑，从 **GLB 顶点+法线独立反推** 孔径/PCD/孔数/角度（不把输入参数当测量）。
5. 编写 Blender 导入、Three.js 解析、证据校验脚本与本机执行入口。
6. 用已验收历史产物临时自检 `check_geometry.mjs` / `check_gltf.mjs` 算法（17/17 与 1 mesh PASS），随后清理，未将历史产物作为本次证据。

### 阶段 B（用户本机执行 + Agent 验收）

1. 用户执行 `run_local.ps1`：preflight 输入 SHA256 与 CLI 版本校验 → Sculta eval 导出 GLB → 几何检查 → Blender 导入 → Three.js 解析 → 证据校验。五步退出码全 0。
2. 用户回传 `evidence/raw/sculta/`（stdout 2066 B / stderr 0 B / exit_code / run_meta / GLB 59180 B）、`evidence/blender/run.log`、`evidence/threejs/run.log` 与 `evidence/*.json`；终端输出人工粘贴为 `evidence/stage_b_console_feedback.txt`。
3. Agent 实测全部文件 SHA256，复跑 `check_geometry.mjs`（17/17 OBSERVED，PASS）与 `validate_evidence.mjs`（11/11，0 问题，PASS）；未修改原始 stdout/stderr/GLB/退出码。
4. 更正阶段 A 文档中 Blender/Three.js 日志路径（`evidence/{blender,threejs}/run.log`），同步 `README.md`、`EVIDENCE_INDEX.md`、`VALIDATION_REPORT.md`。

## 验收结果

| 项 | 结果 |
|---|---|
| 尺寸 | 外径 100 / 厚 12 / 中心孔 Ø30 / 螺栓孔 Ø10 / PCD 72 / 6 孔 / 60°，误差全 0 |
| 拓扑 | watertight=true、NM=0、B=0、degenerate=0、components=1、genus=7（Sculta 实际输出）、section loops=8 |
| GLB | 59180 B，SHA256 `4b603c7921b499c20c65ac05d8ff55dfcb1f55e25d42d6fdbbac79f74d192963`，glTF v2，头长度=实际长度 |
| Blender | 4.5.10 LTS 真实 bpy 导入，1 mesh / 1925 顶点 / 1954 面，exit 0 |
| Three.js | 0.160.0 GLTFLoader.parse 成功，1 mesh / 1925 顶点 / 1954 三角面，0 warnings，exit 0 |
| WebGL 渲染 | NOT_TESTED |
| 证据完整性 | 11/11 必需文件存在，0 缺失，0 问题，overall PASS |

逐项观测值、误差与口径差异见 `VALIDATION_REPORT.md`；哈希与来源见 `EVIDENCE_INDEX.md`。

## 已知问题 / 人工复核项

- `evidence/blender_import.json` 的 `size_mm` 字段实际为米制数值（0.1/0.1/0.012），换算后为 100×100×12 mm。原始 JSON 未改；验收后已修正 `scripts/import_blender.py`（输出 `size_m` 与真正的 `size_mm`），本次未重跑 Blender，故证据保留原字段名。
- Sculta 原生 observation 顶点数 965，GLB/Blender/Three.js 为 1925；面/三角数三方一致 1954。具体导出拆分规则未验证，仅记录差异。
- WebGL 渲染不在本任务范围，保持 NOT_TESTED。
- 等待独立审核；不自动启动轴承座测试。

## 禁止事项复核

未运行 CodeBuddy/豆包 Agent 建模；未启动 Token 对照实验；未升级 Sculta；未修改历史实验结果；未改 main；未归档 TASK-SCULTA-02；未启动 Stage33；未申请额外系统权限。Agent 未重新执行 Sculta/Blender/Three.js，只复跑只读校验脚本。

## 交付文件

- 阶段 A：`README.md`、`flange_model.sculta`、`run_local.ps1`、`scripts/*.mjs`、`scripts/import_blender.py`、`EVIDENCE_INDEX.md`、`VALIDATION_REPORT.md`、`TASK_REPORT.md`、`.gitignore`
- 阶段 B：`evidence/raw/sculta/*`、`evidence/blender/run.log`、`evidence/threejs/run.log`、`evidence/*.json`、`evidence/stage_b_console_feedback.txt`

## 提交记录

- 阶段 A 提交：`b9dd3d605d787a34ab2d838734af35fe3392512b`（已推送）。
- 阶段 B 提交：见交付报告/日志；本文件不写自身提交哈希，避免自指失配。
