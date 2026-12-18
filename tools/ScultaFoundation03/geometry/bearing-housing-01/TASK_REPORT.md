# TASK_REPORT — TASK-SCULTA-03-GEOMETRY-02（阶段 A）

## 结论

阶段 A 准备完成。Agent 交付模型脚本、独立测量脚本、下游检查脚本、本机执行入口与验收文档。
**未生成正式 GLB、未执行 Sculta 建模、未运行 Blender/Three.js、未重跑 Agent、未消耗模型 Token。**
按任务书停止，等待独立审核后才可进入阶段 B。

## 基线与分支

| 项 | 值 |
|---|---|
| 已验收基线分支 | `tools/sculta-foundation-03-flange-01-archive-01` |
| 归档提交 / 创建基线 | `956d576a820500477f19bf43def219a7c52ad81d`（远程 HEAD 已核对一致）|
| 新任务分支 | `tools/sculta-foundation-03-bearing-housing-01` |
| 任务目录 | `tools/ScultaFoundation03/geometry/bearing-housing-01/` |
| main | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未改动）|
| 工作区 | 创建分支前 tracked 干净；历史未跟踪文件未触碰 |
| Sculta | 0.4.7（`tools/ScultaFoundation01/.sculta-env/.../bin/sculta.mjs`）|
| Blender | 4.5.10 LTS（本机路径 `C:\Program Files\Blender Foundation\Blender 4.5\blender.exe`）|
| Three.js | 0.160.0（隔离环境 `tools/ScultaFoundation01/.sculta-env`）|

## 模型脚本要点

- `bearing_housing.sculta`：底座 120×50×12、四角 `bevel(vertical,2,segs=1)` 原生倒角；4×Ø10 安装孔位于 `(±45,±15)` 且 Z 轴贯穿。
- 支撑台 `box(50,50,22,z0=10)` 与底座体积重叠 2 mm；主体 `cyl(35,50,axis=y,at=(0,0,48))` 与支撑台体积重叠；轴承孔 `cyl(15,60,axis=y,at=(0,0,48))` 真实贯穿。
- 两条三角加强筋由 `extrude2d` 构造并经 `rot(90,0,0)` 变为 XZ 平面棱柱；左右点集显式镜像，保持绕序一致。
- 设计意图为单一连续实体；理论 genus=5，理论截面 loops：`z=6` 为 5、`z=48` 为 2。理论值不是实测。
- 倒角归类为**原生 bevel / chamfer 几何近似**，不是 fillet；见 `MODEL_SPEC.md`。
- 模型 authored SHA256：`287a37942be4e17f2b7fb832e2c1add75b4f9607bd843675db330cb5864510f8`。

## 交付文件

| 文件 | 作用 |
|---|---|
| `bearing_housing.sculta` | 阶段 A 模型脚本，未执行 |
| `MODEL_SPEC.md` | 参数、结构、尺寸、重叠策略、倒角归属、理论拓扑 |
| `VALIDATION_PLAN.md` | 指标、容差、观测方法、判定规则 |
| `scripts/check_geometry.mjs` | 从 Sculta stdout + GLB 顶点/法线独立反推尺寸与拓扑 |
| `scripts/import_blender.py` | 真实 bpy GLB 导入；输出米制与正确毫米尺寸 |
| `scripts/parse_threejs.mjs` | 真实 GLTFLoader.parse；WebGL 固定 NOT_TESTED |
| `scripts/validate_evidence.mjs` | 11 项证据存在/字节/SHA256/GLB 头/输入哈希/下游状态 |
| `scripts/static_check.mjs` | 阶段 A 只读静态检查，不执行建模 |
| `run_local.ps1` | 纯 ASCII 本机执行入口，逐步严格传播退出码 |
| `EVIDENCE_INDEX.md` | 阶段 B 证据登记表（状态均为待生成）|
| `.gitignore` | 仅排除临时重定向与 Python 缓存，确保 GLB 入库 |

## 静态检查结果

`node scripts/static_check.mjs`：exit 0，`overall=PASS`，`PASS=14 / FAIL=0`。脚本只做文本与语法检查，不执行 Sculta/Blender/Three.js，不生成 GLB，不消耗 Token。

| ID | 检查 | 结果 |
|---|---|---|
| A1 | 10 项阶段 A 必需文件齐全 | PASS |
| A2 | 模型参数与任务规格一致（含 `units("mm")`）| PASS |
| A3 | 4 安装孔位于 `(±45,±15)` | PASS |
| A4 | 轴承孔为 Y 轴真实贯穿 cut | PASS |
| A5 | 两条 `extrude2d` + `rot(90,0,0)` 对称实体筋 | PASS |
| A6 | 单一实体设计意图（体积重叠 add 链）| PASS（仅设计意图，非拓扑实测）|
| A7 | 倒角标为 native `bevel` / NOT a fillet | PASS |
| A8 | 测量脚本不读取 `.sculta` 输入参数 | PASS |
| A9 | GLB 独立测量 + 缺项不自动 PASS | PASS |
| A10 | `run_local.ps1` 5 步退出码严格传播 + 纯 ASCII | PASS |
| A11 | 证据校验覆盖 SHA256 / GLB 头 / 输入哈希 / 下游状态 | PASS |
| A12 | 4 份 `.mjs` `node --check` + Python `py_compile` | PASS |
| A13 | PowerShell Parser 解析 0 错误 | PASS |
| A14 | 阶段 A 目录内无正式 GLB | PASS |

> 静态 PASS 仅说明准备包结构与语法自洽；建模、几何观测、Blender/Three.js 全部仍为 NOT_TESTED。

## 关键脚本审查说明

- `check_geometry.mjs` 不读取 `.sculta`；规格值只用于误差与判定。缺失测量写 `NOT_TESTED`，`overall` 不会因缺项升级为 PASS。
- `import_blender.py` 使用真实 `bpy.ops.import_scene.gltf`；修正 flange-01 的 `size_mm` 标注问题，同时输出 `size_m` 与换算后的 `size_mm`。
- `parse_threejs.mjs` 只调用 `GLTFLoader.parse`；`webgl_render` 恒为 `NOT_TESTED`。
- `validate_evidence.mjs` 要求 geometry/blender/threejs 三项均 PASS 且 WebGL 保持 NOT_TESTED 才输出 PASS。
- `run_local.ps1` 纯 ASCII；STEP 0 校验输入 SHA 与 CLI 版本，STEP 1–5 每步非零立即退出。

## 状态口径（阶段 A 结束）

| 项 | 状态 |
|---|---|
| 脚本与文档准备 | DONE |
| Sculta 建模 / GLB 生成 | NOT_TESTED |
| 几何观测 | NOT_TESTED |
| Blender 导入 | NOT_TESTED |
| Three.js 解析 | NOT_TESTED |
| WebGL 渲染 | NOT_TESTED |
| 证据包 | NOT_TESTED（目录待阶段 B 生成）|

## 禁止事项复核

未修改 main、法兰归档任务或其证据；未启动弯头/机械壳体；未执行 Token 对照；未把准备阶段冒充建模结果；未宣称原生 fillet；未把设计意图冒充拓扑实测；未做力学/载荷/应力分析；未安装软件或申请额外权限；未修改历史任务结果。

## 提交

阶段 A 提交 SHA 与最终 HEAD 见交付报告；本文件不写自身提交哈希，避免自指失配。
