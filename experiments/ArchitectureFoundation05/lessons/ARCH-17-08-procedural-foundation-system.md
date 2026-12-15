# ARCH-17-08 程序化生成、模块化资产与综合验证

> 所属阶段：ARCH-17 地基与基础工程 · 课程模块 08 / 08
> 真实性等级：**GEOMETRY_VALIDATED / STRUCTURE_VALIDATED**

## 学习目标
把前七课整合为可复用系统：一个参数源生成五类综合场景，统一状态模拟驱动施工动画，统一检查器执行 50 项结构/空间/程序化检查，配套负向测试、哈希测试、浏览器 QA、Blender 几何检查与 Remotion 教学短片。

## 系统结构
```
config/foundation.js  （唯一参数真值：场地/土层/水位/五场景/钢筋假设/施工阶段/时间轴/视图）
        │
        ▼
src/core/model.js     （ARCHKB.model05.build({scenario}) → 构件 + 关系 + 空间 + 双哈希）
        │
        ├──▶ src/validation/checks.js（50 项检查，五场景各 50/50）
        ├──▶ src/core/simulation.js（computeStateMap(model, frame)：施工状态）
        ├──▶ src/scenes/scene.js + index.html（Three.js 实时场景）
        │        └── src/ui/FoundationPanel.tsx → control_panel.bundle.js（React+TS 控制面板）
        ├──▶ tests/export_model_json.js → assets/model_dump.json → tests/blender_build_check.py
        │        → assets/foundation_library.blend / .glb + validation/blender_geometry_report.json
        └──▶ tests/render_plates.mjs（360 帧）→ src/remotion/index.tsx —— Remotion → 12s MP4
```

## 配置项（`config/foundation.js`）
| 配置 | 内容 |
|---|---|
| 场地 | 60000×44000mm，地坪 0，室外地面/持力层关系 |
| 土层与水位 | 5 层土（fill / bearing_clay / soft_clay / bearing_sand / weathered_rock），水位 -2000 |
| 基础类型 | `types`: isolated / strip / combined / raft / box / pile；`pileTypes`: precast / cast_in_place |
| 垫层/模板/钢筋 | 垫层 100、外伸 100；模板厚 40/间隙 30；保护层 40、名义直径 16、视觉加粗 60、抽样 4–8 |
| 场景 A | 轴网 x `[10000,20000,30000,40000]`、y `[10000,22000,34000]`，柱 500，层 `[0,3600,7200,10800]`，独立基础底 -1500，17 根基础梁，基坑 36000×30000 底 -1700 |
| 场景 B | 筏板 26000×17000 顶 -900/底 -1700，3 道墙线 y `[16000,22000,28000]`，墙厚 250，3 层，板厚 180，坑底 -1900 |
| 场景 C | 4 柱位，承台 3400×3400 顶 -1000/底 -2000，桩 d500×L16000，桩顶 -1900，偏移 ±900，4 桩/承台，上部 2 层 |
| 场景 D | 基坑 x 6000..54000 / y 6000..38000 / 底 -7200，4 柱位，基础底 -7100，柱顶 +1200，1 层 |
| 场景 TYPES | 六站布置：iso / strip / combined / raft / box / pile |
| 施工阶段 | shallow 10 阶段、pile 10 阶段；依赖表与中文标签 |
| 时间轴 | 30fps / 360 帧 / 12s；CH-A 0–108、CH-B 108–184、CH-C 184–252、CH-D 252–308、CH-T 308–360 |

## 配置 API 与程序化生成
- `M.validateParams(override)`：检查非法参数（桩距 <3d、桩长 ≤0、水位高于地坪、筏板 <200、保护层 <20、阶梯尺寸不递减），默认参数通过，6 类非法参数全部拒绝（N06）。
- `M.build({scenario})`：返回 `{scenario, components, relations, spaces, soil, timeline, meta, summary, hash, hashFull, hashPayload}`；每个构件 `attrs.teaching_assumption=true`，分组 `structure / reinforcement / geology / construction`。
- `M.fullHashPayload(m)`：schema `arch17-full-v1`，包含 scenario、geometry（id/type/group/bbox/size/attrs）、relations、soil、spaces、timeline。
- `M.hashGeometryOf`：只覆盖构件几何（id/type/bbox/size）；`M.hashFullOf`：覆盖全量载荷（含关系、土层、空间、时间轴、属性）。任何构件 id/几何/属性或关系变化都能被对应哈希捕获（H03–H05、H09）。

