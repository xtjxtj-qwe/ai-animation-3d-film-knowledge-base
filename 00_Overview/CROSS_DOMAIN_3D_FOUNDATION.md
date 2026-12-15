# 跨领域三维技术底座

| 项目 | 内容 |
|------|------|
| 文档 ID | OVERVIEW-CROSS-DOMAIN-FOUNDATION |
| 版本 | V1.0 |
| 建立日期 | 2026-12-15 |
| 建立阶段 | 第十六阶段 · 跨领域三维基础体系规划 |
| 状态 | ACTIVE |
| 配套文档 | `MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md` |

---

## 0. 底座的定义与边界

"技术底座"指**与领域无关、可被机械/建筑/桥梁/地形/城市/人物车辆共同调用**的能力。判断标准只有一条：如果换一个领域后代码要重写，它就不是底座，是领域模块。

底座建设的第一原则：**能复用已有机械阶段的成果就不重新造轮子。** 但复用必须是"接口级复用"，不是"概念级类比"——参见第 5 节的红线说明。

能力状态三分法：

| 状态 | 含义 | 判定依据 |
|------|------|----------|
| **EXECUTABLE** | 有可执行模块，任一领域可直接 require/import 并跑通 | 仓库内有源文件路径，且有测试或运行日志 |
| **DOC_ONLY** | 只有文档与约定，没有可执行实现 | 只有 `.md` 说明 |
| **MISSING** | 文档与实现都没有 | 无 |

---

## 1. 十项共用能力总表

| # | 能力 | 状态 | 可执行实现（真实路径） | 主要复用方 |
|---|------|------|------------------------|-----------|
| 1 | 三维坐标、单位、比例与空间变换 | EXECUTABLE（机械模板）+ EXECUTABLE（建筑新实现） | `experiments/MechanicalAnimationGeneralization01/template/coordinate_adapter.js`；`experiments/ArchitectureFoundation01/src/core/units.js` | 全部 |
| 2 | 几何建模、拓扑与网格 | DOC_ONLY（建筑侧） | `00_Overview/MECHANISM_SCENE_TEMPLATE.md`（几何约定部分）；建筑侧构件为盒体参数化，无通用网格工具 | 全部 |
| 3 | 材质、纹理与表面表现 | DOC_ONLY | `00_Overview/TECH_BASELINE.md`、各阶段场景内联材质定义 | ARCH-11、TERR-06、CITY-07 |
| 4 | 场景层级、对象注册与资产管理 | EXECUTABLE | `template/scene_object_registry.js`；`ArchitectureFoundation01/src/core/model.js`（组件表 + `componentsByType`） | 全部 |
| 5 | 装配关系、空间约束与对象定位 | EXECUTABLE（关系表）+ EXECUTABLE（干涉初筛） | `ArchitectureFoundation01/src/core/model.js`（`relations`，332 条支承关系）；`experiments/MechanicalSpatialAssembly01/reusable/spatial_validation`（AABB 干涉） | ARCH、BRDG、CITY、ACT |
| 6 | 时间轴、关键帧与程序化动画 | EXECUTABLE | `template/timeline_controller.js`；`ArchitectureFoundation01/src/runtime/assembly.js`（smoothstep / phaseAt / explodeAt / frameState） | 全部 |
| 7 | 摄像机、灯光、渲染与后期 | EXECUTABLE（相机）+ DOC_ONLY（灯光/后期） | `template/camera_controller.js`；`ArchitectureFoundation01/src/runtime/views.js`（`fitOrtho` 正交取景适配）；灯光与后期仅文档 | 全部 |
| 8 | 基础碰撞、物理交互与约束概念 | EXECUTABLE（机械专用，**不可跨域直用**） | `experiments/MechanicalMultiMechanismPhysics01`、`MechanicalPhysicsInteraction01` | 仅机械 |
| 9 | 场景自动构建与模块化复用 | EXECUTABLE | `SCENE_AUTO_ASSEMBLY_GUIDE.md` + `MechanicalSceneAutoAssembly01`；`ArchitectureFoundation01/src/components/members.js`（按轴网/楼层批量生成） | 全部 |
| 10 | 自动测试、画面检查与质量分级 | EXECUTABLE | `ArchitectureFoundation01/tests/`（Node 22 项 + 浏览器 10 项）；`src/validation/grading.js`（六级标签）；`00_Overview/QC_THRESHOLDS.json` | 全部 |

