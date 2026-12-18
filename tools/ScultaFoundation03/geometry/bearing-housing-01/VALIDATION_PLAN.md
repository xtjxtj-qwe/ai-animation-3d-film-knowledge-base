# VALIDATION_PLAN — TASK-SCULTA-03-GEOMETRY-02

> **归档状态（ARCHIVE-01）**：GEOMETRY-02 Bearing Housing 阶段 A 为 `ACCEPTED / ARCHIVED`，最终归档基线 `a068e886bad6c0c1a49e3d9a1681def07b7f579f`；FIX-01～FIX-04 全部通过，独立审核通过。归档仅固化判定规则与验证工具准备，**阶段 B 未启动、未完成**。Sculta 建模、GLB 生成、几何质量验证、水密性/非流形检查、Blender 导入、Three.js 解析、WebGL 渲染全部保持 `NOT_TESTED`。

阶段 A 只定义判定规则；**本文件不包含任何实测结果**。阶段 B 后才允许填写观测值。

## 1. 数据来源与独立性

| 来源 | 用途 | 是否可作为尺寸测量 |
|---|---|---|
| Sculta 0.4.7 stdout observation | bbox、watertight、NM、boundary、degenerate、components、genus、section loops、lint findings | 仅 bbox/拓扑为引擎观测；genus 理论预期不算实测 |
| GLB `POSITION` + `NORMAL` | 独立反推底座尺寸、主体外径/宽/中心高、轴承孔、安装孔、倒角、加强筋 | 是，需注明误差与容差 |
| `.sculta` 输入参数 | 仅作为 `expected` 目标计算误差 | 否，禁止冒充测量 |

坐标映射（glTF 米制 ×1000 → mm）：glTF X = Sculta X（底座长度），glTF Z = Sculta Y（底座宽度 / 主体轴向），glTF Y = Sculta Z（高度）。

## 2. 尺寸指标与容差

| ID | 指标 | 目标 | 容差 | 观测方法 |
|---|---|---:|---:|---|
| G1 | 底座长度 X | 120 mm | ±0.5 | GLB 全域 X bbox |
| G2 | 底座宽度 Y | 50 mm | ±0.5 | GLB 全域 Z bbox |
| G4 | 底座厚度 | 12 mm | ±0.5 | 水平法线顶点在 `|X|>40` 的 Y 面间距 |
| G5 | 主体外径 | 70 mm | ±0.5 | `|N.z|<0.35, |X|<8` 的外壁上下极值差 |
| G6 | 主体中心高度 | 48 mm | ±0.5 | 外壁上下极值中点 |
| G7 | 轴承孔直径 | 30 mm | ±0.5 | 内壁内向法线上下极值差 |
| G8 | 主体宽度 | 50 mm | ±0.5 | 外壁半径附近顶点的 glTF Z 跨度 |
| G9 | 安装孔数量 | 4 | 精确 | 四象限桶内有效圆柱壁点数 |
| G10 | 安装孔直径 | 10 mm | ±0.5 | 四孔壁半径均值 ×2 |
| G11 | 安装孔 X 坐标 | ±45 mm | ±0.5 | 四孔中心 `|X|` 均值 |
| G12 | 安装孔 Y 坐标 | ±15 mm | ±0.5 | 四孔中心 `|Z|` 均值 |
| G13 | 底座角部倒角切距 | 2 mm | ±0.5 | 角部水平面顶点到矩形角点的内缩量 |
| G15 | 加强筋 X 对称误差 | 0 mm | ±0.5 | `max(+X) + min(-X)` |

G3 整体高度为信息项；G14 加强筋数量以 `|N.z|>0.7` 的端盖面聚类观测。

## 3. 拓扑指标

| ID | 指标 | 目标 | 来源 |
|---|---|---|---|
| T1 | watertight | true | Sculta observation |
| T2 | non_manifold_edges | 0 | Sculta observation |
| T3 | boundary_edges | 0 | Sculta observation |
| T4 | degenerate_faces | 0 | Sculta observation |
| T5 | components | 1 | Sculta observation |
| T6 | genus | 理论预期 5（4 底座孔 + 1 轴承孔）| Sculta observation；理论值不写入实测 |
| T7 | `z=6` 截面 loops | 理论 5 | Sculta `section` 文本 |
| T8 | `z=48` 截面 loops | 理论 2 | Sculta `section` 文本 |
| T9 | SELF_INTERSECTION findings | 0 | Sculta native lint；非独立面级检测 |
| T10 | consistent_winding | true | Sculta observation |
| T11 | signed_volume | 信息项 | Sculta observation |

