# ArchitectureFoundation04 — Stage 19：建筑群体、场地布局、施工过程与程序化场景

> 分支：`learning/architecture-foundation-04`　基线：`f6439506fd79092f9ef8a873c89a5ae183c119fd`（Stage 18 文档口径修正提交）
> 覆盖课程：**ARCH-13 场地与建筑群 / ARCH-14 施工过程 / ARCH-15 街区尺度 / ARCH-16 程序化生成与镜头**
> 模型：**506 构件 / 320 关系 / hash `e92ecf33` / hash_full `88b244b1`**
> 验证：结构检查 **32/32**（SP/CS/UB/PG 各 8）、Node **36/36**（含 26 项负向）、浏览器 **16/16**、渲染清单负向 **5/5**
> 样片：`renders/stage19_site_construction_urban_8s.mp4`，240 帧 @30fps = **8.0 s**，1,113,962 B，sha256 `bfcfb481ae499787ede7ec948f3bc4eb74b8605ff1d7ff1626695f1d23dc65a2`

本阶段把 Stage 18 的单体建筑扩展为“场地 → 建筑群 → 施工 → 街区 → 程序化与镜头”的统一场景。四门课程共用同一份模型和同一套检查，不是四个独立 demo。状态为**开发完成 / 待正式审核**；不提前归档，不启动下一阶段。

---

## 1. 目录结构

```
ArchitectureFoundation04/
├── config/demo.js                  # 唯一参数真值：site/buildings/urban/construction/cameras
├── knowledge/
│   ├── 00_CROSS_MODULE_REUSE.md
│   ├── ARCH13_SITE_LAYOUT_BUILDING_GROUP.md
│   ├── ARCH14_CONSTRUCTION_PROCESS_STATE_MACHINE.md
│   ├── ARCH15_URBAN_BLOCK_SCALE.md
│   └── ARCH16_PROCEDURAL_GENERATION_CAMERA.md
├── src/
│   ├── core/model.js               # 统一生成器：场地/建筑/街区/阶段/运动/双哈希
│   ├── validation/checks.js        # SP/CS/UB/PG 共 32 项 + refit() 变异
│   └── scenes/demo_scene.{html,js} # 阶段显隐、真实物体运动、相机路径、6 视图
├── tests/
│   ├── run_node_tests.js           # 36 项（10 正向 + 26 负向）
│   ├── run_browser_qa.mjs          # B01–B16
│   ├── capture_scene.mjs           # 关键帧 / 240 帧 / 6 视图
│   ├── encode_video.mjs            # ffmpeg + ffprobe + SHA256
│   ├── write_render_manifest.mjs   # 绑定模型身份的渲染清单
│   ├── manifest_negative.mjs       # 清单负向 4 类 + 正向对照
│   └── browser_harness.mjs
├── validation/                     # model_checks / node / browser / keyframe / render JSON
├── renders/
│   ├── keyframes/                  # 8 张关键帧
│   ├── views/                      # 6 张观察视图
│   └── stage19_site_construction_urban_8s.mp4
└── logs/                           # 真实执行日志（含失败与排障过程）
```

## 2. 快速运行

```bash
node experiments/ArchitectureFoundation04/tests/run_node_tests.js
node experiments/ArchitectureFoundation04/tests/run_browser_qa.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs --frames
node experiments/ArchitectureFoundation04/tests/encode_video.mjs
node experiments/ArchitectureFoundation04/tests/write_render_manifest.mjs
node experiments/ArchitectureFoundation04/tests/manifest_negative.mjs
```

浏览器 QA 与截图需要本机 Chrome；逐帧 PNG 默认不入库，可由 `--frames` 重跑。

## 3. 四门课程的资产与验证

| 课程 | 资产 | 检查 | 关键负向 |
|------|------|------|----------|
| ARCH-13 场地与建筑群 | 红线/控制线/两台地/坡道/环路/出入口/广场/绿地/A-B-C 布局 | SP1–SP8 | N10–N17：删红线、越界、压间距、断接路、错朝向、错标高、移广场、路穿楼 |
| ARCH-14 施工过程 | P0–P5 状态机、依赖链、塔吊/电梯/脚手架、2 吊装 + 1 回转 | CS1–CS8 | N20–N27、N42：删阶段、倒置依赖、越级安装、改临设、错起吊、删构件、断时间窗、位移归零、回转归零 |
| ARCH-15 街区尺度 | 4 地块、3 体量模块、12 栋街区体量、A-B-C 分布、自动避让 | UB1–UB8 | N30–N36：地块重叠、删中体量、越地块、坐标归一、删大体量、压主楼、删 LOD |
| ARCH-16 程序化与镜头 | 轴网/楼层/截面生成器、双哈希、5 种镜头预设 + 相机路径 | PG1–PG8 | N40–N42：删镜头、删柱基关系、回转归零 |

## 4. 关键口径

- **场地边界不是实体墙**：红线/控制线在数据层是占位盒，在渲染层是轮廓；否则会遮住场地要素（`B15`）。
- **出入口必须接路**：由几何投影重叠推导关系，不是配置里写一句“已连接”（SP4）。
- **施工阶段是状态机**：构件有唯一阶段与依赖；临设不进永久装配关系（CS1–CS4）。
- **吊装与镜头分离**：世界坐标位移由 `kinematics` 产生，相机路径单独验证（B06/B08/B12/B16）。
- **街区不是复制一栋楼**：三种模块 + 三种分布 + 冲突时空间搜索避让（UB2/UB4/UB6/UB7）。
- **参数参与哈希**：同参确定、异参变化；渲染清单绑定模型身份（PG6、清单负向 5/5）。

## 4.5 视觉修复记录

本轮修复了一个“几何正确但画面不可读”的真实问题：红线/控制线曾被画成填满整个场地的实体板，导致道路、广场、绿地和台地被遮挡。修正为 `LineSegments` 轮廓，并为贴地要素定义层序偏移；塔吊臂新增可见子构件。浏览器 `B15`/`B16` 固定该修复，防止回归。

## 5. 真实性等级

| 能力 | 等级 |
|------|------|
| 场地边界、退界、道路接出入口、台地与建筑基底 | GEOMETRY_VALIDATED |
| 建筑群布局与街区体量分布 | GEOMETRY_VALIDATED |
| 施工依赖链、阶段状态机、构件装配关系 | STRUCTURE_VALIDATED |
| 吊装平移、塔吊回转、相机路径 | KINEMATICS_VALIDATED（教学级插值） |

**明确未达到**：PHYSICS_VALIDATED、ENGINEERING_VALIDATED、规范符合性、城市设计或施工安全认证。

## 6. 已知缺口

GAP-114～122 全部保持 OPEN。ARCH-17（地基与基础工程）、ARCH-18（地下结构、防水与回填）、ARCH-19（楼盖体系与楼板类型）仍未开始，建筑基础体系尚未完成。Stage19 不关闭任何 GAP，不提升真实性等级。

## 7. 保护约束

- 未修改 `main`（仍 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）。
- 未修改 Stage 16（`412e078`）、Stage 17（`4360717`）、Stage 18（`7a80633` / `f643950`）归档成果。
- 所有新文件均位于 `experiments/ArchitectureFoundation04/` 与总览文档；不覆盖历史报告。
