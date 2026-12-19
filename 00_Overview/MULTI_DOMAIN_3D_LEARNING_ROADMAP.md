# 跨领域三维学习路线总规划

| 项目 | 内容 |
|------|------|
| 文档 ID | OVERVIEW-MULTI-DOMAIN-ROADMAP |
| 版本 | V1.9 |
| 建立日期 | 2026-12-15 |
| 建立阶段 | 第十六阶段（Stage 16）· 跨领域三维基础体系规划 |
| 生效分支 | `learning/architecture-foundation-01` |
| 上游基线 | 第十五阶段归档提交 `6bec435` |
| 适用范围 | 本仓库全部三维学习与影片制作任务 |
| 状态 | ACTIVE |

---

## 0. 这份规划要解决的问题

此前十五个阶段是一条单线：机械零件 → 机构 → 传动 → 轴系 → 场景自动构建 → 时间轴 → 真实三维渲染 → 多机构协调 → 物理交互。这条线在机械方向已经走到"多机构同场景 + 基础物理"的深度，但知识库的覆盖面严重偏科：建筑、桥梁、地形、城市、人物车辆几乎没有可检索的知识条目，也没有可复用的参数化资产。

如果继续沿机械单线加深，得到的是一棵只有一根枝条的树：越往上越细，且无法支撑"跨领域三维影片"的实际需求——真实影片里，机械装置总是装在建筑里、架在桥上、立在地形上、被城市包围、由人操作。

因此本规划确立第一条原则：

> **先横向铺满各领域的基础课程，再统一进入高阶研究。不允许机械学十几个阶段、建筑/桥梁/地形各只安排一个阶段。**

配套的五条原则：

1. **每个领域都要有完整、系统、成体系的基础课程**，模块数量下限由本规划第 3–8 节明确给定，且模块之间要有真实的依赖关系，不为凑数重复内容。
2. **基础阶段也必须保证结构、空间、装配和运动的逻辑正确**。可以简化外观、可以降低精度，但不能把错误逻辑包装成正确模型。
3. **暂缓高精度工程仿真，但不放弃正确性**。接触、摩擦、材料、应力、动力学与工程校核统一留到"统一进阶阶段"（第 11 节）。
4. **以学习、知识沉淀、可复用资产、可验证能力为主**，不以产出短视频数量为目标。每阶段的样片只需证明逻辑，不需要好看。
5. **真实等级不可自我拔高**。模型漂亮、动画流畅、测试数量多，都不能自动提升真实性等级；等级只由证据决定（见 `DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`）。

---

## 1. 领域划分与编号

| 域代码 | 领域 | 基础模块数下限 | 本规划实际安排 | 当前进度 | 主要工具 |
|--------|------|----------------|----------------|----------|----------|
| MECH | 机械 | （已完成 15 阶段） | 见第 2 节回顾 | 基础体系完成，进入统一进阶待定 | Three.js 为主 |
| ARCH | 建筑 | ≥ 12 | 16（ARCH-01~16） | 3 个模块 + 1 组综合验证（A01–A04） | Blender 建模 / Three.js 表达 |
| BRDG | 桥梁 | ≥ 12 | 14（BRDG-01~14） | 未开始 | Blender / Three.js |
| TERR | 地形与自然地貌 | ≥ 12 | 13（当前口径：TERR-01~06 + ERO-01~07；原 TERR-07~13 为历史提议） | 7 个已完成资产模块 / 6 个未开始（见第 11 节） | Blender / Three.js |
| CITY | 城市与大型环境 | ≥ 10 | 11（CITY-01~11） | 未开始 | Blender / Three.js |
| ACT | 人物、车辆、动态环境 | ≥ 8 | 10（ACT-01~10） | 未开始 | Blender / Three.js |
| CORE | 跨领域技术底座 | — | 10 项能力 | 部分可执行 | 见 `CROSS_DOMAIN_3D_FOUNDATION.md` |

编号规则：`<域代码>-<两位序号>`，例：`ARCH-05`。序号即学习顺序，不得跳号插入；新增模块只能追加到域末，并在第 12 节进度看板登记。

---

## 2. A. 机械基础体系回顾（已完成，不重排）

### 2.1 已归档的阶段资产

| 阶段 | 实验目录 | 知识主题 |
|------|----------|----------|
| 一~三 | `MechanicalFourBar01`、`MechanicalSliderCrank01`、`MechanicalCamFollower01`、`MechanicalGearPair01`、`MechanicalRackPinion01`、`MechanicalPlanetaryGear01`、`MechanicalBeltDrive01`、`MechanicalChainDrive01`、`MechanicalScrewDrive01`、`MechanicalWormGear01`、`MechanicalBevelGear01`、`MechanicalDifferential01`、`MechanicalRatchetPawl01`、`MechanicalGenevaDrive01`、`MechanicalWhitworthQuickReturn01` | 零件与机构、运动副、齿轮/带/链/丝杆/蜗杆/锥齿传动、间歇机构 |
| 四 | `MechanicalToggleLinkage01`、`MechanicalIndexingAssembly01` | 肘节与过中心锁止、多机构组合送料 |
| 五 | `MechanicalUniversalJoint01`、`MechanicalDoubleUniversalJoint01`、`MechanicalOldhamCoupling01`、`MechanicalClutchBrake01`、`MechanicalDrivetrainAssembly01` | 轴系、联轴、离合与制动、完整动力传动链 |
| 六 | `MechanicalSceneAutoAssembly01` | 机械场景自动构建与多机构组合 |
| 七 | `MechanicalSceneTransferValidation01` | 场景迁移与自动构建能力验证 |
| 八 | `MechanicalSpatialAssembly01` | 复杂场景空间结构与自动装配 |
| 九 | `MechanicalScenePlanningLayout01` | 场景智能规划与空间布局 |
| 十 | `MechanicalAnimationTimeline01` | 确定性时间轴与 HyperFrames |
| 十一 | `Mechanical3DRenderingHyperFrames01` | 真实三维渲染与官方运行时（部分通过） |
| 十二 | `MechanicalAnimationGeneralization01` | 通用化与跨机构迁移（官方 render 打通） |
| 十三 | `MechanicalMultiMechanismScene01` | 多机构同场景运行与运动协调 |
| 十四 | `MechanicalPhysicsInteraction01` | 基础物理交互 |
| 十五 | `MechanicalMultiMechanismPhysics01` | 多机构 + 物理的综合验证（已审核通过） |

### 2.2 已掌握的基础能力（可直接复用）

| 能力 | 复用载体 | 证据来源 |
|------|----------|----------|
| 单位与坐标系约定（mm 数据层 / m 场景层、z-up） | `00_Overview/COORDINATE_AND_TRANSFORM_ADAPTER.md`、`experiments/MechanicalAnimationGeneralization01/template/coordinate_adapter.js` | 阶段十二 |
| 对象注册与层级管理 | `template/scene_object_registry.js` | 阶段十二 |
| 确定性时间轴与逐帧定位 | `template/timeline_controller.js`、`UNIVERSAL_MECHANICAL_FRAME_DRIVER.md` | 阶段十二 |
| 相机与视图控制（透视/正交、取景适配） | `template/camera_controller.js` | 阶段十二 |
| 程序化场景自动构建 | `SCENE_AUTO_ASSEMBLY_GUIDE.md`、`MechanicalSceneAutoAssembly01` | 阶段六 |
| 空间布局与干涉初筛（AABB） | `MechanicalSpatialAssembly01`、`experiments/MechanicalSpatialAssembly01/reusable/spatial_validation` | 阶段八 |
| 逐帧 CDP 截图与影片编码 | `MechanicalMultiMechanismPhysics01/tests/browser_harness.mjs`、ffmpeg 管线 | 阶段十五 |
| 时间轴 + 渲染 + 校验的分层测试 | 各阶段 `tests/`、`validation/`、`logs/` 三件套 | 阶段十~十五 |

### 2.3 尚未补齐的机械基础盲区

| 盲区 | 说明 | 归属 |
|------|------|------|
| 螺纹、键、销、轴承、密封等连接件标准化 | 目前只到"轴 + 轮"级别，没有标准件库 | 机械补课（并入统一进阶前置） |
| 齿轮真实齿形与啮合 | 现有齿轮用简化几何，未验证齿廓与重合度 | 机械补课 |
| 装配公差与配合 | 无公差链概念，装配靠绝对定位 | 机械补课 |
| 机械零件工程图 ↔ 三维对应 | 建筑方向本次建立了图纸↔模型校验，机械尚未 | 机械补课（复用 ARCH 的 E1–E6 思路） |
| 机构受力与效率 | 未做静力/效率分析 | 统一进阶 |
| 金属/涂层材质与光照 | 材质仍是纯色 + 粗糙度近似 | 统一进阶 |

### 2.4 明确留到"统一进阶阶段"的机械内容

高精度接触与摩擦、柔性体、材料本构、应力与疲劳、动力学求解、机构效率与功率匹配、工程标准校核（GB/ISO）、真实工程图纸出图规范。

### 2.5 不重排原则

已归档的十三个实验阶段与第十四、十五阶段的成果、文档、证据**一律不改动、不重编号、不回收目录**。本规划只在机械域追加"补课清单"（第 2.3 节），补课以新增实验目录形式进行，不改历史提交。

---

## 3. B. 建筑基础体系（16 模块，ARCH-01~16）

分组依据是依赖关系：先能读图与定尺度（A 组），再懂结构与体系（B 组），再处理围护与内部（C 组），最后才是群体、施工与程序化（D/E 组）。

### A 组：空间、图纸与构件（本阶段已完成 ARCH-01~03，并以 A04 综合验证）

| ID | 模块 | 核心学习内容 | 产出 | 前置 | 目标等级 |
|----|------|--------------|------|------|----------|
| ARCH-01 | 建筑空间、功能分区与尺度 | 建筑整体空间组成；功能分区；层高、开间、进深；轴网与定位；平面/立面/剖面的相互关系；构件基本尺寸与空间定位 | 建筑空间参数定义（轴网、标高、层高、构件截面），参数化配置而非硬编码 | — | GEOMETRY_VALIDATED |
| ARCH-02 | 建筑制图与三维模型对应 | 平面图→三维空间；立面图→高度与外观；剖面图→内部结构；多视图尺寸与位置校验；从图纸建立基础模型 | 三视图 SVG 生成器 + 视图↔模型交叉校验（E1–E6） | ARCH-01 | GEOMETRY_VALIDATED |
| ARCH-03 | 建筑基础构件 | 基础、柱、梁、板、墙；构件间基本连接关系；构件层级与定位；结构构件与非结构构件区分；参数化与模块化复用 | 构件生成器 + 支承关系表（谁支承谁、接触面在哪） | ARCH-01/02 | STRUCTURE_VALIDATED |
| ARCH-04 | 基础建筑场景综合验证 | 一栋结构组成清晰的多层建筑；基础/柱/梁/板/墙齐全；明确楼层与轴网；平面/立面/剖面/三维四视图；分层拆解与重组；构件关系可视化；参数化配置；简短结构展示动画 | 可运行场景 + 短样片 + 测试与证据 | ARCH-01~03 | STRUCTURE_VALIDATED |

### B 组：结构体系（必须逐类单独学习，不得用一栋楼代表全部）

| ID | 模块 | 核心学习内容 | 产出 | 前置 | 状态 |
|----|------|--------------|------|------|------|
| ARCH-05 | ~~地基、基础与地下结构~~ → **已改由 ARCH-17/18 承担**<br>实际执行：结构体系分类与基本组成 | 结构体系分类（砌体/框架/剪力墙/框剪/框架-核心筒/钢框架）；各类体系的构件组成与传力路径（定性） | 六类体系对照样本 + 分类判据表 | ARCH-03 | ✅ Stage 17 已完成（编号历史见 §3.1） |
| ARCH-06 | 框架结构体系 | 梁柱刚接的框架受力路径（定性）；柱网规则性；填充墙与框架的分离；框架结构的变形特征（定性） | 框架结构族 + 规则性检查 | ARCH-03 | ✅ Stage 17 |
| ARCH-07 | 剪力墙与核心筒 | 剪力墙布置原则、墙肢与连梁；核心筒（电梯井+管井）构造；框剪与纯剪的区别；筒体与楼板的连接 | 剪力墙/核心筒族 + 平面布置规则 | ARCH-05/06 | ✅ Stage 17 |
| ARCH-08 | ~~楼盖体系与楼板类型~~ → **已改由 ARCH-19 承担**<br>实际执行：楼层体系与竖向连续性 | 竖向荷载传递路径；上下层构件对位；穿越楼板的连续性；层间刚度变化（定性） | 竖向连续性检查 + 楼层变体 | ARCH-03 | ✅ Stage 17 |
| ARCH-09 | 竖向交通与屋顶（楼梯、电梯井与竖向交通空间） | 楼梯（梯段/平台/净高/梯梁与拼接构造）、电梯井与机房、首层与顶层贯通、屋面出口 | 楼梯/电梯井族 + 支承路径检查 | ARCH-06/07 | ✅ Stage 17（屋面出口问题未闭合，GAP-115 保持 OPEN） |

> **§3.1 编号历史（GAP-114，2026-12-15 统一处理，保留不删）**
> 第十七阶段实际执行的是"结构体系分类 / 框架 / 剪力墙核心筒 / 楼层竖向连续性 / 楼梯电梯井"，占用了 ARCH-05～09 五个编号。
> 本路线图原始定义中的**地基与基础（原 ARCH-05）、地下结构与防水回填、楼盖体系与楼板类型（原 ARCH-08）**并未执行，且**不得删除**。
> 处理方式：**原定义整体迁移到追加编号 ARCH-17 / ARCH-18 / ARCH-19**（见 F 组），ARCH-05～09 只保留一处定义（即上面这张表里"实际执行"的那一列），不再出现同一编号代表两个课程。历史文档与已归档代码不改写，仅在文档中标注对应关系。

### C 组：围护、材料与内部

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| ARCH-10 | 门窗与幕墙 | 门窗洞口与过梁；平开/推拉/上悬；幕墙立柱-横梁-面板体系；玻璃分格与开启扇；幕墙与主体的连接 | 门窗族 + 幕墙系统族 | ARCH-06 |
| ARCH-11 | 建筑材料、表面与材质表达 | 混凝土/砌体/钢/玻璃/金属/涂料的视觉特征；粗糙度、法线、反射差异；材质与构件类型的绑定规则；"教学剖视"与"真实外观"的表达边界 | 材质库 + 构件-材质映射表 | ARCH-03 |
| ARCH-12 | 室内空间与内部构造 | 房间与净空；吊顶与设备层；地面做法分层；隔墙与门洞；家具尺度参照；室内相机与构图 | 室内空间族 + 室内镜头包 | ARCH-04/10 |

