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

容差：尺寸 0.5 mm、PCD 1 mm、角度 2°。脚本 `scripts/check_geometry.mjs`，输出 `evidence/geometry_check.json`。

### 2. 拓扑（Sculta 原生 observation）

| 指标 | 目标 | 实测 |
|---|---:|---:|
| watertight | true | true |
| non_manifold_edges | 0 | 0 |
| boundary_edges | 0 | 0 |
| degenerate_faces | 0 | 0 |
| components | 1 | 1 |
| genus | 理论预期 7 | 7（实际输出）|
| section loops（中厚截面）| 8 | 8 |
| consistent_winding | true | true |
| signed_volume | 信息项 | 80065.529 mm³（正）|

`genus=7` 是理论预期（1 中心 + 6 螺栓贯穿孔）；脚本记录 Sculta 实际输出，未修改实测值迎合理论。

### 3. 导出与下游

- GLB 真实生成：59180 B，SHA256 `4b603c7921b499c20c65ac05d8ff55dfcb1f55e25d42d6fdbbac79f74d192963`，magic=`glTF`，version=2，声明长度=实际长度=59180。
- Blender 4.5.10 LTS 实际导入：`bpy.ops.import_scene.gltf`，exit 0，1 mesh（1925 顶点 / 3891 边 / 1954 面），输出 `evidence/blender_import.json`。
- Three.js 0.160.0 实际解析：`GLTFLoader.parse` 成功，1 mesh（1925 顶点 / 1954 三角面），0 warnings，输出 `evidence/threejs_parse.json`。
- WebGL 渲染：**NOT_TESTED**（解析成功 ≠ 画面渲染成功）。
- 不复用历史 GLB；所有原始证据来自用户本机本次 `run_local.ps1` 执行。

### 4. 证据完整性

`scripts/validate_evidence.mjs` 输出 `evidence/evidence_manifest.json`：必需文件 11/11 存在，0 缺失，0 问题；GLB 头、退出码 0、输入哈希一致、stdout observation、下游三报告状态全部通过。PASS 仅表示证据包完整自洽，**不替代**几何质量判定。

---

## 阶段 B 实测结果（用户本机执行，2026-12-18）

### 5.1 尺寸与拓扑逐项判定

| 检查 | 观测值 | 目标 | 误差 | 判定 |
|---|---:|---:|---:|---|
| S1 外径（Sculta bbox） | 100 | 100 | 0 | OBSERVED |
| S2 厚度（Sculta bbox） | 12 | 12 | 0 | OBSERVED |
| G2 中心孔 Ø（GLB 顶点反推，192 壁点） | 30 | 30 | 0 | OBSERVED |
| G3 螺栓孔 Ø（GLB 顶点反推） | 10 | 10 | 0 | OBSERVED |
| G4 PCD（GLB 孔心距 ×2） | 72 | 72 | 0 | OBSERVED |
| G5 孔数（GLB 角向分桶） | 6 | 6 | 0 | OBSERVED |
| G6 角度间隔（GLB 孔心角差） | 60，`steps=[60,60,60,60,60,60]` | 60 | 0 | OBSERVED |
| T1–T6 拓扑 | true/0/0/0/1/genus 7 | 同目标 | 0 | OBSERVED |
| T7 中厚截面 loops | 8 | 8 | 0 | OBSERVED |
| T8 consistent_winding | true | true | — | OBSERVED |
| T9 signed_volume | 80065.529 mm³ | 信息项 | — | OBSERVED |
| G0 GLB 可读 | 59180 B / glTF v2 | glTF v2 | — | OBSERVED |

合计：`OBSERVED=17, FAIL=0, NOT_TESTED=0`，`overall=PASS`。复跑同一脚本得到相同结果；原始 JSON 未被覆盖为人工值。

### 5.2 三方一致性与已知口径差异

| 项 | Sculta stdout | GLB / Blender / Three.js | 说明 |
|---|---:|---:|---|
| 面/三角数 | 1954 | 1954 / 1954 / 1954 | 三方一致 |
| 顶点数 | 965 | GLB 1925 / Blender 1925 / Three 1925 | 原生 observation 与导出网格顶点计数口径不同；具体拆分规则未验证，记录为差异，不判为几何错误 |
| 包围盒（mm） | [-50,-50,0]…[50,50,12] | Blender 米制 [-0.05,-0.05,0]…[0.05,0.05,0.012]；Three.js Y-up [-0.05,0,-0.05]…[0.05,0.012,0.05] | glTF 以米存储，×1000 后为 100×100×12 mm；Three.js Y 轴为厚度方向 |

**已知标注缺陷（未改原始证据）**：`evidence/blender_import.json` 的 `bbox_*` 与 `size_mm` 字段实际记录的是 glTF 导入后的米制数值（0.1 / 0.1 / 0.012），`size_mm` 字段名不准确。换算后尺寸为 100×100×12 mm，与 Sculta/GLB 观测一致。原始 JSON 保留不改；验收后已修正 `scripts/import_blender.py`，后续运行输出 `bbox_min_m` / `bbox_max_m` / `size_m` / 真正的 `size_mm`（×1000）。本次未重跑 Blender，故阶段 B 证据仍为原字段名。

### 5.3 用户回传执行摘要

| 步骤 | 结果 |
|---|---|
| STEP 0 preflight | 输入 SHA256 `1e5966c5…a615a2373`，CLI `sculta 0.4.7` |
| STEP 1 Sculta eval → GLB | exit 0 |
| STEP 2 几何检查 | exit 0 |
| STEP 3 Blender 导入 | exit 0 |
| STEP 4 Three.js 解析 | exit 0 |
| STEP 5 证据校验 | exit 0，overall PASS，11/11 文件 |

回传文本：`evidence/stage_b_console_feedback.txt`（用户人工粘贴，非机器原始日志）。

---

## 状态口径（最终）

| 项 | 状态 |
|---|---|
| 脚本准备（阶段 A） | DONE |
| Sculta 建模 / GLB 生成 | DONE（用户本机真实执行）|
| 几何验收 | DONE（17/17 OBSERVED，PASS）|
| Blender 实际导入 | DONE（4.5.10 LTS，exit 0）|
| Three.js 实际解析 | DONE（0.160.0，exit 0）|
| WebGL 渲染 | NOT_TESTED |
| 证据包完整性 | PASS（11/11，0 问题）|

> 结论：法兰基础几何复现与验收 PASS（WebGL 渲染除外）。等待独立审核；不自动启动轴承座测试、不修改 main、不修改历史实验结果。
