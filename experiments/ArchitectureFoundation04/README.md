# ArchitectureFoundation04 — Stage 19：建筑群体、场地布局、施工过程与程序化场景

> 分支：`learning/architecture-foundation-04`　基线：`f6439506fd79092f9ef8a873c89a5ae183c119fd`（Stage 18 文档口径修正提交）
> 覆盖课程：**ARCH-13 场地与建筑群 / ARCH-14 施工过程 / ARCH-15 街区尺度 / ARCH-16 程序化生成与镜头**
> 模型：**506 构件 / 320 关系 / hash `e92ecf33` / hash_full `915f7ac2`**（FIX 轮次把 P3 逐层步骤纳入全量哈希）
> 验证：结构检查 **37/37**（SP 9 / CS 10 / UB 8 / PG 10）、Node **37/37**（含 26 项负向）、FIX 专项 **22/22**（20 项负向 + 2 项正向）、hash 专项 **5/5**、浏览器 **23/23**（B01–B23）、渲染清单负向 **5/5**
> 唯一最终运行证据：`logs/final_run_STAGE19-FINAL-FIX.log`；日志口径与历史日志标注见 `logs/README.md`
> 样片：`renders/stage19_site_construction_urban_8s.mp4`，240 帧 @30fps = **8.0 s**，1,078,466 B，sha256 `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71`
> FIX 轮次：整栋 90° 旋转、吊装安装中心、逐层施工、真实坡面、GPU Instancing/LOD/性能实测、相机 f160 关键帧，全部重验并重渲；分支 HEAD 见 `STAGE19_REPORT.md`。