### D 组：群体、场地与施工

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| ARCH-13 | 建筑群、园区与场地布局 | 多栋建筑的排布逻辑；日照间距与朝向（几何层面）；道路与出入口；场地竖向与无障碍坡道；红线与退线 | 场地布局生成器 | ARCH-04 |
| ARCH-14 | 建筑施工过程与阶段变化 | 场地平整→基础→主体逐层→围护→装修的阶段划分；塔吊与脚手架占位；施工阶段的时间轴表达；"建造生长"动画的合规做法 | 施工阶段状态机 + 生长动画模板 | ARCH-06/13 |
| ARCH-15 | 建筑群与街区尺度场景 | 街区肌理；建筑高度分布；街道界面与退界；大体量与小体量的组合；城市尺度下的细节取舍 | 街区级场景资产 | ARCH-13 |

### E 组：程序化与表达（收口）

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| ARCH-16 | 建筑模块化建模、程序化生成与镜头表达 | 参数化构件库的组织；程序化生成规则（轴网驱动、楼层驱动、体量驱动）；LOD 与实例化；建筑镜头的构图语言（轴测、剖轴测、剖切推移、楼层升起） | 参数化建筑生成器 + 镜头包 + 性能基线 | ARCH-01~15 |

### F 组：编号追加的补齐模块（由原 ARCH-05/08 定义迁移而来，**必修，不得删除**）

| ID | 模块 | 核心学习内容 | 产出 | 前置 | 状态 |
|----|------|--------------|------|------|------|
| ARCH-17 | 地基与基础工程 | 独立基础/条形基础/筏板/桩基的适用与形态差异；埋深与持力层概念；基础与上部结构的传力路径（定性） | 五类浅基础（独立/条形/联合/筏板/箱形）+ 桩基参数化族 + 地层/水位/钢筋/施工/空间连接/程序化五场景模型与验证证据 | ARCH-03 | ✅ **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-05`；技术审核 HEAD `c80ea1550af4c1b0766489ad9af5dd8b48e7b291`、FIX-01 `822ea6216e4f46df9a257a0ead3bd45958c65643`、归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`；八课文档 + 五场景 + 250 模型检查 / 56 Node / 38 负向 / 9 哈希 / 29 浏览器 / 28 Blender / 6 视频 / 27 审计 + 8/8 文档一致性检查；GAP-123～129 OPEN；真实性 STRUCTURE_VALIDATED） |
| ARCH-18 | 地下结构、防水与回填 | 地下室外墙与底板；施工缝与后浇带（定性）；防水层位置与做法层次；回填土与肥槽；抗浮概念 | 地下结构族 + 防水层分层表达 | ARCH-17 | ✅ **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-06`，实验目录 `experiments/ArchitectureFoundation06/`；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；FIX-01 `64e9277d478a1a0cd9969d5d9283e571d2a59802`、FIX-02 `5312c5660e99a9365a25e7458a92286ac9a7736a`、FIX-02-CLOSEOUT `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；归档前历史状态为“开发完成 / 待独立审核”（由原“未开始”转入）；`learning/architecture-foundation-06`，基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`；ARCH-18-FIX-01 后：八课 + 5 类知识；十场景三分类检查（PASS/FAIL/NOT_APPLICABLE，必需构件缺失判 FAIL）；`stateAtProgress` 阶段内真实构件进度 + 坑内/坑外土体分段 + 顶板防水 + WP_B 完整找平层 + 穿墙管根防水/收头 + `waterstops` 与 `wp_continuous` 语义拆分；固定相机构件证据 + 逐帧构件状态证据；真实性 STRUCTURE_VALIDATED；GAP-130～148 OPEN；**ARCH-18-FIX-02 后**：节点特写字幕按阶段语义校正（墙底/后浇带/穿墙管道区分“已完成结构/已安装构件”与“S07 后续防水处理”，后浇带明示不模拟浇筑工艺）、章节 CH-F 330–360 为防水节点特写、防水构件渲染分色（仅渲染层）、新增 AUD-16 与渲染清单 `node_subtitle_evidence`、最终审计 36/36；视频 5/5 / 12 s / 360 帧 / SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1` / 1,877,162 B；文档一致性 8/8；模型几何/参数/阶段归属/检查标准零变更；GAP-123～148 全部保持 OPEN；ARCH-19 仍未开始，未合并/未删减） |
| ARCH-19 | 楼盖体系与楼板类型 | 完整必修八模块（不压缩、不合并）：01 楼盖体系概论与基本组成（楼板/主梁/次梁/边梁/柱/剪力墙关系、竖向传力定性路径、现浇/预制/组合分类）；02 单向板与双向板（支承边界、连续条件、长短跨比作用与局限、四边/两边/三边支承、配筋方向概念、板型判别器与误判原因）；03 梁板式楼盖与主次梁体系（主次梁传力、梁网/柱网、边/内/悬挑梁、梁板高度连接与支承路径检查）；04 肋梁与井字梁楼盖（单向肋梁、双向井字、密肋、构造关系与多参数变体）；05 无梁楼盖（Flat Plate/Flat Slab、柱帽/柱托板/局部加厚板、柱板直接连接、冲切概念—不冒称承载力验算）；06 压型钢板组合楼板（钢板截面/肋方向、钢承板/叠合层/钢梁/栓钉、构造层次、施工与使用阶段概念—不做组合/栓钉/施工计算）；07 预制楼板及其他楼板形式（预应力空心板、预制叠合板、孔洞/支承长度/板缝/叠合层与现浇对照）；08 综合建模与验证（统一数据结构、参数化生成器、判别器、跨度—板厚量级表、六类场景与完整证据） | 楼盖族（A 梁板式 / B 单双向对比 / C 肋梁·井字·密肋 / D 无梁 / E 组合楼板 / F 预制）+ 六场景统一对比视图 + 跨度—板厚量级表 + 板型判别器 + SVG/Blender/Three.js/React/Remotion 与真实日志 JSON | ARCH-08（原定义）；ARCH-03 | ✅ **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-07`，实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD；八课 + 术语表 + 8 份知识文档；六场景 standard 63/63 + wide 63/63 模型检查、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 230 对象、浏览器 29/29、视频 10/10、文档一致性 8/8；真实性 STRUCTURE_VALIDATED；GAP-123～148 保持 OPEN + GAP-149～156 全部 OPEN；归档前历史状态为“开发完成 / 待独立审核”、尚未正式归档，仅作历史记录） |

### 建筑域的阶段拆分（避免单阶段过载）

| 阶段 | 覆盖模块 | 主题 | 进度 |
|------|----------|------|------|
| Stage 16 | ARCH-01~03 + ARCH-04 综合 | 空间尺度、图纸↔模型、基础构件、综合验证 | ✅ 已通过（含 STAGE16-FIX 四边支承修正，归档提交 `412e078`） |
| Stage 17 | ARCH-05~09（任务书口径） | 结构体系分类、梁柱框架、剪力墙与核心筒、楼层竖向连续、楼梯电梯井 | ✅ 已完成并审核通过（`learning/architecture-foundation-02`，三轮修正后 **1348 构件 / 1952 关系 / hash `7621a315`**，结构检查 27/27、Node 57/57、浏览器 14/14、6 s 样片，归档提交 `4360717`） |
| Stage 18 | ARCH-10~12 | 围护（门窗幕墙）、材料与表面、室内空间与内部构造 | ✅ **正式通过 / 已归档**（2026-12-15，`learning/architecture-foundation-03`；基线 `4360717`；**STAGE18-FIX 后：1731 构件 / 2092 关系 / 几何 hash `3ddaa824` / 检查 26/26 / Node 50/50 / 浏览器 20/20 / 8 s 样片**；真实性等级仍为 STRUCTURE_VALIDATED；修正提交 `7d98144`、SHA 回填 `10da178`、文档同步 `9ee97d5`。同时统一 ARCH 编号口径并登记 ARCH-17~19（GAP-114 保持 OPEN，原地基基础、地下结构、楼盖体系与楼板类型课程仍须完成 ARCH-17～19 后才能关闭）） |
| Stage 19 | ARCH-13~16 | 群体场地、施工过程、程序化与镜头 | **正式通过 / 已归档**（正式审核通过 2026-12-16，`learning/architecture-foundation-04`；技术基线 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`；初始基线 `f643950`；**最终口径：506 构件 / 320 关系 / Geometry Hash `e92ecf33` / Full Hash `915f7ac2`（stage19-full-v2）/ 结构检查 37/37 / Node 37/37 / FIX 专项 22/22 / Hash 专项 5/5 / Browser 23/23 / 渲染清单负向 5/5 / 8 张关键帧 + 6 张视图 / 视频 1280×720·30fps·240 帧·8 s**；性能基线以 `validation/performance_results.json` 为准；真实性等级 STRUCTURE_VALIDATED；GAP-114～122 全部 OPEN；ARCH-17～19 仍未开始，未启动 Stage20） |
| Stage 20 | ARCH-17 | 地基与基础工程 | **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-05`，基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4`；八课 ARCH-17-01～08 + 术语表 + 3 篇知识文档；五场景 A/B/C/D/TYPES 分别为 **420/63/261/144/208 构件**、**523/50/311/138/234 关系**，几何 hash `05b7b95d`/`4dbe12d9`/`8b5ced93`/`e12c072a`/`a9725a3d`，全量 hash `6206fecc`/`104d9080`/`0c7e11ee`/`7313f3ed`/`8cf2cb03`（`arch17-full-v1`）；**模型结构检查 5×50=250/250、Node 56/56、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28（1096 对象）、视频 6/6、最终审计 27/27**；12 s 教学短片 1280×720·30fps·360 帧，sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`；真实性等级 **STRUCTURE_VALIDATED**（未达 PHYSICS/ENGINEERING）；**GAP-123～129 全部 OPEN**；ARCH-18、ARCH-19 仍未开始，未合并/未删减；归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`，SHA 回填提交为分支最终 HEAD） |

| Stage 21 | ARCH-18 | 地下结构、防水与回填 | **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-06`，实验目录 `experiments/ArchitectureFoundation06/`；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`；ARCH-18-FIX-01 后：十场景 `FULL/SECTION/WP_A/WP_B/NODE_WALL_SLAB/NODE_JOINT/NODE_PIPE/BACKFILL_BEFORE/BACKFILL_DURING/BACKFILL_AFTER`，双哈希 `arch18-full-v1`；58 项检查按场景三分类 PASS/FAIL/NOT_APPLICABLE，10 场景合计 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**（不适用项不计入通过数，必需构件缺失一律 FAIL）；`stateAtProgress(stage, progress, scenario)` 阶段内真实构件进度（坑内土体分段退场、结构自底生长、防水先后、回填逐层、覆土与地面恢复）；WP_A/WP_B 顶板防水与保护层、WP_B 四面完整找平层、穿墙管大面防水与四个管根收头、`waterstops` 与 `wp_continuous` 关系拆分；负向 20/20、进度采样 7/7、Node 67/67、哈希 8/8、浏览器 33/33、Blender 87/87、逐帧图版 360/360（构件状态变化 359/359，`camera_motion_used=false`）；12 s 教学短片；**ARCH-18-FIX-02 后**：节点特写字幕按阶段语义校正（墙底/后浇带/穿墙管道区分“已完成结构/已安装构件”与“S07 后续防水处理”，后浇带明示不模拟浇筑工艺），章节重划 CH-A～CH-F（CH-F 330–360 防水节点特写），防水构件渲染分色（仅渲染层，模型哈希不变），新增 AUD-16 与渲染清单 `node_subtitle_evidence`，**最终审计 36/36**，视频 sha256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（1,877,162 B，freezedetect hits=0，两次渲染字节一致）；真实性 **STRUCTURE_VALIDATED**，未达 PHYSICS/ENGINEERING；**GAP-123～148 全部保持 OPEN**（GAP-130～148 未关闭，GAP-123～129 未动）；ARCH-19 仍未开始，未合并/未删减，未启动 ARCH-19） |
| Stage 22 | ARCH-19 | 楼盖体系与楼板类型 | **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-07`，实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD；八课 ARCH-19-01～08 + 术语表 + 8 份知识文档；六场景 A 14/24/2/`11d1a128`、B 40/55/0/`f1df52a1`、C 53/147/0/`6b720092`、D 37/34/0/`0a87efaf`、E 59/84/0/`4c82f18c`、F 27/52/16/`89a9d31a`（wide 各自哈希不同，E 为 67/95/0/`a4d464ed`）；模型检查 63/63 + wide 63/63、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 6 场景 230 对象、浏览器 29/29、截图 7 张、SVG 9 张、12s/360 帧/30fps 教学短片（freezedetect 0 命中，A/C/E 固定相机对象逐帧几何变化各 119/119 对）及视频检查 10/10、文档一致性 8/8；真实性 STRUCTURE_VALIDATED；GAP-123～148 全部保持 OPEN + 新增 GAP-149～156 全部 OPEN；归档前历史状态为“开发完成 / 待独立审核”，已由正式归档结论取代） |

> **ARCH 编号口径（GAP-114，2026-12-15 编号口径已统一，缺口保持 OPEN，记录保留）**：ARCH-05～09 现只代表第十七阶段实际执行的五门课（结构体系分类 / 框架 / 剪力墙核心筒 / 楼层竖向连续性 / 楼梯电梯井与竖向交通），原路线图中"地基基础（ARCH-05 原义）、楼盖体系与楼板类型（ARCH-08 原义）"已迁移为 **ARCH-17 / ARCH-18 / ARCH-19** 并列为必修。**同一编号不再代表两门课**；历史目录、已归档代码与历史报告不重命名、不改写，只在文档层记录迁移关系。三门追加必修中，ARCH-17、ARCH-18 与 ARCH-19 均已正式通过 / 已归档，不得因为"模块数量回到 16"而删除。

**建筑基础体系完成四组，仍不代表建筑完成。** 已具备：ARCH-01~12（Stage 16/17/18 正式通过）与 ARCH-13~16（Stage 19 正式通过 / 已归档，2026-12-16）的知识文档、可执行资产与验收证据（16/16 原定模块全部完成并归档）。ARCH-17（地基与基础工程）已在 `learning/architecture-foundation-05` 完成开发与正式归档（2026-12-16 正式审核通过；归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`）。ARCH-18（地下结构、防水与回填）已在 `learning/architecture-foundation-06` 完成开发、定点修正与正式归档（2026-12-16 正式审核通过；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；模型三分类 PASS 432/432、负向 20/20、进度 7/7、Node 67/67、哈希 8/8、浏览器 33/33、Blender 87/87、最终审计 36/36）。ARCH-19（楼盖体系与楼板类型）已在 `learning/architecture-foundation-07` 完成 Stage 22 开发并通过独立技术审核正式归档（2026-12-16 正式审核通过；实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD）：八课 + 术语表 + 8 份知识文档 + 六场景 A～F 参数化模型（每个场景独立参数/构件/关系/检查/哈希）+ 边界判别器 + 跨度—板厚量级表 + 9 张 SVG + Blender 230 对象 + Three.js/React 交互场景 + 统一对比视图 + 12s 教学动画；模型检查 standard 63/63 + wide 63/63、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender/浏览器 29/29/视频 10/10、文档一致性 8/8；真实性等级 **STRUCTURE_VALIDATED**；GAP-123～148 全部保持 OPEN，GAP-149～156 全部 OPEN，GAP-114 保持 OPEN。建筑基础体系 19 门全部已完成并正式归档（ARCH-01～19）；所有 19 门均有知识文档、可执行资产与验收证据，但不得据此关闭相关 GAP 或声称物理/工程验证通过。归档前历史计数：已正式归档 18 门、待独立审核 1 门（ARCH-19，尚未计入正式归档），仅作历史记录。

