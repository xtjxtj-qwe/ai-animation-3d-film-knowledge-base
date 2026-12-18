# VALIDATION_PLAN — TASK-SCULTA-03-GEOMETRY-02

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

### 5.1 版本门禁（FIX-01-B）

- 版本判定基于**实际报告值**，不依赖脚本注释或静态常量声明。
- Blender：`bpy.app.version_string` 的数字 triplet 必须精确为 `4.5.10`；`4.5.10 LTS` 的 LTS 为发行渠道标签、可接受，但 `4.5.11` / `4.6.0` 必须 FAIL。不匹配时 `import_blender.py` 写 `status=FAIL`、记录 `required_version` 与实际 `blender_version`、exit 4，且不执行导入。
- Three.js：`package.json` 实际版本 triplet 必须精确为 `0.160.0`；不匹配时 `parse_threejs.mjs` 写 `status=FAIL`、记录实际 `three_version`、exit 2，且不执行解析。
- `validate_evidence.mjs` 再次从 `blender_import.json` / `threejs_parse.json` 读取**实际版本**复核，任一不符即 FAIL，防止报告被错误标 PASS。

## 6. 证据完整性

`validate_evidence.mjs` 检查 11 项必需文件：存在、**字节数非空**、SHA256、GLB 头、Sculta exit 0、输入脚本 SHA 与 `run_meta.input_sha256` 一致、stdout observation、三份下游报告状态、下游实际版本。

### 6.1 非空规则（FIX-01-A）

- 唯一允许为空的必需文件：`evidence/raw/sculta/stderr.txt`。
- 其余 10 项必需文件必须存在且 `bytes > 0`；任一为空即 FAIL。
- 空文件在 manifest 中登记为 `status=PRESENT`、`bytes=0`、`empty_allowed=true`（stderr），不因空值单独导致失败。
- 缺失文件登记 `status=MISSING` 并 FAIL。

证据类型分为 `raw_machine`（用户本机原始输出）、`generated_check`（脚本输出）、`authored_input`（模型源）。人工回传摘要必须单独标注，不混入原始机器证据。

`PASS` 只表示证据完整、非空、版本匹配且三项下游检查通过；不替代几何质量判定，也不代表 WebGL 渲染。

## 7. FIX-01 合成测试口径

`scripts/synthetic_test.mjs` 用**纯合成数据**通过 `EVIDENCE_ROOT` 覆盖验证 `validate_evidence.mjs`，覆盖 10 个边界场景：全非空、stderr 空允许、Blender 日志空、Three.js 日志空、必需文件缺失、Blender 版本错误、Three.js 版本错误、输入 SHA 不一致、GLB 头错误、WebGL 非 NOT_TESTED。合成数据是字节桩，不运行 Sculta/Blender/Three.js、不生成正式 GLB，测试后临时目录自动清理。`import_blender.py` / `parse_threejs.mjs` 内部版本门禁因需真实运行时，由 `static_check.mjs` A17/A18 做结构回归。