本阶段把 Stage 18 的单体建筑扩展为“场地 → 建筑群 → 施工 → 街区 → 程序化与镜头”的统一场景。四门课程共用同一份模型和同一套检查，不是四个独立 demo。状态为**正式通过 / 已归档**（审核通过 2026-12-16；技术基线 `62d2b94350a7bf7e12034cc09b28c50d7d0bb857`）；未启动 ARCH-17～19 或 Stage20。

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
│   ├── validation/checks.js        # SP/CS/UB/PG 共 37 项 + refit() 变异
│   └── scenes/demo_scene.{html,js} # 逐层显隐、运动、相机、InstancedMesh、LOD、6 视图
├── tests/
│   ├── run_node_tests.js           # 37 项（11 正向 + 26 负向）
│   ├── run_fix_tests.js            # 22 项 FIX 专项（20 负向 + 2 正向）
│   ├── run_hash_tests.js           # 5 项 hash 专项（4 篡改负向 + 确定性）
│   ├── run_browser_qa.mjs          # B01–B23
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
node experiments/ArchitectureFoundation04/tests/run_fix_tests.js
node experiments/ArchitectureFoundation04/tests/run_hash_tests.js
node experiments/ArchitectureFoundation04/tests/run_browser_qa.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs --frames
# encode_video.mjs 仅在几何/渲染内容变化时重编码；FINAL-FIX 保留原视频并验证 SHA 绑定
node experiments/ArchitectureFoundation04/tests/write_render_manifest.mjs
node experiments/ArchitectureFoundation04/tests/manifest_negative.mjs
```

浏览器 QA 与截图需要本机 Chrome；逐帧 PNG 默认不入库，可由 `--frames` 重跑。

## 3. 四门课程的资产与验证

| 课程 | 资产 | 检查 | 关键负向 |
|------|------|------|----------|
| ARCH-13 场地与建筑群 | 红线/控制线/两台地/真实坡面/环路/出入口/广场/绿地/A-B-C 布局/整栋旋转 | SP1–SP9 | N10–N17 + FX01-N1~N5、FX04-N1~N5：删红线、越界、错标高、只转外墙/屋面、坡面反向等 |
| ARCH-14 施工过程 | P0–P5 + P3 逐层步骤、依赖链、塔吊/电梯/脚手架、2 吊装 + 1 回转 | CS1–CS10 | N20–N27、N42 + FX02-N1~N5、FX03-N1~N5：错安装中心、梁先柱、上层先于下层等 |
| ARCH-15 街区尺度 | 4 地块、3 体量模块、12 栋体量、A-B-C 分布、InstancedMesh、三档 LOD | UB1–UB8 | N30–N36：地块重叠、删中体量、越地块、坐标归一、删大体量、压主楼、删 LOD |
| ARCH-16 程序化与镜头 | 轴网/楼层/截面生成器、双哈希、5 种镜头预设 + 四有效相机关键帧 | PG1–PG10 | N40–N42 + PG9/PG10：删镜头、删柱基关系、相机 f160 缺失、旋转变换不一致 |

## 4. 关键口径

- **场地边界不是实体墙**：红线/控制线在数据层是占位盒，在渲染层是轮廓；否则会遮住场地要素（`B15`）。
- **出入口必须接路**：由几何投影重叠推导关系，不是配置里写一句“已连接”（SP4）。
- **施工阶段是状态机**：构件有唯一阶段与依赖；临设不进永久装配关系（CS1–CS4）。
- **吊装与镜头分离**：世界坐标位移由 `kinematics` 产生，相机路径单独验证（B06/B08/B12/B16）。
- **街区不是复制一栋楼**：三种模块 + 三种分布 + 冲突时空间搜索避让（UB2/UB4/UB6/UB7）。
- **参数参与哈希**：同参确定、异参变化；渲染清单绑定模型身份（PG6、清单负向 5/5）。
- **旋转走同一变换**：局部原点 + 旋转中心 + 统一矩阵覆盖全部构件，禁止只转外墙/屋面（SP9/PG10）。
- **安装中心从 bbox 推导**：路径点语义是构件中心，不是底面标高（CS5/CS9）。
- **P3 逐层施工**：步骤由依赖生成，可双向确定性重放（CS10/B17/B18）。
- **实例化只负责绘制**：结构验证仍以业务模型为准；LOD 切换不改身份与世界坐标（B20/B21）。
- **性能基线（唯一数据源 `validation/performance_results.json`，B23 最终数据，每组 12 次）**：HeadlessChrome/158 同一设备/渲染器/几何材质。12/100/500 实例 Mesh avg 0.283/0.492/1.825 ms、draw calls 12/100/500；InstancedMesh avg 0.242/0.242/0.258 ms、draw calls 全为 1；p50 0.1/0.3/1.7→0/0/0 ms，p95 2.6/2.7/4.2→2.5/2.7/2.9 ms；geometries 421、textures 0、`gpu_memory_bytes=null`（WebGL2 不可测，未估算）。

## 4.5 视觉修复记录

本轮修复了一个“几何正确但画面不可读”的真实问题：红线/控制线曾被画成填满整个场地的实体板，导致道路、广场、绿地和台地被遮挡。修正为 `LineSegments` 轮廓，并为贴地要素定义层序偏移；塔吊臂新增可见子构件。浏览器 `B15`/`B16` 固定该修复，防止回归。

## 4.6 STAGE19-FIX 定点修正

| FIX | 问题 | 修正要点 | 证据 |
|-----|------|----------|------|
| 01 | 90° 旋转只转外围 | 统一局部→世界变换覆盖基础/柱/梁/板/围护/屋面/室内 | SP9/PG10、FX01-N1~N5、布局 C |
| 02 | 吊装终点手写坐标 | bbox 推导安装中心，柱底对基础顶、梁端对柱 | CS5/CS9、FX02-N1~N5 |
| 03 | P3 柱梁板一起显示 | 按真实依赖生成逐层步骤与安装帧 | CS10、FX03-N1~N5、B17/B18 |
| 04 | 坡道是水平 AABB | 4 顶点 / 2 三角形倾斜网格 | SP6、FX04-N1~N5、B19 |
| 05 | 无真实 Instancing/LOD/基线 | 3 组 InstancedMesh + 三档 LOD + 12/100/500 实测 | B20/B21/B23、`performance_results.json` |
| 06 | f160 只有 dir，无 pos/target | 补完整关键帧，四帧插值连续 | PG9/B22 |
| 07 | 旧日志/旧视频不能证明最终模型 | 全量重验 + 重渲 + 重算 SHA + 清单绑定 | `validation/` 与 `logs/` 全量产物 |

修正前后源码备份在 `validation/_baseline_fix/`；详细数值对照、GAP 状态与局限见 `STAGE19_REPORT.md`。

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