---

## 4. C. 桥梁基础体系（14 模块，BRDG-01~14）

原则：**不同桥型必须有独立的结构学习**，不能用一座桥代表整个桥梁领域。

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| BRDG-01 | 桥梁类型与基本组成 | 梁/拱/斜拉/悬索/刚构/组合体系的分辨特征；上部结构、下部结构、支座、附属设施四分法；跨径与桥型的对应关系（量级） | 桥梁分类决策表 + 通用构件字典 | — |
| BRDG-02 | 桥梁总体布置与孔径 | 桥位、桥长、孔径布置、通航/泄洪要求（定性）；纵坡与竖曲线；横断面组成（车道/人行/分隔带） | 总体布置参数模型 | BRDG-01 |
| BRDG-03 | 梁桥 | 简支/连续梁、T 梁/箱梁/空心板；梁高与跨径关系（量级）；横向湿接缝与横隔板；连续梁负弯矩区概念 | 梁桥族（简支+连续） | BRDG-02 |
| BRDG-04 | 拱桥 | 主拱圈、拱轴线（圆弧/抛物线/悬链线）、矢跨比；空腹式与实腹式；拱上立柱与腹拱；推力与基础的关系（定性） | 拱桥族 + 拱轴线生成器 | BRDG-02 |
| BRDG-05 | 斜拉桥 | 索塔形式（独柱/倒 Y/门式）、主梁（钢箱/组合梁）、斜拉索扇形/竖琴形/辐射形布置；索距与梁高；塔梁固结与支承体系 | 斜拉桥族 + 索面布置规则 | BRDG-01 |
| BRDG-06 | 悬索桥 | 主缆线形（悬链线近似）、吊索、主鞍与散索鞍、锚碇（重力式/隧道式）、加劲梁；主跨/边跨/垂度关系 | 悬索桥族 + 主缆线形求解 | BRDG-01 |
| BRDG-07 | 桥墩、桥台、支座与基础 | 墩身形式（柱式/薄壁/空心）、盖梁；桥台（U 台/肋板台/柱式台）；支座类型（板式/盆式/球型）与布置；桩基与承台 | 下部结构族 + 支座布置表 | BRDG-03 |
| BRDG-08 | 主梁、横梁、索塔与拉索的构件表达 | 构件级建模精度；箱梁内部（腹板/顶底板/横隔板）；索塔锚固区；拉索锚头；构件命名与层级 | 构件级族库 | BRDG-03/05/06 |
| BRDG-09 | 桥面系与附属设施 | 桥面铺装分层、防水层；护栏与防撞墙；伸缩缝（模数式/梳齿式）；排水、照明、检修通道 | 桥面系族 + 附属设施库 | BRDG-03 |
| BRDG-10 | 桥梁构件连接与空间装配 | 湿接缝、焊接、螺栓连接、预应力束（示意）；装配顺序；支座-梁-墩的对位关系；装配干涉初筛 | 装配关系表 + 装配顺序定义 | BRDG-07/08 |
| BRDG-11 | 桥梁施工阶段 | 支架现浇、悬臂浇筑、顶推、转体、缆索吊装的分阶段形态；施工临时结构（挂篮/支架/塔吊）；合龙顺序 | 施工阶段状态机 | BRDG-10 |
| BRDG-12 | 桥梁与道路、河流、山地的组合 | 桥头引道与路基衔接；跨河（水位、河床、冲刷线示意）；跨谷与山坡桥；与隧道、涵洞的衔接 | 桥-路-河组合场景 | BRDG-02/11 |
| BRDG-13 | 桥梁结构展示动画 | 剖切展示、构件爆炸、荷载路径示意（定性）、施工生长动画、大跨结构的镜头调度 | 桥梁镜头包 + 结构展示模板 | BRDG-11/12 |
| BRDG-14 | 桥梁域综合验证 | 同一场地内至少三座不同桥型（梁/拱/斜拉或悬索）共存，共用道路与地形，各自结构逻辑正确 | 综合桥梁场景 + 验收证据 | BRDG-03~13 |

阶段拆分（2026-12-16 跨领域编号冲突修正，原 Stage 20～22 已被 ARCH 主线实际占用）：**Stage 23（BRDG-01～04 梁与拱）、Stage 24（BRDG-05～08 索体系与构件）、Stage 25（BRDG-09～14 桥面、装配、施工与综合）**。桥梁基础体系共 14 个模块、全部必修，不得压缩为单一阶段或用同一简化模型冒充不同桥型；桥梁基础完成后才进入地形、城市、人物车辆等其他领域的后续基础学习；所有领域基础完成后再统一开展工程与物理进阶。当前进度：**Stage 23（BRDG-01～04）正式归档 / 已通过独立审核**（`learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`，审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`，本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`，归档日期 2026-12-16，实验目录 `experiments/BridgeFoundation01/`；四课 + 术语表 + 8 份知识文档 + 五场景 S/C/H/A/P（standard/wide）+ 21 SVG + Blender 262 对象 + 浏览器 28/28 + 12 s 动画 10/10；模型检查 266 PASS / 0 FAIL / 214 NA、Node 66/66、负向 27/27、哈希 39/39、变体 73/73、文档路径检查 FAIL 0 + 自检 7/7、归档状态一致性 24/24；真实性等级 STRUCTURE_VALIDATED；GAP-157～164 全部 OPEN，GAP-165 保持 OPEN，历史 GAP-123～156 与 GAP-114 保持 OPEN）。**Stage 24（BRDG-05～08）开发完成 / 待独立审核**（`learning/bridge-foundation-02`，基线 `5429362daebf063a882e64a8dc5763cfd698e835`；四课 BRDG-05～08 + `knowledge/stage24/` 索引与专题 6 篇 + 唯一参数源 `config/stage24_params.js` + 统一构件库 40 类 + 五场景 CS/CSH/SB/SUB/LIB（standard/wide，537 构件）+ Blender 5 collection 537 对象 + Three.js 统一场景 + 17 SVG + 16 截图 + 28.77 s 截图蒙太奇预览；模型检查 480 总项 PASS 260 / FAIL 0 / NOT_APPLICABLE 220，Node 58/58、负向 48/48、变体 29/29、哈希 8/8、SVG 17 文件/22 检查、浏览器 52/52；真实性等级 STRUCTURE_VALIDATED；新增 GAP-166～173 全部 OPEN，历史 GAP-157～165、GAP-123～156、GAP-114 保持 OPEN；尚未正式归档）；**Stage 25（BRDG-09～14）待开展。**

> 审核修正记录（2026-12-16，BRDG-STAGE23-REVIEW-FIX-01，基线 566c1c3df1ffda15901d4f0f14a01fce405d361b）：完成桥型判别器刚构/组合体系漏洞修复、引道纵坡真实几何与校验（统一/左右独立坡度、±2%/4% 边界、零坡度哈希保持）、lessons/BRDG-01.md 错误引用修复及 Stage 23 文档路径检查（外部 URL 排除，检查器自检 7/7）。回归：Node 66/66、模型检查 266 PASS / 0 FAIL / 214 NA、负向 27/27、哈希 39/39、参数变体 73/73、文档一致性 26/26；五场景 standard/wide 哈希与既有资产（五模型、Blender 262 对象、21 SVG、12 秒 MP4、13 关键帧、18 采样帧、6 浏览器视图）保持不变。新增 GAP-165（引道纵坡仅几何表达，未做道路纵断面/竖曲线/排水/规范验算）OPEN；审核修正期状态为开发完成 / 待独立审核；2026-12-16 独立技术审核通过后，Stage 23 已 **正式归档 / 已通过独立审核**（审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`，本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`）。

> **阶段编号冲突登记（GAP-163，2026-12-16）**：建筑主线已实际使用 Stage 20～22；桥梁原建议 Stage 20～22 已修正为 Stage 23～25。下方地形 TERR 原建议“Stage 23～25”本轮**保留原文不删改**，但已构成编号复用冲突；地形基础启动前必须重排其阶段号并把冲突说明同步到路线图与 INDEX，本轮不修改地形、城市、人物车辆等其他领域的课程内容、顺序与规划。TERR 阶段拆分建议原文见 §5（待后续重排）。

---

## 5. D. 地形与自然地貌基础体系（13 模块；当前口径 TERR-01~06 + ERO-01~07）

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| TERR-01 | 高程数据与地形表达 | DEM/DSM/DTM 区别；栅格高程与三角网；等高线与高程着色；垂直夸张及其误用 | 地形数据读取与显示管线 | — |
| TERR-02 | 地形基础几何与网格 | 高度场网格生成；网格分辨率与文件体积；法线与接缝；分块与索引 | 高度场网格生成器 | TERR-01 |
| TERR-03 | 山体、山脉与山谷 | 山脊线、山谷线、鞍部；坡度与坡向；山脉的组合规则；体量感与尺度参照 | 山体生成规则库 | TERR-02 |
| TERR-04 | 峡谷、悬崖与陡坡 | 峡谷的 V 形/U 形；悬崖的垂直面与崩积；陡坡的网格拉伸问题与修法 | 陡坡地形族 | TERR-03 |
| TERR-05 | 河流、湖泊与海岸 | 河网与汇流（示意）；河谷横断面；水面与岸线；湖泊与水库；海岸线与潮间带 | 水系生成器 + 水面材质 | TERR-02/04 |
| TERR-06 | 岩石、土壤与地表材质 | 岩层与节理（视觉）；土壤类型与颜色；坡度-材质混合规则；三平面投影贴图 | 地表材质混合系统 | TERR-03 |
| TERR-07 | 地貌侵蚀与沉积的基础表达 | 水力/风力侵蚀的形态特征（沟壑、冲积扇、沙丘）；不求解物理，只复现形态规律；"看起来对"的边界 | 侵蚀形态模板 + 明确标注为视觉近似 | TERR-06 |
| TERR-08 | 植被与森林 | 单株树与树丛；分布规则（海拔/坡度/水分）；实例化与风摆；森林尺度的取舍 | 植被散布系统 | TERR-06 |
| TERR-09 | 道路与山地适配 | 道路选线与展线；挖填方与边坡；挡土墙与护栏；路面与地形贴合；隧道洞口衔接 | 山地道路生成器 | TERR-04 |
| TERR-10 | 隧道、边坡与地形工程 | 隧道洞身与洞门；边坡分级与防护（格构/锚杆示意）；排水沟；地形工程与自然地貌的视觉区分 | 隧道/边坡族 | TERR-09 |
| TERR-11 | 地形与建筑、桥梁的组合 | 场地平整与建筑基面；桥台与岸坡；地形与基础埋深的关系；地形坐标与建筑坐标统一 | 场地-建筑-桥梁组合场景 | TERR-09 + ARCH-13 + BRDG-12 |
| TERR-12 | 大范围地形分块与细节层级 | 四叉树/瓦片分块；LOD 切换与接缝；远景与近景的精度分配；烘焙与流式加载（概念） | 分块地形系统 + LOD 规则 | TERR-02 |
| TERR-13 | 自然环境动画与镜头表达 | 云雾、雨雪、光照时段；航拍与穿谷镜头；天气对可见度的影响；大尺度镜头的地平线处理 | 环境镜头包 + 天气预设 | TERR-08/12 |

阶段拆分建议：Stage 23（TERR-01~04 数据与地貌形态）、Stage 24（TERR-05~08 水系、材质、植被）、Stage 25（TERR-09~13 工程适配、组合、LOD 与镜头）。

> **当前统计口径修正（TASK-09）**：上表 TERR-07~13 是早期“视觉近似模块”提议；Stage 28 将地形侵蚀与沉积能力重新定义为 ERO-01~07 七门课程，Stage 29 已实现并正式归档 ERO-01。进度看板按当前真实 13 模块口径统计为 TERR-01~06 + ERO-01~07；原 TERR-07~13 不再作为额外七模块重复计数，其早期内容由 ERO 课程体系继承。详见第 11 节地形域口径说明。

> **编号冲突待重排（GAP-163，2026-12-16）**：上述 Stage 23～25 编号已被桥梁基础主线 Stage 23（BRDG-01～04，本轮开发完成/待独立审核）及规划 Stage 24/25 使用；本行原文保留以便追溯，地形课程启动前必须重排阶段编号（不得与桥梁阶段号复用），不得在未重排前直接使用 Stage 23～25 启动地形。

---

## 6. E. 城市与大型环境体系（11 模块，CITY-01~11）

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| CITY-01 | 城市空间与道路网络 | 路网层级（快速路/主干/次干/支路）；路幅组成；交叉口形式；街区尺度；路网与地形的关系 | 路网生成器 | TERR-09 |
| CITY-02 | 街区与建筑群体量 | 街区划分与地块；建筑退线与贴线率；体量与高度分布；沿街界面；与 ARCH-13/15 的接口 | 街区体量生成器 | CITY-01 + ARCH-15 |
| CITY-03 | 城市基础设施 | 桥梁与立交、地下通道、市政管线（示意）、变电站/水厂等设施体量、施工围挡 | 基础设施族库 | CITY-01 |
| CITY-04 | 铁路、车站、机场与港口 | 站场股道与站台；站房与雨棚；跑道与滑行道；码头与堆场；大跨度屋盖与城市的关系 | 交通枢纽族库 | CITY-03 |
| CITY-05 | 城市绿化与公共空间 | 行道树与绿地；公园地形与步道；广场铺装；水景；街道家具 | 公共空间资产包 | CITY-02 + TERR-08 |
| CITY-06 | 车辆、行人与交通流 | 车辆类型与比例；行人密度；交通流的统计化表达（不做个体 AI 仿真）；车道占用与排队；斑马线与信号 | 交通流模拟器（统计级） | CITY-01 |
| CITY-07 | 城市昼夜与天气环境 | 太阳轨迹与阴影；夜景照明（窗光/路灯/招牌）；雨雾雪；时段切换与色调 | 城市光照与天气预设 | CITY-02 |
| CITY-08 | 大规模场景生成 | 程序化城市规则（路网→地块→体量→立面）；随机种子与可复现；实例化与合批；远景简化 | 程序化城市生成器 | CITY-02/05 |
| CITY-09 | 场景资产管理与性能优化 | 资产命名与版本；模型/材质/贴图预算；draw call 与三角形预算；LOD 与遮挡剔除；性能基线记录 | 资产清单 + 性能基线表 | CITY-08 |
| CITY-10 | 城市镜头调度与叙事 | 城市尺度镜头语言（航拍、楼间穿行、街道跟拍）；镜头节奏；地标识别性；规模感营造 | 城市镜头包 | CITY-07/09 |
| CITY-11 | 城市域综合验证 | 一个可持续复用的城市片区：路网+街区+交通+绿化+昼夜，能被后续桥梁/地形/人物任务直接加载 | 城市片区资产 + 验收证据 | CITY-01~10 |

