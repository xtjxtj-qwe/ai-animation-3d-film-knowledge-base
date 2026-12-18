# TASK_REPORT — TASK-SCULTA-03-GEOMETRY-02（GEOMETRY-02 Bearing Housing · Stage A 正式归档）

## 归档状态（TASK-SCULTA-03-GEOMETRY-02-ARCHIVE-01）

| 项 | 值 |
|---|---|
| 任务名称 | GEOMETRY-02 Bearing Housing（轴承座）|
| 阶段 | Stage A |
| 状态 | `ACCEPTED / ARCHIVED` |
| 技术验收 | 通过（准备包结构、语法、版本策略一致性、测试完整性）|
| 独立审核 | 通过 |
| FIX-01 / FIX-02 / FIX-03 / FIX-04 | 全部通过 |
| 最终归档基线 | `a068e886bad6c0c1a49e3d9a1681def07b7f579f` |
| 归档分支 | `tools/sculta-foundation-03-bearing-housing-01-archive-01` |
| 归档范围 | 仅阶段 A 研究与技术准备成果；不含建模、GLB、几何实测 |

> 阶段 A 的"通过"仅指准备包与验证工具的技术验收，**不等于模型建模成功，也不等于几何验证成功**。

### 归档修正链（完整保留，未删除 / 重写 / 压缩）

| 版本 | 分支 | 最终提交 |
|---|---|---|
| 原始阶段 A | `tools/sculta-foundation-03-bearing-housing-01` | `360abf86214e300e8bd144c4d18044ca48b44354` |
| FIX-01 | `tools/sculta-foundation-03-bearing-housing-01-fix-01` | `1131043a11913a80599745b444b8028c62ecb421` |
| FIX-02 | `tools/sculta-foundation-03-bearing-housing-01-fix-02` | `ac10accb2227b7c2ff14b3678ffd8b74a9dd0741` |
| FIX-03 | `tools/sculta-foundation-03-bearing-housing-01-fix-03` | `57d43ab90406ea62ec0107c500679f4d636b36de` |
| FIX-04 | `tools/sculta-foundation-03-bearing-housing-01-fix-04` | `a068e886bad6c0c1a49e3d9a1681def07b7f579f` |

### 归档最终技术结论

1. Python 与 JavaScript 版本策略使用**共享规则模块**（`version_policy.py` / `.mjs`），生产与单测导入同一函数，无内联副本。
2. Python 采用 `re.fullmatch()` 完整字符串匹配，拒绝末尾换行等额外字符。
3. JavaScript 采用 `fullConsume()` 完整输入消费校验（`m.index===0 && m[0]===value`），不依赖 `$` 行为。
4. 两侧只允许 ASCII `[0-9]` 数字，禁止 `\d`（不接受 Unicode 数字）。
5. 两侧单元测试各 **30 项**；FIX-02 原 16 项与 FIX-03 新增 14 项边界均保留。
6. A26 **精确锁定**用例数量、ID 唯一性、P1–P30 / J1–J30 连续性及逐项测试内容（不再是宽松 `>=28`）。
7. A26 三项负向测试有记录：缺失 ID、重复 ID、expected 篡改，均触发 FAIL；干净副本基线 PASS。
8. 静态检查共 **30 项**（A1–A30），`overall=PASS`。
9. FIX-01 十场景纯合成验证保留 **10/10 PASS**。

> 以上静态检查与单元测试结果仅为准备/工具层验收，**不得扩大解释为真实几何验证结果**。

### 归档未测试边界（保持 NOT_TESTED）

- Sculta 正式建模执行：NOT_TESTED
- GLB 正式生成：NOT_TESTED
- 轴承座几何质量验证：NOT_TESTED
- 水密性及非流形检查：NOT_TESTED
- Blender 实际导入：NOT_TESTED
- Three.js 实际解析：NOT_TESTED
- WebGL 实际渲染：NOT_TESTED

阶段 B 未启动、未完成；不得标记为已启动或已完成。

---

## 历史记录（以下为 FIX-03 时点留存的原始报告，未删改）

> 本文件在原阶段 A 报告基础上同步 FIX-01、FIX-02、FIX-03 修正。修正仅涉及验证工具、静态检查与文档；模型几何设计、正式 GLB 与真实建模状态均未改变。
>
> FIX-03 修正原因：FIX-02 的 Python 策略用 `re.match()` + `$`，而 Python 的 `$` 允许末尾换行，导致 `4.5.10\n` / `0.160.0\n` 被 Python 接受、被 JS 拒绝，两侧判定不一致。FIX-03 统一为"整串完整匹配 + ASCII `[0-9]` 数字"，消除两侧边界差异。

## 结论

