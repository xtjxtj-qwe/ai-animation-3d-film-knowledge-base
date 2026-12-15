# STAGE 19 阶段报告：建筑群体、施工过程、街区尺度与程序化场景（ARCH-13～16）

- **分支**：`learning/architecture-foundation-04`
- **基线**：`f6439506fd79092f9ef8a873c89a5ae183c119fd`（Stage 18 文档口径修正提交）
- **本轮性质**：STAGE19-FINAL-FIX 数据一致性与文档收尾（承接 STAGE19-FIX 的几何/施工/实例化修正）；不改已通过实现，不启动 Stage20 / ARCH-17～19
- **实际起始 HEAD**：`8cc7336ec9864eb2c3f0cfeabeeeba9aec98d6ef`（任务书所列 `42f139f` 为更早基线，上一轮 FIX 已推进）
- **状态**：**正式通过 / 已归档**（正式审核通过日期：2026-12-16）
- **技术基线提交**：`62d2b94350a7bf7e12034cc09b28c50d7d0bb857`（`learning/architecture-foundation-04`；归档前最终技术状态）
- **日期**：2026-12-16

---

## 1. 修正前后问题对照

| FIX | 修正前现象 | 根因 | 修正实现 | 验证证据 |
|-----|------------|------|----------|----------|
| 01 | `rot=90` 只交换 footprint/外围/屋面宽深，柱梁板基础仍按原轴网 | 没有统一局部→世界变换，各构件各自算坐标 | `makeTransform()` 统一 `T/TBox`；轴网节点、基础、柱、主次梁、板、围护、屋面、室内同源 | SP9/PG10、FX01-N1~N5、布局 C 数值证据 |
| 02 | 吊装 `to` 手写坐标，可能把底面标高当中心 | 缺 bbox 推导与安装支承校验 | `installation_target`/`expected_component_bbox` 由真实构件计算；路径点统一为 mesh 中心 | CS5/CS9、FX02-N1~N5、数值对照 |
| 03 | 柱梁板全部映射 P3，入场即一起显示 | 阶段粒度不足，无构件级时间 | 按 `(building, storey, type)` 依赖生成 36 个 P3 步骤；构件带 `install_step`/`install_frame_start/end` | CS10、FX03-N1~N5、B17/B18 |
| 04 | `SITE-RAMP` 是水平 AABB，SP6 只查数值坡比 | 数据几何与视觉几何脱节 | `attrs.surface` 4 顶点/2 三角形倾斜网格；渲染用 `BufferGeometry` | SP6、FX04-N1~N5、B19 |
| 05 | ARCH-16 只做模块复用 + box-only LOD，无 GPU Instancing | 渲染层未实现实例化与性能基线 | 3 组 `InstancedMesh` + instanceId 映射；near/mid/far 三档；12/100/500 浏览器实测 | B20/B21/B23、`performance_results.json` |
| 06 | f160 只有 `dir`，被相机路径过滤器忽略 | 关键帧字段不完整，插值缺中间锚点 | 补完整 `pos`/`target`，四帧有效 | PG9、B22 |
| 07 | 旧日志/视频来自旧源码，不能证明最终模型 | 证据链未与最终哈希绑定 | 全部测试重跑、240 帧重渲、视频重算 SHA、清单绑定模型哈希 | `logs/final_run_STAGE19-FINAL-FIX.log`、`validation/` |
| 08 | 全量 hash 未覆盖 P3 步骤/安装映射/相机 | 非几何篡改无法被身份发现 | `stage19-full-v2` 单一真值函数覆盖 12 类字段 + 5 项篡改负向 | `validation/hash_test_results.json`、H01–H05 |
| 09 | 报告性能数值与原始 JSON 不一致 | 手工复制旧值 | 重跑 B23，7 份文档逐字段抄录同一 JSON | `validation/performance_results.json` |
| 10 | 历史日志被误读为最终 23/23 | 命名含 `final` 但只到 B14 | `logs/README.md` 标注口径；仅新同源日志为最终证据 | `logs/README.md`、`logs/final_run_STAGE19-FINAL-FIX.log` |