阶段拆分建议：Stage 26（CITY-01~04 路网与设施）、Stage 27（CITY-05~07 公共空间、交通流、环境）、Stage 28（CITY-08~11 程序化、性能、镜头与综合）。

---

## 7. F. 人物、车辆与动态环境体系（10 模块，ACT-01~10）

| ID | 模块 | 核心学习内容 | 产出 | 前置 |
|----|------|--------------|------|------|
| ACT-01 | 人物基础模型与比例 | 人体比例（头身比、关节位置）；体型差异；低模与中模的取舍；服装体块；尺度锚定（与建筑门高对照） | 人物基础模型库 | ARCH-04（尺度锚） |
| ACT-02 | 骨骼、绑定与动作 | 骨架层级；蒙皮权重基础；IK/FK；走路循环与关键姿态；动作重定向的基本条件 | 绑定模板 + 基础动作库 | ACT-01 |
| ACT-03 | 车辆结构与比例 | 车身分段（机舱/乘员舱/行李舱）；轴距轮距；离地间隙；轮胎规格；商用/乘用差异 | 车辆族库（参数化） | ARCH-04 |
| ACT-04 | 轮胎、悬架与转向 | 轮胎与轮辋；悬架类型（麦弗逊/双叉臂/整体桥）；转向几何（阿克曼，示意）；悬挂行程与车身姿态 | 车辆运动部件模型 + 姿态控制器 | ACT-03 |
| ACT-05 | 人物与物体交互 | 抓握/推拉/坐立的接触点定义；道具与手部对位；交互动画的最小可行做法；接触错误的识别 | 交互动作模板 | ACT-02 |
| ACT-06 | 车辆与道路交互 | 车辆沿路行驶的路径跟随；转弯与车道保持；上下坡与地形贴合；与桥梁/隧道的净空校核 | 车辆路径系统 | ACT-04 + CITY-01 |
| ACT-07 | 群体运动 | 人群/车流的群体行为（统计级）；避让与分流；群体密度与视觉可信度；性能上限 | 群体运动系统 | ACT-05/06 |
| ACT-08 | 动态场景叙事 | 主体-环境-事件的三层组织；镜头与动作的配合；时间轴上的叙事节拍；跨领域场景的调度 | 叙事模板 + 综合场景 | ACT-07 + CITY-10 |
| ACT-09 | 人物与机械/建筑的交互场景 | 人操作机械（与 MECH 域接口）；人在建筑中的活动（与 ARCH-12 接口）；安全距离与可达性 | 跨域交互场景 | ACT-05 + MECH |
| ACT-10 | 人物车辆域综合验证 | 一段包含人、车、建筑、道路的短镜头，逻辑自洽（尺度、接地、遮挡、动线） | 综合短镜头 + 验收证据 | ACT-01~09 |

阶段拆分建议：Stage 29（ACT-01~04 人物与车辆本体）、Stage 30（ACT-05~07 交互与群体）、Stage 31（ACT-08~10 叙事与跨域综合）。

---

## 8. 依赖与并行规则

1. **硬依赖**：ARCH-02 依赖 ARCH-01；BRDG-03 依赖 BRDG-02；TERR-02 依赖 TERR-01；CITY-01 依赖 TERR-09；ACT-06 依赖 CITY-01。硬依赖未完成，不得开工下游模块。
2. **软依赖（可用占位）**：桥梁需要地形，但 BRDG-01~10 允许用简化平台地形占位，正式耦合在 BRDG-12 完成。
3. **并行窗口**：同一域内只能有一个"当前模块"在写代码；不同域可并行做**文档级**研究，但同一时间只允许一个域持有"可执行资产建设"权限，避免技术底座分叉。
4. **跨域接口必须先定协议再实现**：坐标、单位、基面标高、资产命名。协议见 `CROSS_DOMAIN_3D_FOUNDATION.md` 第 4 节。
5. **每阶段收口条件**：知识文档 + 源代码 + 配置 + 测试 + 验证记录 + INDEX/CHANGELOG/GAPS 更新，缺一不算完成。

---

## 9. 阶段编号与分支约定

| 项 | 约定 |
|----|------|
| 阶段号 | 连续递增，Stage 16 起为跨领域阶段；域内模块号独立编号 |
| 分支名 | `learning/<域>-foundation-<组号>`，例：`learning/architecture-foundation-01`、`learning/bridge-foundation-01` |
| 基线 | 每个阶段以"上一阶段正式归档提交"为基线，禁止在 main 上直接开发 |
| 提交粒度 | 代码 / 图纸与验证产物 / 文档 分三次提交，信息前缀 `feat|docs|test|chore(<域>-<模块>)` |
| 归档 | 阶段结束打 `STAGE<n>` 记录并在 CHANGELOG 写明 SHA |

---

## 10. 统一进阶阶段（何时进入）

进入条件（全部满足）：

1. 六个域的基础课程全部完成（MECH 补课清单 + ARCH 16 + BRDG 14 + TERR 13 + CITY 11 + ACT 10）。
2. 每个域至少有一个"综合验证"模块通过 `STRUCTURE_VALIDATED`，并至少有 3 个模块达到 `KINEMATICS_VALIDATED`。
3. `DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md` 的九项检查在所有域都有落地记录。

进阶阶段的研究内容（届时另立规划，本文件不预设细节）：高精度接触与摩擦、材料与本构、应力与稳定、动力学求解、工程规范校核、真实工程图纸规范、跨域大规模场景的实时性能工程。

**本阶段及后续基础阶段一律不得提前进入上述内容。**

---

## 11. 进度看板

| 域 | 模块总数 | 已完成（有资产+证据） | 已完成（仅文档） | 未开始 |
|----|----------|------------------------|------------------|--------|
| MECH | 15 阶段 | 15 | — | 补课 5 项（见 2.3） |
| ARCH | 19（16 原定 + 3 追加） | 19 已归档（ARCH-01~16 全部正式通过/已归档；ARCH-17 Stage 20、ARCH-18 Stage 21 与 ARCH-19 Stage 22 于 2026-12-16 正式审核通过并归档；ARCH-18 归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；ARCH-19 技术审核基线 `a92d8893b7ba2d1ecc5dbd768df8201934851aab`、正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`、SHA 回填提交为分支最终 HEAD） | — | 0 独立未开始（建筑基础体系 19 门全部正式通过/已归档；归档前历史口径：已正式归档 18 门、待独立审核 1 门，仅作历史记录） |
| BRDG | 14 | 8（Stage 23 BRDG-01～04 正式归档 / 已通过独立审核 + Stage 24 BRDG-05～08 开发完成 / 待独立审核，有资产+真实证据；Stage 23 分支 `learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`，审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a`，归档提交 SHA `ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`，模型检查 266 PASS / 0 FAIL / 214 NA，Node 66/66、负向 27/27、哈希 39/39、变体 73/73、SVG 78/78、归档状态一致性 24/24、Blender 262 对象、浏览器 28/28、视频 10/10；Stage 24 分支 `learning/bridge-foundation-02`，基线 `5429362daebf063a882e64a8dc5763cfd698e835`，五场景 CS/CSH/SB/SUB/LIB + standard/wide，模型检查 PASS 260 / FAIL 0 / NOT_APPLICABLE 220（480 总项）、Node 58/58、负向 48/48、变体 29/29、哈希 8/8、SVG 17 文件/22 检查、Blender 5 collection/537 对象、浏览器 52/52+16 截图、短验证预览 28.77 s（截图蒙太奇）；真实性 STRUCTURE_VALIDATED；Stage 24 新增 GAP-166～173 全部 OPEN，历史 GAP-157～165、GAP-123～156 与 GAP-114 OPEN） | 0 | 6（Stage 25 BRDG-09～14 待开展） |
| TERR | 13（TERR-01~06 + ERO-01~07） | 7（TERR-01~03 Stage 26；TERR-04~06 Stage 27；ERO-01 Stage 29；均有资产+证据并已归档，ERO-01 只计一次） | 0（Stage 28 ERO-01~07 是 R0_RESEARCH 课程设计，不作为已完成课程） | 6（ERO-02~07 对应 Stage 30~35；Stage 30 研究已归档、Stage 31 技术实验已归档、Stage 32 技术实验已归档，均不计为已完成课程，Stage 33 技术实验已于 2026-12-19 归档（结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，不计为已完成课程），Stage 34 技术实验已于 2026-12-19 归档（结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，V14 PARTIAL，不计为已完成课程），Stage 35 / ERO-07 技术阶段已于 2026-12-20 正式验收通过并归档（`archive/stage35-ero-07`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已完成并归档，不计为已完成课程）；Cycles 全序列学习仍列为后续 GAP（GAP-221），未完成） |
| CITY | 11 | 0 | 0 | 11 |
| ACT | 10 | 0 | 0 | 10 |

> **TERR 地形域统计口径修正（TASK-09）**：原看板为 `13 / 0 / 0 / 13`（总数/有资产+证据/仅文档/未开始），未反映 Stage 26/27 的六个已归档模块和 Stage 29 的 ERO-01 正式归档。修正后为 **`13 / 7 / 0 / 6`**。按当前 13 模块定义逐项依据：TERR-01（Stage 26 TERR-01 课程数据与 18/18 验证，有资产+证据）；TERR-02（Stage 26 九种参数化地貌模型，10/10）；TERR-03（Stage 26 网格/TIN/LOD/2×2 分块与 Blender/Three.js 场景，14/14）；TERR-04（Stage 27 峡谷/悬崖/陡坡，10/10）；TERR-05（Stage 27 河流/湖泊/海岸，10/10）；TERR-06（Stage 27 岩石/土壤/地表材质，10/10）；ERO-01（Stage 29 ERO-01 已正式归档，DEM 契约/坡度坡向/D8/Priority-Flood/汇流/账本，全量 100/100、文档 21/21、Blender 4/4、Three.js 10/10，有资产+证据，只计一次）；ERO-02～07（Stage 30～35；仅 Stage 28 R0_RESEARCH 课程设计，无技术实现资产；Stage 30 / ERO-02 研究已完成并正式归档、Stage 31 / ERO-03 技术实验已通过验收并正式归档、Stage 32 / ERO-04 技术实验已通过验收并正式归档，Stage 33 / ERO-05 技术实验已于 2026-12-19 通过验收并正式归档（真实性 P2_TEACHING_APPROXIMATION、未完成物理验证，不计为已完成课程），均不计为已完成课程，Stage 34～35 未开始）。"仅文档"为 0，因为 Stage 28 的课程设计不作为"已完成（仅文档）"课程计数；原 TERR-07~13 视觉近似提议由 ERO 课程体系继承，不重复计数。
>
> **Stage 30 / ERO-02 研究状态注记（2026-12-17）**：**Stage 30 已通过审核并正式归档（2026-12-17）**（`learning/terrain-foundation-05`；归档前历史状态：研究完成、等待独立审核、未归档；归档记录见本表 V3.2 行）。真实性等级仍为 **R0_RESEARCH**；阶段性质为研究与知识整理，仅产出研究/评估文档，无技术实现资产、无侵蚀求解器、无正式样片、无物理验证；真实性未升级。因此不改变上述 `13 / 7 / 0 / 6` 计数口径，ERO-02 仍不计为"已完成（有资产+证据）"或"已完成（仅文档）"课程；Stage 31 已通过技术验收并正式归档（见本表 V3.3 行）；Stage 32 已通过技术验收并正式归档（见本表 V3.4 行），真实性 P2_EMPIRICAL_PROCESS 且未完成物理验证，同样不计入该计数；Stage 33 / ERO-05 已于 2026-12-19 通过技术验收并正式归档（见本表 V3.5，`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`、真实性 P2_TEACHING_APPROXIMATION 且未完成物理验证，不计入该计数），Stage 34 已正式归档（见本表 V3.7，`ACCEPTED_WITH_DISCLOSED_LIMITATIONS`、真实性 P2_EMPIRICAL_PROCESS、V14 PARTIAL，不计入该计数），Stage 35 / ERO-07 已于 2026-12-20 正式验收通过并归档（见本表 V3.9；归档分支 `archive/stage35-ero-07`，结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，已完成并归档，不计入该计数；Cycles 全序列学习仍列为后续 GAP，未完成）。详见 `00_Overview/INDEX.md` §50、§51、§52、§53、§54、§55，`experiments/TerrainFoundation05/STAGE30_REPORT.md`。

桥梁域证据索引（Stage 23 历史段落保留，Stage 23 已正式归档，详见 `STAGE23_REPORT.md` §12 与 `validation/archive_consistency_report.json`）：`experiments/BridgeFoundation01/`（Stage 23 BRDG-01～04 开发完成 / 待独立审核，`learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`；四课 BRDG-01～04 + 术语表 + 8 份知识文档；唯一参数源 `config/bridge_params.js`；五独立场景 S 简支 T 梁 33/30/0/`e89a586d`、C 连续箱梁 35/35/0/`48530166`、H 空心板 40/52/6/`306aaa89`、A 实腹式拱 57/64/0/`b69145e7`、P 空腹式拱 97/116/0/`cefc40a3`（wide 哈希 `a4705e52`/`2e804027`/`4abcccbf`/`2a91f500`/`405b7092`）；模型检查 PASS 266 / FAIL 0 / NOT_APPLICABLE 214（480 总项），Node 39/39、负向 22/22、哈希 21/21、参数变体 64/64、SVG 参数对应 78/78（21 张 SVG），Blender 5 场景 262 对象，浏览器 QA 28/28 + 6 张截图，12 s / 360 帧 / 30 fps / 1280×720 视频视频检查 10/10（freezedetect 0 命中；固定相机 S/C/P 各 119/119 帧对对象几何变化，`camera_motion_used=false`），文档一致性与渲染清单见 `validation/document_consistency_report.json`、`validation/render_manifest.json`；真实性等级 STRUCTURE_VALIDATED；GAP-123～156 保持 OPEN + 新增 GAP-157～164 全部 OPEN；未正式审核/归档，未启动 Stage 24/25 或其他领域）；详细证据见该目录 `README.md`、`STAGE23_REPORT.md`、`CONVENTIONS.md`、`tests/README.md`、`validation/*.json`、`logs/*.log`、`drawings/`、`renders/`、`assets/`。

