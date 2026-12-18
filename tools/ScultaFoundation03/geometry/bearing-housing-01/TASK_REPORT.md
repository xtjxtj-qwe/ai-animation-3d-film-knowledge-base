# TASK_REPORT — TASK-SCULTA-03-GEOMETRY-02-FIX-02（版本门禁可执行单元测试）

> 本文件在原阶段 A 报告基础上同步 FIX-01、FIX-02 修正。修正仅涉及验证工具、静态检查与文档；模型几何设计、正式 GLB 与真实建模状态均未改变。

## 结论

阶段 A 准备完成。Agent 交付模型脚本、独立测量脚本、下游检查脚本、本机执行入口与验收文档。
**未生成正式 GLB、未执行 Sculta 建模、未运行 Blender/Three.js、未重跑 Agent、未消耗模型 Token。**
按任务书停止，等待独立审核后才可进入阶段 B。

## 基线与分支

| 项 | 值 |
|---|---|
| FIX-01 最终 HEAD / FIX-02 创建基线 | `1131043a11913a80599745b444b8028c62ecb421`（远程 HEAD 已核对一致）|
| FIX-01 分支（未改动）| `tools/sculta-foundation-03-bearing-housing-01-fix-01` |
| FIX-02 分支 | `tools/sculta-foundation-03-bearing-housing-01-fix-02` |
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
| `scripts/static_check.mjs` | 阶段 A 只读静态检查，不执行建模（FIX-01 扩至 20 项）|
| `scripts/synthetic_test.mjs` | FIX-01 纯合成边界测试，只驱动 `validate_evidence.mjs`，不跑建模 |
| `scripts/version_policy.py` / `.mjs` | FIX-02 版本策略纯函数模块（生产与单测共同导入）|
| `scripts/test_version_policy.py` / `.mjs` | FIX-02 版本策略单元测试，直接导入生产模块 |
| `run_local.ps1` | 纯 ASCII 本机执行入口，逐步严格传播退出码 |
| `EVIDENCE_INDEX.md` | 阶段 B 证据登记表（状态均为待生成）|
| `.gitignore` | 仅排除临时重定向与 Python 缓存，确保 GLB 入库 |

## 静态检查结果

`node scripts/static_check.mjs`：exit 0，`overall=PASS`，`PASS=22 / FAIL=0`（FIX-01 由 14→20，FIX-02 加 A21/A22 至 22）。脚本只做文本与语法检查，不执行 Sculta/Blender/Three.js，不生成 GLB，不消耗 Token。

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
| A15 | 校验器强制必需证据非空 | PASS（FIX-01-A）|
| A16 | stderr 为唯一可空文件并记录 PRESENT/bytes=0 | PASS（FIX-01-A）|
| A17 | Blender 4.5.10 门禁 FAIL+非零退出 | PASS（FIX-01-B）|
| A18 | Three.js 0.160.0 门禁 FAIL+非零退出 | PASS（FIX-01-B）|
| A19 | 校验器复核下游实际版本 | PASS（FIX-01-B）|
| A20 | 原有 SHA/GLB/输入/下游校验未削弱 | PASS（FIX-01-C）|
| A21 | 两个单测直接导入生产版本策略模块 | PASS（FIX-02-C）|
| A22 | 策略模块强制严格 triplet + LTS 标签边界 | PASS（FIX-02-C）|

> 静态 PASS 仅说明准备包结构与语法自洽；建模、几何观测、Blender/Three.js 全部仍为 NOT_TESTED。

## FIX-01 合成测试结果

`node scripts/synthetic_test.mjs`：exit 0，`overall=PASS`，**10/10 场景通过**。纯合成数据，不运行 Sculta/Blender/Three.js，不生成正式 GLB，临时目录测试后清理。

| 场景 | 预期 exit | 实际 exit | 结果 |
|---|---:|---:|---|
| 全必需文件非空 + stderr 空允许 | 0 | 0 | PASS |
| stderr 空 | 0 | 0 | PASS |
| Blender 日志空 | 1 | 1 | PASS |
| Three.js 日志空 | 1 | 1 | PASS |
| 必需文件缺失（geometry_check.json）| 1 | 1 | PASS |
| Blender 版本错误（4.5.11）| 1 | 1 | PASS |
| Three.js 版本错误（0.161.0）| 1 | 1 | PASS |
| 输入 SHA 不一致 | 1 | 1 | PASS |
| GLB 头错误 | 1 | 1 | PASS |
| WebGL 状态非 NOT_TESTED | 1 | 1 | PASS |

