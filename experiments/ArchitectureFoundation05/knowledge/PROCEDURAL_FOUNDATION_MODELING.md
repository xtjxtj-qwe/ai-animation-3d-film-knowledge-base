# 三维建模与程序化表达：地基基础模块

> 正式可复用条目 · ARCH-17 · 分支 `learning/architecture-foundation-05`
> 适用：ArchitectureFoundation05 模型/场景/检查/渲染链；可被后续 ARCH-18/19 与施工动画、工程纪录片复用。

## 1. 数据与坐标约定
- 参数单位 mm，+Z 向上，右手系；数据层与 Three.js 场景层转换只在 `src/scenes/scene.js` 中进行：`W(x,y,z) = [(x-30000)*0.001, z*0.001, -(y-22000)*0.001]`。
- Three.js 几何构建：`BoxGeometry(sx, sz, sy)`——世界坐标 y 是模型 Z（竖向），世界 z 是 -模型 Y，因此几何“高/深”分别为 sz/sy；这是本阶段实际修复过的关键映射（曾因 sy/sz 颠倒导致水平楼板显示成竖墙）。
- 对象 schema（沿用 Stage 16–19）：`{id,type,role,group,system,bbox{min,max},size,center,z_range,volume_mm3,attrs}`；关系 schema：`{id,kind,from,to,tolerance_mm,note}`。
- 每个构件 `attrs.teaching_assumption=true`；group 分 `structure / reinforcement / geology / construction`；几何/属性/关系/土层/空间/时间轴共同进入 `hashFull`（schema `arch17-full-v1`）。

## 2. 参数化生成器
- 唯一参数源 `config/foundation.js`；`src/core/model.js` 不保存场景常量副本，全部由参数派生。
- `build({scenario})` 支持 A/B/C/D/TYPES；生成顺序：
  1. 基础生成器：`addIsolated(prefix,cx,cy,opt)`、`addStrip`、`addCombined`、`addRaft`、`addBox`、`addPileGroup`；每个生成器同时生成基础/垫层/柱/关系/钢筋/模板。
  2. 场景组装：A 轴网循环 → 独立基础 + 柱 + 基础梁 + 上部梁板；B 筏板 → 墙线×层 → 梁板；C 土/基坑 → 4 承台×4 桩 + 桩顶主筋 + 上部 2 层；D 土层环段 → 坑底基础 + 柱 + 1 层；TYPES 六站。
  3. 地质生成：`addSoilLayers(prefix,{pit})`：无坑时 5 整层；有坑时把 fill/bearing_clay/soft_clay/bearing_sand 上部拆 N/S/W/E 四段 + bearing_sand 坑底以下完整段 + weathered_rock 完整段 = 14 个 `soil_layer`；地下水有坑时 4 段环。
  4. 施工对象：`soil_excavation`（动态开挖体）、`soil_backfill`（四段回填环）、`setting_out`、`pit_boundary`、`formwork`、`rebar`、`column_dowel`、`pile_dowel`。
  5. 哈希与 summary：`fullHashPayload` / `hashGeometryOf` / `hashFullOf`（复用 `ArchitectureFoundation01/src/core/units.js` 的 `stableStringify` 与 FNV-1a `hashOf`）。
- 参数校验：`validateParams(override)` 拒绝桩距 <3d、桩长 ≤0、水位高于地坪、筏厚 <200、保护层 <20、阶梯尺寸不递减。

## 3. 钢筋/模板抽样表达
- 钢筋为 AABB 盒体，非管状网格；命名 `...-RB-bottom-X-1` 等；属性含 `host`、`bar_order`、`bar_diameter_nominal_mm`、`bar_visual_thickness_mm`、`teaching_only`。
- 保护层检查使用宿主 bbox 四侧与底/顶余量，并核对名义直径与假设表一致。
- 模板四侧独立对象 `FW-W/E/S/N`，位于混凝土表面外侧 30mm 间隙处，厚 40mm，带 `host/side`。
- 所有钢筋与模板可通过 `setOption('showRebar', false)` / `('showFormwork', false)` 单独显隐。