> **桥梁域 Stage 24 证据索引（BRDG-05～08，开发完成 / 待独立审核）**：`experiments/BridgeFoundation01/`（分支 `learning/bridge-foundation-02`，基线 `5429362daebf063a882e64a8dc5763cfd698e835`；四课 `lessons/BRDG-05_CABLE_STAYED_BRIDGE.md`、`BRDG-06_SUSPENSION_BRIDGE.md`、`BRDG-07_SUBSTRUCTURE_BEARINGS_FOUNDATIONS.md`、`BRDG-08_BRIDGE_COMPONENT_MODELING.md` + `knowledge/stage24/`（索引 + 6 专题）；唯一参数源 `config/stage24_params.js`；统一构件库 40 类（`src/core/stage24/component_library.js`）+ 五场景 `CS/CSH/SB/SUB/LIB`：CS 168/262/2/`7dfc3804`、CSH 168/262/2/`a224820d`、SB 126/162/2/`d9fa9381`、SUB 36/41/0/`18eaed87`、LIB 39/12/4/`a796dad9`（wide 哈希均不同），合计 537 构件；模型检查 480 总项 **PASS 260 / FAIL 0 / NOT_APPLICABLE 220**；Node 58/58、负向 48/48、参数变体 29/29、哈希 8/8、SVG 17 文件/22 检查、Blender 5 collection/537 对象/16 检查、浏览器 QA 52/52+16 截图、短验证预览 28.77 s（截图蒙太奇，非施工/受力动画）；`STAGE24_REPORT.md`、`STAGE24_GAPS.md`、`validation/stage24_*.json`、`logs/stage24_*.log`；真实性等级保持 STRUCTURE_VALIDATED；新增 GAP-166～173 全部 OPEN，历史 GAP-157～165、GAP-123～156 与 GAP-114 保持 OPEN；未正式归档，Stage 25 BRDG-09～14 待开展）。

建筑域证据索引：`experiments/ArchitectureFoundation01/`（ARCH-01~04，Stage 16，含图纸与渲染）、`experiments/ArchitectureFoundation02/`（ARCH-05~09，Stage 17，**1348 构件 / 1952 关系 / hash `7621a315` / 27 项检查 / 57 项 Node / 六体系样本 / 6 s 样片 / 楼梯三视对比图**）、`experiments/ArchitectureFoundation03/`（ARCH-10~12，Stage 18，**STAGE18-FIX 后：1731 构件 / 2092 关系 / 几何 hash `3ddaa824` / 26 项检查 / 50 项 Node / 20 项浏览器 / 8 s 样片 / 平面·立面·剖面·三维与材料分层视图**）、`experiments/ArchitectureFoundation04/`（ARCH-13~16，Stage 19 **正式通过 / 已归档**（2026-12-16，技术基线 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`），**506 构件 / 320 关系 / geometry hash `e92ecf33` / full hash `915f7ac2`（stage19-full-v2，覆盖 12 类字段）/ 结构检查 37/37 / Node 37/37 / FIX 专项 22/22 / Hash 专项 5/5 / Browser 23/23 / 渲染清单负向 5/5 / 8 关键帧 + 6 视图 / 视频 1280×720·30fps·240 帧·8 s**；真实性等级 STRUCTURE_VALIDATED，GAP-114～122 全 OPEN，ARCH-17/18/19 未启动；性能基线以 `validation/performance_results.json` 为唯一原始数据：12/100/500 实例 Mesh avg 0.283/0.492/1.825 ms、InstancedMesh 0.242/0.242/0.258 ms，draw calls 12/100/500 → 1/1/1，GPU 显存不可测记 null）；`experiments/ArchitectureFoundation05/`（ARCH-17，Stage 20 **正式通过 / 已归档**（2026-12-16，归档提交 `338f17dd13b4f0961af6dbbb456f540a4c0b32df`），八课 ARCH-17-01～08 + 术语表 + 3 篇 knowledge；五场景 A/B/C/D/TYPES 420/63/261/144/208 构件、523/50/311/138/234 关系、几何 hash `05b7b95d`/`4dbe12d9`/`8b5ced93`/`e12c072a`/`a9725a3d`、全量 hash `6206fecc`/`104d9080`/`0c7e11ee`/`7313f3ed`/`8cf2cb03`；模型 250/250、Node 56/56、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28（1096 对象）、视频 6/6、最终审计 27/27；12 s 视频 sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`；真实性 STRUCTURE_VALIDATED；GAP-123～129 OPEN；ARCH-18/19 未开始）、`experiments/ArchitectureFoundation06/`（ARCH-18，Stage 21 **正式通过 / 已归档**（2026-12-16 正式审核通过；技术审核 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`；归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`）；八课 + 5 类知识；十场景 58 项三分类检查 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**；负向 20/20、进度采样 7/7、Node 67/67、哈希 8/8、浏览器 33/33、Blender 87/87、逐帧图版 360/360（构件状态变化 359/359，`camera_motion_used=false`）；WP_A/WP_B 两套防水体系含顶板防水与保护层、WP_B 四面完整找平层、穿墙管大面防水与四个管根收头、`waterstops` 与 `wp_continuous` 拆分；S00～S09 `stateAtProgress` 阶段内真实构件进度 + 坑内/坑外土体分段；**ARCH-18-FIX-02 后**：节点特写字幕按阶段语义校正 + 章节 CH-F 330–360 防水节点特写 + 防水构件渲染分色（仅渲染层）+ 新增 AUD-16 与 `node_subtitle_evidence`，最终审计 **36/36**，视频 sha256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`；真实性 STRUCTURE_VALIDATED；GAP-123～148 全部保持 OPEN；ARCH-19 仍未开始，未合并/未删减），`experiments/ArchitectureFoundation07/`（ARCH-19，Stage 22 **正式通过 / 已归档**（2026-12-16 正式审核通过；`learning/architecture-foundation-07`，实验目录 `experiments/ArchitectureFoundation07/`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`，技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`，正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD）；八课 ARCH-19-01～08 + 术语表 + 8 份知识文档（每份 11 节）；六场景 A 梁板式 14/24/2/`11d1a128`、B 单双向对比 40/55/0/`f1df52a1`、C 肋梁/井字/密肋 53/147/0/`6b720092`、D 无梁楼盖 37/34/0/`0a87efaf`、E 压型钢板组合楼板 59/84/0/`4c82f18c`（wide 67/95/0/`a4d464ed`）、F 预制楼盖 27/52/16/`89a9d31a`；standard 63/63 + wide 63/63 模型检查、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 6 场景 230 对象、浏览器 29/29 + 7 截图、SVG 9 张、12s/360 帧/30fps 教学视频（freezedetect 0 命中，A/C/E 各 119/119 帧对对象几何变化）与视频检查 10/10、文档一致性 8/8；真实性 STRUCTURE_VALIDATED；GAP-123～148 保持 OPEN + GAP-149～156 全部 OPEN；归档仅同步文档与状态，未改模型源码/参数/几何/视频/图纸/测试源码及既有技术结果），知识文档见各自目录 `knowledge/`。

---

## 12. 变更记录

| 日期 | 版本 | 变更 | 阶段 |
|------|------|------|------|
| 2026-12-20 | V3.9 | **TASK-STAGE35-ARCHIVE-01 Stage 35 / ERO-07 正式验收通过，已归档（`ARCHIVED`）**（归档分支 `archive/stage35-ero-07`，从 FIX-01 最终开发 HEAD `74f77af2eca7b81d2d181afb4d8d58d8c0731647` 创建；主要技术证据提交 `7a790a7fbefac21e69b12974d786ee2d70935cdd`；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，阶段状态 `ARCHIVED`）。沿用已核验的 FIX-01 最终成果（归档任务不重做技术成果）：WP-01 20/20、WP-02 39/39、WP-03 52/52、WP-04 39/39、Three.js 运行时回读 15/15、Blender 重开 104/104、跨引擎逐元素 127/127（侵蚀/沉积位置篡改负向均检出）、三维源序列 300/300 有效帧、真实三维镜头 10 s / 30 fps、Remotion 正式成片 45.0 s / 1920×1080 / 30 fps / 1350 帧（SHA256 `cb90f6b6…`）、三维源视频（SHA256 `8cea4534…`）、Gate A–E 38/38；FIX-A～D 完成。真实性原样保留：Stage29 `P1_KINEMATIC_MASS_TRANSFER`、Stage30 `R0_RESEARCH`、Stage31 `P2_KINEMATIC_MASS_TRANSFER`、Stage32 `P2_EMPIRICAL_PROCESS`、Stage33 `P2_TEACHING_APPROXIMATION`、Stage34 `P2_EMPIRICAL_PROCESS`（V14 仍 PARTIAL）；Stage32 为未标定合成教学沙丘，Stage35 为只读表现层；不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。GAP-215～224 全部保持 OPEN（含 GAP-221 Cycles 全序列学习未完成、GAP-222/223/224 未关闭），历史 GAP 全 OPEN；保护：`main`、Stage26～34 历史归档、Stage28 原始课程文档、原 Stage35 分支与 FIX-01 分支未改；不启动 Stage36。归档记录见 `experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md`、`STAGE35_ARCHIVE_MANIFEST.md`；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-07 已完成并归档但不计为已完成课程 | Stage 35 TERRAIN-FOUNDATION-10 |
| 2026-12-19 | V3.8 | **TASK-STAGE35-ERO-07-01 Stage 35 / ERO-07 开发完成，等待独立审核（未归档）**（`learning/terrain-foundation-10`，基线 `archive/stage34-ero-06` @ `e7b162db…`，实验目录 `experiments/TerrainFoundation10/`）：只读统一表现层 `stage35-visualization-v1` + 六阶段适配器 + Stage32 真实快照主案例（52/52）+ Three.js 独立 viewer 浏览器 QA（39/39）+ Blender 4.5.10 LTS 重开校验（104/104）与 Cycles GPU 实际渲染 2 帧 + 三向数值对照（83/83）+ Remotion 1920×1080/30fps/36.0s 数据驱动动画（代理版/正式版均 RENDERED，静帧随机访问 8/8 一致）+ Gate A–E 38/38；真实性等级原样保留（Stage29 P1 / Stage30 R0 / Stage31 P2 / Stage32 P2 / Stage33 P2 教学 / Stage34 P2，V14 仍 PARTIAL），不升级不宣称物理验证；新增 GAP-215～224 全部 OPEN，历史 GAP 全 OPEN；`main`/Stage26～34 未改；未归档 Stage35、未启动 Stage36；最终建议 `READY_WITH_DISCLOSED_LIMITATIONS` | Stage 35 TERRAIN-FOUNDATION-10 |
| 2026-12-19 | V3.7 | **TASK-STAGE34-ARCHIVE-01 Stage 34 / ERO-06 正式归档（`ARCHIVED`）**（主题：`ERO-06：海岸侵蚀、岸线变化与沉积`；归档分支 `archive/stage34-ero-06`，从正式开发 HEAD `057243cecccf66772ae33a98fe6d07948acac8dc` 创建，提交信息 `archive(stage34): preserve ERO-06 accepted deliverables`；结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，真实性 **P2_EMPIRICAL_PROCESS** 不升级）。沿用已审核证据（归档任务未重跑）：`node tests/run_all.mjs` 50 项 = 49 PASS + 1 PARTIAL + 0 FAIL + 0 NOT_RUN，浏览器烟测 13/13、Blender/Cycles 10/10 PASS；**V14 保持 PARTIAL**，第三类海岸特征缺失与 Stage27→Stage34 一一单元对应缺失保留 OPEN_GAP；三层状态（Stage27 几何 / 映射 / Stage34 过程模型）不继承。归档记录见 `experiments/TerrainFoundation09/STAGE34_ARCHIVE_REPORT.md`、`STAGE34_ARCHIVE_MANIFEST.md`、`STAGE34_FIX_RECORDS.md`。保护：`main`、Stage26～33、Stage27 原始几何、Stage28 原始课程文档未改；历史 GAP 全 OPEN；开发分支保留；不启动 Stage35；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-06 不计为已完成课程 | Stage 34 TERRAIN-FOUNDATION-09 |
| 2026-12-19 | V3.6 | **TERRAIN-FOUNDATION-09 Stage 34 / ERO-06 开发完成，等待独立审核**（`learning/terrain-foundation-09`，基线 Stage33 归档 HEAD `7ff90d107…`；实验目录 `experiments/TerrainFoundation09/`）：CERC 沿岸输沙 + 一线岸线 + 简化剖面（几何表达层）+ 泥沙账本，零外部依赖、SI 单位、确定性；`stage34-coastal-v1` 契约/Schema。全量 `node tests/run_all.mjs` 14/14 PASS（解析解 L2=1.27e-4、守恒 ~1e-11、10 类非法拒绝、确定性 SHA 一致）；Three.js 烟测 7/7、Blender 实跑+Cycles 8/8 PASS。真实性 **P2_EMPIRICAL_PROCESS**，未标定/合成波浪/非工程岸线预测；Badlands/Landlab/AeoLiS 仅文档调研；历史 GAP 全 OPEN；`main`/Stage26～33 与 Stage27 海岸资产未改；未归档 Stage34、未启动 Stage35；最终建议 `READY_WITH_DISCLOSED_LIMITATIONS`，等待独立审核；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-06 不计为已完成课程 | Stage 34 TERRAIN-FOUNDATION-09 |
| 2026-12-15 | V1.0 | 首次建立；确定六域划分、模块清单与下限、阶段拆分、进阶门槛 | Stage 16 |
| 2026-12-15 | V1.1 | Stage 17 状态改为「待补充修正审核」：楼梯几何重建为踏面/踢面/梯段板三件套（652→940 构件、hash `49c3bd29`→`9b9ebbf9`）、渲染清单模型元数据修复（不一致即失败）、核心筒楼面坐标参数化 + 换尺寸变体；Node 35→45 项；新增 GAP-115（屋面楼梯洞口）；GAP-114 保留，地基基础/地下结构/楼盖类型仍列为后续必修 | Stage 17 STAGE17-FIX |
| 2026-12-15 | V1.2 | Stage 17 仍为「待补充修正审核」：楼梯梯段支承由逐级水平垫块改为**两侧锯齿形梯梁（梁式楼梯）**，连续支承链 + 新增 E7 支承路径检查，940→1084 构件、848→1424 关系、hash `9b9ebbf9`→`77a5b717`；Node 45→51 项、检查 25→26 项；新增 GAP-116（连续斜板/斜梁受 AABB 内核限制未建）；GAP-114、GAP-115 保留，地基基础/地下结构/楼盖类型仍列为后续必修 | Stage 17 STAGE17-FIX2 |
| 2026-12-15 | V1.3 | Stage 17 收尾（三轮修正）：梯梁段间补拼接板 stair_stringer_splice + 新增 E8，1084→1348 构件、1424→1952 关系、hash `77a5b717`→`7621a315`；Node 51→57、检查 26→27，状态改为「已完成并审核通过」，归档提交 `4360717` | Stage 17 STAGE17-FIX3 |
| 2026-12-15 | V1.4 | **Stage 18 正式通过 / 已归档**：ARCH-10 门窗与幕墙 / ARCH-11 建筑材料与表面 / ARCH-12 室内空间与内部构造三模块落地；**STAGE18-FIX 后最终数据：1731 构件 / 2092 关系 / 几何 hash `3ddaa824`、检查 26/26、Node 50/50、浏览器 20/20、8 s 样片**；**同时统一 ARCH 编号口径**：ARCH-05~09 只保留 Stage 17 实际执行的定义，原「地基基础 / 楼盖体系与楼板类型」迁移为 **ARCH-17/18/19** 并列为必修（编号口径已统一，但 GAP-114 保持 OPEN；原地基基础、地下结构、楼盖体系与楼板类型课程仍须完成 ARCH-17～19 后才能关闭）；新增 GAP-118（AABB 无布尔挖洞）、GAP-119（围护整片替换与构件级布尔口缺）、GAP-120（材质仅视觉参数）、GAP-121（幕墙连接为教学级）、GAP-122（开启净空为采样扫掠） | Stage 18 |
| 2026-12-15 | V1.5 | **Stage 19 开发完成 / 待正式审核**：ARCH-13 场地与建筑群 / ARCH-14 施工过程 / ARCH-15 街区尺度 / ARCH-16 程序化与镜头落地；**506 构件 / 320 关系 / hash `e92ecf33` / 检查 32/32 / Node 36/36（含 26 负向）/ 浏览器 16/16 / 8 s 样片**；修复红线实体板遮挡、贴地层序、吊臂可见性与渲染清单视图数；**GAP-114～122 全部保持 OPEN**，ARCH-17~19 仍未开始，真实性等级保持 STRUCTURE_VALIDATED，不提前归档、不启动下一阶段。**注：本行保留 V1.5 初始版本的历史测试结果；32/32、36/36、16/16 已被 STAGE19-FIX / STAGE19-FINAL-FIX 的最终验证结果（结构 37/37、Node 37/37、Browser 23/23，另有 FIX 22/22、Hash 5/5）取代，不得视为当前最终数据；当前最终口径见上方建筑阶段进度表 Stage 19 行；本行“开发完成 / 待正式审核”也是归档前历史状态，已于 2026-12-16 改为“正式通过 / 已归档”，仅作历史过程保留** | Stage 19 |
| 2026-12-16 | V1.6 | **ARCH-17 地基与基础工程 开发完成 / 待正式审核**（`learning/architecture-foundation-05`，基线 `6ad12469b32d41e232a84ddeedd12927d3ed9de4`）：八课 ARCH-17-01～08 + 术语表 + 3 篇正式知识文档；五场景 A/B/C/D/TYPES 420/63/261/144/208 构件、523/50/311/138/234 关系、几何 hash `05b7b95d`/`4dbe12d9`/`8b5ced93`/`e12c072a`/`a9725a3d`、全量 hash `6206fecc`/`104d9080`/`0c7e11ee`/`7313f3ed`/`8cf2cb03`（`arch17-full-v1`）；模型结构检查 5×50=250/250、Node 56/56、负向 38/38、哈希 9/9、浏览器 29/29、截图 23/23、Blender 28/28（1096 对象）、视频 6/6、最终审计 27/27；12 s 教学短片 1280×720·30fps·360 帧 sha256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`；真实性等级 STRUCTURE_VALIDATED（未达 PHYSICS/ENGINEERING）；新增 GAP-123～129 全部 OPEN（GAP-114 保持 OPEN）；ARCH-18、ARCH-19 仍为独立未开始课程，未合并/未删减；未正式审核、未归档 | Stage 20 |

