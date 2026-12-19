# Stage35 · 测试与验证报告（WP-07）

> 任务：`TASK-STAGE35-ERO-07-01`｜阶段：Stage35 / ERO-07「侵蚀沉积过程的三维表现与综合动画」
> 分支：`learning/terrain-foundation-10`｜基线：`archive/stage34-ero-06` @ `e7b162db3f4c109bdf2e70613b036bd52eaf1685`
> 真实性等级（主案例）：**P2_EMPIRICAL_PROCESS**（不因可视化升级）；Stage35 本身不新建求解器，仅做只读表现层与跨引擎一致性验证。
> 说明：本报告所有数字均来自真实执行产物；自动化检查只证明结构/契约/几何投影/跨引擎数值一致，**不代表物理验证或工程验证**。

## 1. 执行环境（实测）

| 组件 | 版本 / 路径 | 用途 |
|---|---|---|
| Node.js / npm | v22.23.4 / 10.9.9 | 适配器、验证器、WP-03/05/07 脚本 |
| Python | 3.13.14 | 本地静态服务器 `http.server 8791`（WP-04） |
| Blender | 4.5.10 LTS（build 2026-05-19，`C:/Program Files/Blender Foundation/Blender 4.5/blender.exe`） | WP-05 导入、重开校验、Cycles |
| Cycles | 引擎 `CYCLES`，GPU CUDA，NVIDIA GeForce GTX 1060 6GB，48 samples，OIDN，AgX | WP-05 实际渲染 2 帧 |
| Three.js | r160（vendored `visualization/threejs/vendor/three.module.js`，1,326,016 B） | WP-04 独立 viewer |
| 浏览器 | Chrome 159.0.8154.108（playwright-cli，WebGL2） | WP-04 真实浏览器 QA |
| Remotion / React | 4.0.550 / 18.3.1（复用 `ArchitectureFoundation05/node_modules`，`.gitignore` 忽略） | WP-06 数据驱动动画 |
| FFmpeg / ffprobe | 9.1-full_build | 视频元数据核验与关键帧抽取 |

## 2. 自动化测试与验证总表（全部真实执行）