统计：EXECUTABLE 7 项、DOC_ONLY 3 项、MISSING 0 项。**底座不缺"有没有"，缺的是"跨域验证"**——第 6 节列出每项能力的跨域验证状态。

---

## 2. 逐项说明

### 2.1 三维坐标、单位、比例与空间变换

- 统一约定：**数据层用 mm（整数优先），场景层用 m**；坐标系 **z-up**；右手系；原点取建筑/场景的轴网交点或场地基准点；`±0.000` 为室内地坪。
- 机械模板的 `coordinate_adapter.js` 已实现 mm↔m 与轴序转换（y-up ↔ z-up），可直接复用。
- 建筑侧在 `src/core/units.js` 中重新实现了最小集合（`mm2m`、`round`、轴序常量），原因是建筑模型不需要机械的关节链变换，直接复用会引入无关依赖。
- **跨域注意**：桥梁/地形/城市共用同一约定；地形高程允许负值，但 `±0.000` 仍指建筑室内地坪，地形零点需在场景配置中显式声明 `datum_level_mm`，禁止隐式假设。

### 2.2 几何建模、拓扑与网格

- 现状：建筑构件全部是**参数化盒体**（`box(min, max)`），没有通用网格工具、没有布尔运算、没有倒角。
- 允许的简化：教学级模型用盒体表达梁柱板墙是合理的；**不允许**的简化是把曲面构件（拱、索、壳体）也当盒体近似后声称结构正确。
- 待补：通用 `mesh` 工具（顶点/面/法线）、非盒体构件（圆柱、拉伸、旋转体）、LOD 生成。归属 Stage 17 前的底座补课。

### 2.3 材质、纹理与表面表现

- 现状：只有内联颜色 + 少量 `transparent/opacity`，没有材质库、没有贴图、没有 PBR 参数规范。
- 已确立的一条表达边界（Stage 16 实践）：**"教学剖视"必须显式声明**。建筑外墙用 `opacity 0.34 + depthWrite:false` 是为了让框架透出，属于教学剖视，不是玻璃幕墙；文档与 HUD 中必须写明，禁止当作真实外观。
- 待补：材质命名规范、构件类型→材质映射表、贴图与 UV 规则（ARCH-11 / TERR-06 负责落地）。

### 2.4 场景层级、对象注册与资产管理

- 机械模板：`scene_object_registry.js` 提供 `register/get/forEach/dispose`。
- 建筑实现：`model.components` 为**唯一数据源**，三维场景（Three.js）、二维图纸（SVG）、校验（checks）三者全部从同一模型派生，不允许任何一方私有几何。
- 资产命名：`<类型前缀>-<层/轴>-<方位>`，例：`COL-F2-B3`、`BMX-F1-B-C`、`SLB-F3-A-B`、`WAL-F2-N`。命名参与 `model.hash` 计算，改名即视为模型变更。

### 2.5 装配关系、空间约束与对象定位

- 建筑实现的关系表是**显式声明**的六类支承/连接关系：基础-柱、梁端-柱、板-梁、墙-柱（共 332 条），每条记录 `type / from / to / contact`（接触面中心与法向）。
- 这张表的价值：它让"结构是否成立"变成可计算问题，而不是看图判断。`checks.js` 的 C 组与 `grading.js` 的等级判定都依赖它。
- 干涉初筛沿用阶段八的 AABB 方案：能发现"两个构件占同一空间"，**发现不了**网格级穿透、薄壁穿插、斜面接触。
- 待补：约束求解（点到面、共线、共面）、装配顺序与可装配性检查（BRDG-10 需要）。

### 2.6 时间轴、关键帧与程序化动画

- 机械模板 `timeline_controller.js` 提供确定性帧定位。
- 建筑实现 `assembly.js` 提供：`smoothstep`、`phaseAt(frame)`（assembled→explode→reassemble）、`explodeAt(frame)`、`offsetFor(component)`（按构件类型的拆解位移向量 + `level_steps_mm` 逐层错位）、`frameState(frame)`（含位置哈希）。
- **确定性要求**：同一帧号必须给出逐位一致的位置哈希（`a2412d9c`/`4d18b640`/`ff6f1308` 等），Node 与浏览器必须一致（B4/B5/B7 已验证）。
- 待补：时间轴与 Remotion 的组合（目前影片走 CDP 逐帧 + ffmpeg，Remotion 侧仅文档）。

### 2.7 摄像机、灯光、渲染与后期

