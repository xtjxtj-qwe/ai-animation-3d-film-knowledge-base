# VALIDATION_REPORT — TASK-SCULTA-03-GEOMETRY-01

## 验收标准（阶段 B 完成后逐项判定）

### 1. 尺寸（独立观测，不把输入参数当测量）

| 指标 | 目标 | 观测来源 |
|---|---|---|
| 外径 | 100 mm | Sculta stdout `parts.flange.size[0]`（引擎观测）|
| 厚度 | 12 mm | Sculta stdout `parts.flange.size[2]`（引擎观测）|
| 中心孔 Ø | 30 mm | GLB 圆柱壁顶点半径反推（独立）|
| 螺栓孔 Ø | 10 mm | GLB 圆柱壁顶点半径反推（独立）|
| PCD | 72 mm | GLB 六孔中心到原点距离 ×2（独立）|
| 孔数 | 6 | GLB 60° 角向分桶（独立）|
| 角度间隔 | 60° | GLB 孔中心角差（独立）|

每项记录观测值、目标值、误差、容差（尺寸 0.5 mm，PCD 1 mm，角度 2°）。脚本：`scripts/check_geometry.mjs`，输出 `evidence/geometry_check.json`。

### 2. 拓扑（Sculta 原生 observation）

| 指标 | 目标 |
|---|---|
| watertight | true |
| non_manifold_edges | 0 |
| boundary_edges | 0 |
| degenerate_faces | 0 |
| components | 1 |
| genus | 理论预期 7（1 中心 + 6 螺栓贯穿孔）|
| section loops（中厚截面）| 8（1 外环 + 1 中心孔 + 6 螺栓孔）|

`genus=7` 是理论预期，脚本记录 Sculta **实际输出**；若不一致，分析原因，绝不修改实测值迎合理论。

### 3. 导出与下游

- GLB 真实生成；记录字节数、SHA256、magic=`glTF`、version=2、声明长度=实际长度。
- Blender 4.5.x **实际导入**（真实 bpy 调用，非重建），输出 `evidence/blender_import.json`。
- Three.js 0.160.0 **实际解析**（GLTFLoader.parse，非渲染），输出 `evidence/threejs_parse.json`。
- WebGL 渲染：**NOT_TESTED**（解析成功 ≠ 画面渲染成功）。
- 不复用历史 GLB；所有原始证据来自本次 run_local.ps1 执行。

### 4. 证据完整性

`scripts/validate_evidence.mjs` 输出 `evidence/evidence_manifest.json`：必需文件存在性、真实字节数、SHA256、GLB 头、退出码 0、输入哈希一致、stdout observation、下游三报告状态。缺失关键证据 → FAIL 并明确列出，不默认通过。

## 阶段 A 自检结果（脚本准备完成，非本次建模结果）

| 脚本 | 自检方式 | 结果 |
|---|---|---|
| `check_geometry.mjs` | 用已验收历史 GLB/stdout 临时喂入，验证算法后清理 | 17/17 OBSERVED，孔径 30/10、PCD 72、孔数 6、角度 60 反推正确；overall PASS |
| `check_gltf.mjs` | 用历史 GLB 临时喂入，验证路径与 import 后清理 | Three.js 0.160.0，1 mesh，PASS；webgl=NOT_TESTED |
| `import_blender.py` | `py_compile` 静态检查（阶段 A 不运行 Blender）| 语法通过 |
| `validate_evidence.mjs` | `node --check` | 语法通过 |
| `run_local.ps1` | PowerShell Parser + 非 ASCII 字节检查 | 0 语法错误，0 非 ASCII 字节 |

> 自检使用历史产物仅为验证脚本算法正确性，产物已清理，**未作为本次证据提交**。

## 状态口径（阶段 A 完成时）

| 项 | 状态 |
|---|---|
| 脚本准备 | DONE |
| Sculta 建模 / GLB 生成 | NOT_TESTED |
| 几何验收 | NOT_TESTED |
| Blender 导入 | NOT_TESTED |
| Three.js 解析 | NOT_TESTED |
| WebGL 渲染 | NOT_TESTED |

证据包自洽（validate_evidence=PASS）仅表示原始证据完整可审计，不能替换几何质量判定；两者在阶段 B 后分别报告。