| 编号 | 内容 | 命令 / 入口 | 结果 | 证据 |
|---|---|---|---|---|
| T-WP01 | 数据契约负向/正向测试（20 项：合法 payload、非法 schema、缺字段、单位错误、布局错配、时间倒退、payload 哈希错误、账本篡改、真实性漂移、parent_hash 不一致、插值帧带账本、数组长度错配、null/字符串/布尔/NaN/Infinity 数值、scalar null、unavailable 合法 null、FIX-01 CT-N12 重哈希） | `node tests/test_wp01_contract.mjs` | **20/20 PASS** | `outputs/wp01_contract_tests.json` |
| T-WP02 | 六适配器 5 类测试（有效真实输入 / 字段缺失 / 单位或布局错误 / 哈希篡改 / 真实性漂移）+ 往返验证 | `node tests/test_wp02_adapters.mjs` | **39/39 PASS** | `outputs/wp02_adapter_tests.json` |
| T-WP03 | Stage32 主案例独立重算（7 帧体积、账本闭合、侵蚀/沉积互斥、`surface=bed+sand`、剖面行与上游对照） | `node scripts/wp03_stage32_case.mjs` | **52/52 PASS**（`max_volume_diff=3.27e-11 m³`、`max_closure_diff=0`、`profile_max_abs_diff=0`） | `outputs/wp03/stage32_checks.json`、`stage32_case_manifest.json` |
| T-WP04 | 真实 Chromium WebGL2 浏览器 QA（6 payload 加载、帧/时间/账本/通道/剖面/播放/URL 随机访问/研究目录） | playwright-cli eval `scripts/qa_eval.js` → `node scripts/wp04_qa_report.mjs` | **39/39 PASS**，0 控制台错误 | `outputs/wp04/wp04_qa.json`、`qa_raw.txt`、`wp04_url_access.json` |
| T-WP04b | URL 随机访问 `?payload=stage33_payload.json&frame=37` | playwright-cli | frame 37 / 物理 7600 s / 动画 37/12 s / 0 错误 | `outputs/wp04/wp04_url_access.json` |
| T-WP05a | Blender 4.5.10 导入 Stage32 payload、7 帧逐帧显隐、保存 `.blend`、Cycles 渲染 frame 6/0 | `blender --background --factory-startup --python visualization/blender/import_stage35.py -- ...` | exit 0；7 帧 × 9 对象；GPU/CUDA/48 samples；2 张 PNG | `outputs/wp05/blender_import_report.json`、`blender_import_stdout.txt` |
| T-WP05b | 重开 `.blend` 独立校验（104 项：来源属性/时间轴/集合/全部顶点坐标/侵蚀沉积/剖面/风向/质心/账本/显隐/Cycles 配置/PNG 哈希） | `blender --background outputs/wp05/stage35_stage32.blend --python visualization/blender/validate_stage35.py -- ...` | **104/104 PASS** | `outputs/wp05/blender_validate_report.json`、`blender_validate_stdout.txt` |
| T-WP05c | Three.js ↔ Blender ↔ payload 三向逐元素数值对照（7 帧 × 五通道 + 哈希 + 渲染产物 + 位置篡改负向） | `node scripts/wp05_cross_engine.mjs` | FIX-01 **127/127 PASS**；bed 9.53e-7 m、sand 1.43e-6 m、surface 9.53e-7 m、erosion/deposition 0；侵蚀/沉积位置篡改均检出失败 | `outputs/wp05/cross_engine_comparison.json`、`STAGE35_FIX01_FIX_B_ELEMENTWISE.md` |
| T-WP06a | Remotion 代理版渲染（960×540、30 fps、1350 帧、45.0 s、crf 28，含 CH9 三维） | `npm run render:proxy` | FIX-01 **RENDERED**（133 s，1,176,854 B，h264，1350 帧 / 45 s） | `outputs/wp06/stage35_lesson_proxy_45s.mp4`、`logs/render_proxy_45s.txt`；原 36 s 版本保留 |
| T-WP06b | Remotion 正式版渲染（1920×1080、30 fps、1350 帧、45.0 s、crf 18，含 CH9 三维） | `npm run render:full` | FIX-01 **RENDERED**（139 s，6,189,090 B，h264 High，1350 帧 / 45 s；SHA256 `cb90f6b6…`） | `outputs/wp06/stage35_lesson_full_45s.mp4`、`logs/render_full_45s.txt`；原 36 s 版本保留 |
| T-WP06c | 随机访问可复现（8 帧正序/逆序各渲染一次比较 PNG SHA256） | `node scripts/wp06_stills_check.mjs` | **8/8 相同** | `outputs/wp06/stills_check.json` |
| T-WP06d | 视频元数据与关键帧抽取（ffprobe + ffmpeg） | `node scripts/wp06_verify.mjs` | FIX-01 2 变体元数据匹配（1920×1080 / 30 fps / 1350 帧 / 45.0 s）；11 张关键帧（含 CH9 开始/中间/结束）；cinematic_3d PASS | `outputs/wp06/wp06_render_report.json`、`frames/` |
| T-WP07 | Gate A–E 汇总验证（重跑 WP-01/02、Blender 重开校验、跨引擎对照、哈希、git 保护） | `node scripts/wp07_verify_all.mjs` | **38/38 PASS**（A 10/10、B 8/8、C 5/5、D 7/7、E 8/8） | `outputs/wp07/verification_report.json`、`logs/wp07_verify.txt` |

## 3. Gate A–E 结果

