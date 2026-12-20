# Stage36 正式课程设计（STAGE36_CURRICULUM）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-01 / WP-02）
- 日期：2026-12-20（Asia/Shanghai）
- 任务分支：`audit/stage36-curriculum-design-01`（基线 `audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`）
- 性质：**课程设计文档，不是 Stage36 正式开发**。未创建 Stage36 开发分支、未创建桥梁模型/课程视频、未修改 `main` 与历史归档、未修改 GAP。
- 课程编号：**Stage36 / `BRDG-PROD-01`「桥梁工程三维表现、Cycles 渲染与 Remotion 成片」**
- 统一案例：跨平原河流三跨连续梁桥（母体为 Stage25 `CMP` 综合场景 221 构件 / 125 关系；只读引用 `DECK` / `ASM` / `CONB` / `ANIM` / `ENVP` 同源子集）
- 真实性上限（声明范围）：`STRUCTURE_VALIDATED` + 声明范围的 `KINEMATICS_VALIDATED` + `VISUAL_VALIDATED` + 表现层跨引擎一致性；**不宣称** `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`

---

## 1. 课程定位（WP-01 结论）

### 1.1 在 3D 学习路线中的位置

| 阶段 | 主题 | 与 Stage36 的关系 |
|---|---|---|
| Stage23（BRDG-01～04，已归档） | 桥梁类型与结构体系入门 | 只读知识来源；Stage36 不重讲桥型理论 |
| Stage24（BRDG-05～08，已归档） | 斜拉/悬索/下部结构/构件库 | 只读引用构件与关系语义；不重教、不修改 |
| Stage25（BRDG-09～14，已归档） | 桥面系、空间装配、施工阶段、环境、展示动画、综合验证 | **直接母体**：`CMP` 221 构件作为统一案例；Stage36 只读消费其模型/关系/时间轴 |
| Stage28（课程体系设计） | 地貌侵蚀 ERO-01～07 → Stage29～35 | 方法参考（数据契约、双引擎分工、真实性分层、五层递进）；Stage36 不继承其地形/侵蚀内容与 GAP |
| Stage35（ERO-07，已归档） | 地貌侵蚀三维表现与 45 s 成片 | **方法参考**（同源契约、Cycles 静帧、Three.js 查看器、Remotion 45 s）；不把 Stage35 的"已归档"当作 Stage36 自身的验证 |
| **Stage36（本阶段，候选）** | **桥梁工程三维表现、Cycles 渲染与 Remotion 成片** | 桥梁域第一个"表现/渲染/成片/跨引擎一致性"综合阶段 |
| Stage37～41（候选） | 城市（CITY）与人物车辆（ACT） | 复用 Stage36 的契约方法、跨引擎检查器、成片模板；Stage41 之后才讨论跨领域统一进阶 |

结论：Stage36 是**桥梁域的"综合表现/成片"阶段**，不是桥梁基础重学，不是结构力学阶段，不是 Stage25 返工。它把 Stage24/25 的模型资产第一次完整走通"契约 → Blender → Three.js → Cycles → Remotion → 成片 → 跨引擎验收"的生产链。

### 1.2 与 Stage24 / Stage25 桥梁基础课程的区别（不重复清单）

| 内容 | Stage24 / Stage25 已教 | Stage36 处理方式 |
|---|---|---|
| 桥型分类、受力体系概念 | Stage23/24 已教 | **不重教**，只作为镜头脚本的结构解释依据 |
| 参数化构件库、几何生成公式 | Stage25 已实现并验证 | **不重做**，只读 `stage25_model_dump.json` 子集 |
| 桥面系/装配/施工阶段数据 | Stage25 已建（DECK/ASM/CONB/ANIM/ENVP） | **只读复用**，转成 `bridge-visualization-v1` 契约 |
| 浏览器 QA、时间轴、图层 | Stage25 已做（46/46 QA） | **不重复教学**，Stage36 只教"同源回读 + 逐元素数值对照 + 负向篡改" |
| 桥梁 Blender 几何/装配验证 | Stage25 已有（9 collection / 1594 对象） | **不重复**，Stage36 教"可渲染化重建 + 材质/灯光/相机" |
| **新增** | — | 同源契约、教学级 PBR 材质、灯光、4 类机位、Cycles 静帧/短序列、Three.js 离线镜头、Remotion 6 章节成片、三向一致性验收 |

### 1.3 继承的已验证能力（可直接使用，不再重复验证）

1. 归档资产只读可读：Stage24 `.blend`（`0c10a2b6…`）、Stage25 `.blend`（`1bfb62a4…`，9 collection / 1594 对象 / 45 材质）、`stage25_model_dump.json`（归档 blob `46671bca…`）。
2. 工具链端到端已验证（`Stage36PipelineValidation`，2026-12-20）：Blender 4.5.10 后台脚本 → 真实 GLB 导出 → Chrome 159 `GLTFLoader`（Three.js r160）→ 数值对照 → `@remotion/three` `<ThreeCanvas>` 逐帧相机/模型动画 → Remotion 4.0.550 H.264 MP4（12 s / 1920×1080 / 30 fps / 360 帧）→ FFmpeg 9.1 完整解码与全帧校验 → 重复渲染 SSIM（min 0.998611 / mean 0.999192）。
3. 坐标系/单位换算已验证：Blender `(x,y,z)` Z-up → Three.js `(x,z,-y_b)` Y-up；位置误差 0 m、AABB 误差 8.97e-08 m、旋转误差 2.98e-08 rad（阈值 1e-5 m / 1e-4 rad）。
4. 运行时锁定：Node v22.23.2 + npm 10.9.8、Remotion 4.0.550、React 18.3.1、Three.js 0.160.0、@react-three/fiber 8.18.0、TypeScript 5.6.3、FFmpeg 9.1、Python 3.13.16。
5. Cycles 基线：CPU 静帧（960×540 / 32 samples / 8.52 s）与 6 帧序列（640×360 / 16 samples / 10.79 s）PASS；CUDA 仅极小 smoke（320×180 / 4 samples / 0.60 s）；OptiX 未测。
6. 资产台账：57 条原始记录（45 VERIFIED / 9 PENDING / 3 REJECTED）+ 5 条验证专用资产；Remotion 许可条件已记录。