修正前源码备份：`validation/_baseline_fix/model.js.before`、`checks.js.before`、`demo.js.before`、`demo_scene.js.before`。

## 2. 模型与验证数据（最终）

| 项 | 结果 |
|----|------|
| 构件 / 关系 | **506 / 320** |
| 几何 hash / 全量 hash | **`e92ecf33` / `915f7ac2`** |
| 结构检查 | **37/37**（SP 9/9、CS 10/10、UB 8/8、PG 10/10） |
| Node 测试 | **37/37**（11 正向 + 26 负向，含新增轴网变体 S11） |
| FIX 专项 | **22/22**（20 项负向 + 2 项正向） |
| hash 专项（FIX-08） | **5/5**（4 项篡改负向 + 1 项确定性/几何敏感性） |
| 浏览器 QA | **23/23**（B01–B23，原 B01–B16 全部保留并新增 7 项） |
| 渲染清单负向 | **5/5**（4 类篡改全部检出，真实清单通过） |
| 关键帧 / 视图 | 8 张关键帧 + 6 张观察视图 |
| 样片 | 1280×720 / 30 fps / 240 帧 / **8.000 s** / H.264 / **1,078,466 B** |
| 样片 sha256 | `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71` |
| 模型一致性 | 关键帧清单、渲染清单、浏览器 QA、Node 检查均绑定 `e92ecf33` |

构件分组不变：场地 17、结构 417、围护 39、室内 9、街区 16、临设 8。关系五类：`gate_to_road` 2、`column_on_foundation` 42、`beam_end_on_column` 198、`slab_on_beam` 66、`building_on_parcel` 12。

## 3. FIX-01：整栋旋转的几何证据

布局 C 中 `BLD-EAST` 配置 `rot=90`，局部尺寸 18000×12000 mm，旋转后世界 footprint：

| 项 | 值（mm） |
|----|----------|
| footprint | x 136000…148000 / y 48000…66000（12 m × 18 m，宽深已交换） |
| 基础 `BLD-EAST-FND-1A` | 中心 `[148000,48000,-450]`，bbox x 147550…148450 / y 47550…48450 / z −900…0 |
| 柱 `BLD-EAST-F1-COL-1A` | 中心 `[148000,48000,1710]`，bbox x 147775…148225 / y 47775…48225 / z 0…3420 |
| 主梁 `BLD-EAST-F1-BM-1A-2A` | 中心 `[148000,51000,3145]`，沿世界 y 跨 48000…54000 |
| 板 `BLD-EAST-F1-SLB-1A` | 中心 `[145000,51000,3510]`，bbox x 142000…148000 / y 48000…54000 |
| 围护 `BLD-EAST-F1-ENV-S` | 中心 `[148100,57000,1710]`，bbox y 48000…66000 |
| 屋面 `BLD-EAST-ROOF` | 中心 `[142000,57000,10710]`，bbox x 136000…148000 / y 48000…66000 |

全部 12 基础 / 36 柱 / 51 梁 / 18 板 / 12 围护 / 1 屋面走同一变换；构件 ID 与轴号不变。`PG10` 检查结构构件中心在旋转后 footprint 内、围护/屋面具备统一变换证据。负向：只转外围墙（FX01-N1）、只转屋面（N2）、柱越界（N3）、梁柱变换不一致（N4）、buildingSpecs 用旧范围（N5）——全部检出。

## 4. FIX-02：吊装终点与安装几何数值对照

| 吊装 | 对象 | source（mm） | installation_target（mm） | expected bbox（mm） | 容差 | 帧 |
|------|------|--------------|---------------------------|----------------------|------|----|
| 柱 | `BLD-MAIN-F1-COL-1A` | `[38000,70000,400]` | `[52000,82000,2310]` | x 51750…52250 / y 81750…82250 / z 600…4020 | 50 mm | 86–104 |
| 梁 | `BLD-MAIN-F1-BM-1A-2A` | `[40000,68000,300]` | `[55600,82000,3720]` | x 52000…59200 / y 81850…82150 / z 3420…4020 | 50 mm | 112–132 |

