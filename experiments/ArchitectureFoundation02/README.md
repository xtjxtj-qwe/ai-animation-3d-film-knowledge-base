# ArchitectureFoundation02 · 六层结构体系教学建筑（Stage 17）

> 分支：`learning/architecture-foundation-02`（基于 Stage 16 归档 `412e078`）
> 覆盖：ARCH-05 结构体系分类 / ARCH-06 梁柱框架 / ARCH-07 剪力墙与核心筒 / ARCH-08 楼层与竖向连续性 / ARCH-09 楼梯电梯井
> 真实性等级：ARCH-05 `GEOMETRY_VALIDATED`，ARCH-06~09 `STRUCTURE_VALIDATED`。**不声称** KINEMATICS / PHYSICS / ENGINEERING。
> 状态：**待补充修正审核**——首轮审核提出的 P0 楼梯几何、P1 渲染清单元数据、P1 核心筒楼面坐标参数化已在 `STAGE17-FIX` 完成修正；复审提出的梯段支承问题在 `STAGE17-FIX2` 修正为梁式楼梯（两侧锯齿形梯梁）；本轮 `STAGE17-FIX3` 追加**段间连接构造**（内侧拼接板），见 `STAGE17_REPORT.md` §21–§23。

## 快速验证

```powershell
cd experiments/ArchitectureFoundation02
node tests/run_node_tests.js          # 57 项（含 30 项负向变异 + 3 个参数变体 + 元数据负向 + 梯梁链/拼接板正算）
node tests/run_browser_qa.mjs         # 14 项（Node↔浏览器一致性 + 三状态 + 剖切 + 体系样本）
node tools/check_archives.mjs         # Stage 13–16 归档只读 + 5 张图纸 SHA256 比对
node tests/capture_scene.mjs          # 关键帧 + 剖切/平面 + 6 张体系示意图
node tests/capture_scene.mjs --frames # 180 帧（视频用）
node tests/encode_video.mjs           # 6 s / 30 fps / H.264
node tests/write_render_manifest.mjs  # 渲染清单 + 逐文件 SHA256（模型信息不一致即失败）
node tests/manifest_negative.mjs      # 清单元数据负向（4 个坏例必须 exit 1）
node tests/stair_compare.mjs          # 梯梁段间连接修正前后对比图（平面/侧面/三维/接缝局部）
```

带真实日志执行（推荐）：

```powershell
node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js
```

## 当前结果（实际执行）

| 项 | 值 |
|----|----|
| 构件 | 1348（16 基础 / 96 柱 / 72 BMX / 72 BMY / 36 次梁 / 49 板 / 10 核心筒楼面 / 24 外围护 / 12 隔墙 / 12 剪力墙 / 48 筒壁 / 12 平台 / 144 踏面 / 144 踢面 / 288 梯梁段 / 264 内侧拼接板 / 36 井壁 / 12 层门 / 1 轿厢） |
| 关系 | 1952（板四边 196、梁端柱 288、次梁端 72、柱连续 80、墙连续 35、踏面-梯梁 288、梯梁段间 264、拼接板-梁段 528 …） |
| 模型哈希 | `7621a315`（`STAGE17-FIX3` 前为 `77a5b717` / 1084，`STAGE17-FIX2` 前为 `9b9ebbf9` / 940，`STAGE17-FIX` 前为 `49c3bd29` / 652） |
| Node 测试 | **57/57** |
| 结构检查 | **27/27**（A–G 七组，E7 梯段支承路径 + E8 段间连接构造） |
| 浏览器 QA | **14/14**（hash/构件/关系/检查四项与 Node 一致） |
| 参数变体 | 3 层 682/971 `67ea4142`；8 层 1792/2606 `e106d31f`；核心筒换尺寸 1348/1952 `48a6960c`，均 27/27 |
| 体系样本 | 6 个（masonry 22 / frame 70 / shear_wall 26 / frame_shear 74 / frame_core 76 / steel_frame 70） |
| 样片 | 1280×720 / 30 fps / 180 帧 / 6.000 s / 1150829 B / sha256 `648b0afc…fe2be64d` |
| 楼梯对比 | `renders/compare/stair_before_after.png`（平面 / 侧面 / 三维 / 接缝局部：段间仅端面接触 → 每处接缝一块内侧拼接板跨接） |

## 复用关系（不复制核心代码）

| 能力 | 来源 | 用法 |
|------|------|------|
| 单位与容差、几何哈希 | `ArchitectureFoundation01/src/core/units.js` | 相对路径直接 `require` / `<script>` |
| 轴网与分格 | `ArchitectureFoundation01/src/core/grid.js` | 同一份文件在 Node 与浏览器运行 |
| 面接触/AABB/搭接 | `ArchitectureFoundation01/src/validation/geometry.js` | 板四边、梁端、墙链全部走它 |
| 板四边支承校验 | `ArchitectureFoundation01/src/validation/slab_support.js` | 直接 `validate(model02)`，未改一行 |
| Three.js | `Mechanical3DRenderingHyperFrames01/src/three.min.js` | 与 Stage 11/13/15/16 同一份 |

`tests/browser_harness.mjs` 是本实验的一层薄粘合（起静态服务 + 无头 Chrome + CDP 截图），原因是 Stage 16 的 harness 把 `EXP_DIR`、profile 路径写死在 Exp01 内，直接复用会把截图写回旧阶段目录。该文件不含模型、校验、图纸逻辑。

## 目录

```
config/demo.js              参数（轴网/层数/截面/核心筒/楼梯/电梯/分格用途）
src/core/model.js           构件生成 + 关系 + 哈希（复用 Stage 16 core）
src/validation/checks.js    27 项 A–G 检查（几何判定，不写死数量；E7 梯段支承路径、E8 段间连接构造）
src/systems/samples.js      6 种结构体系示意样本 + 自检
src/scenes/demo_scene.*     三状态场景（A 完整 / B 结构裸露 / C 分层拆解）
tests/                      Node 测试、浏览器 QA、关键帧、编码、渲染清单、清单元数据负向、楼梯对比、harness
tools/                      日志封装、归档只读检查
logs/                       真实执行日志（含失败记录）
renders/{keyframes,systems,compare,frames}  关键帧 / 体系图 / 楼梯前后对比 / 逐帧
validation/                 model_checks / keyframe_manifest / render_encode / render_manifest / manifest_negative_results / stair_compare
knowledge/                  ARCH05–09 五篇
```

## 明确没做的

- 任何承载力、配筋、刚度、位移计算；单向/双向板判定（GAP-107 未关闭）
- 门窗幕墙、女儿墙、屋顶构造、设备层/避难层/转换层；屋面楼梯洞口（GAP-115）
- 楼梯栏杆；梯梁是几何支承构件（锯齿形分段 + 内侧拼接板），不是配筋计算的梁，连续斜板/斜梁未建（GAP-116）
- 拼接板只表达"接缝被板件跨接"，无螺栓/焊缝/连接板厚度验算，不是工程节点详图（GAP-117）
- 墙下基础与地下结构（GAP-110）、地基基础与楼盖板型（GAP-114）
- 真实电梯控制系统、结构动力学
- 城市级规模与性能基线