### 1.4 尚未掌握、不得当作已学会的能力（教学必须从零建立）

| 能力 | 现状证据 | 在 Stage36 中的处理 |
|---|---|---|
| 桥梁场景的教学级 PBR 材质（混凝土/钢/沥青/水/地形） | 桥梁域为零，仅验证用 4 个纯色测试材质 | L03 从零教学，程序化材质，无外部贴图 |
| 灯光与构图（太阳/环境/补光/4 类机位） | Stage25 归档无 camera/light（0 cameras / 0 lights） | L04 + L07 从零教学 |
| Cycles 桥梁静帧/序列 | 全库仅 Stage35 2 张静帧（frame 0/6） | L07 静帧 ≥3 + 短序列 ≥36 实际帧（可降级披露） |
| 跨引擎逐元素一致性 | 桥梁域只有对象数/几何级检查，无逐元素数值对照 | L05 + L06 + L10 建立检查器与负向测试 |
| 同源契约 `bridge-visualization-v1` | 不存在，需新建 | L01 设计并实现 schema + 契约测试 |
| Remotion 桥梁成片（1920×1080 / 45–60 s / 6 章节） | Stage23 仅 12 s/1280×720 旧短片；Stage25 未接入 | L08～L10 完整教学 |
| 音频/字幕/图形包装 | 归档音频存量 0；无字幕规范 | L09：字幕/图形从零；音频默认无音频策略 |
| 物理/工程结论 | 无任何受力/荷载/规范计算 | **不教、不做、不宣称** |

### 1.5 学完后学习者应真正具备的能力

1. 能把 Stage25 只读资产整理成跨引擎同源契约（单位 mm→m 单一换算源、Z-up→Y-up 映射、命名/层级/关系/材质分组/相机/时间轴），并用 schema + 正负向测试验证。
2. 能在 Blender 中从契约**渐进**重建可渲染桥梁场景（blockout → 主体 → 细部），配置 5 类教学级 PBR 材质、灯光与 4 类机位，交付可重开、可复现的 `.blend`。
3. 能实际执行 Cycles 静帧与短序列渲染，记录硬件/采样/降噪/耗时，按规则降级并如实披露覆盖范围。
4. 能完成 Blender→Three.js 的真实 GLB 传递与数值对照，构建 Three.js r160 查看器，做运行时回读、QA ≥30 项、负向篡改与离线镜头捕获。
5. 能用 Remotion 4.0.550 编排 45–60 s / 1920×1080 / 30 fps / 6 章节成片（字幕、图形包装、3D 镜头合成、完整解码）。
6. 能独立执行三向一致性验收与人工视觉验收，准确区分已验证/未验证/GAP，拒绝把"好看/能动/两引擎画面相似"当作物理或工程正确。

### 1.6 明确不教 / 不做（OUT_OF_SCOPE）

- 桥梁基础重建（桥型分类、构件库入门、参数化建模公式）——Stage24/25 已教。
- 结构力学、荷载/索力/找形/应力/挠度/抗震/抗风/疲劳计算、规范验算、施工图/审图、IFC/BIM——全部禁止，保持上游 GAP OPEN。
- 真实施工仿真（CONB 只做程序化运动学演示，标注"非真实仿真"）。
- 地形 DEM/GIS/水文/侵蚀求解（属 Stage35 与上游）。
- 商业贴图/HDRI/音乐/字体下载、AI 生图/生视频作为课程资产（外部候选均 REJECTED）。
- 全片 Cycles 渲染、ProRes/透明通道/多语言母版（OPTIONAL，非硬门槛）。

---

## 2. 课程总览（6 模块 / 10 课 / 一个贯穿项目）

| 模块 | 课次 | 课程名称 | 建议学时 | 主要产出 | 对应 WP-02 主题 |
|---|---|---|---:|---|---|
| **M0 基线与同源契约** | L01 | 桥梁三维场景与空间结构组织 | 3.0 | `bridge-visualization-v1` schema、场景清单、契约测试、空间规划图 | ① 场景与空间结构组织 |
| **M1 Blender 场景与镜头** | L02 | Blender 桥梁主体建模（契约驱动的可渲染重建） | 3.0 | 构建脚本、P1–P4 `.blend` 快照、几何检查报告 | ② 桥梁主体建模 |
| | L03 | 构件、材质与结构细节 | 3.0 | 5 类 PBR 材质库、细节分级、材质对照表 | ③ 构件、材质与结构细节 |
| | L04 | 摄像机、构图与镜头语言 | 2.5 | 4 类机位 rig、构图/分镜草图、镜头表 | ④ 摄像机、构图与镜头语言 |
| **M2 资产传递与实时表现** | L05 | Blender 与 Three.js 资产传递 | 2.5 | GLB 导出、映射表、数值对照 JSON（≤1 mm） | ⑤ 资产传递 |
| | L06 | Three.js 实时三维表现 | 3.0 | 查看器、QA ≥30 项、运行时回读、离线镜头 ≥150 帧 | ⑥ 实时三维表现 |
| **M3 离线光照与渲染** | L07 | Blender Cycles 光照与渲染 | 3.0 | ≥3 静帧 + 短序列 ≥36 实际帧、渲染日志、降级说明 | ⑦ Cycles 光照与渲染 |
| **M4 成片与包装** | L08 | Remotion 镜头编排与动画 | 3.0 | Remotion 工程、6 章节时间轴、分镜表、镜头来源表 | ⑧ Remotion 镜头编排 |
| | L09 | 音频、字幕、图形包装 | 2.0 | 字幕稿（≥12 条）、2D 信息图、音频策略声明 | ⑨ 音频、字幕、图形包装 |
| | L10 | 最终三维工程展示视频 | 3.0 | 45–60 s 成片、三向一致性报告、人工验收记录、交付包 | ⑩ 最终展示视频 |
| **M5 综合验收（贯穿收口）** | L10 + 各课门禁 | 跨引擎一致性 / 回归 / 保护检查 / GAP | 0（贯穿，不单列学时） | 验收矩阵、回归报告、GAP 清单 | WP-08 |

**合计：10 课 / 6 模块 / 教师指导 28.0 学时**（L01–L10 = 3.0+3.0+3.0+2.5+2.5+3.0+3.0+3.0+2.0+3.0 = 28.0，含跟做）。