- 柱：bbox 中心 z=2310，目标即中心；柱底 z=600，基础 `BLD-MAIN-FND-1A` 顶面 z=600，gap=0，终点未穿入基础。
- 梁：两端 `[52000,82000]`、`[59200,82000]` 分别命中 `BLD-MAIN-F1-COL-1A` / `-2A` 柱中心，平面 gap=0，梁底 z=3420 与柱顶支承对应，未落地。
- 渲染别名 `from/via/to` 与 `lift_path` 均使用中心点语义，浏览器 B06 实测柱位移 18.54 m。
- 负向 FX02-N1~N5（柱终点降低一构件高、梁终点偏一跨、梁终点落到地面下、对象 ID 错、目标与 bbox 不一致）全部检出。

## 5. FIX-03：逐层施工时间轴

- P0–P5 六阶段保留；P3 内部生成 **36 步**：每栋每层 4 步（柱 → 主梁 → 次梁 → 板），跨层按 storey 递增，步数来自模型而非硬编码。
- 例：`P3-01 BLD-MAIN F1 柱安装` … `P3-36 BLD-MAIN F4 楼板安装`。
- 每构件写入 `install_step` / `install_frame_start` / `install_frame_end`；`seekFrame` 按安装帧显隐。
- 浏览器 B17 实测：`BLD-MAIN F1` 柱步时梁/板不可见 → 主梁步时次梁不可见 → 次梁步时板不可见 → F2 柱步前 F1 板已装、F2 柱未装。
- B18：跳到 f96 → f160 → f96 与 f239 → f0 → f239，可见集合完全一致。
- 负向 FX03-N1~N5（梁先柱、板先梁、上层柱早于下层、删除中间步骤、安装帧早于前置）全部检出。CS10 特别补上“构件引用的步骤 ID 必须存在”，否则删步骤会漏检。

## 6. FIX-04：坡道几何与连接

`SITE-RAMP`：起点 `[151500,65200,0]`、终点 `[151500,72400,600]`，水平投影 7200 mm，高差 600 mm，宽 3000 mm，坡向 +Y，坡比 1:12（**教学假设，非规范符合性声明**）。

- 顶点：`[150000,65200,0]`、`[153000,65200,0]`、`[150000,72400,600]`、`[153000,72400,600]`；三角形 `(0,1,2)`、`(1,3,2)`。
- 渲染几何 `BufferGeometry`，浏览器 B19 实测 4 顶点 / 2 三角形；模型 AABB 仅作兼容占位，不再是水平盒体。
- 起点接南台地 z=0，终点接北台地 z=600；两侧仅简化边界，不冒充栏杆设计。
- 负向 FX04-N1~N5（坡道反向、终点标高错、坡面长度错、与台地脱开、水平盒替代）全部检出。

## 7. FIX-05：Instancing、LOD 与性能实测

### Instancing

街区 12 个体量按 module 分为 3 组 `InstancedMesh`（U-SMALL / U-MID / U-LARGE），`userData.instanceIds` 保存 instanceId ↔ 业务 ID 映射，实例矩阵含位置、缩放与朝向。B20 实测 3 组 / 12 实例且 ID 全可解析。结构检查仍以 `model.components` 为准，渲染实例不替代业务关系。

### LOD

| 层级 | 阈值（相机到中心） | 可见对象 | draw calls |
|------|--------------------|----------|------------|
| near | < 90 m | 494 | 555 |
| mid | 90–150 m | 417 | 422 |
| far | ≥ 150 m | 0（仅街区实例体量） | 5 |

B21 实测切换前后构件世界坐标完全一致、业务哈希不变；默认手动 LOD，避免自动切换遮蔽施工显隐证据。

### 性能（同一设备/渲染器/几何材质，12 次重复实测）