- 已实现四种视图的相机与裁切：`overview`（透视，自动按 `explodedEnvelope` 取景，保证炸开后不出画）、`plan`（正交俯视 + 剖切面）、`elevation`（正交正视）、`section`（正交 + 剖切）。
- `views.js::fitOrtho` 解决正交相机的取景适配问题（正交没有透视缩放，必须按包围盒算 frustum）。
- 灯光：单一方向光 + 环境光，无阴影质量规范。后期：无（不做调色、不叠加辉光）。
- 待补：灯光预设（昼/夜/阴）、阴影参数基线、后期链路（Remotion/HyperFrames 侧）。

### 2.8 基础碰撞、物理交互与约束概念

**这是最容易误用的一项，单列红线：**

- 机械侧已有：接触/摩擦/驱动的简化求解、多机构互锁（Stage 14/15）。这些实现的假设是**刚体 + 已知运动副 + 已知驱动**。
- 建筑、桥梁、地形、城市**没有**可动机构，也不需要刚体求解；它们需要的是**静力合理性**（谁支承谁、传力路径是否连续），这由 2.5 的关系表覆盖。
- 因此：**不得把机械运动学/物理模块当作通用物理系统**。给建筑加"重力堆叠"、给桥梁加"索力求解"、给地形加"滑坡模拟"，都属于越界，必须留到统一进阶阶段并单独验证。

### 2.9 场景自动构建与模块化复用

- 建筑实现是"轴网 + 楼层 + 构件规则"三层驱动：给定 `x_spans / y_spans / levels / structure`，自动生成 221 个构件与 332 条关系，无任何硬编码坐标。
- 复用验证：`config/variants.js` 的 `variant_wide`（90 构件 / 21000×15000×8400）与 `variant_tall`（207 构件 / 14400×9600×17700）在同一套代码下通过全部检查，证明参数化真实有效，而非"改一个数字就崩"。
- 待补：构件族库（门窗、楼梯、幕墙）、规则的可组合性（多规则叠加时的冲突消解）。

### 2.10 自动测试、画面检查与质量分级

- 三层测试：Node 单元/集成（22 项，含模型、检查、图纸、变体、确定性）→ 浏览器 QA（10 项，含 WebGL 就绪、模型对齐、四视图、帧一致、拆解曲线、画面有效性、等级一致）→ 渲染产物校验（ffmpeg 流信息、帧数、哈希、contact sheet）。
- 分级：`grading.js` 按检查分组计算标签，**等级只能由检查结果推导，不能由作者声明**。
- 待补：像素级画面检查（当前"非空白"用文件字节数代理，`>22000B`，属弱代理）、跨设备渲染一致性、性能基线回归。

---

## 3. 工具职责边界（避免重复建设）

| 工具 | 唯一职责 | 明确不负责 | 当前落地方式 |
|------|----------|-----------|--------------|
| **Blender** | 建模、场景组织、资产制作（.blend 源 + 导出 glb/fbx） | 不做实时交互、不做影片时间轴、不承担校验逻辑 | 本阶段建筑为纯参数化代码建模，未引入 Blender 源文件；Blender 管线在 ARCH-10（门窗/幕墙）与 ACT-01（人物）起正式启用 |
| **Three.js** | 实时三维表达与交互（浏览器内场景、视图、剖切、关系线） | 不做资产管理、不做影片编码、不做几何生成以外的数据校验 | `src/scenes/building_scene.js`，只读引用 `Mechanical3DRenderingHyperFrames01/src/three.min.js`（r150+，全局 `window.THREE`） |
| **Remotion** | 影片时间轴编排与合成（React 组件化镜头、字幕、转场） | 不承担三维几何、不做物理 | 本阶段未使用；短样片走 CDP 逐帧 + ffmpeg |
| **HyperFrames** | 制作流程与官方运行时（确定帧驱动、批量渲染） | 不做建模、不做实时交互 | 沿用阶段十一/十二的运行时经验；本阶段用同构的 `seekFrame` 协议保持兼容 |

**防重复建设约定**：

1. 几何的**唯一来源**是参数化模型（`src/core/model.js`）；Blender 若介入，只允许"导出为资产"，不允许出现"Blender 里改一遍、代码里再改一遍"的两份几何。
2. 摄像机的唯一来源是 `views.js` 的视图定义；Remotion 侧只做"剪辑与合成"，不重新定义机位。
3. 时间轴的唯一来源是 `assembly.js::frameState`；任何工具都必须能通过 `seekFrame(n)` 复现同一画面。

---

## 4. 跨域接口协议（实现前先定，不许临时商量）

