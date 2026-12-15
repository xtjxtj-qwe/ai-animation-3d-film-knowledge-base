# STAGE 19 阶段报告：建筑群体、场地布局、施工过程与程序化场景表达（ARCH-13～16）

- **分支**：`learning/architecture-foundation-04`
- **基线**：`f6439506fd79092f9ef8a873c89a5ae183c119fd`（Stage 18 GAP 清单口径修正提交）
- **日期**：2026-12-15
- **状态**：**开发完成 / 待正式审核**（不提前归档，不启动 Stage 20 或 ARCH-17～19）

---

## 1. 完成范围

| 模块 | 名称 | 状态 | 证据 |
|------|------|------|------|
| ARCH-13 | 建筑群、园区与场地布局 | 完成 | 知识文档 + 场地生成器 + SP1–SP8 + 8 项负向 + 总平面/轴测视图 |
| ARCH-14 | 建筑施工过程与阶段变化 | 完成 | 知识文档 + P0–P5 状态机 + 依赖链 + 吊装/塔吊运动 + CS1–CS8 + 9 项负向 |
| ARCH-15 | 建筑群与街区尺度场景 | 完成 | 知识文档 + 4 地块/12 体量 + A/B/C 分布 + 自动避让 + UB1–UB8 + 7 项负向 |
| ARCH-16 | 模块化建模、程序化生成与镜头表达 | 完成 | 知识文档 + 轴网/楼层/截面生成器 + 双哈希 + 6 视图 + PG1–PG8 + 3 项负向 |
| 综合 | 四课共存的统一场景 | 完成 | 506 构件 / 320 关系 / 32 项检查 / 8 s 样片 |
| 跨模块 | 复用说明 | 完成 | `knowledge/00_CROSS_MODULE_REUSE.md` |

## 2. 模型与验证数据

| 项 | 结果 |
|----|------|
| 构件 / 关系 | **506 / 320** |
| 几何 hash / 全量 hash | **`e92ecf33` / `88b244b1`** |
| 结构检查 | **32/32**（SP 8/8、CS 8/8、UB 8/8、PG 8/8） |
| Node 测试 | **36/36**（10 正向 + 26 负向） |
| 浏览器 QA | **16/16**（B01–B16，含视觉层序与吊臂扫掠） |
| 渲染清单负向 | **5/5**（4 类篡改全部检出，真实清单通过） |
| 关键帧 / 视图 | 8 张关键帧 + 6 张观察视图 |
| 样片 | 1280×720 / 30 fps / 240 帧 / **8.000 s** / H.264 / **1,113,962 B** |
| 样片 sha256 | `bfcfb481ae499787ede7ec948f3bc4eb74b8605ff1d7ff1626695f1d23dc65a2` |

### 2.1 构件构成

| 组 | 数量 | 主要类型 |
|----|------|----------|
| 场地 | 17 | 红线 1、控制线 1、台地 2、坡道 1、道路 6、出入口 2、广场 2、绿地 2 |
| 结构 | 417 | 独立基础 42、柱 126、梁 183、板 66 |
| 围护 | 39 | 围护墙 36、屋面 3 |
| 室内 | 9 | 隔墙 3、吊顶 3、面层 3 |
| 街区 | 16 | 地块 4、体量 12 |
| 临时 | 8 | 塔吊 1、施工电梯 1、脚手架 1、场地清理 1、围挡 1、基坑 3 |

关系五类：`gate_to_road` 2、`column_on_foundation` 42、`beam_end_on_column` 198、`slab_on_beam` 66、`building_on_parcel` 12。

## 3. ARCH-13 场地与建筑群

场地取 180000×140000 mm 教学地块，红线内缩 12000 mm 得建筑控制线。南台地 z=0、北台地 z=600，坡道 7200/600 表达 1:12 教学比例。环路 4 段 + 内部十字 2 段组成道路网；主入口南侧、次入口东侧由几何投影推导 `gate_to_road`，不是文字声明。

布局 A/B/C 分别表达集中式、轴线式与围合式：三栋建筑坐标真实不同，配楼在 C 中旋转 90°。建筑基底标高由中心 y 所属台地推导。`SP1–SP8` 覆盖红线、退界、间距、接路、朝向、高程、开放空间与布局变体；`N10–N17` 八项负向全部检出。

## 4. ARCH-14 施工过程

P0–P5 六阶段覆盖 0–240 帧。依赖链：`site_clearing/fence → excavation → foundation → column → beam → slab → envelope/window/door → roof/partition/ceiling/finishes`。同阶段按 `sequence` 排序，前置阶段不得晚于后续阶段。临设用 `group='temporary'` 与 `attrs.temporary=true` 标记，不进入永久装配关系。

两项吊装 + 一项塔吊回转构成真实物体运动：

| 运动 | 对象 | 帧 | 实测 |
|------|------|----|------|
| 吊装柱 | `BLD-MAIN-F1-COL-1A` | 86–104 | 世界位移 18.44 m |
| 吊装梁 | `BLD-MAIN-F1-BM-1A-2A` | 112–132 | 真实位移 |
| 塔吊回转 | `CRANE-1` | 84–140 | Δrot_y 1.571 rad；吊臂端点位移 16.97 m |

浏览器 `B05` 实测可见构件数 `P0:23 → P1:26 → P2:69 → P3:446 → P4:482 → P5:506`，单调增加。`CS1–CS8` 与 `N20–N27/N42` 证明阶段与依赖可被变异检出。

## 5. ARCH-15 街区尺度

道路划分 4 个地块，每地块按分布表放置 3 栋，共 12 栋。模块小/中/大分别 9000×7500 / 14000×10000 / 20000×13000 mm，层数 2/4/7，形成高度带。分布 A/B/C 改变模块次序与归一化 u/v，得到不同坐标。