**模块小计**：M0 = 3.0；M1 = 8.5（L02 3.0 + L03 3.0 + L04 2.5）；M2 = 5.5（L05 2.5 + L06 3.0）；M3 = 3.0；M4 = 8.0（L08 3.0 + L09 2.0 + L10 3.0）；M5 = 0（不单列学时）。**M5 综合验收贯穿各课门禁与 L10 收口，不额外增加 0.5 学时**，因此总计 28.0 学时。

**学习者总投入 36–48 小时** = 教师指导 28.0 学时 + 独立练习、故障注入与项目整合约 8–20 小时。两者口径不同、不得混淆：28.0 学时是课程表/波次统计的指导学时；36–48 小时是学习者总投入估算（含课外独立完成时间）。

### 2.1 排序理由（含对预检候选模块顺序的修订说明）

1. **契约先行（L01）**：先锁单位/坐标/命名/关系/只读边界，后面所有软件都从同一清单读取，避免"每个引擎各建一套"。
2. **Blender 建模→材质→镜头（L02–L04）**：先有可渲染主体，再谈质感与构图；镜头表先于渲染，避免"先渲染再找角度"。
3. **传递与 Three.js 提前到 Cycles 之前（L05–L06）**：预检候选把 Cycles 放 M2、Three.js 放 M3；本设计按"先同源数值验证、再离线渲染"调整——GLB 传递与回读是数值可验证的硬门，先通过它，Cycles 才是"同一场景的质量镜头"而不是"另一个无法对照的孤立输出"。
4. **Cycles 不阻塞主线（L07）**：Cycles 耗时长且允许降级；放在传递验证之后、Remotion 之前，作为可并行的质量镜头来源，即使降级也不阻塞成片。
5. **Remotion 最后编排（L08–L10）**：分镜、字幕、包装、成片与验收收口。
6. **M5 验收贯穿**：每个模块都有自动化检查与人工门禁，L10 做最终收口，不把验收堆到最后。

### 2.2 课程间衔接自检（重复 / 断层 / 难度跳跃）

| 检查项 | 结论 | 处理 |
|---|---|---|
| 与 Stage24/25 重复 | 无重复：桥型/构件库/参数化/装配/施工数据/浏览器 QA 均只读复用 | 每课"先修知识"显式引用上游；不重讲 |
| 与 Stage28/29–35 重复 | 无重复：Stage28 体系是地貌侵蚀（ERO），Stage36 是桥梁表现/成片 | 仅复用方法（契约/真实性分层/双引擎分工） |
| 与 Stage35 重复 | 无重复：Stage35 是地形侵蚀表达；Stage36 是桥梁域 | 不继承 Stage35 GAP，不把其归档当自身验证 |
| L01→L02 断层风险 | 契约是 JSON/数据，建模是 Blender 操作 | L02 第 1 步用 3 个构件的最小清单做"契约→对象"演示，再扩到全量 |
| L04→L05 断层风险 | 镜头是 Blender 概念，传递是导出/坐标 | L04 交付的相机参数直接进契约 `cameras`，L05 验证相机换算 |
| L06→L08 断层风险 | Three.js 查看器 ≠ Remotion 合成 | L08 用已验证的 `@remotion/three` `<ThreeCanvas>` 路径，并提供离线帧接入备选 |
| L07 难度跳跃 | Cycles 采样/降噪/时间预算对初学者偏难 | 给固定预设（CPU 基线 32–48 samples + OIDN）+ 时间盒 + 降级模板；不要求调参研究 |
| L09 音频边界 | 无授权音频可用 | 默认无音频；图形/字幕为主；可选原创合成需登记许可/SHA |

---

## 3. 每课详细设计

> 字段统一：课程目标 / 先修知识 / 核心知识点 / 具体操作 / 实践练习 / 交付成果 / 自动化检查 / 人工验收标准 / 常见错误 / 学习资料。
> 所有课程共用贯穿项目 `BRIDGE-S36`（见 `FINAL_PROJECT_SPEC.md`），每课产出对应项目阶段快照。

### L01 桥梁三维场景与空间结构组织（M0，3.0 学时）

- **课程目标**：理解"同源契约"为何是跨引擎生产的前提；能把 Stage25 `CMP` 只读资产整理成 `bridge-visualization-v1` 场景清单；建立统一坐标、单位、原点、命名与空间结构组织。
- **先修知识**：Stage25 构件/关系/装配基础（BRDG-09～12）；JSON/Schema 基础；三维坐标与包围盒概念。
- **核心知识点**：单一真源与派生关系；mm→m 单一换算源；Z-up→Y-up 映射 `(x,y,z)_b → (x,z,-y_b)`；原点定义（桥轴线起点桥台中心地面投影）；构件 ID/名称/层级/关系（`contains` / `supports` / `adjacent` 等表达语义，非力学连接）；场景清单字段（units / coordinate_system / origin / components / relations / materials / cameras / timeline / source_hashes）；只读边界与哈希台账。
- **具体操作**：① 读取 `stage25_model_dump.json` 只读子集（`CMP` 221 构件 / 125 关系），筛选在镜构件 ≥120；② 编写 `build_contract.mjs` 生成 `contract/bridge-visualization-v1.json`；③ 编写 JSON Schema 与正/负向测试（≥20 项：缺字段、错单位、重名、悬空关系、非法坐标、篡改坐标）；④ 输出空间结构规划图（桥跨/墩位/构件分组/镜头方向）与命名规范表。
- **实践练习**：从 221 构件中选 30 个构件手工核对 ID/位置/父级/材质分组，与契约逐项比对；故意改错 3 处（单位、重名、坐标），确认测试能报错。
- **交付成果**：`contract/bridge-visualization-v1.json`、`schema/bridge-visualization-v1.schema.json`、`tests/contract_test.mjs`（≥20 项）、`docs/SPATIAL_PLAN.md`、`docs/NAMING_AND_UNITS.md`、只读哈希台账。
- **自动化检查**：schema 校验通过；契约测试 ≥20 项全 PASS（正/负向）；构件数/ID/关系与源数据子集逐项一致；源数据与产物 SHA-256 记录；负向篡改 100% 检出。
- **人工验收标准**：能口头/书面解释"为什么所有引擎都从契约读、而不是各自导出"；命名规范 100% 可执行（抽查 20 个对象名）；空间规划图能对应到 4 类机位；无"复制归档当新原始资产"的表述。
- **常见错误**：每个引擎各建一套坐标；mm 与 m 混用；把关系类型当力学连接；忽略原点/轴映射；把 `ENVP` 全量 219 构件直接塞进清单导致范围失控。
- **学习资料**：`STAGE36_PROPOSED_CURRICULUM.md` §1/§5；`STAGE36_PREFLIGHT_REPORT.md` §2；`Stage36PipelineValidation/BLENDER_ASSET_TEST_REPORT.md`（轴/单位/GLB 往返）；`Stage36PipelineValidation/BLENDER_THREEJS_TRANSFER_REPORT.md`（数值对照阈值）；`experiments/BridgeFoundation01/STAGE25_REPORT.md`（只读，分支 `archive/stage25-bridge-foundation-01`）。

