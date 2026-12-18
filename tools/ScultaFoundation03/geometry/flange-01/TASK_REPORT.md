# TASK_REPORT — TASK-SCULTA-03-GEOMETRY-01（阶段 A）

## 结论

阶段 A 完成：在 `tools/ScultaFoundation03/geometry/flange-01/` 建立可复用的法兰几何验证模板（模型脚本 + 4 个校验脚本 + 本机执行入口 + 文档）。
**Agent 未执行建模、未生成 GLB、未运行 Blender/Three.js、未重跑 Agent、未消耗 Token。** 等待用户本机阶段 B 执行后补交证据并验收。

## 基线与环境

| 项 | 值 |
|---|---|
| 研究基线 | `2a150c0cd121a4e2049d8d1a7f0aca7e1e99a65d`（Foundation03 FIX-01 HEAD，创建分支前核对远程一致）|
| main | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未改动）|
| 分支 | `tools/sculta-foundation-03-flange-01`（新建，远程原不存在）|
| 工作区 | 阶段 A 开始前 tracked 干净 |
| 研究依据 | `tools/ScultaFoundation03/`（0.4.7 能力矩阵/API 参考/测试计划 FIX-01）|
| Sculta | `sculta-3d@0.4.7`，CLI `--version` 实测 `sculta 0.4.7` |
| Blender | 4.5.x（`C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`，存在）|
| Three.js | 0.160.0（隔离 env `tools/ScultaFoundation01/.sculta-env`）|
| Node | v22.23.4 |

## 研究过程（阶段 A）

1. 核对远程基线、main、新分支不存在、工作区干净；从基线创建分支与目录。
2. 读 `SCULTA_047_API_REFERENCE.md` 确认 0.4.7 语法：`cyl`/`cut`/`def` 列表推导/`section`/`mat`/`units("mm")`。
3. 编写 `flange_model.sculta`：OD100、thk12、中心 Ø30、6×Ø10 @ PCD72、60° 均布、全部布尔贯穿。authored SHA256 `1e5966c5bcc777d4fa9d3563ab768dc0a4c645513ad65a2bbba851da615a2373`。
4. 编写独立几何观测脚本：从 **Sculta stdout observation** 读 bbox/size/拓扑，从 **GLB 顶点+法线独立反推** 孔径/PCD/孔数/角度（不把输入参数当测量）。
5. 编写 Blender 导入、Three.js 解析、证据校验脚本与本机执行入口。
6. 用已验收历史产物临时自检 `check_geometry.mjs` / `check_gltf.mjs` 算法（17/17 与 1 mesh PASS），随后清理，未将历史产物作为本次证据。

## 交付文件清单

- `README.md`、`flange_model.sculta`、`run_local.ps1`
- `scripts/check_geometry.mjs`、`scripts/import_blender.py`、`scripts/check_gltf.mjs`、`scripts/validate_evidence.mjs`
- `EVIDENCE_INDEX.md`、`VALIDATION_REPORT.md`、`TASK_REPORT.md`、`.gitignore`

## 自动检查结果（阶段 A）

| 检查 | 结果 |
|---|---|
| 4 个 `.mjs` 脚本 `node --check` | 全通过 |
| `import_blender.py` `py_compile` | 通过 |
| `check_geometry.mjs` 算法自检 | 17/17 OBSERVED，overall PASS（历史 GLB 临时喂入后清理）|
| `check_gltf.mjs` 自检 | Three.js 0.160.0，1 mesh，PASS（历史 GLB 临时喂入后清理）|
| `run_local.ps1` PowerShell Parser | 0 语法错误，0 非 ASCII 字节 |

## 修正说明

- 阶段 A 自检时发现并修正 3 处脚本问题：`check_geometry.mjs` 的 G0 verdict 字符串误判、`check_gltf.mjs` 的 ENV 路径层级（缺 `tools/`）、Blender 脚本首版的无效 Python 语法与 node path 混用。均为脚本侧修正，未触碰模型或原始日志。
- `run_local.ps1` 预建 blender/threejs 证据目录，避免重定向失败；PowerShell Parser 校验通过。

## 未解决问题 / 人工复核项

- 阶段 B 实际尺寸/拓扑结果未知，需用户本机执行后得出。
- `genus=7` 为理论预期，实际以 Sculta 输出为准；若不一致须分析，不改实测。
- WebGL 渲染不在本任务范围，保持 NOT_TESTED。
- 阶段 B 后需确认 GLB/原始日志已提交到 `evidence/`，未因忽略规则遗漏。

## 禁止事项复核

未运行 CodeBuddy/豆包 Agent 建模；未启动 Token 对照实验；未升级 Sculta；未修改历史实验结果；未改 main；未归档 TASK-SCULTA-02；未启动 Stage33；未申请额外系统权限。

## 后续

1. 用户在本机执行 `run_local.ps1`，保留 `evidence/raw/` 与 `evidence/*.json`。
2. 用户回传后，Agent 补交原始证据、跑 `validate_evidence.mjs`、更新本报告与 VALIDATION_REPORT 的阶段 B 结果。
3. 完成后等待独立审核，不自动启动轴承座测试。

## 提交记录

- 内容提交 SHA：见提交后记录（本文件提交后回填于完成报告）。
- 最终远程 HEAD：以推送后报告为准。