阶段 A 准备完成。Agent 交付模型脚本、独立测量脚本、下游检查脚本、本机执行入口与验收文档。
**未生成正式 GLB、未执行 Sculta 建模、未运行 Blender/Three.js、未重跑 Agent、未消耗模型 Token。**
按任务书停止，等待独立审核后才可进入阶段 B。

## 基线与分支

| 项 | 值 |
|---|---|
| FIX-02 最终 HEAD / FIX-03 创建基线 | `ac10accb2227b7c2ff14b3678ffd8b74a9dd0741`（远程 HEAD 已核对一致）|
| FIX-01 / FIX-02 分支（未改动）| `tools/sculta-foundation-03-bearing-housing-01-fix-01` / `...-fix-02` |
| FIX-03 分支 | `tools/sculta-foundation-03-bearing-housing-01-fix-03` |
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
| `scripts/static_check.mjs` | 阶段 A 只读静态检查，不执行建模（FIX-03 扩至 30 项）|
| `scripts/synthetic_test.mjs` | FIX-01 纯合成边界测试，只驱动 `validate_evidence.mjs`，不跑建模 |
| `scripts/version_policy.py` / `.mjs` | FIX-02 建立、FIX-03 严格化的版本策略纯函数模块（生产与单测共同导入）|
| `scripts/test_version_policy.py` / `.mjs` | 版本策略单元测试，直导生产模块；各 30 项（原 16 + FIX-03 新增 14），FIX-04 精确锁定 |
| `run_local.ps1` | 纯 ASCII 本机执行入口，逐步严格传播退出码 |
| `EVIDENCE_INDEX.md` | 阶段 B 证据登记表（状态均为待生成）|
| `.gitignore` | 仅排除临时重定向与 Python 缓存，确保 GLB 入库 |

## 静态检查结果

`node scripts/static_check.mjs`：exit 0，`overall=PASS`，`PASS=30 / FAIL=0`（FIX-01 由 14→20，FIX-02 加 A21/A22 至 22，FIX-03 加 A23–A30 至 30）。脚本只做文本与语法检查，不执行 Sculta/Blender/Three.js，不生成 GLB，不消耗 Token。

| ID | 检查 | 结果 |
|---|---|---|
| A1 | 15 项阶段 A 必需文件齐全 | PASS |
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
| A23 | Python `re.fullmatch()` 整串匹配（无 `re.match`/`$`/`re.compile`）| PASS（FIX-03-D）|
| A24 | JS `fullConsume` 整串消费校验（无 `$` 锚点）| PASS（FIX-03-D）|
| A25 | 两侧仅 ASCII `[0-9]`、代码无 `\d` | PASS（FIX-03-D）|
| A26 | 两套单测精确 30 项、ID 唯一连续 P1–P30/J1–J30、原16+新增14 逐项 expected 校验 | PASS（FIX-04 精确锁定）|
| A27 | 单测仍直导生产模块、无本地重复实现 | PASS（FIX-03-D）|
| A28 | 生产脚本仍调用共享策略函数 | PASS（FIX-03-D）|
| A29 | 版本不符仍在导入/解析前中止 | PASS（FIX-03-D）|
| A30 | 无旧内联逻辑回退；校验器 `fix=FIX-03` | PASS（FIX-03-D）|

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

## FIX-03 修正摘要（Python / JS 版本策略严格边界一致性）

**修正原因**：FIX-02 中 Python 策略用 `^...$` + `re.match()`，Python 的 `$` 会匹配末尾换行符，导致 `4.5.10\n` / `0.160.0\n` 被误判 PASS；JS 用 `$` 则拒绝。两侧判定不一致。FIX-03 统一为「整串完整匹配 + ASCII 数字」。

**策略实现**
- Python `version_policy.py`：`re.fullmatch()` 替代 `re.match()` + `$`；`[0-9]` 替代 `\d`；保留 `normalize_version()` / `version_matches()` / `blender_version_matches()` / `three_version_matches()` 接口及版本要求（Blender `4.5.10` + 可选 ASCII 空格发行标签；Three.js 严格 `0.160.0`）。
- JS `version_policy.mjs`：`fullConsume()` 显式校验 `m.index===0 && m[0]===value`（不依赖 `$` 行为）；`[0-9]` 数字；保留四个导出函数及同一版本要求。
- 两侧对同一输入逐项判定一致（见下方逐项结果）。
- `validate_evidence.mjs` 的 `fix` 标识由错误的 `FIX-01` 更正为 `FIX-03`。