| Gate | 范围 | 结果 | 说明 |
|---|---|---|---|
| A | WP-00、WP-01 | **PASS**（10/10 项） | 资产盘点与基线审计已提交；Schema/身份表/验证器可执行；13 项负向测试有效；Stage30 保持 research_only（0 帧 0 通道，不制造求解结果） |
| B | WP-02 | **PASS**（8/8 项） | 六阶段 payload 全部通过验证器且 `payload_hash` 可复算、文件哈希与构建报告一致；上游 6 个输入文件 SHA256 未变；Stage32/31/34 账本独立闭合；Stage33 conceptual、Stage29 unavailable 未被补零 |
| C | WP-03、WP-04、WP-05 | **PASS**（5/5 项） | 主案例 52/52；浏览器 QA 39/39；Blender 重开 104/104；三向对照 FIX-01 127/127（逐元素 + 位置篡改负向）；Cycles 实际渲染 2 帧且 PNG 哈希一致 |
| D | WP-06 | **PASS**（7/7 项） | 代理版与正式版均 RENDERED 且元数据匹配；8/8 静帧跨会话哈希一致；课程数据与 payload 哈希链一致；8 张视频关键帧已抽取 |
| E | WP-07 | **PASS**（8/8 项） | 分支 `learning/terrain-foundation-10`；基线 `e7b162db…`；`main` 未改（`2e090561…`）；提交改动全部位于 `experiments/TerrainFoundation10/`；未归档 Stage35、未启动 Stage36 |

## 4. 开发过程中发现并修复的问题（均有回归验证）

1. **WP-01 验证器与 `research_only` 不兼容**：原 `animation_frame_count_positive` 强制 `frame_count>0`，Stage30 无帧无法通过。修复：仅对 `status=available` 强制；新增 `research_animation_empty`（`frame_count=0 && duration_s=0`）。
2. **Stage33 `V_ice` 未在通道身份表**：验证器要求帧通道键与声明一致。修复：`channel_identity.json` stage33 新增第 14 通道 `V_ice`（`m^3`, scalar, PHYSICS），适配器声明 14 通道并在 `process_metadata` 说明上游额外字段。
3. **WP-02 A32-N1 失败**（删除 `input.ledger` 后先访问 `ledger.initialVolume_m3` 抛出 TypeError 而非 AdapterError）：把账本字段校验整体提前到 frames 构建之前，删除后置重复声明；回归通过。
4. **WP-02 A34-N1 失败**（删除 `wave_conditions.Hs` 返回 `UNIT_ERROR` 而非 `MISSING_FIELD`）：对 `Hs/theta_wave_deg/alpha_b_deg` 先做 `hasOwnProperty` 缺失检查再断言类型；回归通过。
5. **WP-02 Stage32 适配器临时路径拼接错误**：改用 `import.meta.url` 解析仓库根与默认逐步账本路径，`context.step_ledgers_path` 可覆盖。
6. **WP-02 Stage33 `process_metadata.grid_definition` 含 `x: undefined`**：解构剔除 `x` 后写入 `x_sample`。
7. **WP-04 favicon 404 控制台错误**：`index.html` 增加 `<link rel="icon" href="data:," />`，控制台 0 错误。
8. **WP-04 QA-05 失败**（页面重载后停在上次加载的 stage32 帧 6）：`qa_eval.js` 开头显式 `await V.load('stage32_payload.json', 0)`。
9. **WP-04 QA-23 失败**（`nonuniform:false`）：Stage29 的 x 坐标本身等距（dx=190.332348）只是与 y 不等距；`app.js` 改为输出 `anisotropic_spacing`/`x_spacing_constant`/`y_spacing_constant` 并断言具体 dx/dy。
10. **WP-04 QA-34 失败**（误读顶层账本字段名）：改为比较 `frame_ledger.final` 与 `ledger.final`、`frame_ledger.erosion` 与 `frames[19].ledger_snapshot.erosion`。
11. **WP-04 截图初版视觉问题**：侵蚀/沉积 box 过大遮挡地形、沙层着色不直观 → box 缩至 `0.45×0.45` 格并半透明、沙层使用暖色带、风向箭头加大加远；重新截图确认。
12. **WP-05 Blender 导入首次失败**（`create_mesh_obj` 参数顺序与调用不一致，Material 被当作 faces）：统一签名 `(name, coll, verts, faces=None, mat=None, props=None, edges=None)`。
13. **WP-05 Cycles 首版沙层与 bed 共面 z-fighting 出现黑面**：`Sand` 仅对四角 `sand>1e-12` 的单元建面（仍保留全部 400 顶点），相机拉近、床面材质提亮；重渲染并目视确认干净。
14. **WP-05 重开校验首轮 40 项坐标失败**：差异 ~9.5e-7 m，来自 Blender 网格顶点 float32 存储（z≈25 m 时表示误差 ~1e-6 m）。修复：校验容差设为 1e-5 m 并在报告中显式披露 `coordinate_tolerance_m` 与观测最大偏差（<1e-6 m）；其余 64 项一次通过。
15. **WP-06 首版布局重叠**：地图图例与 x 轴标签/页脚重叠、CH3 罗盘 W/E 标签与条件列重叠、CH4/CH5 统计卡副标题溢出、CH6 柱状图各指标独立归一化易误导、CH8 表格列宽不足、剖面线标签被右栏遮挡 → 逐项调整并重渲染静帧目视确认；CH6 柱状图改为三通道共用同一线性比例，剖面变化量改用 ±35.487 mm 真实差值小图显示。
16. **FIX-A `finiteDeep(null)=true`**：null 数值被误判为有限；修复为按 layout/truth/unavailable 分别验证，CT-N12 改为改值后重算 payload_hash，断言失败类别为 `channel_values_numeric`（20/20 PASS）。
17. **FIX-B 三向对照仅聚合统计**：原 83/83 只比数量/总量/最大值；新增五通道逐元素误差、最大差异索引/网格坐标，以及侵蚀/沉积位置篡改负向测试（数量与总量不变仍检出），扩至 127/127 PASS。
18. **FIX-C 三维镜头首轮 139 空帧**：截图时机竞态（诊断 `isContextLost()=false`）；渲染脚本加低字节帧重试，重渲染后 300/300 有效，最小地形像素比例 0.21994。
19. **FIX-C Remotion 浏览器首轮连接超时**：Chrome 残留进程占用；清理后加 `--timeout=120000`，CH9 静帧与代理/正式渲染均成功。

