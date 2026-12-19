# Stage35 · 视觉审查记录（WP-07）

> 审查对象：Three.js viewer 关键帧截图 10 张（`outputs/wp04/screenshots/`）、Blender Cycles 渲染 2 张（`outputs/wp05/cycles_stage32_frame*.png`）、Remotion 正式版视频抽取关键帧 8 张（`outputs/wp06/frames/`）与 8 张随机访问静帧（`outputs/wp06/stills/`）。
> 审查方式：逐张目视检查 + 与 payload 真实数值/标签对照；本记录只描述视觉表达与数据标注一致性，不构成物理验证。

## 1. Three.js Viewer（WP-04）

| 截图 | 内容 | 目视结论 |
|---|---|---|
| `stage32_frame00.png` | Stage32 帧 0：床面 + 沙层、无侵蚀/沉积标记、面板显示 step 0 / t=0 | 分层清晰，初始状态无红色/绿色标记与真实零值一致 |
| `stage32_frame03.png` | 帧 3（step 60）：侵蚀/沉积标记出现，沙层暖色带 | 标记半透明不遮挡地形；风向箭头、质心可见 |
| `stage32_frame06.png` | 帧 6（step 120）：末帧状态 | 与帧 0 可辨差异（沙体略向东迁移）；账本显示 final 27178.485 |
| `stage32_frame06_profile.png` | 帧 6 + 剖面线（y=300 m，20 点） | 剖面线沿行 j=10 贴合表面，面板显示 first/last 与 WP-05 一致 |
| `stage29_static.png` | Stage29 静态 17×17 `grid_nodes` 非等距网格 | 289 顶点、各向异性 dx/dy 正确；账本显示 unavailable（未补零） |
| `stage31_single_step.png` | Stage31 单步 before/after 双场 | 显示单帧双场，未虚构时间轴；账本 final 19000 |
| `stage33_frame59.png` | Stage33 帧 59：1D 冰流幕布（61 列）+ ELA 线 | 幕布随 `V_ice`/`s` 着色；面板标注 conceptual 账本与 14 通道 |
| `stage34_frame10.png` | Stage34 帧 10：岸线条带（41 列）+ 波浪箭头 + Q 锥 | 岸线/海陆条带方向正确；Q 锥 42 face 与 payload 一致 |
| `stage34_frame19_profile.png` | Stage34 帧 19 + 剖面（17 点） | 剖面 first [-120,-6,-70]、last [38,2,-70] 与 payload 一致 |
| `stage30_research.png` | Stage30 research_only 目录（11 文档、GAP-208、8 工具、6 算法） | 无几何/无帧，目录清晰，无伪造地形 |

已修复问题：侵蚀/沉积 box 初版过大遮挡地形（改为 `0.45×0.45` 格宽、半透明）；沙层青蓝色不直观（改为暖色带）；favicon 404 控制台错误（加 `data:` 图标）；Stage29 网格非等距判定错误（改为 `anisotropic_spacing` + 各轴等距标记）。最终浏览器 QA 39/39、控制台 0 错误。

## 2. Blender / Cycles（WP-05）

| 图像 | 内容 | 目视结论 |
|---|---|---|
| `cycles_stage32_frame06.png` | 帧 6 Cycles GPU 渲染：床面、沙层、红色侵蚀标记、绿色沉积标记、黄色剖面曲线、青色风向箭头、质心球 | 层次清晰，无黑面/z-fighting；剖面曲线沿沙丘表面；箭头方向 270°→90°；质心位于沙体中心偏东（x≈95.3 m） |
| `cycles_stage32_frame00.png` | 帧 0 渲染：无侵蚀/沉积标记 | 仅床面/沙层/剖面/风向/质心，与帧 0 零侵蚀沉积一致 |

已修复问题：沙层 400 面与 bed 在零沙厚处共面 z-fighting 产生黑色平面 → 仅对正沙厚单元建沙层面（保留 400 顶点）；相机拉近、床面材质提亮。重渲染后确认干净。相机为固定视角（单机位），未做相机运动；Cycles 仅视觉表达。

## 3. Remotion 综合动画（WP-06）