轴承孔与四安装孔贯穿性、加强筋连接：由 `components=1` + 截面 loops + GLB 孔壁顶点共同支撑；无法独立确认的部分标 `UNVERIFIED` / `NOT_TESTED`，不得写“已验证连续实体”超出证据。

## 4. 判定规则

- 每条检查状态只允许 `OBSERVED` / `FAIL` / `NOT_TESTED`。
- 数值误差超过容差 → `FAIL`。
- 缺少必要测量数据 → `FAIL` 或 `NOT_TESTED`，绝不自动 `PASS`。
- `overall = FAIL`（任一 FAIL）→ `NOT_TESTED`（无 FAIL 但有未测项）→ `PASS`（全部 OBSERVED 且在容差内）。
- `genus=5` 与 loops=5/2 为理论预期；实测不符时保留实测值并标 FAIL，等待分析，不改实测迎合理论。
- WebGL 渲染始终 `NOT_TESTED`；GLTFLoader 解析成功不等于画面渲染成功。

## 5. 下游

| 项目 | 环境 | 判定 |
|---|---|---|
| GLB 导出 | Sculta 0.4.7 `--strict --json --critique --scene --out` | exit 0 + 头 `glTF`/v2/长度一致 |
| Blender 导入 | 4.5.10 LTS | 真实 `bpy.ops.import_scene.gltf`，`status=PASS`，exit 0，**实际版本 triplet 必须为 4.5.10** |
| Three.js 解析 | 0.160.0 | `GLTFLoader.parse` 成功 ≥1 mesh，`status=PASS`，exit 0，**实际版本 triplet 必须为 0.160.0** |
| WebGL 渲染 | 不执行 | `NOT_TESTED` |

### 5.1 版本门禁（FIX-01-B 定义 / FIX-02-A 重构为可测试策略函数）

版本判定统一委托给独立纯函数模块，**生产代码与单元测试导入同一函数**，不存在内联副本：

| 模块 | 文件 | 生产调用方 | 单元测试 |
|---|---|---|---|
| Python 策略 | `scripts/version_policy.py` — `blender_version_matches()` / `three_version_matches()` | `import_blender.py` | `scripts/test_version_policy.py` |
| JS 策略 | `scripts/version_policy.mjs` — `blenderVersionMatches()` / `threeVersionMatches()` | `parse_threejs.mjs`、`validate_evidence.mjs` | `scripts/test_version_policy.mjs` |

规则（两侧口径一致，由单测直接验证生产函数）：

- 基础版本必须是精确数字 triplet，数字限定 **ASCII `[0-9]`**，禁止 `\d`（`\d` 会接受 Unicode 数字）。
- **整个输入字符串必须完整匹配**（FIX-03）：Python 用 `re.fullmatch()`（不能用 `$`，Python 的 `$` 允许末尾换行）；JS 用 `fullConsume()` 显式校验 `m.index===0 && m[0]===value`（不能依赖 `$` 对末尾换行的行为）。两侧判定必须逐项一致。
- Blender 额外允许一个 ASCII 空格 + 发行标签（如 `4.5.10 LTS`，标签以 ASCII 字母开头、仅含 ASCII 字母数字）；`4.5.10unexpected`（无空格）、`4.5.10.1`（多余数字段）均 FAIL。
- Three.js 仅接受精确 `0.160.0`，任何后缀 FAIL。
- 空字符串 / null / 非字符串、任意前后空白（空格 / `\n` / `\r\n` / `\t`）、全角或阿拉伯-印度数字一律 FAIL。
- 判定基于**实际报告值**（`bpy.app.version_string` / `package.json.version` / 下游 JSON 实际版本），不依赖脚本注释。

失败行为：Blender 版本不符 → `status=FAIL`、记录 `required_version` 与实际 `blender_version`、exit 4、导入前中止；Three.js → `status=FAIL`、记录实际 `three_version`、exit 2、解析前中止；`validate_evidence.mjs` 用同一策略函数复核下游实际版本，任一不符 FAIL。

## 6. 证据完整性

`validate_evidence.mjs` 检查 11 项必需文件：存在、**字节数非空**、SHA256、GLB 头、Sculta exit 0、输入脚本 SHA 与 `run_meta.input_sha256` 一致、stdout observation、三份下游报告状态、下游实际版本。