### L02 Blender 桥梁主体建模（契约驱动的可渲染重建）（M1，3.0 学时）

- **课程目标**：能在 Blender 4.5.10 中把契约清单**渐进**变成有层级、命名、原点、可渲染的主体场景；掌握 blockout→主体→细部的建模流程与几何检查；明确"不重教桥型/构件库，只做可渲染化重建"。
- **先修知识**：L01；Blender 基础操作（对象/集合/变换/修改器/父子层级）；Mesh 与法线概念。
- **核心知识点**：脚本驱动 vs 手工建模的取舍；collection 层级（9 collection 对齐）；对象原点与 pivot；父级/变换继承；几何简化与倒角/法线/合并拆分（用于可渲染化，不改变契约坐标）；blockout 阶段（P1 场地/轴线 → P2 下部 → P3 上部 → P4 桥面系）；对象命名规范 `S36_<GROUP>_<TYPE>_<NNN>`；几何失败/退化面/重复对象检查；`.blend` 可重开与哈希。
- **具体操作**：① 写 `scripts/build_scene.py`（Blender 后台 `--background --factory-startup`）：读契约 → 建 collection/对象 → 设原点/父子 → 材质槽占位；② 分 4 个阶段运行，保存 `stages/P1_blockout.blend` … `P4_deck.blend`；③ 导出 `assets/bridge_s36.blend`（最终）与 `stage25_subset_report.json`；④ 几何检查脚本：对象数=清单数、几何失败=0、包围盒误差 ≤1 mm、重名=0。
- **实践练习**：先只用 10 个构件（1 墩+1 梁+2 支座+桥面板）走通全流程；再扩到 ≥120 构件；手工修改 1 个构件尺寸并在契约中同步，验证检查器能发现不同步。
- **交付成果**：`scripts/build_scene.py`、`stages/P1–P4_*.blend`、`assets/bridge_s36.blend`、`reports/geometry_check.json`、`docs/MODELING_LOG.md`（每阶段为什么这样做）。
- **自动化检查**：Blender 退出码 0；对象数/名称/层级=清单；几何失败 0；包围盒最大误差 ≤1 mm；`.blend` 重开成功且对象统计一致；负向删对象/改名可检出。
- **人工验收标准**：抽查 10 个构件，能说出它在空间结构中的位置与父子关系；阶段快照齐全且能看出复杂度递增；无"一步生成完整桥梁"的脚本痕迹（脚本按阶段可分段运行）。
- **常见错误**：用 `bpy.ops` 依赖 UI 上下文导致后台失败；对象原点乱飞导致 GLB 变换错；直接生成全量不做 blockout；重名对象被 Blender 自动加 `.001` 掩盖问题；修改几何后不回写契约。
- **学习资料**：`Stage36PipelineValidation/scripts/generate_test_scene.py`（后台脚本范式）；`BLENDER_ASSET_TEST_REPORT.md`（导出/往返/命名）；`STAGE25_REPORT.md` §4–5（构件/装配语义）；Blender 4.5 Python API 文档（本地安装版）。

### L03 构件、材质与结构细节（M1，3.0 学时）

- **课程目标**：建立 5 类教学级 PBR 材质（混凝土/钢/沥青/水/地形），理解材质参数与视觉表达边界；完成构件细节分级与结构可读性处理。
- **先修知识**：L02；Principled BSDF 基础（Base Color / Roughness / Metallic / IOR / Normal）；sRGB 与线性颜色概念。
- **核心知识点**：教学级 PBR 与物理测量的区别（不宣称实测参数）；程序化材质（噪波/颜色渐变/凹凸）替代外部贴图；混凝土（粗糙度 0.75–0.9、微噪波凹凸）、钢（metallic 1.0、roughness 0.25–0.4）、沥青（深灰、粗糙 0.85–0.95）、水（粗糙 0.05–0.15、透射/反射取舍）、地形/植被（哑光、色差）；材质分组与命名（`MAT_S36_*`）；细节分级 LOD0/LOD1/LOD2（近景/中景/远景）与"哪些细节不做"（节点精细网格 OUT_OF_SCOPE）；材质在 Blender 与 Three.js 的映射（颜色空间/粗糙度/金属度）。
- **具体操作**：① 编写 `scripts/materials.py` 生成 5 类材质并赋给构件分组；② 对 6 个代表性构件（主梁、桥面板、护栏、支座、墩、水面）做近景检查；③ 建立 `docs/MATERIAL_MAP.md`（材质名→构件组→参数→引擎映射）；④ 输出 6 张材质测试渲染（Eevee 或 Cycles 低采样，仅测试）。
- **实践练习**：修改混凝土粗糙度/凹凸强度各 2 组，观察视觉差异并记录"参数→观感"关系；为护栏立柱做 LOD1 简化并保持包围盒 ≤1 mm 误差。
- **交付成果**：`scripts/materials.py`、`assets/bridge_s36.blend`（含材质）、`reports/material_check.json`、`docs/MATERIAL_MAP.md`、6 张材质测试图。
- **自动化检查**：材质数 ≥5 且命名合规；无外部贴图引用（扫描 `.blend` 外部依赖=0）；每构件恰有 1 个主材质；Blender↔Three.js 材质颜色/粗糙度/金属度误差在阈值内（线性颜色 ≤1e-5、粗糙度 ≤1e-5、金属度 0）。
- **人工验收标准**：不看标签能区分混凝土/钢/沥青/水/地形；近景下主梁/护栏/支座有可读细节；明确说出"材质是教学级近似，不是实测参数"。
- **常见错误**：下载外部贴图/HDRI（禁止）；材质只改颜色不改粗糙度导致"塑料感"；金属度设 1 但粗糙度 0 导致镜面假；水面做成不透明蓝板；忘记材质命名导致跨引擎映射丢失。
- **学习资料**：`04_Lighting_Materials_Rendering/` 知识条目；`STAGE36_PREFLIGHT_REPORT.md` §2.4（材质边界）；`ASSET_READINESS_REPORT.md`（`MAT-NEW-001` 准入规则）；`BLENDER_THREEJS_TRANSFER_REPORT.md`（材质数值对照字段）。