## 五类综合场景实测（最终数据）
| 场景 | 内容 | 构件 | 关系 | 几何 hash | 全量 hash | 结构检查 | z 范围 mm |
|---|---|---|---:|---:|---|---|---|---|
| A | 多层框架 + 独立基础 | 420 | 523 | `05b7b95d` | `6206fecc` | 50/50 | -1700 ~ 10800 |
| B | 剪力墙 + 筏板基础 | 63 | 50 | `4dbe12d9` | `104d9080` | 50/50 | -1900 ~ 9900 |
| C | 框架 + 桩基础 + 多桩承台 | 261 | 311 | `8b5ced93` | `0c7e11ee` | 50/50 | -22000 ~ 6200 |
| D | 地层剖面 + 基坑 + 地下基础 | 144 | 138 | `e12c072a` | `7313f3ed` | 50/50 | -22000 ~ 1200 |
| TYPES | 浅基础与桩基础对比 | 208 | 234 | `a9725a3d` | `8cf2cb03` | 50/50 | -22000 ~ 1400 |

## 质量检查与负向测试
- **结构检查 50 项**（`src/validation/checks.js`）：OV 5 / SH 8 / DP 7 / SG 6 / RB 6 / CS 6 / SS 6 / PG 6；五场景共 **250/250**（`validation/model_structure_checks.json`）。
- **Node 测试 56/56**：A 场景 50 项 + N01–N06（同参一致、五场景哈希唯一、ID/关系端点有效、360 帧时间轴连续、A/B/C 模拟有动态对象、默认参数通过+6 类非法参数拒绝），`validation/node_test_results.json`。
- **负向测试 38/38**：通过 `cloneModel/mutate/runOnly` 对真实模型变异并断言目标检查失败（删构件/错位/失效连接/土层缺口/水位篡改/保护层/模板穿插/施工依赖倒序/参数篡改），`validation/negative_test_results.json`。
- **哈希专项 9/9**：确定性、五场景互异、几何篡改、关系篡改、假设标记篡改、payload 字段完整、几何载荷覆盖、配置派生改变、id 变化敏感性，`validation/hash_test_results.json`。
- **浏览器 QA 29/29**：WebGL 场景+React 面板，验证五场景哈希与 Node 一致、Mesh 数=构件数、画面非空、地面以上结构可见、A/C/D/T 对象状态变化、面板交互、无 JS/GL 错误，`validation/browser_qa_report.json`。
- **Blender 几何检查 28/28**：五场景 1096 个对象逐一建模（mm→m）、尺寸误差 ≤2mm、命名唯一、关系端点有效、竖向范围、资产导出，`validation/blender_geometry_report.json`。
- **渲染/截图 23/23**：8 视图 + 15 关键帧截图，`validation/scene_screenshots.json`。
- **视频实际渲染检查 6/6**：`renders/ARCH17_foundation_lesson.mp4`，1280×720 / 30fps / 360 帧 / 12.000s / H.264，SHA256 `b61a2b902c4885a448c77eda7bcb6b17fa94a63eb838be709e821af494a253cf`，`validation/video_render_report.json`。

## 浏览器场景 API（`window.ARCH17`）
`setScenario(s)`、`setView(name)`（overview/section/plan/pile_detail/rebar_detail/exploded/types）、`setOption(k,v)`（showSoil/showRebar/showFormwork/showWater/showEdges/clipX）、`setExplode(v)`、`seekFrame(f)`、`play()`、`pause()`、`setCinema(bool)`、`getInfo()`、`getScene()`、`probe()`、`probeCamera()`、`getModel()`、`getState()`。

## 运行方式（在 `experiments/ArchitectureFoundation05/` 下）
```powershell
node tests/run_model_checks.js        # 250/250
node tests/run_node_tests.js          # 56/56
node tests/run_negative_tests.js      # 38/38
node tests/run_hash_tests.js          # 9/9
npm run panel:typecheck && npm run panel:build
node tests/capture_scene.mjs          # 23 张截图/关键帧
node tests/run_browser_qa.mjs         # 29/29
node tests/export_model_json.js
blender --background --python tests/blender_build_check.py -- assets/model_dump.json assets/foundation_library.blend assets/foundation_library.glb validation/blender_geometry_report.json
node tests/make_drawings.js
node tests/make_remotion_meta.js
node tests/render_plates.mjs          # 360 帧
npm run remotion:render               # 12 s MP4
node tests/check_video.mjs            # 6/6
```

## 未验证事项与能力边界
- 本阶段真实性等级上限为 **STRUCTURE_VALIDATED**；未做地基承载力、沉降、抗浮、渗流、支护稳定、结构承载力/裂缝/冲切/剪切计算，不得标记 PHYSICS_VALIDATED 或 ENGINEERING_VALIDATED。
- 所有尺寸、土层厚度/颜色、水位、钢筋直径/间距/锚固、工期均为教学假设（GAP-123～129）。
- 钢筋为抽样示意、桩为直桩几何示意、施工阶段为教学时间轴，细节限制见 `lessons/ARCH-17-05`、`ARCH-17-03`、`ARCH-17-06` 与 `00_Overview/GAPS.md`。