> **V1.6 历史状态说明**：本行“开发完成 / 待正式审核”“未正式审核、未归档”为**归档前历史状态**，已于 2026-12-16 由 ARCH-17-ARCHIVE-01 正式归档结论取代（见上方 ARCH-17 行与 Stage 20 行），仅作历史过程保留，不得误读为当前状态；ARCH-19 仍未开始，模块总数仍为 19。

| 2026-12-16 | V1.7 | **ARCH-18 地下结构、防水与回填 开发完成 / 待独立审核**（`learning/architecture-foundation-06`，基线 `9ccf9913a5dfb7392163021ae8d7b98aa0426702`）：八课 ARCH-18-01～08 + 术语表 + 5 类正式知识文档；十场景 `FULL/SECTION/WP_A/WP_B/NODE_WALL_SLAB/NODE_JOINT/NODE_PIPE/BACKFILL_BEFORE/BACKFILL_DURING/BACKFILL_AFTER`，双哈希 `arch18-full-v1`；52 项模型检查 ×10 = **520/520**（几何/结构关系、防水位置与层次、节点同轴相交、回填不侵入地下室内部、水位与参数一致、阶段顺序与哈希确定性）；WP_A 外贴卷材+保护层与 WP_B 涂料+结构自防水两套体系；墙底交接/后浇带/穿墙套管三类独立节点；基坑/地下水位/肥槽/5 层回填/顶板覆土；S00～S09 施工状态机表达真实构件出现、长高与隐藏；12 s 教学短片与 SVG 构造图；真实性等级 STRUCTURE_VALIDATED（未达 PHYSICS/ENGINEERING）；新增 GAP-130～143 全部 OPEN，GAP-123～129 保持 OPEN、未重编号未关闭；ARCH-19 仍为独立未开始课程，未合并未删减；未正式审核、未归档，未启动 ARCH-19 | Stage 21 |

> **V1.7 历史状态说明**：本行 52 项 ×10 = 520/520、GAP-130～143、未含 FIX-01 的表述为**修正前历史口径**，已由 V1.8（ARCH-18-FIX-01）取代；当前权威口径以 Stage 21 行、ARCH-18 行与 `STAGE18_REPORT.md` 为准，不得将 520/520 当作当前模型检查结果。

| 2026-12-16 | V1.8 | **ARCH-18-FIX-01 定点技术修正（不开启新阶段）**：① 施工状态机新增 `stateAtProgress(stageId, progress, scenario)`，阶段内按进度驱动真实构件生长/退场（S00 坑内土体自上而下退场 + 基坑空间形成 + 坑外保留，S02/S04/S05/S06 结构自底生长，S03/S07 防水先于保护层，S08 回填逐层，S09 覆土先于地面恢复）；`stateAt` 保留为 `progress=0.02` 旧语义；② 土体拆为坑内可开挖体 `SOIL_<key>_PIT` 与四个坑外保留体，取消 `group==='soil'` 强制常显；③ 补齐顶板防水层、保护层与覆土关系（WP_A/WP_B），`waterproof.wall_top` -1100→-600，`TOP_SOIL` 底标高改为顶板防水保护层顶；④ WP_B 四面完整找平层（原局部墙角块语义修正）；⑤ 穿墙管道沿 Y 穿墙，新增 `NODE_PIPE_WP_WALL` 与四个管根收头，新增关系 kind `waterstops`，与 `wp_continuous` 拆分；⑥ 检查改三分类 PASS/FAIL/NOT_APPLICABLE，新增 WP12/WP13/WP14/NT09/SG06/SG07/SG08，缺失必需构件一律 FAIL；⑦ 新增进度测试 PG-01～07、负向 NEG-15～20、固定相机证据 B13～B15、逐帧构件状态证据；⑧ 十场景合计 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**，负向 20/20、进度 7/7、Node 67/67、哈希 8/8、浏览器 33/33、Blender 87/87、逐帧图版 360/360（`component_state_changes=359`，`camera_motion_used=false`）；⑨ 新增 GAP-144～148 全部 OPEN（GAP-130～143 保留）；真实性等级保持 STRUCTURE_VALIDATED，状态保持“开发完成 / 待独立审核”，不启动 ARCH-19 | Stage 21 ARCH-18-FIX-01 |