覆盖范围说明：`import_blender.py` / `parse_threejs.mjs` 内部版本门禁需真实 bpy/three 运行时，本合成测试通过 `validate_evidence.mjs` 的下游实际版本复核验证 FAIL 判定，脚本内部门禁由静态检查 A17/A18 覆盖。合成产物 `.synthetic_test_output.json` 与临时目录均 gitignored，不混入阶段 B 证据。

## 关键脚本审查说明

- `check_geometry.mjs` 不读取 `.sculta`；规格值只用于误差与判定。缺失测量写 `NOT_TESTED`，`overall` 不会因缺项升级为 PASS。
- `import_blender.py` 使用真实 `bpy.ops.import_scene.gltf`；修正 flange-01 的 `size_mm` 标注问题，同时输出 `size_m` 与换算后的 `size_mm`。FIX-01：实际版本 triplet 非 4.5.10 时 status=FAIL、exit 4，导入前中止。
- `parse_threejs.mjs` 只调用 `GLTFLoader.parse`；`webgl_render` 恒为 `NOT_TESTED`。FIX-01：实际版本 triplet 非 0.160.0 时 status=FAIL、exit 2，解析前中止。
- `validate_evidence.mjs` 要求 geometry/blender/threejs 三项均 PASS、WebGL 保持 NOT_TESTED、必需证据非空（stderr 除外）、下游实际版本匹配才输出 PASS。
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

## FIX-01 修正摘要

| 修正 | 内容 |
|---|---|
| FIX-01-A | `validate_evidence.mjs` 对 11 项必需文件做非空检查；stderr 为唯一允许空文件并登记 `bytes=0`；空/缺失/错误头/SHA 不匹配/退出码非 0/下游状态不符均 FAIL |
| FIX-01-B | `import_blender.py` 门禁 4.5.10（exit 4）、`parse_threejs.mjs` 门禁 0.160.0（exit 2）；`validate_evidence.mjs` 复核下游实际版本；版本判定基于实际值非静态注释 |
| FIX-01-C | `static_check.mjs` 增 A15-A20；`synthetic_test.mjs` 10 场景纯合成测试 10/10 PASS |

## FIX-02 修正摘要

直接测试生产脚本使用的版本判断函数，而非仅查源码结构或下游校验器。

**版本策略模块（生产与单测共同导入，无内联副本）**

| 模块 | 函数 | 生产调用方 | 单测 |
|---|---|---|---|
| `scripts/version_policy.py` | `blender_version_matches()` / `three_version_matches()` | `import_blender.py` | `test_version_policy.py` |
| `scripts/version_policy.mjs` | `blenderVersionMatches()` / `threeVersionMatches()` | `parse_threejs.mjs`、`validate_evidence.mjs` | `test_version_policy.mjs` |

**Python 单元测试**（`python scripts/test_version_policy.py`，exit 0）：16/16 PASS。逐项：P1 `4.5.10` PASS、P2 `4.5.10 LTS` PASS、P3 `4.5.11` FAIL、P4 `4.6.0` FAIL、P5 `4.5.10.1` FAIL、P6 `4.5.10unexpected` FAIL、P7 空串 FAIL、P8 null FAIL、P9 数字 FAIL；P10 `0.160.0` PASS、P11 `0.161.0` FAIL、P12 `0.160.0.1` FAIL、P13 `0.160.0unexpected` FAIL、P14 空串 FAIL、P15 null FAIL、P16 数字 FAIL（expected 与 actual 全一致）。

**JS 单元测试**（`node scripts/test_version_policy.mjs`，exit 0）：16/16 PASS，J1-J16 与 P1-P16 同构、同一口径。

**FIX-02-D 回归**（全部真实退出码）：FIX-01 十场景合成 10/10 exit 0；Python 单测 16/16 exit 0；JS 单测 16/16 exit 0；静态检查 22/22 exit 0；JS/Python 语法检查 exit 0；Git diff 范围仅任务目录、无正式 GLB。

未修改 `bearing_housing.sculta` 几何设计；未生成正式 GLB；未执行 Sculta/Blender/Three.js；未重跑 Agent；未消耗模型 Token；未启动阶段 B。

## 提交

阶段 A 提交 SHA 与最终 HEAD 见交付报告；本文件不写自身提交哈希，避免自指失配。