### L04 摄像机、构图与镜头语言（M1，2.5 学时）

- **课程目标**：能设计 4 类机位（总览/细节/侧视/俯视），理解焦距、机位高度、构图三分法与镜头运动节奏；把镜头设计写成可执行参数进入契约。
- **先修知识**：L02；摄影基础（焦距/FOV、景别、构图）；相机外参/内参概念。
- **核心知识点**：焦距与 FOV 换算（Blender `lens` mm ↔ 水平 FOV ↔ Three.js `PerspectiveCamera.fov`）；机位类型：① 总览建立镜头（高位斜俯 35–50 mm）② 梁端/支座细节（近景 50–85 mm）③ 施工侧视（低机位侧向 35 mm）④ 俯视/剖面（顶视 35–50 mm）；构图：桥轴线对角/水平线/引导线；镜头运动：推近/环绕/升降/横移，速度曲线 ease-in-out；镜头表字段（shot_id / 机位 / 焦距 / 起点-终点 / 时长 / 对应章节 / 状态语义）；相机插值与构件状态插值分轨。
- **具体操作**：① 在 Blender 中为 4 类机位建 camera rig 并截图；② 写 `contract/cameras.json`（帧索引化位置/目标/FOV）；③ 输出 `docs/SHOT_LIST.md`（≥18 镜，6 章节每章 ≥3 镜）；④ 验证相机换算：Blender 渲染 vs Three.js 同机位投影误差。
- **实践练习**：为"支座细节"设计 3 个不同焦距/角度的方案并对比；给一个 3 秒推近镜头写 ease-in-out 曲线并检查首尾帧不跳变。
- **交付成果**：`contract/cameras.json`、`reports/camera_conversion.json`、`docs/SHOT_LIST.md`、8 张机位构图截图。
- **自动化检查**：4 类机位全部可加载；相机位置/朝向/FOV 与契约误差 ≤1e-5；首尾帧连续性（相邻帧位移/角度变化 ≤阈值，无跳变）；负向改 FOV/帧率可检出。
- **人工验收标准**：4 类机位能明确区分且不穿模；镜头表每镜有目的（说明什么结构/关系）；构图无明显"主体被切/画面失衡"。
- **常见错误**：FOV 与焦距混用导致两引擎画面不一致；相机穿入桥面/地面；所有镜头同一机位；镜头运动线性匀速显得机械；把相机插值写成构件状态插值。
- **学习资料**：`02_Cinematography/` 条目；`STAGE36_PREFLIGHT_REPORT.md` §2.4（4 类机位定义）；`STAGE35_FIX01_FIX_C_CAMERA.md`（分支 `archive/stage35-ero-07`，相机对照方法）。

### L05 Blender 与 Three.js 资产传递（M2，2.5 学时）

- **课程目标**：掌握 GLB 导出/导入与数值对照，能定位并修复单位、坐标、层级、材质映射问题；交付可复现的传递链。
- **先修知识**：L01–L04；glTF 2.0 基本结构（node/mesh/material/accessor）；Three.js `GLTFLoader`。
- **核心知识点**：GLB 导出选项（`export_yup=True`、apply modifiers、材质/UV/法线、triangulate）；节点命名保留；Z-up→Y-up 映射；glTF 三角化导致的顶点数变化（透明披露）；对象数/名称/层级/变换/材质映射表；数值对照字段与容差（位置/AABB/旋转/缩放/材质颜色/粗糙度/金属度）；负向测试（删节点、改单位、改坐标）；哈希与可复现（确定性导出 SHA 一致）。
- **具体操作**：① Blender 导出 `assets/bridge_s36.glb`；② 写 `scripts/compare_transfer.py` 对照 Blender 侧数据与 GLB 解析结果（逐对象）；③ Three.js `GLTFLoader` 加载并回读对象清单；④ 输出 `reports/transfer_comparison.json`（max error、未匹配项=0）；⑤ 负向篡改 3 例验证检出。
- **实践练习**：手工把 GLB 中 1 个节点平移 0.01 m，运行对照脚本确认报错并定位；修复后复跑通过。
- **交付成果**：`assets/bridge_s36.glb`、`scripts/compare_transfer.py`、`reports/transfer_comparison.json`、`docs/TRANSFER_NOTES.md`（含顶点数变化说明）。
- **自动化检查**：对象数/名称一致；位置误差 ≤1 mm（目标 ≤1e-5 m）；AABB 误差 ≤1 mm；旋转误差 ≤1e-4 rad；未匹配项 0；负向 100% 检出；GLB SHA 记录且重复导出一致。
- **人工验收标准**：能解释"为什么 Blender 和 Three.js 对象数/顶点数可能不同但几何一致"；能说清 Y-up 映射公式；对照报告能直接指向差异对象。
- **常见错误**：导出忘记 Y-up 导致桥"躺倒"；修改器未应用导致 GLB 与 `.blend` 不一致；对象重名导致 glTF 节点合并；只比对象数不比坐标；顶点数变化被误判为错误。
- **学习资料**：`BLENDER_THREEJS_TRANSFER_REPORT.md`；`BLENDER_ASSET_TEST_REPORT.md`（GLB 统计/往返）；`PIPELINE_REPRODUCTION_GUIDE.md` 步骤 3–5；Three.js r160 `GLTFLoader` 文档（本地 vendor 同版本）。