> **V1.8 历史状态说明**：本行 ARCH-18 的“定点技术修正”内容（①～⑨）为 **ARCH-18-FIX-01 修正后、FIX-02 修正前**的历史口径，未包含 FIX-02 的节点特写字幕阶段语义校正、章节 CH-F 重划、防水构件渲染分色、新增 AUD-16 与 `node_subtitle_evidence`、最终审计 36/36 以及 FIX-02 后的视频 SHA256（`cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`）；当前技术口径参见 **V1.9**、Stage 21 行、ARCH-18 行与 `experiments/ArchitectureFoundation06/STAGE18_REPORT.md` §14；归档状态与提交证据以 **V2.0**、Stage 21 行、ARCH-18 行与 `STAGE18_REPORT.md` §16 为准，不得将 FIX-01 口径的验证数字当作当前结果。
| 2026-12-16 | V1.9 | **ARCH-18-FIX-02 节点特写施工顺序字幕与阶段语义校正（不开启新阶段）**：① 三类节点按 `stateAtProgress` 实测核对阶段归属——墙底节点 `SLAB_BASE`/`WP_A_MEM_SLAB`/`NODE_WS_PLATE` 为 **S04 已完成结构**（S05 追加 `WALL_EXT_1`；S07 出现 `WP_A_MEM_WALL_1` 0.1–0.6 与 `NODE_WS_EXTRA` 0.4–0.8）、后浇带节点 `WALL_EXT_1/2` 为 **S05 已完成结构**（S07 才出现 `NODE_JOINT_STRIP`/`NODE_JOINT_BAND`，模型**未模拟后浇带混凝土浇筑全过程**）、穿墙管道 `WALL_EXT_1`/`NODE_PIPE_SLEEVE`/`BODY`/`RING` 为 **S05 已安装完成**（S07 出现 `NODE_PIPE_WP_WALL` 0.15–0.7 与 `NODE_PIPE_WP_ROOT_W/E/S/N` 0.62–1）；② 三条节点字幕改写为区分“已完成结构/已安装构件”与“S07 后续防水处理”，后浇带字幕明示仅表达构造关系；③ S07 关键构件由三节点共用清单改为按场景取真实构件 ID；④ 章节重划 CH-A～CH-F（**CH-F 330–360 防水节点特写**，修正前该区间被标为“地面恢复”）；⑤ 修复视频 V05 冻结——根因为 S03 退化近景 + 卷材与保护层同色导致保护层生长几乎不改变像素，恢复 S03 有效机位并按 `CONVENTIONS.md` §7.3 将保护层/附加层同主防水层**分色**（仅渲染层，模型几何与全量哈希不变）；⑥ 新增最终审计 **AUD-16** 与渲染清单 `node_subtitle_evidence`，修正 `allOk` 被赋成末位 `&&` 操作数（非布尔）的问题；⑦ 验证结果：模型三分类 **PASS 432/432、FAIL 0、NOT_APPLICABLE 158**、Node 67/67、负向 20/20、进度 7/7、哈希 8/8、文档 8/8、浏览器 33/33、截图 20/20、Blender 87/87、逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`）、视频 5/5（freezedetect hits=0）、渲染清单 `allOk=true`、**最终审计 36/36**；12 s 教学短片 sha256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（1,877,162 B，两次渲染字节一致）；⑧ `config/basement.js`、`src/core/model18.js`、`src/core/simulation18.js`、`src/validation/checks.js` **零改动**，真实性等级保持 STRUCTURE_VALIDATED，状态保持“开发完成 / 待独立审核”，GAP-130～148 全部保持 OPEN（未新增/未关闭/未重编号），不启动 ARCH-19 | Stage 21 ARCH-18-FIX-02 |
| 2026-12-16 | V2.0 | **ARCH-18-ARCHIVE-01 正式归档（不开启新阶段）**：ARCH-18 地下结构、防水与回填经独立技术审核**正式通过**（正式审核通过日期 2026-12-16），状态由“开发完成 / 待独立审核”更新为 **正式通过 / 已归档**；技术审核基线 HEAD `ea393ed10b0dbe970797fbdfd03808f5c65f7442`（ARCH-18-FIX-02-CLOSEOUT），提交链含原始实现 `84587a9`、FIX-01 `64e9277`、FIX-02 `5312c56`、FIX-02-CLOSEOUT `ea393ed`、归档提交 `fbc2619c9a2cb356ef643d29fa36cbef6c9d2a50`；仅做文档、课程状态与提交证据同步，不重新开发模型、不重跑技术测试、不重新渲染；最终指标保持模型三分类 PASS 432/432 / FAIL 0 / NA 158、Node 67/67、负向 20/20、进度 7/7、哈希 8/8、文档一致性 8/8、浏览器 33/33、截图 20/20、Blender 87/87、逐帧图版 360/360（`component_state_changes=359`、`camera_motion_used=false`）、视频 5/5（freezedetect hits=0）、渲染清单 `allOk=true`、最终审计 36/36；12 s 教学短片 SHA256 `cb7443c6574eeea3e926a31aa987a299fc7e42794420d855c4ccf1a02242ffd1`（1,877,162 B）；真实性等级保持 **STRUCTURE_VALIDATED**，不提升；**GAP-123～148 全部保持 OPEN**（GAP-114 保持 OPEN）；ARCH-19 楼盖体系与楼板类型仍为独立“未开始”必修课程，完整定义保留，未合并/未删减，未创建实现目录；`main` 与 ARCH-01～17 未修改，模型源码/参数/几何/资产/视频/既有测试结果与历史日志未修改；建筑基础体系 19 门中已完成并归档 18 门（ARCH-01～18），未完成 1 门（ARCH-19） | Stage 21 ARCH-18-ARCHIVE-01 |
| 2026-12-16 | V2.1 | **ARCH-19 楼盖体系与楼板类型（Stage 22）开发完成 / 待独立审核**（`learning/architecture-foundation-07`，基线 `73b9ee779260e49f55a93ce3fdb98e60449a28c3`）：八课 ARCH-19-01～08 + 术语表 + 8 份知识文档（每份 11 节）；唯一参数源 `config/floor_system.js`（schema `arch19-floor-v1`，standard/wide 两变体、跨度—板厚量级表、判别阈值仅教学辅助）；六类独立场景 A 梁板式（14/24/2/`11d1a128`）、B 单双向对比 5 样板（40/55/0/`f1df52a1`）、C 单向肋/井字/密肋（53/147/0/`6b720092`）、D 无梁楼盖（37/34/0/`0a87efaf`）、E 压型钢板组合楼板（59/84/0/`4c82f18c`，wide 67/95/0/`a4d464ed`）、F 预制空心/叠合楼板（27/52/16/`89a9d31a`），七项 wide 哈希均不同；统一数据结构 components/relations(support/adjacent/assembly/opening_in/embedded_in)/openings/zones；模型检查 standard 63/63 + wide 63/63（126/126，NOT_APPLICABLE 单列）、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7；Blender 6 场景 230 对象；浏览器 29/29 + 7 截图；9 张 SVG；Remotion 12s/360 帧/30fps/1280×720 教学动画（固定正交相机，A/C/E 各 119/119 帧对真实构件几何变化，freezedetect 0 命中）视频检查 10/10；文档一致性 8/8；真实性 **STRUCTURE_VALIDATED**（未达 PHYSICS/ENGINEERING）；GAP-123～148 全部保持 OPEN，新增 GAP-149～156 全部 OPEN；ARCH-19 状态为开发完成 / 待独立审核，**未提前归档**；`main` 与 ARCH-01～18 历史成果未修改 | Stage 22 ARCH-19 |
| 2026-12-16 | V2.2 | **ARCH-19-ARCHIVE-01 正式归档（不开启新阶段）**：ARCH-19 楼盖体系与楼板类型经独立技术审核**正式通过**（正式审核通过日期 2026-12-16），状态由“开发完成 / 待独立审核”更新为 **正式通过 / 已归档**；技术审核基线 HEAD `a92d8893b7ba2d1ecc5dbd768df8201934851aab`；正式归档提交 `f89887dd3e7973a8674c49ab800c38f3645eaab0`，SHA 回填提交为分支最终 HEAD（以 `git rev-parse HEAD` 为准）；仅做文档、课程状态与提交证据同步，不重新开发模型、不重跑技术测试、不重渲视频；最终技术指标保持模型检查 standard 63/63 + wide 63/63、负向 20/20、Node 22/22、哈希 18/18、参数变体 126/126、进度 7/7、Blender 6 场景 230 对象、浏览器 29/29、视频 10/10、文档一致性 8/8、最终审计 24/24；视频 SHA256 `14285f6cf010607a6ade619f6177e4a5ba1e60f6a8114bbcf4004f5d49782724`；真实性等级保持 **STRUCTURE_VALIDATED**，不提升；**GAP-123～148 全部保持 OPEN，GAP-149～156 全部保持 OPEN**，GAP-114 保持 OPEN；建筑基础体系 19 门全部正式通过 / 已归档（ARCH-01～19）；ARCH-20 及桥梁、地形等其他领域课程未启动；`main` 与 ARCH-01～18 未修改，ARCH-19 模型源码/参数/几何/资产/视频/图纸/测试源码/其余技术验证结果未修改；归档前历史计数：已正式归档 18 门、待独立审核 1 门（仅作历史记录） | Stage 22 ARCH-19-ARCHIVE-01 |
| 2026-12-16 | V2.3 | **BRIDGE-FOUNDATION-01 桥梁基础主线启动 + Stage 23（BRDG-01～04）开发完成 / 待独立审核**（`learning/bridge-foundation-01`，基线 `caec301e747959042ecdb8e9ccc5442291e95637`，实验目录 `experiments/BridgeFoundation01/`）：① 跨领域路线编号冲突修正——桥梁阶段由原 Stage 20～22 改为 **Stage 23 BRDG-01～04 / Stage 24 BRDG-05～08 / Stage 25 BRDG-09～14**，保留 BRDG 14 模块全部内容与顺序，地形 TERR 原 Stage 23～25 原文保留并登记冲突 GAP-163 待启动前重排；② 四课 BRDG-01～04 + 术语表 + 8 份知识文档 + 唯一参数源 + 总体布置/拱轴线/桥型判别/五场景模型/三分类检查；③ 五独立场景 S 简支 T 梁 33/30/0/`e89a586d`、C 连续箱梁 35/35/0/`48530166`、H 空心板 40/52/6/`306aaa89`、A 实腹式拱 57/64/0/`b69145e7`、P 空腹式拱 97/116/0/`cefc40a3`（wide 哈希均不同）；④ 模型检查 480 总项 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**，Node 39/39、负向 22/22、哈希 21/21、变体 64/64、SVG 78/78（21 张）、Blender 262 对象、浏览器 28/28（6 截图）、视频 10/10（12 s/360 帧/30 fps/1280×720，freezedetect 无冻结，固定相机 S/C/P 各 119/119 帧对对象几何变化）；⑤ 真实性等级 STRUCTURE_VALIDATED（未达 PHYSICS/ENGINEERING）；新增 GAP-157～164 全部 OPEN，历史 GAP-123～156 保持 OPEN；⑥ 状态为开发完成 / 待独立审核，未提前标记正式通过或归档；`main` 与 ARCH-01～19、机械历史成果未修改，未启动 Stage 24/25 或其他领域 | Stage 23 BRIDGE-FOUNDATION-01 |







| 2026-12-16 | V2.4 | **BRIDGE-FOUNDATION-02 Stage 24（BRDG-05～08）开发完成 / 待独立审核**（`learning/bridge-foundation-02`，基线 `5429362daebf063a882e64a8dc5763cfd698e835`，实验目录 `experiments/BridgeFoundation01/`）：四课 BRDG-05～08 + `knowledge/stage24/`（索引 + 6 专题）+ `STAGE24_REPORT.md`、`STAGE24_GAPS.md`；唯一参数源 `config/stage24_params.js` + 统一构件库 40 类；五场景 CS/CSH/SB/SUB/LIB（standard/wide，537 构件；standard hash `7dfc3804`/`a224820d`/`d9fa9381`/`18eaed87`/`a796dad9`，wide 均不同）；模型结构检查 480 总项 **PASS 260 / FAIL 0 / NOT_APPLICABLE 220**（allOk=true）；Node 58/58、负向 48/48（逐项真实触发目标 FAIL）、参数变体 29/29、哈希 8/8、SVG 17 文件/22 检查、Blender 5 collection/537 对象/16 检查（blend SHA256 `0c10a2b6139b9f205fb21f9dc6d4febad44779f044919ace3d828a51716a0649`）、浏览器 QA 52/52 + 16 截图、短验证预览 28.77 s / 1280×720 / 30 fps / H.264（截图蒙太奇，非施工/受力动画）；真实性等级保持 STRUCTURE_VALIDATED（未达 PHYSICS/ENGINEERING）；新增 GAP-166～173 全部 OPEN，历史 GAP-157～165、GAP-123～156 与 GAP-114 保持 OPEN；Stage 24 未正式归档，Stage 25（BRDG-09～14）待开展；`main` 与 Stage 23 受保护成果未修改，用户 `.miora` 文件未提交 | Stage 24 BRIDGE-FOUNDATION-02 |

---

## Stage 26 地形基础归档记录（2026-12-17，独立审核通过 / 正式归档完成）

> 分支 `learning/terrain-foundation-01`，基线 `03b745f1b84bd53221c5451332bc27abe4ed5219`，实验目录 `experiments/TerrainFoundation01/`。为解除 GAP-163 阶段编号复用冲突，本轮将地形域首阶段重排为 **Stage 26（TERR-01～03：地形坐标/高程/数据、地貌学与参数化分类、地形网格/拓扑/LOD/分块）**；上文 §5 原“Stage 23～25”地形建议文字保留作历史记录，不再作为阶段编号使用，后续地形模块编号在独立审核后另行评估。

- 状态：**独立审核通过，正式归档完成**（归档日期 2026-12-17；最终审核 HEAD `17690398420a00721b3f0e62bac685661df5aab6`；本次归档提交 SHA `0f21372096b13b66e6d1437b04a1af9ed14de572`；最终归档 HEAD 为其后 SHA 回填提交，以交付消息与 `git rev-parse HEAD` 为准）；真实性等级上限 **GEOMETRY_VALIDATED**（教学合成数据/参数化地貌；非真实 DEM/GIS/工程模型；不得标记为 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`）。
- 已完成：TERR-01 教学数据样例/坐标与单位转换/清洗/重采样/坡度坡向/等高线/垂直夸张；TERR-02 九种参数化地貌模型（山地/丘陵/平原/高原/盆地/河谷/峡谷/喀斯特峰林/冰川谷）与形态特征规则；TERR-03 规则网格/Bowyer–Watson TIN/LOD/2×2 分块/接缝检查/Blender 16 对象/Three.js 交互场景；GEN-TER-02 扩展（GEN-TER-01 原文件未改，回归 12/12）。
- 验证：TERR-01 18/18、TERR-02 10/10、TERR-03 14/14、GEN-TER 回归 12/12、浏览器 QA 12/12 + 9 截图、文档检查 11/11（含 DOC-11 性能数字一致性），全量 6/6 套件 77/77 PASS；Blender 16/16 ok（`winding_negative_total=3` 保留）；详见 `experiments/TerrainFoundation01/reports/STAGE26_REPORT.md`。
- 最终审核收尾 TASK-01～03：3 个陡峰异常三角形（`[361,1135,1686]`）XY 有向面积均 +450 m²、面法线 nz>0、符合统一朝上 CCW 绕序，不是 winding 错误，而是解析顶点法线与面法线不一致，保留拓扑/资产；`knowledge/TERR-03` §7 与阶段报告 §8/§9 已按 `mesh_metrics.json` 顶层 `timings.*` 精确同步（regular 3.89/1.039/0.26 ms、TIN 200.417/28.836 ms、LOD 1.746/0.456/0.194 ms、2×2 tiles 3.002 ms、9 地貌 0.259–2.008 ms）；调查证据 `reports/KARST_NORMAL_ANOMALY_INVESTIGATION.md` 与 `validation/karst_normal_anomaly_report.json`（原始快照 `validation/karst_original_blender_geometry_report.json`）；GAP-182～190 全部保持 OPEN（GAP-186 补充定性后仍 OPEN），真实性保持 `GEOMETRY_VALIDATED`。
- 正式归档（2026-12-17）：归档前状态 `开发完成，等待独立审核` → 归档后 **`独立审核通过，正式归档完成`**；保留最终审核 HEAD 与本次归档提交 SHA；归档不修改模型/参数/知识/测试/资产，不关闭任何 GAP，不覆盖 Stage 23～25 成果，不修改 `main`，不启动 Stage 27；新增独立归档审计 `validation/archive_consistency_report.json`（详见 `reports/STAGE26_REPORT.md` §16）。
- GAP 状态：新增 GAP-182～190 全部保持 OPEN；历史 GAP-163/177/181 等保持原状态 OPEN，未关闭、未重编号、未合并。
- 后续建议：公开真实 DEM 接入对比实验、约束 TIN/法线平滑、GEN-TER/ROAD/WAT/CMP 跨模块集成回归，然后再推进地貌演化/侵蚀模板与地表材质（Stage 27 尚未启动）。

| 2026-12-17 | V2.5 | **TERRAIN-FOUNDATION-02 Stage 27（TERR-04～06 + TASK-A/B/C）独立审核通过 / 正式归档完成**（归档日期 2026-12-17；`learning/terrain-foundation-02`，归档前审核基线 `c92749bbccf69908a203692b51ff462eae37dca1`，基线 `bb775ff7ad267064d7d2550829d5de1f02264aad`，实验目录 `experiments/TerrainFoundation02/`）：TERR-04 峡谷/悬崖/陡坡、TERR-05 河流/湖泊/海岸、TERR-06 岩石/土壤/地表材质三门课程知识文档/课程导读/核心模块/Blender/Three.js 验证；TASK-A 真实 DEM（Copernicus GLO-90 / Open-Meteo，Mount Rainier 17×17 采样，289v/512t，获取 2026-12-16T18:47:23.319Z，SHA256 前缀 `75db08811f2b4005`；DEM-XY-01 修正为非等距 dx=190.332348 m / dy=276.35 m、物理范围 3045.3176×4421.6 m、`cell_size_m=null`、`non_uniform_grid=true`）；TASK-B 网格进阶（karst 法线失配 3→0，不改拓扑、不翻转，原 3 异常证据保留；约束 TIN 约束边 64/64；红绿细分 3840→4160t；独立崖面 160v/80t 接缝误差 0）；TASK-C 跨模块组合（3 模块/85 构件/2 关系，道路–地形最大间隙 0 m，河道中心 15 m < 水位 22 m）；9 套件 92/92 PASS（TERR-04 10、TERR-05 10、TERR-06 10、DEM 19、网格进阶 9、GEN 回归 6、跨模块 6、浏览器 QA 11、文档 11）；Blender 18/18 对象 ok（28933 顶点/54976 三角形，winding_negative_total=0，10 材质含 Principled BSDF，重开验证通过）；Three.js 11/11 + 12 截图；真实性 **GEOMETRY_VALIDATED**（未提升，真实 DEM 仅采样/可视化管线验证；河流/湖泊/海岸/材质为教学表达）；**GAP-182～190 全部保持 OPEN**，GAP-163/177/181 等历史 GAP 保持 OPEN；`main` 未修改、Stage 23～26 未修改/覆盖、3 个用户 `.miora` 未提交；**正式归档完成，等待最终独立审核，未启动 Stage 28**；实现提交 SHA `089e093955785af521471d6a1cc8318fd28507c6`、DEM-XY-01 修正提交 `5d88328115614d081682db2452724bd7885617aa`、内容冻结提交 `d0dd7aa3d29646ac0813482bc5ff5b709a17f857`、前序文档收尾提交 `056d4e0a064ed7376b63076582626f077a095c90` 已记录；归档提交 SHA 与最终分支 HEAD 由交付报告记录（详见 `experiments/TerrainFoundation02/reports/STAGE27_REPORT.md`、`STAGE27_ARCHIVE_REPORT.md` 与 `validation/archive_consistency_report.json`） | Stage 27 TERRAIN-FOUNDATION-02 |
| 2026-12-17 | V2.6 | **TERRAIN-FOUNDATION-03 Stage 28 地貌侵蚀与沉积第一阶段：研究/课程设计完成，未写核心代码，未正式归档，等待独立审核**（`learning/terrain-foundation-03`，基线 `4de651edad276a6929c2a1520d9ae227efaaef53`，实验目录 `experiments/TerrainFoundation03/`）：六大模块（基本原理/水力河流/重力坡面/风力沙丘/冰川海岸/三维表现）资料研究完成；工具调研 14 项（Blender、Houdini HeightField、Gaea、World Machine、Landlab、Fastscape、Badlands、Three.js + BlenderGIS、WhiteboxTools、RichDEM、AeoLiS、iSOSIA、GOSPL；链接/许可证/维护/算法/数据/集成/学习库价值/建议）；算法研究 7 种必需 + Flow Routing/Coastal 补充并区分物理/经验/艺术近似；课程体系五层 + ERO-01～07 七门课程（每门 10 项要素）与建议后续 Stage 29～35；真实性 **R0_RESEARCH**（无模拟代码/技术资产/物理验证；不提升 GEOMETRY_VALIDATED 以上）；**新增 GAP-191～200 全部 OPEN**，GAP-182～190 及历史 GAP 保持 OPEN；`main` 未修改、Stage 23～27 未修改/覆盖、未写引擎/Demo、未混入植被/道路/隧道/桥梁工程耦合；文档一致性检查 `tests/check_stage28_docs.mjs` → `validation/stage28_docs_check.json`（不冒充技术测试）；详见 `experiments/TerrainFoundation03/README.md`、`STAGE28_RESEARCH.md`、`STAGE28_TOOLS.md`、`STAGE28_ALGORITHMS.md`、`STAGE28_CURRICULUM.md`、`STAGE28_ROADMAP.md`、`GAPS/STAGE28_GAP.md` 与 `TERRAIN_TOTAL_INDEX.md` | Stage 28 TERRAIN-FOUNDATION-03 |
| 2026-12-17 | V2.7 | **TERRAIN-FOUNDATION-03 Stage 28 独立审核定点修正（TASK-01～05）：文档/引用/数值修正完成，仍待独立复审**：`STAGE28_ALGORITHMS.md` 分离水连续与泥沙质量/Exner 并补齐变量/单位/源汇、粒子容量公式、MPM 无量纲—有量纲转换及 7 类算法公式边界；区分图形学 Thermal Relaxation、地貌学热侵蚀与坡面重力再分配，ERO-03 更名“坡面重力再分配与休止角松弛”；新增 `STAGE28_REFERENCES.md`（R-01～R-18，含 DOI/链接/公式/适用范围与算法章节关联）；修正 Stage 27 非等距单元面积 52,598.3443698 m² 与全网格面积/体积/质量口径（不改 Stage 27 原始数据/资产）；引用结构检查 18/18 PASS，仅文档/引用一致性，不代表物理验证；真实性仍 R0_RESEARCH，GAP-191～200/历史 GAP 全部 OPEN；`main`/Stage 23～27 未改，未写引擎/Demo、未启动 Stage 29、未归档 Stage 28 | Stage 28 TERRAIN-FOUNDATION-03 |