## 4. 施工状态模拟（共享纯函数）
- `src/core/simulation.js#computeStateMap(model, frame)` 返回 `{frame, chapterId, scenario, stageIndex, stageKey, stageProgress, superProgress, explode, cut, states:Map, summary}`。
- 每对象状态：`{visible, scaleY, bottomAnchor, offset_mm:[x,y,z], rebar_reveal}`。
- 规则摘要：
  - `soil_excavation`：开挖阶段 `scaleY = 1-p`，底锚；之后不可见。
  - `rebar` / `column_dowel`：按 `rebar_order <= p*1.08` 揭示；`pile_dowel` 在桩安装后出现。
  - `formwork`：安装阶段从外侧滑入 `slide=(1-p)*400mm`；拆模阶段 `p<0.5` 保留、之后消失。
  - 混凝土宿主（基础/梁/承台/箱形墙板）：浇筑阶段 `scaleY=clamp(p,0.02,1)`，底锚。
  - `soil_backfill`：回填阶段 `scaleY=clamp(p,0.001,1)`，底锚。
  - `pile`：按桩 ID 顺序，从上方 3500mm 落位（local 进度），落位后 offset 归零。
  - 上部结构（column/beam/slab/shear_wall/wall）：`superProgress` 按 `super_order` 逐件落位，下落量 1800mm（B/C 1200mm）。
- `P.timelineAt(frame)` 为唯一时间解析；360 帧 30fps；五个章节 A/B/C/D/T。
- **约束**：不能只移动相机；任何施工动画必须通过上述状态变化驱动真实对象（测试 CS4、浏览器 B06–B10 验证）。

## 5. Three.js 场景与 React+TS 面板
- 共享库复用：`experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`（Three r160）、`ArchitectureFoundation01/src/core/units.js`。
- 场景入口 `src/scenes/index.html` + `scene.js`；WebGLRenderer `preserveDrawingBuffer:true`、`localClippingEnabled:true`，两个裁剪平面（竖向 X 剖面 + 场景 D 水平下扫）。
- 材质：按类型缓存 MeshLambertMaterial；土层透明 0.32、含水层/水位 0.28、模板 0.55；结构构件加 EdgesGeometry 轮廓线（可关）。
- 视图预设：overview / plan / section / pile_detail / rebar_detail / exploded / types；相机轨道自实现 pointer 拖拽+滚轮。
- `window.ARCH17` API：见 `lessons/ARCH-17-08`；React 面板（`src/ui/FoundationPanel.tsx`，TypeScript strict 通过）通过 esbuild 打包为 `control_panel.bundle.js` 挂载 `#panel`，提供场景/时间轴/视角/显示选项/爆炸滑块与信息显示。

## 6. Blender 与 Remotion 链路
- `tests/export_model_json.js` 导出五场景全量 JSON 到 `assets/model_dump.json`；`tests/blender_build_check.py` 在 Blender 4.5 headless 中逐构件创建立方体（mm→m，集合 `ARCH17_<S>`，根 Empty 记录 hash），检查数量/尺寸（≤2mm）/命名唯一/关系端点/竖向范围，保存 `assets/foundation_library.blend` 并导出 `assets/foundation_library.glb`（28 项检查全通过，1096 对象）。
- `tests/render_plates.mjs` 用同一 Three.js 场景逐帧 `seekFrame(f)` 渲染 360 张 1280×720 JPEG（`renders/plates/frame_0000.jpg`…`frame_0359.jpg`，隐藏 HUD/面板/提示）；`src/remotion/index.tsx` 以 `staticFile('plates/frame_XXXX.jpg')` 加载并叠加章节标签、阶段、教学字幕、进度条与真实性标签，输出 12s H.264 MP4。
- 渲染清单/绑定：`validation/plate_render_report.json` 记录每章模型 hash 与 360 帧统计；`validation/video_render_report.json` 记录 MP4 SHA256、ffprobe 元数据与解码帧证据。

## 7. 复用与扩展规则
1. 改尺寸/土层/水位/阶段只改 `config/foundation.js`，然后重跑全部测试与重渲；不可用旧截图/旧视频配新模型。
2. 新场景优先调用现有 `add*` 生成器与共享关系 kind；不要复制几何常量。
3. 新增检查须同时在 `tests/run_negative_tests.js` 加入能使其失败的变异用例。
4. 任何视觉简化（抽样钢筋、直桩、土层颜色）必须保留 `teaching_assumption` / `visual_only` / `teaching_only` 标记，并登记 GAP。
5. 修改模型后 hash 会变化，所有报告/README/INDEX/CHANGELOG 中的 hash 必须以 `validation/hash_test_results.json` 最新值为准。