### L06 Three.js 实时三维表现（M2，3.0 学时）

- **课程目标**：能用 Three.js r160 加载同源 GLB 与契约，构建可交互查看器，完成无头 QA、运行时回读、负向篡改与离线镜头捕获。
- **先修知识**：L05；JavaScript/ES Module；Three.js 场景/相机/渲染器基础；无头浏览器/CDP 概念。
- **核心知识点**：Three.js r160 场景搭建（WebGLRenderer、色彩空间/色调映射、光照：Hemisphere + Directional + Ambient）；图层显隐（构件分组）；装配/施工阶段切换（来自契约 timeline，仅程序化状态）；镜头控制（orbit + 预设机位）；运行时回读（`scene.traverse` 输出对象名/位置/包围盒/材质参数）；无头 Chrome QA（页面错误/控制台/请求失败=0，检查项 ≥30）；离线逐帧捕获（固定时间步、`canvas.toDataURL`/截图，≥150 帧有效帧，帧率/分辨率记录）；性能与体积意识（不承诺 GPU 性能基准）。
- **具体操作**：① 写 `viewer/index.html` + `viewer/app.js`（加载 GLB + 契约）；② 写 `scripts/three_qa.mjs`（Chrome CDP 无头，≥30 项断言，输出 `reports/browser_qa.json`）；③ 写 `scripts/offline_capture.mjs` 捕获 4 段镜头 ≥150 帧到 `outputs/three_frames/`；④ 写 `scripts/readback.mjs` 输出运行时回读 JSON 并与契约对照。
- **实践练习**：在查看器中切换"桥面系/下部结构"图层并截图；把某构件位置在回读中人为改 0.02 m，确认对照报错。
- **交付成果**：`viewer/`（HTML+JS）、`reports/browser_qa.json`（≥30 项）、`reports/runtime_readback.json`、`outputs/three_frames/`（≥150 帧）、`docs/VIEWER_GUIDE.md`。
- **自动化检查**：QA ≥30 项全 PASS；控制台/页面错误 0；回读位置/包围盒与契约误差 ≤1 mm；负向篡改检出；离线帧非空比例 100%、数量 ≥150、分辨率/帧率记录。
- **人工验收标准**：查看器可旋转/缩放/切图层/切阶段；画面与 Blender 同机位一致（可对照截图）；能说明"Three.js 只证明表现层一致，不证明工程正确"。
- **常见错误**：用 r160 之外的 API（`outputEncoding` vs `outputColorSpace` 混用）；未设 `preserveDrawingBuffer` 导致截图黑；无头模式未等待资源加载完就截图；离线捕获帧率与时间步不固定导致抖动；把查看器做成"能转就算完成"而不做回读。
- **学习资料**：`BLENDER_THREEJS_TRANSFER_REPORT.md`（12/12 QA 范式）；`REMOTION_THREEJS_PIPELINE_REPORT.md`（R3F/ThreeCanvas 用法）；`Stage36PipelineValidation/src/threejs/`（参考实现）；Three.js r160 文档；`STAGE25_REPORT.md` §7（Stage25 查看器能力边界）。

### L07 Blender Cycles 光照与渲染（M3，3.0 学时）

- **课程目标**：能配置教学级灯光并用 Cycles 完成 ≥3 张静帧与短序列（目标 ≥36 实际帧），理解采样/降噪/时间预算/降级规则与"Cycles 不等于物理正确"。
- **先修知识**：L03–L04；Blender 灯光类型（Sun/Area/World）；Cycles 采样/降噪/色彩管理基础。
- **核心知识点**：灯光配置（太阳光角度/强度、World 环境色、Area 补光）；色彩管理（AgX view transform、曝光）；Cycles 采样（samples、adaptive sampling、seed）、降噪（OIDN）、max_bounces；设备：**CPU 为已验证基线**，CUDA 仅极小 smoke（320×180/4 samples），不得夸大为生产能力，OptiX 未测；时间盒估算（单帧耗时 × 帧数）；静帧 ≥3（总览/细节/施工阶段，≥1280×720，32–48 samples，OIDN）；短序列目标 1280×720 / 12 fps / ≥3 s / ≥36 实际帧；降级规则（降分辨率/采样/帧数/关键时间点，必须记录源时间点/帧率/采样间隔/实际帧数/未渲染区间）；**禁止**用 Eevee/Three.js 截图/Remotion 补帧冒充 Cycles；相机插值与构件状态插值分离；每帧/总耗时日志。
- **具体操作**：① 写 `scripts/cycles_render.py`（`--mode still|sequence`，后台执行，不改源 `.blend` 哈希）；② 渲染 3 张静帧 + 1 段短序列（12 fps、36 帧）到 `outputs/cycles/`；③ 写 `scripts/cycles_validate.py` 检查 PNG 尺寸/非空/非纯色/帧数/SHA；④ 输出 `reports/cycles_render_report.json`（设备/采样/降噪/耗时/每帧时间/降级披露）。
- **实践练习**：先跑 1 张 640×360/16 samples 测时，按实测估算 36 帧总时长；若超预算，写出降级方案（如 960×540/16 samples 或 24 帧关键点）并说明覆盖范围。
- **交付成果**：`scripts/cycles_render.py`、`outputs/cycles/still_*.png`（≥3）、`outputs/cycles/sequence/frame_*.png`（≥36 或降级披露）、`reports/cycles_render_report.json`、`docs/CYCLES_PRESET.md`。
- **自动化检查**：Blender 退出码 0；静帧 ≥3 且 ≥1280×720、非空/非纯色；短序列实际帧数 ≥36（或降级字段完整）；每帧 PNG 可解码且 SHA 互异；源 `.blend` 哈希不变；日志含设备/采样/降噪/耗时。
- **人工验收标准**：静帧有可读的材质、阴影、反射层次；短序列能看出相机/构件连续变化；报告如实写明实际覆盖范围与降级原因；明确"Cycles 只证明视觉输出"。
- **常见错误**：把 CPU 慢归因于场景错误；不设时间盒导致超时；开 GPU 后显存不足崩溃（GTX 1060 6GB 限制）；降级了却不记录实际帧数；用 Eevee 图冒充 Cycles；把 2 张静帧说成"动画能力"。
- **学习资料**：`CYCLES_RENDER_SMOKE_TEST.md`（设备/耗时/日志范式）；`STAGE36_PREFLIGHT_REPORT.md` §2.3（Cycles 边界）；`STAGE36_PROPOSED_CURRICULUM.md` §7.1（六条硬性规则）；`00_Overview/GAPS.md`（GAP-221 历史边界）。