权威原始数据：`validation/performance_results.json`（由 2026-12-16 重跑的浏览器 QA B23 生成；本节数值逐字段抄录，非手工估算）。测试环境 userAgent：`Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) HeadlessChrome/158.0.0.0 Safari/537.36`。

| 实例数 | 模式 | reps | avg_frame_ms | p50_ms | p95_ms | draw_calls | geometries | textures | gpu_memory_bytes |
|--------|------|------|--------------|--------|--------|------------|------------|----------|------------------|
| 12 | Mesh | 12 | 0.283 | 0.1 | 2.6 | 12 | 421 | 0 | null |
| 12 | InstancedMesh | 12 | 0.242 | 0 | 2.5 | 1 | 421 | 0 | null |
| 100 | Mesh | 12 | 0.492 | 0.3 | 2.7 | 100 | 421 | 0 | null |
| 100 | InstancedMesh | 12 | 0.242 | 0 | 2.7 | 1 | 421 | 0 | null |
| 500 | Mesh | 12 | 1.825 | 1.7 | 4.2 | 500 | 421 | 0 | null |
| 500 | InstancedMesh | 12 | 0.258 | 0 | 2.9 | 1 | 421 | 0 | null |

WebGL2 无可靠显存读取 API，`gpu_memory_bytes=null` 并附 `gpu_memory_note`“不可测”，未编造 GPU 显存数值。所有组的 `environment` 字段与上方 userAgent 一致。

## 8. FIX-06：相机四关键帧

| 帧 | pos（m） | target（m） | 作用 |
|----|---------|-------------|------|
| 0 | `[0,175,185]` | `[0,0,0]` | 全景起点 |
| 80 | `[-105,140,150]` | `[0,0,0]` | 西向推进 |
| 160 | `[-40,118,158]` | `[0,3,0]` | 鸟瞰施工区（FIX-06 补齐） |
| 240 | `[35,95,125]` | `[0,5,0]` | 终点俯瞰 |

B08 实测 f0→f160 相机位移 74.7 m；B22 实测四帧有效、帧间均有位移、f159→f161 局部仅 1.86 m，无跳位。物体运动仍由 `kinematics` 独立验证。

## 9. 全量验证与渲染产物

最终运行日志：`logs/final_run_STAGE19-FINAL-FIX.log`（154 行，含模型身份 / Node 37 / FIX 22 / hash 5 / B01–B23 / 关键帧 8 + 视图 6 / 240 帧 / 视频 SHA 验证 / 清单正向 + 负向 5；同一源码版本一次跑完，无拼接旧日志）。`logs/README.md` 明确标注：`browser_qa.final*.log` 等只到 B14 的早期记录为历史日志，不得作为最终 23/23 证据；上一轮 `final_run_STAGE19-FIX.log` 已被本轮同源日志取代。本轮视频几何与渲染内容未变，未重编码；关键帧 8 张与视频 SHA256 在重生成清单前后逐位一致，清单 `model.hash_full` 已更新为 `915f7ac2`。

| 产物 | 路径 |
|------|------|
| 模型检查 | `validation/model_checks.json` |
| Node 测试 | `validation/node_test_results.json` |
| FIX 专项 | `validation/fix_test_results.json` |
| 浏览器 QA | `validation/browser_test_results.json` |
| 性能实测 | `validation/performance_results.json` |
| 关键帧/视图清单 | `validation/keyframe_manifest.json`、`keyframe_runs.json` |
| 逐帧清单 | `validation/frame_manifest.json` |
| 编码记录 | `validation/render_encode.json` |
| 渲染清单 + 负向 | `validation/render_manifest.json`、`manifest_negative_results.json` |
| 视频 | `renders/stage19_site_construction_urban_8s.mp4` |

Node 负向 26 项：`N10–N17`（场地 8）、`N20–N27`+`N42`（施工 9）、`N30–N36`（街区 7）、`N40–N41`（生成 2）。FIX 负向 20 项见 §3–§6。清单负向 5 项见本节。全部为真实模型变异后重跑检查，不是改期望值。