FIX-01 正式版 1920×1080、30 fps、45.0 s，9 章节（原 36 s 八章保留，CH8 压缩至 90 帧，新增 10 s CH9 真实三维镜头）；抽取帧目视检查：

| 时间 | 文件 | 内容 | 目视结论 |
|---|---|---|---|
| 1.5 s | `frame_015_title.png` | 标题 + 真实性声明 + 哈希 | 标题/徽标/哈希完整，无截断 |
| 5.0 s | `frame_050_initial_terrain.png` | 初始地形：平面图 + 剖面 + 数据事实 + 通道表 | 地图/图例/x-y 轴/剖面/通道表无重叠；坐标与单位标注完整 |
| 9.0 s | `frame_090_conditions.png` | 过程条件：风罗盘、u*、q_sat、参数表、CFL | 罗盘标签完整；参数与数值未溢出 |
| 13.5 s | `frame_135_erosion_transport.png` | 侵蚀与输运：step 40 真实快照 + 红色侵蚀覆盖 + 统计 + 逐帧账本 | 覆盖与统计一致（238 单元、1.6352 m³）；无插值提示可见 |
| 18.5 s | `frame_185_redistribution_deposition.png` | 沉积与质心轨迹 + 顶层账本 | 绿色沉积单元、质心轨迹、闭合残差 2.910e-11 显示完整 |
| 23.5 s | `frame_235_profile_ledger.png` | 前后剖面对比 + 逐帧柱状 + 剖面数值表 + ±35.487 mm 变化小图 | 柱状图三通道同比例；变化小图与表一致（x=30 m 处 -35.487 mm 侵蚀） |
| 29.5 s | `frame_295_cross_engine.png` | Cycles 与 Three.js 真实画面 + 127/127 对照 + 三个哈希 | 两张引擎图正常加载；数字与 WP-05 报告一致 |
| 34.5 s | `frame_345_provenance.png` | 六阶段谱系表 + 来源链 + 真实性/不宣称清单 + 证据路径 | 列对齐无重叠；标签/哈希/限制清单完整（CH8 压缩至 90 帧） |
| 35.5 s | `frame_355_ch9_3d_start.png` | CH9 三维镜头开始：真实地形斜视 + 相机字幕 | 地形完整可见；镜头/物理时间分离标注正确 |
| 40.0 s | `frame_400_ch9_3d_middle.png` | CH9 三维镜头中段：真实快照切换 + 相机推进 | 地形与侵蚀/沉积标记可见；无空帧 |
| 44.5 s | `frame_445_ch9_3d_end.png` | CH9 三维镜头结束：拉远呈现完整地形 | 地形完整、质心标记可见；真实性标签未升级 |

已修复问题：地图图例与 x 轴/页脚重叠（缩小单元格并上移图例）；CH3 罗盘 W/E 标签与条件列重叠（调整圆心/半径/列位置）；CH4/CH5 统计卡副标题溢出（缩短为 `max = … m`）；CH5 闭合残差科学计数溢出（`fmtExp`）；CH6 柱状图三指标独立归一化易误导（改为共用同一线性比例并标注最大值）；CH6 表格缺列头（补充）；CH8 表格列宽不足（重设列宽并加证据路径条）；剖面线标签被右栏遮挡（移入地图内）。剖面图纵向比例放大已在图内标注“仅显示，数值为真实高程”。

随机访问可复现：8 帧正序/逆序各渲染一次，PNG SHA256 全部一致（`outputs/wp06/stills_check.json`）。

## 4. 已知视觉限制（不阻塞验收，已登记 GAP）

- 剖面高程变化为毫米级（±35.487 mm），在主剖面图中曲线近乎重合，因此 CH6 另设真实差值小图；主图纵轴范围 19.9–25.9 m 已标注为显示放大。
- 原 36 s 八章仍为 2D 平面/剖面/账本技术展示；FIX-01 的 CH9 为离线逐帧 WebGL 渲染的 10 s 真实三维镜头，非实时录制；无 ProRes/透明通道/多语言字幕（GAP-222 保持 OPEN）。
- Cycles 仅渲染 2 帧静帧（frame 6/0），无全序列；CH9 三维镜头使用 Three.js WebGL，不替代 Cycles 全序列（GAP-221 保持 OPEN）。