## 5. 未覆盖 / 未运行事项（如实记录）

- 未新建任何侵蚀/风沙/冰川/海岸/坡面求解器；跨过程物理耦合未实现（见 GAP-215）。
- Stage30 为 R0 研究阶段，无求解输出、无帧、无通道，仅目录展示（GAP-216）。
- Stage29 静态单帧、Stage31 单步 before/after，无连续时间序列（GAP-217）。
- Stage33 1D 教学近似、账本 conceptual，上游 `animation_time` 元数据矛盾已披露未修改上游（GAP-219）。
- Stage34 V14 仍为 PARTIAL（第三类地貌缺失、无一一单元对应），未在本阶段改变（GAP-220）。
- Cycles 仅渲染 frame 6 与 frame 0 两张静帧，未渲染 7 帧全序列或动画（GAP-221）。
- Remotion 原 36 s 八章仍为 2D 数据驱动展示；FIX-01 新增 10 s 真实三维镜头（离线逐帧 WebGL 渲染 + H.264），不是实时录制，未输出 ProRes/透明通道/多语言字幕（GAP-222 保持 OPEN）。
- Blender↔Three.js 逐元素三向对照（127/127）仅覆盖 Stage32 主案例；其余 5 个阶段做契约验证与 viewer/Blender 冒烟，未逐帧全量对照（GAP-223 保持 OPEN）。
- 真实数据标定、外部科学审阅、工程/预测用途验证未完成（继承 GAP-225 类问题，见 GAP-224）。