**Python 单元测试**（`python scripts/test_version_policy.py`，exit 0）：**30/30 PASS**。原 16 项 P1–P16 全保留且通过；新增 14 项边界 P17 `4.5.10\n` False、P18 `4.5.10\r\n` False、P19 `4.5.10 LTS\n` False、P20 `4.5.10 ` False、P21 ` 4.5.10` False、P22 `4.5.10\tLTS` False、P23 `0.160.0\n` False、P24 `0.160.0\r\n` False、P25 `0.160.0 ` False、P26 ` 0.160.0` False、P27 全角 `４.５.１０` False、P28 阿拉伯-印度 `٤.٥.١٠` False；另 Three.js 全角/阿拉伯数字 P29/P30 False。expected 与 actual 全一致。

> 计数说明：任务书表格列 12 行边界，每行按 Blender / Three.js 适用工具展开为 30 项测试（部分行仅适用单一工具，全角/阿拉伯两行两侧都需要）。实际 PY/JS 各 30 项（原 16 + 新增 14）。FIX-04 将 A26 由 `≥28` 的宽松计数改为精确锁定：数量恰好 30、ID 唯一且 P1–P30/J1–J30 连续完整、原 16 项与新增 14 边界逐项存在且 expected 值正确；任一测试项缺失/重复/多余或边界 expected 被篡改均判 FAIL（三项负向测试已验证）。

**JS 单元测试**（`node scripts/test_version_policy.mjs`，exit 0）：**30/30 PASS**，J1–J30 与 P1–P30 同构、同一口径，逐项 expected/actual 一致（J27=全角 Blender、J28=阿拉伯-印度 Blender、J29=全角 Three、J30=阿拉伯-印度 Three）。

**FIX-03-D 静态检查**：30/30 PASS（原 22 + A23–A30 共 8 项）：A23 Python fullmatch；A24 JS fullConsume；A25 ASCII 数字；A26 单测边界用例；A27 单测直导；A28 生产脚本调用；A29 导入/解析前中止；A30 无内联回退 + fix 标识。

**FIX-03 完整回归**（真实退出码）：Python 单测 30/30 exit 0；JS 单测 30/30 exit 0；FIX-01 十场景合成 10/10 exit 0；静态检查 30/30 exit 0；Python 语法检查 exit 0；JS 语法检查 exit 0；Git diff 仅任务目录；无正式 GLB。

未修改 `bearing_housing.sculta` 或任何模型参数/几何设计；未生成正式 GLB；未执行 Sculta / Blender / Three.js 真实解析；未重跑 Agent；未消耗模型 Token；未启动阶段 B；未修改 main / FIX-01 / FIX-02 / 法兰任务及归档分支。

## FIX-04：测试数量与边界用例完整性锁定

**修正原因**：FIX-03 的 A26 使用宽松计数 `pyCaseCount >= 28 && jsCaseCount >= 28`，仅检查 4 个代表字符串，无法发现测试项缺失、重复、ID 不连续、数量错误或单个边界用例 expected 被篡改。本任务仅修正静态检查与文档口径，不重新实现版本策略、不改变任何生产版本判断函数。

**A26 精确锁定**（`scripts/static_check.mjs`）：解析两侧 `CASES` 列表为 `(id, tool, raw, expected)`，逐项断言：
- Python / JavaScript 用例数量**恰好 30**（不再是 `>= 28`）；
- 每侧 ID 唯一，且 P1–P30 / J1–J30 连续完整，无缺项/重复/多余；
- FIX-02 原始 16 项（P1–P16 / J1–J16）逐项存在，tool/输入/expected 与任务书一致（正确版本、Blender LTS、错误主/次/修订版本、多余版本段、非法后缀、空串、null、非字符串数字）；
- FIX-03 新增 14 项边界（Blender 6 项 + Three.js 4 项 + 两侧 Unicode 各 2 项）逐项存在且 `expected=false`。

**三项负向测试**（临时副本，正式文件未改、临时产物已删除，A26 均判 FAIL、静态检查 exit 1）：
- 移除 P30 → `exact=false, seq=false, bound=false`，A26 FAIL；
- 把 P29 复制成 P30（ID 重复）→ `uniq=false, seq=false, bound=false`，A26 FAIL；
- 将 P17 expected 由 False 改为 True → `bound=false`，A26 FAIL。
- 干净副本基线 A26 PASS（exit 0），证明负向结果由篡改触发而非环境噪声。

**FIX-04 回归**（真实退出码）：Python 单测 30/30 exit 0；JS 单测 30/30 exit 0；静态检查 30/30 exit 0；FIX-01 十场景合成 10/10 exit 0；Python 语法检查 exit 0；JS 语法检查 exit 0；Git diff 仅任务目录；无正式 GLB。

保留历史记录：FIX-02 的 16/16 单元测试为当时的真实结果，未被篡改为 30/30。阶段 B 全部证据保持 `NOT_TESTED`。

## 提交

阶段 A 提交 SHA 与最终 HEAD 见交付报告；本文件不写自身提交哈希，避免自指失配。