### L08 Remotion 镜头编排与动画（M4，3.0 学时）

- **课程目标**：能用 Remotion 4.0.550 + React 18.3.1 + TypeScript 5.6.3 编排 6 章节、45–60 s、1920×1080、30 fps 成片；掌握 `useCurrentFrame` 帧驱动、`<ThreeCanvas>` 三维镜头合成与离线帧接入。
- **先修知识**：L04（镜头表）、L06（离线帧/查看器）；React/TS 基础；视频时间轴/帧率概念。
- **核心知识点**：Composition 注册（width/height/fps/durationInFrames=时长×30）；帧驱动动画（`interpolate` / `spring` / 自定义 easing）；`@remotion/three` `<ThreeCanvas>` + `@react-three/fiber` + `useCurrentFrame()` 逐帧确定性相机/模型（已验证路径）；离线帧接入（`<Img>`/`<OffthreadVideo>` + 帧偏移/fps 对齐）；6 章节结构（①桥梁与场地总览 ②构件与空间关系 ③装配与空间组织 ④施工阶段（标注非真实仿真）⑤环境与镜头运动 ⑥数据、验证与真实性边界）；镜头来源标注（Three.js 实时渲染 / 离线帧 / Cycles 静帧 / Cycles 序列 / 2D 图形）；错误处理（`cancelRender`、`webglcontextlost` 中止、资源 dispose）；帧数精确性；`--muted` 与无音频策略。
- **具体操作**：① 新建 `remotion/` 工程（精确版本、lockfile、`.node-version`、`engine-strict`）；② 写 `src/Root.tsx` 注册 1 个主 Composition（54 s = 1620 帧，可调 45–60 s）；③ 写 `src/BridgeFilm.tsx` 按镜头表切分 `<Sequence>`；④ 写 `src/shots/*` 每镜组件；⑤ 渲染 `outputs/stage36_bridge_film.mp4`（H.264，1920×1080，30 fps）。
- **实践练习**：先做 10 秒 3 镜样片（1 个 ThreeCanvas 镜头 + 1 个离线帧镜头 + 1 个 2D 章节卡），验证帧数/时长精确后再扩展。
- **交付成果**：`remotion/` 工程（源码+lockfile）、`docs/STORYBOARD.md`（6 章节/≥18 镜）、`docs/SHOT_SOURCE_TABLE.md`、10 s 样片、完整成片。
- **自动化检查**：`tsc --noEmit` 退出码 0；`remotion compositions` 注册正确；渲染退出码 0；帧数=时长×30；`ffprobe` 规格正确；抽检 ≥8 时间点非空；无占位/黑帧；镜头来源表覆盖全部镜头。
- **人工验收标准**：6 章节完整且顺序合理；镜头切换不跳变；三维镜头与 2D 信息图衔接自然；片尾/字幕有真实性边界标注；能解释每个镜头的来源类型。
- **常见错误**：用 CSS 动画而非帧驱动导致渲染错帧；`ThreeCanvas` 未固定尺寸导致黑边；离线帧 fps 与 Composition 不一致导致漂移；忘记 `cancelRender` 导致静默失败；升级到 Remotion 5.x（未经重新审计）；在 ThreeCanvas 里用非确定性随机数。
- **学习资料**：`REMOTION_THREEJS_PIPELINE_REPORT.md`；`REMOTION_LICENSE_AND_VERSION_AUDIT.md`；`Stage36PipelineValidation/src/remotion/`（参考工程）；`PIPELINE_REPRODUCTION_GUIDE.md` 步骤 2/6；Remotion 4.0 文档（本地安装版/官方文档）。

### L09 音频、字幕、图形包装（M4，2.0 学时）

- **课程目标**：能设计并实现字幕系统、2D 图形包装与章节卡；理解音频策略与许可边界，能在无音频前提下完成可读性良好的成片。
- **先修知识**：L08；排版/信息设计基础；字体许可概念。
- **核心知识点**：字幕规范（中文为主、每行 ≤18 字、单屏 ≥1.5 s、与镜头/章节对齐、对比度与安全区）；全片字幕 ≥12 条、每章 ≥1 条；图形包装（章节标题卡、结构关系示意图、数据/验证状态卡、真实性标注条）；"定性传力示意"只能画关系箭头并标注"非力学计算、非工程依据"；字体：仅用可核验开源许可字体（如 SIL OFL 的 Noto Sans SC/Source Han Sans）或系统已授权字体，需登记许可文件+来源+SHA；音频策略：**默认无音频**（与验证基线一致）；若需 BGM/SFX/配音，必须项目原创合成或取得明确许可并登记（作者/来源/许可/署名/SHA），`AUD-NEW-001` 保持 PENDING 直到满足准入；不得下载未授权音乐/音效。
- **具体操作**：① 写 `docs/SUBTITLES.md`（≥12 条字幕 + 时间码）与 `src/components/Subtitle.tsx`；② 写 `src/components/ChapterCard.tsx`、`src/components/StructureDiagram.tsx`、`src/components/RealityBanner.tsx`；③ 字体文件放入 `remotion/public/fonts/` 并登记 `docs/FONT_LEDGER.md`；④ 渲染含字幕/包装的版本并抽帧检查可读性。
- **实践练习**：为第 ② 章"构件与空间关系"设计 1 张 2D 结构关系图（纵梁→桥面板→铺装→防水→护栏→支座），要求不出现任何数值受力结论。
- **交付成果**：`docs/SUBTITLES.md`、字幕/包装组件、`docs/FONT_LEDGER.md`、`docs/AUDIO_POLICY.md`、抽帧图（≥8）。
- **自动化检查**：字幕条数 ≥12 且时间码不重叠越界；抽帧中字幕区域非空且对比度 ≥阈值；字体文件 SHA/许可记录存在；成片音频流策略符合声明（无音频=0 音频流）；图形文本不含禁止词（如"受力计算/规范验算/安全"等未经授权的工程结论）。
- **人工验收标准**：字幕在 1080p 下清晰可读、无遮挡主体；图形风格统一；真实性标注在片尾与相关章节可见；音频声明与成片一致。
- **常见错误**：字幕过长/过密；字幕与旁白/镜头不同步；使用未授权商用字体；给"传力示意"加上数值/应力云图；未登记字体来源；悄悄加入下载的音乐。
- **学习资料**：`ASSET_READINESS_REPORT.md` §3（音频策略）；`STAGE36_PREFLIGHT_REPORT.md` §2.4（OPTIONAL 音频）；`REMOTION_LICENSE_AND_VERSION_AUDIT.md`；`STAGE35_ARCHIVE_REPORT.md`（历史成片字幕/包装参考，只读）。

