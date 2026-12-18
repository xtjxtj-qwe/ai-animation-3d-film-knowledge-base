# EVIDENCE_INDEX — TASK-SCULTA-03-GEOMETRY-01

证据分三类，严格区分：**原始执行证据**（用户本机真实运行产物）、**自动生成校验结果**（脚本输出）、**人工说明报告**。校验报告不冒充原始日志。

## A. 原始执行证据（阶段 B 用户本机产生，回传后补交）

| 相对路径 | 类型 | 说明 | 状态 |
|---|---|---|---|
| `evidence/raw/sculta/stdout.txt` | 原始执行 | Sculta eval stdout（UTF-16LE，含 observation JSON）| 阶段 B 生成 |
| `evidence/raw/sculta/stderr.txt` | 原始执行 | Sculta stderr（可为空）| 阶段 B 生成 |
| `evidence/raw/sculta/exit_code.txt` | 原始执行 | CLI 退出码 | 阶段 B 生成 |
| `evidence/raw/sculta/run_meta.json` | 原始执行 | 命令/版本/输入 SHA256 元数据 | 阶段 B 生成 |
| `evidence/raw/sculta/flange_model.glb` | 原始执行 | 真实生成 GLB 二进制（保留原件）| 阶段 B 生成 |
| `evidence/raw/blender/run.log` | 原始执行 | Blender 4.5 导入原始日志 | 阶段 B 生成 |
| `evidence/raw/threejs/run.log` | 原始执行 | Three.js 解析原始日志 | 阶段 B 生成 |

## B. 自动生成校验结果（脚本输出，阶段 B 运行后）

| 相对路径 | 类型 | 说明 | 状态 |
|---|---|---|---|
| `evidence/geometry_check.json` | 校验结果 | 维度/拓扑独立观测（stdout + GLB 顶点）| 阶段 B 生成 |
| `evidence/blender_import.json` | 校验结果 | Blender 真实导入统计 | 阶段 B 生成 |
| `evidence/threejs_parse.json` | 校验结果 | GLTFLoader 解析统计（webgl=NOT_TESTED）| 阶段 B 生成 |
| `evidence/evidence_manifest.json` | 校验结果 | 全证据 SHA256 清单 + 完整性判定 | 阶段 B 生成 |

## C. 人工说明报告（阶段 A 提交，非观测数据）

| 相对路径 | 类型 | 说明 |
|---|---|---|
| `README.md` | 说明 | 任务目标、规格、目录、执行步骤 |
| `flange_model.sculta` | 输入脚本 | 阶段 A 编写的模型源（authored SHA256 `1e5966c5bcc777d4fa9d3563ab768dc0a4c645513ad65a2bbba851da615a2373`）|
| `run_local.ps1` | 执行封装 | 用户本机入口；不调用 Agent、不读凭据、不改系统 |
| `scripts/check_geometry.mjs` | 校验脚本 | 独立几何观测算法（阶段 A 自检 17/17）|
| `scripts/import_blender.py` | 校验脚本 | Blender 真实导入 + 退出码 |
| `scripts/check_gltf.mjs` | 校验脚本 | Three.js 0.160 GLTFLoader 解析 |
| `scripts/validate_evidence.mjs` | 校验脚本 | 证据完整性 + SHA256 清单 |
| `VALIDATION_REPORT.md` | 说明 | 验收标准与状态口径 |
| `TASK_REPORT.md` | 说明 | 任务执行报告 |

## 关键结论来源（研究依据）

| 结论 | 来源 |
|---|---|
| Sculta 0.4.7 语法/API（cut/ring/cyl/section/mat）| `tools/ScultaFoundation03/SCULTA_047_API_REFERENCE.md` + PKG `docs/reference/language-and-formats.md` |
| genus 理论=7（1 中心 + 6 螺栓贯穿孔）| `tools/ScultaFoundation03/NEXT_GEOMETRY_TEST_PLAN.md`（FIX-01 澄清）|
| 验证链方法（stdout UTF-16LE、GLB 米→mm、Three.js 隔离 env）| `tools/ScultaFoundation02/agent_execution/agent-exec-04-local-exec-01/`（已验收）|