生成器对主楼或已放体量冲突时，在所属地块内沿 y 以 1000 mm 步长搜索最近无冲突位置，并写入 `relocated`；无可用位置时保留冲突让 `UB7` 失败，不改名伪装。`UB1–UB8` 与 `N30–N36` 覆盖地块、体量、退界、分散、混合、变体、压主楼与 box-only LOD。

## 6. ARCH-16 程序化与镜头

三栋建筑由 `x_spans/y_spans/storeys/slab/col/beam/envelope` 驱动，逐层生成基础、柱、梁、板、围护、屋面与室内样板。改轴网、层数或体量后，构件数、关系数与哈希同步变化（`PG1–PG3`、`S08`：506→604 构件）。同参确定性由 `B13` 固定。

镜头预设 5 种（site_plan / axon / section / bird / street），浏览器另加 overview。相机路径 f0/f80/f160/f240 显式给出 target，避免“看向场地上方导致空画面”。物体运动与相机运动分别探测：`B06/B12/B16` 验证物体，`B08` 验证相机。`PG1–PG8` 与 `N40–N42` 覆盖生成规则与运动学负向。

## 7. 真实缺陷与修复记录

| 发现 | 根因 | 修正 | 验证 |
|------|------|------|------|
| 入口未接路 | 出入口通道未延伸到环路 | 从边界延伸到内侧道路，按投影重叠建关系 | SP4 / N13 |
| 广场压主楼 | 广场位置与建筑占位重叠 | 广场移位到入口与中心开放空间 | SP7 / N16 |
| 吊装对象/路径错误 | 使用了不存在的构件 ID | 改为真实柱/梁 ID 与轴网目标 | CS5 / N24 |
| 街区重叠、压主楼 | 归一化 u/v 直接落位 | 地块内沿 y 搜索最近无冲突位置 | UB1/UB7 / N30/N35 |
| 阶段覆盖不足 | 部分构件无阶段映射 | 场地永久要素与街区地块映射 P0 | CS1/CS6 |
| 依赖检查同阶段误判 | `sequence` 顺序未参与 | CS2 加入同阶段顺序 | CS2 / N21 |
| 浏览器无 `require` | checks 模块在页面上下文加载失败 | 跨环境获取 builder fallback | B03 |
| 关键帧/视图空白 | 相机 target 指向场地上方 | 修正路径 target | 8 关键帧 + 6 视图 |
| 场地被红色实体板盖住 | 红线/控制线被画成填满场地的 Box | 改为 `LineSegments` 轮廓 + 贴地要素层序 | B15 |
| 塔吊旋转不可读 | 吊臂不是可见子构件 | 吊臂作为 `tower_crane` 子节点 | B16 |
| 渲染清单误判 6 视图 | 清单仍套用 Stage18 的 7 视图期望 | 改为 Stage19 的 6 视图 | 清单 ok=true |
| 参数变体自比较/克隆污染 | 检查对象与基线共享引用 | 检查基线与 `params04` 克隆隔离 | S04–S08 |

## 8. 负向证据汇总

26 项 Node 负向：`N10–N17`（场地 8）、`N20–N27` + `N42`（施工 9）、`N30–N36`（街区 7）、`N40–N41`（生成 2）。全部返回预期失败且失败 ID 与变更模块一致。5 项清单负向：`M1` model 置空、`M2` 计数置零、`M3` hash 不一致、`M4` 计数不一致、`M0` 真实清单通过。

## 9. 真实性等级

| 能力 | 等级 |
|------|------|
| 场地边界、退界、道路接出入口、台地与基底 | GEOMETRY_VALIDATED |
| 建筑群与街区体量分布 | GEOMETRY_VALIDATED |
| 施工依赖链与竣工完整性 | STRUCTURE_VALIDATED |
| 吊装/回转/相机路径 | KINEMATICS_VALIDATED（教学级插值） |

**未达到且不得宣称**：PHYSICS_VALIDATED、ENGINEERING_VALIDATED、规范符合性、施工组织设计认证、城市设计合规、真实工程安全。内核仍为 AABB，无 CSG/OBB/SAT；材质仍是简单颜色，不是 PBR 库。

## 10. GAP 与范围外

GAP-114～122 全部保持 OPEN。ARCH-17 地基与基础工程、ARCH-18 地下结构防水回填、ARCH-19 楼盖体系与楼板类型仍未开始；建筑基础体系尚未完成。Stage19 不关闭任何 GAP，不提升真实性等级，不启动下一阶段。

范围外：真实日照/消防/规划条文、真实地形与土方、施工安全与起重性能、城市级性能与实例化、照片级材质与光照、声音与观众测试。

## 11. 复现命令

```bash
node experiments/ArchitectureFoundation04/tests/run_node_tests.js
node experiments/ArchitectureFoundation04/tests/run_browser_qa.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs
node experiments/ArchitectureFoundation04/tests/capture_scene.mjs --frames
node experiments/ArchitectureFoundation04/tests/encode_video.mjs
node experiments/ArchitectureFoundation04/tests/write_render_manifest.mjs
node experiments/ArchitectureFoundation04/tests/manifest_negative.mjs
```

## 12. 提交与保护

- 分支 `learning/architecture-foundation-04`，基线 `f643950`。
- `main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未变。
- Stage 16 `412e078`、Stage 17 `4360717`、Stage 18 `7a80633` / `f643950` 未修改。
- 代码与证据提交：`eeffa76d00105887c6b5d469dd7318ab6f0cc381`（72 文件，5648 行新增；源码 / 测试 / 知识文档 / 验证 JSON / 渲染 / 日志 / 总览文档）。SHA 回填提交以本分支 HEAD 为准。