### L10 最终三维工程展示视频（M4 / M5，3.0 学时）

- **课程目标**：整合全流程，交付 45–60 s 成片与完整证据包；独立执行三向一致性、负向篡改、回归与人工视觉验收；准确陈述真实性边界。
- **先修知识**：L01–L09。
- **核心知识点**：三向一致性抽样（≥3 机位/时间点 × ≥60 关键构件或全部在镜构件：契约↔Blender↔Three.js 位置/包围盒/材质）；负向篡改（坐标/单位/删除/改名/相机 FOV）；成片完整解码（`ffmpeg -xerror`，stderr 为空，帧数=时长×30）；抽检 ≥8 时间点覆盖 6 章节；人工视觉验收 6 项 0–5 分且 0 阻断（结构空间关系可读、构件细节、材质灯光、镜头构图运动、字幕清晰、真实性标注可见）；回归与保护（`git diff` 仅新增交付目录；`main`/归档/GAP 未变）；GAP 登记（新 GAP 初始 OPEN，不关闭历史 GAP）；交付清单与 SHA-256。
- **具体操作**：① 跑 `scripts/run_stage36_validation.ps1`（单入口：契约测试→Blender→传递→Three.js→Cycles→Remotion→FFmpeg→一致性→人工验收表→manifest）；② 填写 `docs/VISUAL_ACCEPTANCE.md`（审核人/日期/版本/成片 SHA/6 项评分/阻断项=0）；③ 写 `STAGE36_REPORT.md` 与 `STAGE36_GAPS.md`；④ 生成 `EVIDENCE_MANIFEST.json` 并 `--verify` PASS；⑤ 输出最终交付说明并停止等待独立审核。
- **实践练习**：由学习者独立重跑一次全流程（可 `-SkipInstall`），并手工注入 1 个故障（如改 GLB 节点坐标），确认检查器拦截并写出定位记录。
- **交付成果**：`outputs/stage36_bridge_film.mp4`（45–60 s / 1920×1080 / 30 fps / H.264 / 6 章节）、`reports/consistency_report.json`、`reports/negative_tests.json`、`reports/video_integrity.json`、`docs/VISUAL_ACCEPTANCE.md`、`STAGE36_REPORT.md`、`STAGE36_GAPS.md`、`EVIDENCE_MANIFEST.json`。
- **自动化检查**：全部 TV-01～TV-13 按声明运行且状态真实（未运行=NOT_RUN）；成片完整解码 exit 0；帧数/规格精确；三向误差 ≤1 mm；负向 100% 检出；保护 diff 符合要求；manifest verify PASS。
- **人工验收标准**：成片具备完整三维空间表现、镜头运动、结构展示与视觉叙事；6 项评分 ≥3 分且 0 阻断；报告能清晰区分已验证/未验证/GAP；无任何 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 声称。
- **常见错误**：用低复杂度测试场景当毕业作品；只抽帧不做完整解码；把"两引擎画面相似"当数值一致；报告把 NOT_RUN 写成 PASS；关闭/改写历史 GAP；把 Cycles 降级隐藏不报；交付时遗漏 SHA/manifest。
- **学习资料**：`VALIDATION_AND_ACCEPTANCE_MATRIX.md`（本交付）；`STAGE36_PREFLIGHT_REPORT.md` §5（TV-01～TV-13）；`STAGE36_PIPELINE_VALIDATION_REPORT.md`（端到端证据范式）；`STAGE35_ARCHIVE_REPORT.md`（只读，成片验收参考）。

---

## 4. 课程与验收的对应关系

| 课程 | 主要验收项（TV） | 真实性等级贡献 |
|---|---|---|
| L01 | TV-12（契约/负向） | STRUCTURE_VALIDATED（契约层） |
| L02 | TV-01、TV-09 | STRUCTURE_VALIDATED |
| L03 | TV-01、TV-08（材质映射） | VISUAL_VALIDATED（材质） |
| L04 | TV-05、TV-08（相机） | KINEMATICS_VALIDATED（相机） |
| L05 | TV-09、TV-08 | 表现层一致性 |
| L06 | TV-04、TV-05、TV-08 | 表现层一致性 |
| L07 | TV-02、TV-03 | VISUAL_VALIDATED（Cycles） |
| L08 | TV-06、TV-07、TV-10 | VISUAL_VALIDATED（成片） |
| L09 | TV-06、TV-07、TV-11、TV-13 | VISUAL_VALIDATED（字幕/包装） |
| L10 | TV-01～TV-13 全量收口 | 声明范围全部等级 |

## 5. 课程设计结论

- 10 课覆盖 WP-02 要求的 10 个主题，按"契约→建模→材质→镜头→传递→实时→离线→成片→包装→收口"递进；每课均给出目标、先修、知识点、操作、练习、成果、自动化检查、人工验收、常见错误与资料。
- 与 Stage24/25 不重复（只读复用），与 Stage28/Stage35 不冲突（方法与领域均区分），课程间无断层与不合理跳跃（§2.2）。
- 所有真实性声称限定在 `STRUCTURE_VALIDATED` / `KINEMATICS_VALIDATED` / `VISUAL_VALIDATED` 与表现层一致性；`PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` 不教、不做、不宣称。
- 本文件是设计文档，**不代表 Stage36 已启动**；正式开发须待独立审核与用户明确授权。