| 协议项 | 约定 | 违反后果 |
|--------|------|----------|
| 单位 | 数据 mm，场景 m，配置里所有长度字段以 `_mm` 结尾 | 尺度错 1000 倍，图纸与场景不一致 |
| 坐标 | z-up，右手系，`±0.000` = 建筑室内地坪 | 建筑与地形拼不上 |
| 基面 | 地形必须显式声明 `datum_level_mm`；桥梁必须声明 `deck_level_mm` | 桥面与路面错台 |
| 轴网 | 建筑：`x_spans/y_spans` + 轴号（1..n / A..n）；桥梁：`pier_stations`；城市：`road_network` | 无法做跨域对位检查 |
| 资产命名 | `<TYPE>-<层级>-<位置>`，全大写类型前缀 | 无法检索与复用 |
| 关系表达 | `{type, from, to, contact:{point, normal, area}}` | 无法计算结构合理性 |
| 帧号 | 整数帧，0 起；`fps` 必须在配置中声明 | 时间轴不可复现 |
| 等级 | 只能由 `grading.js` 同构逻辑计算 | 真实性虚高 |

---

## 5. 复用红线（写进评审清单）

1. **运动学模块 ≠ 通用物理**。机械的齿轮/连杆/凸轮求解器只服务机械；跨域复用物理必须先建独立模块并单独验证。
2. **盒体简化 ≠ 几何正确**。盒体可以表达梁柱板墙，不能表达拱、索、壳体、曲面幕墙；后者必须换几何类型。
3. **AABB 通过 ≠ 无干涉**。AABB 只能作为初筛，报告里不得写"已验证无碰撞"。
4. **视觉像 ≠ 结构对**。画面检查通过不能替代结构关系检查；两者是并列证据，不是替代证据。
5. **同一模型多视图 ≠ 多模型**。图纸必须由模型派生（provenance 可回溯），不允许"另画一套图凑一致"。

---

## 6. 跨域验证状态（诚实清单）

| 能力 | 机械验证 | 建筑验证 | 桥梁 | 地形 | 城市 | 人物车辆 |
|------|----------|----------|------|------|------|----------|
| 单位与坐标 | ✅ 阶段十二 | ✅ 本阶段（mm/m、z-up） | — | — | — | — |
| 对象注册 | ✅ | ✅（221 构件表） | — | — | — | — |
| 装配关系 | ✅（运动副） | ✅（332 条支承） | — | — | — | — |
| 时间轴 | ✅ | ✅（120 帧确定性） | — | — | — | — |
| 相机视图 | ✅ | ✅（4 视图） | — | — | — | — |
| 自动构建 | ✅ | ✅（3 变体） | — | — | — | — |
| 测试与分级 | ✅ | ✅（22+10+6） | — | — | — | — |
| 网格/材质/灯光后期 | 部分 | ❌ DOC_ONLY | — | — | — | — |

结论：底座在"机械 + 建筑"两域已被验证；其余四域尚未验证，**不得在路线文档中声称底座已跨域通用**。每次进入新域，必须先做一次"底座适配检查"（能否直接用、需要改哪一层、改完是否影响已有域），结果登记到本节。

---

## 7. 本阶段对底座的净增量

| 新增能力 | 位置 | 说明 |
|----------|------|------|
| 参数化轴网与楼层模型 | `src/core/grid.js`、`params.js`、`model.js` | 轴网/标高/截面驱动，无硬编码坐标 |
| 显式支承关系表 | `src/core/model.js` | 六类关系，接触面级精度 |
| 图纸生成与交叉校验 | `src/drawings/*` | 平面/立面/剖面 SVG + E1–E6 六项校验，provenance 可回溯 |
| 等级判定器 | `src/validation/grading.js` | 六级标签，由检查结果推导 |
| 视图与剖切系统 | `src/runtime/views.js`、`src/scenes/building_scene.js` | 四视图 + 正交取景 + 剖切面 |
| 拆解/重组时间轴 | `src/runtime/assembly.js` | 分层错位位移，逐帧哈希可复现 |
| 三层测试流水线 | `tests/`、`tools/` | Node 22 + 浏览器 10 + 渲染校验 |

以上七项中，前五项为**新底座候选**（桥梁/地形/城市可直接受益），后两项为工程流水线的复用与扩展。

---

## 8. 变更记录

| 日期 | 版本 | 变更 |
|------|------|------|
| 2026-12-15 | V1.0 | 首次建立：十项能力、状态标注、工具边界、接口协议、复用红线、跨域验证清单 |