## 10. 知识文档同步

更新文件：`knowledge/ARCH13_SITE_LAYOUT_BUILDING_GROUP.md`（统一旋转、真实坡面）、`ARCH14_CONSTRUCTION_PROCESS_STATE_MACHINE.md`（安装中心、逐层时间轴）、`ARCH15_URBAN_BLOCK_SCALE.md`（Instancing / LOD / 性能）、`ARCH16_PROCEDURAL_GENERATION_CAMERA.md`（f160、变换、失败案例范式）、`00_CROSS_MODULE_REUSE.md`（37 项分组、新增复用规则）、`README.md`、本报告。每份文档都写明原理、实现方法、检查方式、失败案例与技术局限，后续 Agent 可据此学习。

## 11. 真实性等级与 GAP

| 能力 | 等级 |
|------|------|
| 场地边界、退界、道路接出入口、台地与建筑基底 | GEOMETRY_VALIDATED |
| 建筑群旋转几何与街区体量分布 | GEOMETRY_VALIDATED |
| 施工依赖链、P3 逐层顺序、构件装配关系 | STRUCTURE_VALIDATED |
| 吊装/回转/相机路径 | KINEMATICS_VALIDATED（教学级插值） |

**未达到且不得宣称**：PHYSICS_VALIDATED、ENGINEERING_VALIDATED、规范符合性、施工组织设计认证、城市设计合规、真实工程安全。内核仍为 AABB，无 CSG/OBB/SAT；材质为简单 Lambert 色块，不是 PBR。

GAP-114～122 **全部保持 OPEN**；ARCH-17 地基基础、ARCH-18 地下防水回填、ARCH-19 楼盖板型未启动。不因本轮修正关闭任何 GAP，不提升真实性等级，不启动下一阶段。

范围外：真实日照/消防/规划条文、真实地形与土方、施工安全与起重性能、城市级性能承诺、照片级材质与光照、声音与观众测试。

## 12. 复现命令

```bash
node experiments/ArchitectureFoundation04/tests/run_node_tests.js
node experiments/ArchitectureFoundation04/tests/run_fix_tests.js
node experiments/ArchitectureFoundation04/tests/run_hash_tests.js
node experiments/ArchitectureFoundation04/tests/run_browser_qa.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs --frames
# encode_video.mjs：仅当几何/渲染内容变化时才重编码；FINAL-FIX 轮次保留原视频并验证 SHA 绑定
node experiments/ArchitectureFoundation04/tests/write_render_manifest.mjs
node experiments/ArchitectureFoundation04/tests/manifest_negative.mjs
```

## 13. 提交与保护