### 6.1 非空规则（FIX-01-A）

- 唯一允许为空的必需文件：`evidence/raw/sculta/stderr.txt`。
- 其余 10 项必需文件必须存在且 `bytes > 0`；任一为空即 FAIL。
- 空文件在 manifest 中登记为 `status=PRESENT`、`bytes=0`、`empty_allowed=true`（stderr），不因空值单独导致失败。
- 缺失文件登记 `status=MISSING` 并 FAIL。

证据类型分为 `raw_machine`（用户本机原始输出）、`generated_check`（脚本输出）、`authored_input`（模型源）。人工回传摘要必须单独标注，不混入原始机器证据。

`PASS` 只表示证据完整、非空、版本匹配且三项下游检查通过；不替代几何质量判定，也不代表 WebGL 渲染。

## 7. 测试口径与覆盖范围

### 7.1 FIX-01 十场景合成测试（保留）

`scripts/synthetic_test.mjs` 用**纯合成数据**通过 `EVIDENCE_ROOT` 覆盖验证 `validate_evidence.mjs`，覆盖 10 个边界场景：全非空、stderr 空允许、Blender 日志空、Three.js 日志空、必需文件缺失、Blender 版本错误、Three.js 版本错误、输入 SHA 不一致、GLB 头错误、WebGL 非 NOT_TESTED。合成数据为字节桩，不运行 Sculta/Blender/Three.js、不生成正式 GLB，测试后临时目录自动清理。

### 7.2 版本策略单元测试（FIX-02 建立 / FIX-03 扩充至 30 项）

`scripts/test_version_policy.py` / `scripts/test_version_policy.mjs` **直接导入生产策略模块**，各 30 项：原 16 项（正确版本、LTS 后缀、错误主/次/修订版本、多余版本段、非法后缀、空值与非字符串）+ FIX-03 新增 14 项边界（`4.5.10\n`、`4.5.10\r\n`、`4.5.10 LTS\n`、`4.5.10 `、` 4.5.10`、`4.5.10\tLTS`、`0.160.0\n`、`0.160.0\r\n`、`0.160.0 `、` 0.160.0`、全角数字×2、阿拉伯-印度数字×2）。两侧一一对应、语义一致。不需真实 Blender / Three.js 运行时。任一项 FAIL → 非零退出码。

> 任务书边界表 12 行按适用工具展开为 14 个测试用例：换行/CRLF/LTS+换行/前后空格/tab 共 10 行仅单侧适用，全角与阿拉伯-印度两行两侧均适用（各 2 项）。

### 7.3 静态检查（FIX-03 扩至 30 项）

`static_check.mjs` 共 30 项：A17/A18 检查两个生产脚本**真实 import + 调用**策略函数、无内联重复实现、版本错误在导入/解析前中止；A19 检查 `validate_evidence.mjs` 使用同一策略模块；A21 检查两个单测直接导入生产模块；A22 检查策略模块严格边界；A15/A16/A20 保留 FIX-01 证据校验回归。**FIX-03 新增 A23–A30**：A23 Python `re.fullmatch()` 全串匹配（拒绝 `re.match`/`$`/`re.compile`）；A24 JS `fullConsume` 整串消费校验（无 `$` 锚点、模式体不加锚）；A25 两侧仅 ASCII `[0-9]` 且代码无 `\d`；A26（**FIX-04 精确化**）两套单测用例数恰好 30、ID 唯一且 P1–P30/J1–J30 连续完整、原 16 项与新增 14 边界逐项存在且 expected 值正确——不再是宽松的 `>=28`；A27 单测仍直导生产模块、无本地重复实现；A28 生产脚本仍调用共享策略；A29 版本不符仍在导入/解析前中止；A30 无旧内联逻辑回退且校验器 `fix=FIX-03`。

**FIX-04 A26 负向验证**：在临时副本中分别移除一个测试 ID、复制产生重复 ID、篡改一个边界用例 expected → A26 均判 FAIL（exit 1）；干净副本基线 A26 PASS。正式生产文件与单测未被修改，临时产物已删除。

> 以上全部为准备/验证工具测试，不构成真实几何验证。阶段 B 尚未执行；Sculta 建模、GLB、几何观测、Blender 导入、Three.js 解析、WebGL 渲染均为 `NOT_TESTED`。