---

## Stage 29 地形计算基础（ERO-01）正式归档记录（2026-12-17，独立审核通过 / 正式归档完成）

> 分支 `learning/terrain-foundation-04`，基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`（Stage 28 最终 HEAD），实验目录 `experiments/TerrainFoundation04/`。归档前历史状态：开发完成，等待独立审核（未正式归档）；最终审核提交 SHA `890cd583d6dbf4b588059095983915e24bcc10f2`。真实性等级 **P1_KINEMATIC_MASS_TRANSFER**（仅 DEM 几何契约、D8 拓扑、Priority-Flood、汇流与体积/质量代数账本；不是真实水文/侵蚀/泥沙模拟；未达 PHYSICS_VALIDATED/ENGINEERING_VALIDATED）。

- 阶段范围：Stage 29 / ERO-01，为后续水力侵蚀、河流冲刷、滑坡、泥石流与沉积模拟建立共同地形计算基础；不启动 Stage 30、不写侵蚀引擎/Demo、不耦合植被/道路/桥梁/建筑/隧道。
- 数据契约：`terrain-erosion-grid-v1`（独立 `dx_m`/`dy_m`、`cellArea_m2=dx*dy`、`rowOrder=south_to_north`、`nodata=null`、`samplingLayout=cell_centered|grid_nodes`、来源/许可/精度/真实性/哈希）；Stage 27 真实 DEM 只读接入保留 `dx=190.332348 m`、`dy=276.35 m`、单格面积 52,598.3443698 m²、物理网格足迹 13,465,176.1586688 m²、采样计费包络 15,200,921.5228722 m²、水平范围 3045.317568×4421.6 m。
- 算法与工具：坡度/坡向（dx/dy 独立）、D8 物理坡降、流向图/环流检测、Priority-Flood 填洼、Kahn 拓扑汇流累积、体积/填洼/质量账本；Landlab 2.12.0（4/4 PASS：LL-01～03 数值对照 + LL-04 `cell_area_at_node` 语义差异核对）与 WhiteboxTools v2.4.0 CLI（3/3 PASS，含 BreachDepressions 非物理异常检测并拒绝、D8 边界策略差异记录）；GDAL/GRASS/TauDEM/RichDEM 等未实际运行原因与许可如实记录。
- 三维衔接：Blender 4.5.10 LTS（4/4 PASS）与 Three.js r160 headless Chrome（10/10 PASS，7 张截图）读取同一 `data/stage29_visualization_payload.json` 与 `data/compare_square_5x5.json`，科学尺度 1:1、哈希一致、显示不改科学数据；真实 17×17 窗口填洼深度全 0，差异展示使用 5×5 合成夹具并明确标注。
- 测试：算法 22/22 PASS（含负向/非等距/确定性/输入保护/真实 DEM）、真实 DEM 6/6、节点权重/汇流 8/8、节点体积账本 7/7、几何负向 15/15、Landlab 4/4、Whitebox 3/3、Blender 4/4、Three.js/跨引擎 10/10、文档 21/21；全量汇总 **100/100 PASS**（`experiments/TerrainFoundation04/validation/stage29_test_summary.json`）；文档/引用/索引/GAP/保护检查见 `validation/stage29_docs_check.json`（仅结构检查，不代表物理验证）；D-19 已覆盖 Stage26/27/28。
- GAP 与保护：新增 **GAP-201～207 全部 OPEN**（D∞/MFD 未实现、破洼/平坦策略、真实 DEM 代表性/局部投影、工具对照/许可、质量参数、三维表达/时间轴、河网/边界策略）；GAP-182～190、GAP-191～200 及历史 GAP 全部保持 OPEN；未修改 `main`（`2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）与 Stage 26/27/28 目录；Stage 29 与 Stage 30 均已正式归档（"Stage 30 仍未启动"为 Stage 29 归档时的历史状态，已由 V3.2 取代）；归档仅同步状态与索引，不新增未经审核算法。
- 证据入口：`experiments/TerrainFoundation04/README.md`、`STAGE29_REPORT.md`、`evidence/EVIDENCE_INDEX.md`、`STAGE29_GAP.md`、`00_Overview/INDEX.md` §49。

| 2026-12-19 | V3.5 | **TERRAIN-FOUNDATION-08-ARCHIVE-01 Stage 33 / ERO-05 已通过技术验收，正式归档**（归档日期 2026-12-19；归档前历史状态：开发完成 / TASK-STAGE33-04 最终验收准备完成 / 等待独立审核（未正式归档）；归档前基线（最终验收准备 HEAD）`0c5c3088e338d8363bb68dfd2976f97c917d590b`）：归档分支 `learning/terrain-foundation-08`（原 HEAD `65acd95` 为该基线的直系祖先，`--ff-only` 快进纳入已审核历史，未覆盖/强推/改写）；归档提交 `aa18371ac9c8e5e337bd9c74988d6278c521f034` — `docs(stage33): formally archive ERO-05 glacier dynamics`（回填提交为分支最终 HEAD，自身 SHA 不预写，以远程 ref `git rev-parse` 为唯一判定依据）。仅同步阶段状态、实验 README、全局索引 §53、AGENT_USAGE、验收准备报告与归档报告；沿用已审核证据（非归档任务重跑）：全量 64 项 = 61 PASS / 0 FAIL / 0 PARTIAL / 3 NOT_RUN、V12-BUELER-1D 32/32 PASS、V12-CISM/原始 V12/Blender 实际导入 NOT_RUN、M6 9 组+双端 8 组+烟测 20/20 PASS，M6 载荷 SHA `dd1a32a933e5923970bfe866cea3e22efa9573077ad67145b624e9706af30960`；正式验收结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，真实性 **P2_TEACHING_APPROXIMATION** 不变，不宣称真实冰川预测/标定/CISM 对照/Blender 实际导入/Cycles 渲染/外部专家审阅；历史 GAP 全部 OPEN，Cycles 归 FUTURE_LEARNING；`main`/Stage 26～32 未修改；不改算法/参数/源码/契约/测试/历史日志；不启动 Stage 34；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-05 不计为已完成课程 | Stage 33 TERRAIN-FOUNDATION-08 |
| 2026-12-17 | V3.4 | **TERRAIN-FOUNDATION-07-ARCHIVE-01 Stage 32 / ERO-04 已通过技术验收，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成 / 已按 TASK-STAGE32-FIX-01 与 FIX-02 完成审核修正 / 等待独立审核（未正式归档）；技术验收基线（最终验收 HEAD）`d264a6674a28d0bae95123f46d2e1d4a3e102282`）：仅同步阶段状态、README/报告/GAP/验证文档/证据索引、全局索引 §52、路线图与变更日志；验收证据 `logs/stage32_tests.log` 67/67 PASS、`logs/stage32_render.log` Three.js r160 几何投影 10/10 PASS（Canvas 2D 表达，非 WebGL；Blender 未安装未运行）；真实性 **P2_EMPIRICAL_PROCESS** 不变，稳定性为参考步长启发式、不构成逐控制体局部 CFL 保证，**AeoLiS 实际对照、参数标定、活性层等未完成**，不得称真实物理验证；GAP-195/197/198/199/214 与历史 GAP 全部 OPEN；`main`/Stage 26～31 未修改；不改算法/参数/源码/契约/测试/历史日志；不启动 Stage 33；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-04 不计为已完成课程 | Stage 32 TERRAIN-FOUNDATION-07 |
| 2026-12-17 | V3.3 | **TERRAIN-FOUNDATION-06-ARCHIVE-01 Stage 31 / ERO-03 已通过技术验收，正式归档**（归档日期 2026-12-17；归档前历史状态：开发完成 / 最终审核修正已完成 / 等待再次独立审核（未归档）；最终验收 HEAD `65f7b7cabfef39196e46a517c771879da3529188`）：仅同步阶段状态、README/报告/算法文档/GAP/证据索引、全局索引、路线图与变更日志；验收证据 `logs/stage31_tests.log` 86/86 PASS、`logs/stage31_render.log` Three.js r160 几何投影 8/8 CHECK PASS；真实性 P1/P2 不变，**物理模型验证、真实参数标定、多过程物理耦合、Landlab/Badlands/TRIGRS 完整实际对照均未完成**；GAP-194/197/198/199/200/214、GAP-208～214 与历史 GAP 全部 OPEN；`main`/Stage 26～30 未修改；不改算法/参数/契约/测试/历史日志；不启动 Stage 32；TERR 进度计数口径不变（仍 `13 / 7 / 0 / 6`），ERO-03 不计为已完成课程 | Stage 31 TERRAIN-FOUNDATION-06 |
| 2026-12-17 | V3.2 | **TERRAIN-FOUNDATION-05-ARCHIVE-01 Stage 30 / ERO-02 已通过审核，正式归档**（归档日期 2026-12-17；归档前历史状态：研究完成，等待独立审核（未正式归档）；审核依据提交 `5807ba899c084c6d168b63b5a3b842c94134cef2` 与 `e0f770ec4bb97ad5a12d18a1136ce63fdcef9d7e`）：仅同步阶段状态、README/报告、全局索引、GAP 记录、路线图与变更日志；文档一致性检查 20/20 PASS（仅结构/表述检查，不代表物理验证）；真实性 **R0_RESEARCH** 不变；GAP-208～214 与历史 GAP 全部 OPEN；`main`/Stage 26～29 未修改；不启动 Stage 31；TERR 进度计数口径不变，ERO-02 不计为已完成课程 | Stage 30 TERRAIN-FOUNDATION-05 |
| 2026-12-17 | V3.1 | **TERRAIN-FOUNDATION-05 Stage 30 / ERO-02 研究完成（归档前历史记录，已由 V3.2 归档取代）**：`learning/terrain-foundation-05`，基线 `d93430a4e1ce7442d3448a551a1121145c8e88aa`，实验目录 `experiments/TerrainFoundation05/`；完成径流机制、河流地貌、侵蚀模型、工具调研、三维动画路线与技术选型六份研究/评估报告及引用/GAP/证据；真实性 **R0_RESEARCH**（无侵蚀求解器、无正式样片、无物理验证）；新增 GAP-208～214 全部 OPEN，历史 GAP 保持 OPEN；`main`/Stage 26/27/28/29 未修改；不启动 Stage 31；归档前历史状态：研究完成，等待独立审核（未正式归档）；TERR 进度计数口径不变（ERO-02 不计为已完成课程） | Stage 30 TERRAIN-FOUNDATION-05 |
| 2026-12-17 | V3.0 | **TASK-09 TERR 地形域进度统计修正**：按当前 13 模块口径（TERR-01~06 + ERO-01~07）将进度看板由 `13 / 0 / 0 / 13` 修正为 `13 / 7 / 0 / 6`；Stage 26 TERR-01~03、Stage 27 TERR-04~06、Stage 29 ERO-01 计为有资产+证据；Stage 28 ERO-01~07 仍为 R0_RESEARCH 课程设计，不作为七门已完成课程；Stage 30~35 未启动（V3.0 历史口径；Stage 30 状态见 V3.2）；不改任何技术成果、GAP、main 或真实性等级 | TERR 跨领域路线图统计 |
| 2026-12-17 | V2.9 | **TERRAIN-FOUNDATION-04-ARCHIVE-01 Stage 29 / ERO-01 已通过独立审核，正式归档**（最终审核提交 `890cd583d6dbf4b588059095983915e24bcc10f2`；归档前历史状态：开发完成，等待独立审核（未正式归档））：仅同步阶段状态、报告/README、索引、路线图、GAP 记录与变更日志；TASK-06/07/08 修正已纳入；全量 100/100 PASS、文档 21/21 PASS、D-19 PASS；真实性 **P1_KINEMATIC_MASS_TRANSFER** 不变；GAP-201～207 与 GAP-182～200 全部 OPEN；`main`/Stage 26/27/28 未修改；Stage 30 状态见 V3.2（V2.9 归档时未启动） | Stage 29 TERRAIN-FOUNDATION-04 |
| 2026-12-17 | V2.8 | **TERRAIN-FOUNDATION-04 Stage 29 / ERO-01 开发完成，等待独立审核**（`learning/terrain-foundation-04`，基线 `2339c06f8b8953967c77b45e996d132cfea07b8c`，实验目录 `experiments/TerrainFoundation04/`）：DEM 契约与非等距真实 DEM 只读接入、坡度坡向、D8、Priority-Flood、汇流累积、体积/质量账本、Landlab/WhiteboxTools 实际对照、Blender/Three.js 同源验证；真实性 **P1_KINEMATIC_MASS_TRANSFER**，新增 GAP-201～207 全部 OPEN，历史 GAP 保持 OPEN；`main`/Stage 26/27/28 未修改；归档前历史状态：Stage 29 未正式归档、Stage 30 未启动（Stage 30 状态见 V3.2） | Stage 29 TERRAIN-FOUNDATION-04 |