- 分支 `learning/architecture-foundation-04`；`main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未变。
- Stage16 `412e078`、Stage17 `4360717`、Stage18 `7a80633`/`f643950` 未修改；原有 Stage19 提交 `eeffa76`、`42f139f` 保留。
- 本轮提交 SHA 与分支 HEAD：**见 §14 SHA 回填**。

## 14. SHA 回填

**STAGE19-FIX（上一轮）**

- 修正提交：`810faa208bb386a79c6b5e0edb8d62a2f677bba8`（46 文件，3324 行新增 / 355 行删除）。
- SHA 回填提交：`8cc7336ec9864eb2c3f0cfeabeeeba9aec98d6ef`（只回填 SHA 与校验时间戳，不改模型、测试与渲染产物）。

**STAGE19-FINAL-FIX（本轮）**

- 修正提交：`990089f8ca2f634c754fb5d3a93ed21379cb9b36`（23 文件；FIX-08～10，hash 覆盖 / 性能数据 / 日志口径；1352 行新增 / 63 行删除）。
- SHA 回填提交 / 分支 HEAD：以本分支 HEAD 为准（该提交只回填 SHA，不改模型、测试与渲染产物）。
- 分支 HEAD 完整值同时记录在交付回复中。

## 15. STAGE19-DOC-FINAL 修改文件清单

| 文件 | 修改内容 |
|------|----------|
| `experiments/ArchitectureFoundation04/STAGE19_REPORT.md` | §7 性能表逐字段替换为最终 JSON 数据；新增本清单 |
| `experiments/ArchitectureFoundation04/README.md` | 性能基线单行替换为最终 6 个 avg 与 p50/p95 |
| `experiments/ArchitectureFoundation04/knowledge/ARCH15_URBAN_BLOCK_SCALE.md` | §C 性能表逐字段替换 |
| `experiments/ArchitectureFoundation04/knowledge/ARCH16_PROCEDURAL_GENERATION_CAMERA.md` | §6 性能引用替换为最终数值 |
| `00_Overview/INDEX.md` | §40 街区性能条替换为最终数值（统计与双 hash 口径不变） |
| `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` | 建筑域证据索引统一统计与最终性能数值 |
| `00_Overview/CHANGELOG.md` | 新增 STAGE19-DOC-FINAL 条目；原 FIX-09 旧值明确标注“历史测试数据” |
| `experiments/ArchitectureFoundation04/tests/check_doc_consistency.mjs` | 新增：文档一致性检查脚本 |
| `experiments/ArchitectureFoundation04/validation/doc_consistency_results.json` | 新增：检查执行结果 |

未修改：`src/core/model.js`、测试逻辑、`config/demo.js`、渲染画面、`validation/performance_results.json`、视频文件、`GAPS.md`（GAP 状态未变）。提交前后性能 JSON SHA256 `dc7d82ff76fb60a2415a2d24d50cab4613da7e827bbd31d0a681aff0f09e6fff`、视频 SHA256 `7e5fb5aac1ca810fca10ea9cdf2f6fee7e3f3d9b55e15b3327a2214e90152c71` 保持一致。

## 16. STAGE19-ARCHIVE 正式归档记录

- **审核结果**：正式技术审核通过；Stage 19（ARCH-13～16）状态由“开发完成 / 待正式审核”改为 **正式通过 / 已归档**，审核通过日期 **2026-12-16**。
- **技术基线提交**：`62d2b94350a7bf7e12034cc09b28c50d7d0bb857`（归档前最终技术状态，不是归档提交）。
- **正式归档提交 SHA**：`e5c6bd3b3d6ed52d50863dea4b05b19b95221f4e`（仅同步状态文档与一致性检查，不改模型、参数、测试逻辑、性能 JSON 或视频）。
- **SHA 回填提交 SHA**：`d5b973f95d10b06f7666f642d801249b052deb66`（只回填 CHANGELOG 归档提交 SHA）。
- **当前分支 HEAD**：`d5b973f95d10b06f7666f642d801249b052deb66`（`learning/architecture-foundation-04`；本轮归档元数据补齐前的 HEAD）。
- **三者区分**：技术基线是归档前最终技术状态；归档提交完成状态同步；回填提交只记录归档 SHA，三者不得混用。
- **保留的最终技术数据**：506 构件 / 320 关系；geometry hash `e92ecf33` / full hash `915f7ac2`；结构 37/37、Node 37/37、FIX 22/22、Hash 5/5、Browser 23/23、清单负向 5/5；8 关键帧 + 6 视图；视频 1280×720 / 30 fps / 240 帧 / 8 s；性能以 `validation/performance_results.json` 为权威源。
- **真实性边界**：`STRUCTURE_VALIDATED`；不升级 PHYSICS/ENGINEERING_VALIDATED。GAP-114～122 全部 OPEN，ARCH-17（地基与基础工程）、ARCH-18（地下结构、防水与回填）、ARCH-19（楼盖体系与楼板类型）仍未开始。Stage 19 归档不代表建筑基础体系全部完成，也不代表物理仿真或工程验证完成。
- **文档一致性检查**：`tests/check_doc_consistency.mjs` 13/13 PASS（D13 核对归档 SHA 与 INDEX 日期）；实际日志 `logs/stage19_archive_final_doc_check.log`。
