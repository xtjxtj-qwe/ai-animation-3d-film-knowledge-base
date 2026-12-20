# Stage36 技术架构（TECHNICAL_ARCHITECTURE）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-05）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 依据：`Stage36PipelineValidation`（端到端工具链验证 PASS，G3/G4 MET）、`Stage36Preflight`（范围/边界/验证矩阵）、`STAGE36_PROPOSED_CURRICULUM.md`（候选分工）
- 性质：**架构设计文档，不是 Stage36 正式开发**。未创建代码工程、模型或开发分支。
- 原则：**不为使用工具而使用工具**；每项工作交给最合适的工具；所有跨软件一致性由单一真源 + 可执行检查保证。

---

## 1. 版本基线（锁定，不得静默升级）

| 组件 | 锁定版本 | 来源/证据 | 备注 |
|---|---|---|---|
| Blender | **4.5.10 LTS**（build hash `6dc0b208d1b5`，Python 3.11.11） | `Stage36PipelineValidation/evidence/runtime_versions.json` | 后台 `--background --factory-startup` |
| Cycles | Blender 内置；**CPU 为已验证基线**；CUDA 仅极小 smoke | `CYCLES_RENDER_SMOKE_TEST.md` | GTX 1060 6GB；OptiX/HIP/oneAPI **NOT_TESTED** |
| Three.js | **r160 = 0.160.0** | `REMOTION_LICENSE_AND_VERSION_AUDIT.md`；Stage35 vendor SHA `76dea815…`（MIT） | 与 Remotion 验证一致 |
| Remotion | **4.0.550**（`remotion` / `@remotion/cli` / `@remotion/renderer` / `@remotion/three` 全部对齐） | lockfile SHA `8878fc25…` | 许可：`remotion` / `@remotion/cli` / `@remotion/renderer` 为 **Remotion License**（专有，非 OSI）；`@remotion/three` 为 **MIT**（不改变 Remotion 运行时约束）；条件见 §9 |
| React / ReactDOM | **18.3.1** | 同上 | MIT |
| @react-three/fiber | **8.18.0** | 同上 | MIT（package.json） |
| TypeScript | **5.6.3** | 同上 | Apache-2.0 |
| Node.js | **v22.23.2**（npm 10.9.8） | `.node-version` + `engines` + `.npmrc engine-strict=true` | 全局 Node 26.11.1 保留不动、不使用 |
| FFmpeg / ffprobe | **9.1-full_build**（gyan.dev） | `PIPELINE_REPRODUCTION_GUIDE.md` | 仅用于编码参数/完整解码/抽帧校验 |
| Chrome | 159.0.8154.108 | 同上 | 无头 CDP（未使用 Playwright） |
| Python | 3.13.16 | 同上 | 对照/校验/Manifest 脚本 |
| Git | 2.56.0.windows.3 | 同上 | 基线/保护检查 |
| 硬件 | Intel i7-7700 8 核；GTX 1060 6GB（驱动 32.0.15.6094）；Windows；项目在 G: | `CYCLES_RENDER_SMOKE_TEST.md` §2 | 不承诺跨设备性能 |

**升级规则**：任何版本升级（尤其 Remotion 5.x 会改变人数/遥测条款，4.0 与 5.0 许可条件不可混用）必须先做许可与兼容性重新审计并记录，不得静默升级；Stage36 正式开发锁定上表。

---

## 2. 总体数据流

```
┌─────────────────────────────────────────────────────────────────────────────┐
│ 只读上游（不修改）                                                            │
│  Stage25 归档: stage25_model_dump.json (CMP 221 构件 / 125 关系)             │
│  Stage25 .blend (1bfb62a4…), DECK/ASM/CONB/ANIM/ENVP 语义                    │
└───────────────────────────────┬─────────────────────────────────────────────┘
                                │ 只读 + SHA-256 记录
                                ▼
                 ┌──────────────────────────────────┐
                 │ 单一真源: build_contract.mjs     │
                 │ contract/bridge-visualization-v1 │
                 │ (m, 原点, 命名, 层级, 关系,       │
                 │  材质分组, 相机, 时间轴, 源哈希)  │
                 └───────┬───────────────┬──────────┘
                         │               │
          ┌──────────────▼──────┐   ┌────▼─────────────────────┐
          │ Blender 4.5.10      │   │ Three.js r160 查看器      │
          │ build_scene.py      │   │ viewer/ + QA + readback   │
          │ → .blend (P1–P8)    │   │ → 运行时回读 JSON          │
          │ → GLB 导出          │   │ → 离线帧 ≥150 (PNG)       │
          │ → Cycles 静帧/短序列 │   └────┬─────────────────────┘
          └───────┬─────────────┘        │
                  │ GLB + Cycles PNG      │ GLB + 回读 + 离线帧
                  ▼                       ▼
          ┌──────────────────────────────────────────────┐
          │ Remotion 4.0.550 (Node 22.23.2, React 18.3.1, │
          │ TS 5.6.3, @remotion/three, @react-three/fiber)│
          │ <ThreeCanvas> 逐帧相机/状态 + <Img>/<Sequence> │
          │ + 字幕/图形包装 → H.264 MP4                   │
          └──────────────────────┬───────────────────────┘
                                 ▼
          ┌──────────────────────────────────────────────┐
          │ FFmpeg 9.1: ffprobe / 完整解码 / 抽帧 / SSIM   │
          │ + 三向一致性检查 + 负向测试 + 人工验收 + Manifest│
          └──────────────────────────────────────────────┘
```

**数据流铁律**：
1. 只有契约构建脚本可以把 mm 转 m；下游任何脚本不得再做单位换算。
2. Blender、Three.js、Remotion 都从同一 `contract/bridge-visualization-v1.json` 与同一 GLB 读取；禁止"每个引擎各建一套几何/相机"。
3. 每个产物写入 `derived_from`（源分支/SHA/源文件 SHA-256/生成脚本/参数）并进入 `EVIDENCE_MANIFEST.json`。
4. 只读上游（Stage24/25/35 归档、`main`、历史课程/GAP）在任务开始与结束各做一次 SHA/远程引用核验。

---

## 3. 工具分工（做什么 / 不做什么）

| 工具 | 负责 | 明确不负责 | 为什么是它 |
|---|---|---|---|
| **Node.js 脚本（契约/检查器）** | 契约构建、schema 校验、哈希台账、数值对照、回归编排 | 不做几何渲染、不做受力计算 | 文本/JSON 数据处理的单一真源，易测试 |
| **Blender 4.5.10（建模/场景/材质/灯光/相机）** | 契约驱动的可渲染场景重建（P1–P6）、5 类程序化 PBR 材质、灯光、4 类机位、`.blend` 源工程、GLB 导出 | 不作为结构真值；不替代 Three.js 交互运行时；不做工程计算 | 桥梁几何/层级/相机/材质的主编辑环境；GLB 导出与 Blender 数值往返已验证 |
| **Cycles（CPU 基线）** | 离线质量镜头：≥3 静帧（总览/细节/施工阶段）+ 短序列（目标 36 帧） | 不承担全片所有镜头（非阻塞）；不证明物理正确；不把插值状态冒充真实模拟 | 路径追踪质感（阴影/反射/景深）是 Eevee/Three.js 难以替代的；CPU 已验证稳定，GPU 仅极小 smoke |
| **Three.js r160（WebGL2）** | 同源 GLB 加载、交互查看、图层/阶段切换、无头 QA ≥30 项、运行时回读、离线镜头捕获 ≥150 帧 | 不承担高保真离线主渲染；不独立维护另一套几何；不承诺 GPU 性能基准 | 浏览器实时验证与逐元素数值回读是跨引擎一致性的最直接证据 |
| **Remotion 4.0.550 + React/TS** | 分镜/时间轴/章节/字幕/2D 图形包装/三维镜头合成（`<ThreeCanvas>` 或离线帧）/H.264 输出 | 不生成结构数据；不把三维镜头"实时录屏"冒充（离线帧须标注）；不替代 FFmpeg 校验 | 帧驱动、确定性、与 React 生态及 `@remotion/three` 已端到端验证 |
| **FFmpeg 9.1** | `ffprobe` 规格核验、`-xerror` 完整解码、抽帧、重复渲染 SSIM | 不做剪辑/合成/特效 | 客观的视频完整性与帧级校验 |
| **Python 3.13** | 数值对照、PNG/图像检查、Manifest 构建/校验 | 不参与渲染 | 既有验证脚本语言，和 Node 检查器互补 |

### 3.1 "不强行转工具"的具体裁决

| 工作 | 在哪里做 | 理由 |
|---|---|---|
| 桥梁几何重建、层级、材质、灯光、相机、Cycles 渲染 | **Blender/Cycles** | Blender 是几何与渲染主场；把建模搬进 Three.js 只会失去 Blender 资产与 Cycles 质感 |
| 高质感静帧/短序列 | **Cycles** | 需要路径追踪；Three.js 不能替代 |
| 实时查看、运行时回读、逐元素数值对照 | **Three.js** | 浏览器运行时能直接读出对象变换/包围盒/材质，形成可执行证据 |
| 交互式调试 UI 细节 | Three.js（SUPPORTING） | 辅助 QA，不作为核心门槛 |
| 时间轴/字幕/2D 图形/成片编码 | **Remotion** | 帧驱动合成与 React 组件化包装；已验证 |
| 几何/坐标/单位转换 | **契约构建脚本（Node）** | 单一换算源，避免多处换算 |
| 相机与构件状态动画曲线 | 契约 `timeline`/`cameras`（数据），在 Blender/Three.js/Remotion 各自执行 | 同一时间函数在三端执行并对照；不是让某个工具"代管"另一个工具 |
| 视频完整性与抽帧校验 | **FFmpeg** | 独立于 Remotion 的客观校验 |
| 受力/荷载/规范计算 | **不做** | OUT_OF_SCOPE；任何工具都不得输出此类数值 |

---

## 4. 资产传递规范

### 4.1 传递矩阵

| 从 → 到 | 传递物 | 格式 | 校验 |
|---|---|---|---|
| Stage25 归档 → 契约 | 构件 ID/名称/层级/位置/尺寸/关系/材质分组/阶段/时间轴（只读子集） | JSON（读取） | 源 SHA-256；子集逐项一致；只读不改源 |
| 契约 → Blender | 场景清单、相机、时间轴、材质分组 | JSON（`build_scene.py` 读取） | 对象数/名称/层级/包围盒/材质映射 |
| Blender → Three.js | 几何/层级/变换/材质/节点名 | **GLB（glTF 2.0 二进制，Y-up）** | TV-09：对象数/名称/位置/AABB/旋转/缩放/材质数值（阈值 1e-5 m / 1e-4 rad / 1e-5 颜色） |
| 契约 + GLB → Three.js 查看器 | 同一 GLB + 契约 JSON（相机/时间轴/图层） | GLB + JSON | TV-04/TV-08：回读对照、负向篡改 |
| Three.js → Remotion | ① 主路径：Remotion 内 `<ThreeCanvas>` 直接加载同一 GLB + 契约；② 备选：离线帧序列（PNG，≥150 帧） | GLB + JSON；或 PNG 序列（`<Img>`/`<OffthreadVideo>` + 帧偏移） | 帧数/时间轴对齐；帧来源表；离线帧 SHA |
| Blender/Cycles → Remotion | Cycles 静帧（PNG）或短序列（PNG 序列 → 编码片段） | PNG / MP4 | 分辨率/帧率/帧数/偏移对齐；来源标注 |
| Remotion → FFmpeg | 成片 MP4 | H.264 MP4 | 完整解码、帧数=时长×30、抽帧 |
| 全部 → Manifest | 文件清单 + SHA-256 + 字节数 | `EVIDENCE_MANIFEST.json` | `--verify` PASS |

### 4.2 坐标、单位、原点、相机换算

- **单位**：契约与所有引擎使用米（m）；mm→m 只在 `build_contract.mjs` 一处 `÷1000`；GLB 无单位字段，依赖约定（1 unit = 1 m）。
- **轴**：Blender Z-up；glTF/Three.js Y-up；`(x,y,z)_b → (x,z,-y_b)`；导出 `export_yup=True`。已在 Pipeline Validation 用非对称 3-box 标记（Euler XYZ 10°/0°/35°）验证。
- **原点**：世界原点 = 桥轴线起点桥台中心线与地面交点；所有对象 pivot 规范化（几何中心或构件定义基点，写入契约 `pivot_rule`）。
- **相机**：Blender `lens`（mm，36 mm 传感器宽）↔ 水平 FOV：`hfov = 2·atan(18/lens)`；Three.js `PerspectiveCamera.fov` 为垂直 FOV：`vfov = 2·atan(tan(hfov/2)/aspect)`。契约保存 `position / target / up / hfov_deg / focal_mm / aspect`；三端从同一契约读取并各自换算，换算函数有单元测试与实测对照（TV-05/TV-08）。Blender `camera.data.angle` 与 Three.js FOV 实测误差 ≤1e-5。
- **相机动画与状态动画分离**：契约 `cameras[].keyframes` 只驱动相机；`timeline` 只驱动构件显隐/位置状态；两条轨道独立采样、独立校验，禁止互相插值。
- **色彩**：Cycles 使用 AgX view transform；Three.js 使用固定 `outputColorSpace = SRGBColorSpace` + 固定 toneMapping（建议 `ACESFilmicToneMapping`，写入契约常量）；**两者色调映射不同，只做视觉对照，不做逐像素相等声明**；材质参数（base color 线性、roughness、metallic）做数值对照。

### 4.3 材质与外部依赖规则

- 5 类材质全部**程序化/脚本生成**（Principled BSDF 参数 + 内置噪波/渐变节点），不引用外部贴图/HDRI。
- 材质名 `MAT_S36_*` 在 Blender、GLB、Three.js 三端一致；映射表 `docs/MATERIAL_MAP.md`。
- 任何外部贴图/HDRI/模型/音频/字体未经台账准入（来源+许可+署名+SHA）不得进入工程；字体仅用可核验开源许可字体并登记。

---

## 5. 自动化 vs 人工检查

### 5.1 可自动化（脚本 + 退出码/JSON 断言）

| 步骤 | 自动化内容 | 工具 |
|---|---|---|
| 契约 | schema 校验、正/负向契约测试 ≥20 项、源哈希台账 | Node |
| Blender 构建 | 对象数/名称/层级、几何失败、包围盒误差、重名、`.blend` 重开、外部依赖扫描 | Blender Python + Node/Python |
| 传递 | GLB 导出确定性（SHA）、对象/变换/材质数值对照、未匹配项 | Python |
| Three.js | 无头 QA ≥30 项、控制台/页面错误、运行时回读对照、离线帧非空/数量 | Node（Chrome CDP） |
| Cycles | 退出码、PNG 尺寸/非空/非纯色、帧数/互异 SHA、源 `.blend` 哈希不变、耗时日志 | Blender + Python |
| Remotion | `tsc --noEmit`、compositions 注册、渲染退出码、帧数=时长×30、抽帧非空、禁止词扫描 | Node + FFmpeg |
| 视频 | `ffprobe` 规格、`-xerror` 完整解码、stderr 为空、抽帧 ≥8、重复渲染 SSIM | FFmpeg/Python |
| 一致性 | 三向逐元素对照（≥3 机位 × ≥60 构件）、负向篡改 100% 检出、相机换算 | Node/Python |
| 保护 | `git diff --stat` 仅新增交付目录；受保护分支远程 SHA 比对；GAP 文件哈希 | Git/Python |
| Manifest | 全文件 SHA-256 生成 + `--verify` | Python |

### 5.2 必须人工检查（不可自动化替代）

| 检查 | 为什么必须人工 | 记录方式 |
|---|---|---|
| 视觉验收 6 项（结构空间关系可读、构件细节、材质灯光、镜头构图运动、字幕清晰、真实性标注可见） | 主观质量判断与阻断项判定 | `docs/VISUAL_ACCEPTANCE.md`：审核人/日期/成片 SHA/评分/理由/截图路径 |
| 镜头叙事是否成立 | 脚本只能查规格，不能判断"讲清楚了没有" | 分镜表逐镜评审 |
| 材质/灯光是否"教学级可读" | 数值合规不等于好看/可读 | 近景截图评审 |
| 教学有效性（学习者能否解释/修改） | 需学习者口头/书面解释与独立操作 | 每课"人工验收标准" + 独立练习题 |
| 降级/限制披露是否诚实完整 | 需对照实际覆盖人工核对 | 报告评审 |
| 许可/合规最终判断 | 工程记录不是法律意见 | 启动前许可资格确认（见 §9） |

### 5.3 单入口编排（建议）

- `scripts/run_stage36_validation.ps1`：按序执行契约测试 → Blender 构建/检查 → 传递对照 → Three.js QA/回读/离线帧 → Cycles → Remotion 渲染 → FFmpeg 校验 → 三向一致性/负向 → Manifest；支持 `-DryRun`、`-SkipInstall`、`-SkipCycles`、`-SkipRepeat`、`-KeepTemp`；任何步骤非 0 立即失败并保留日志；结束清理 `.tasktmp`（保留交付物/证据）。
- 所有临时目录（TEMP/TMP、npm cache、Chrome profile、Remotion temp）显式指向 `<worktree>/.tasktmp`（G 盘项目内）。

---

## 6. 防止跨软件不一致的机制（核心）

| 风险 | 机制 | 验证 |
|---|---|---|
| 单位/坐标漂移 | 单一换算源（契约构建）；下游只读 m；Z-up→Y-up 映射固定函数 | 契约测试（负向改单位/坐标）；TV-08/TV-09 数值对照 ≤1 mm |
| 对象命名/层级丢失 | 命名规范 `S36_<GROUP>_<TYPE>_<NNN>`；导出保留节点名；对照未匹配项=0 | TV-01/TV-09；重名检查 |
| 几何被静默修改 | 导出前后 SHA、对象统计、包围盒；`derived_from` 记录 | TV-01/TV-09；负向删对象/改坐标 |
| 材质映射错 | `MAT_S36_*` 唯一命名；线性颜色/粗糙度/金属度数值对照 | TV-08 材质字段对照 |
| 相机不一致 | 契约统一保存 position/target/hfov/aspect；换算函数单元测试 + 实测 | TV-05/TV-08 |
| 帧率/帧数/时长不一致 | Composition `durationInFrames = 时长×30`；离线帧 fps 对齐；`ffprobe` 校验 | TV-06/TV-07 |
| 相机与状态插值耦合 | 两条独立轨道（`cameras` / `timeline`），独立采样校验 | TV-05；时间轴数据审查 |
| 画面相似但数值不一致 | 禁止"画面相似"作为一致性证据；必须逐元素数值对照 + 负向篡改 | TV-08 |
| 时间/随机性 | 固定 seed、无 `Math.random()`、无 `Date.now()` 影响渲染；重复渲染 SSIM 断言 | TV-06；重复渲染记录 |
| 渲染产物不可追溯 | 每个镜头在 `SHOT_SOURCE_TABLE.md` 标注来源（ThreeCanvas/离线帧/Cycles 静帧/Cycles 序列/2D） | 人工 + 自动扫描镜头表覆盖率 |

---

## 7. 失败处理与降级

| 情形 | 处理 |
|---|---|
| Blender 后台脚本失败 | 退出码非 0 即 FAIL；保留日志与失败对象清单；修复后重跑，不手工修补不留记录 |
| GLB 传递丢对象/误差超限 | FAIL；输出差异对象表与样图；不得改容差过关 |
| Three.js 加载/回读失败 | FAIL；保留截图/日志；不得用 mock/DOM 占位图冒充 WebGL |
| Cycles 超时/显存不足 | 按降级规则（降分辨率/采样/帧数/关键时间点）并**如实披露**；不得用 Eevee/Three.js 截图/Remotion 补帧冒充 |
| Cycles 短序列不足 36 帧 | 记录实际帧数与未渲染区间；报告写"目标覆盖 vs 实际覆盖"；不足以支撑结论则记 GAP，不宣称完整短序列已验证 |
| Remotion 渲染失败/黑帧/帧数不符 | FAIL；保留日志/样张；修复重渲染并重跑完整解码；音频未授权则移除音频重渲染 |
| 视频非逐位一致 | 允许（视觉等价 SSIM ≥0.99 min / ≥0.995 mean），不声称 bit-exact |
| 任一检查 FAIL | 停止下游；修复后全套重跑；不删减负向用例、不放宽阈值 |

---

## 8. 目录结构（正式开发建议，未创建）

```
experiments/BridgeProduction01/
├─ contract/            bridge-visualization-v1.json, cameras.json
├─ schema/              bridge-visualization-v1.schema.json
├─ scripts/             build_contract.mjs, build_scene.py, materials.py, lights.py,
│                       compare_transfer.py, three_qa.mjs, readback.mjs,
│                       offline_capture.mjs, cycles_render.py, cycles_validate.py,
│                       run_stage36_validation.ps1
├─ stages/              P1_blockout.blend … P4_deck.blend
├─ assets/              bridge_s36.blend, bridge_s36.glb
├─ viewer/              index.html, app.js
├─ remotion/            package.json, package-lock.json, src/, public/ (fonts, glb)
├─ tests/               contract_test.mjs, negative_tests.mjs
├─ outputs/             stage36_bridge_film.mp4, three_frames/, cycles/
├─ reports/             *.json（geometry/material/transfer/qa/readback/cycles/consistency/video_integrity）
├─ docs/                SPATIAL_PLAN.md, NAMING_AND_UNITS.md, SHOT_LIST.md,
│                       MATERIAL_MAP.md, SUBTITLES.md, VISUAL_ACCEPTANCE.md …
├─ STAGE36_REPORT.md
├─ STAGE36_GAPS.md
└─ EVIDENCE_MANIFEST.json
```

---

## 9. 许可与合规架构约束

1. **Remotion**：**逐包许可（4.0.550）**——`remotion` / `@remotion/cli` / `@remotion/renderer` 为专有 **Remotion License**（非 OSI，`SEE LICENSE IN LICENSE.md`）；`@remotion/three` 为 **MIT**（仅集成包，peer 依赖 `remotion@4.0.550`，运行时仍受 Remotion License 约束）；不得把核心三包标记为 MIT/Apache。**Free License 资格**（4.0.550 LICENSE 原文）：个人、≤3 名员工的营利组织、非营利/非营利组织、尚未商业使用的评估者；个人商业视频制作允许（"Individuals and small companies are allowed to use Remotion to create videos for free (even commercial)"），但不得出售/出租/许可/再许可 Remotion 代码或其衍生产品，也不得提供"用户上传 Remotion 代码渲染"服务；不合格主体须购买 Company/Enterprise License。**4.0 与 5.0 许可条件不可混用**（5.0 改变人数统计与遥测条款），保持 4.0.550 不升级 5.x。**正式生产前置检查（C3）**：由实际使用主体确认 Free License 资格并记录存档；不合格则先购许可；不使用付费功能/账号；`REM-LIC-001` 保持带条件 VERIFIED，不视为无条件许可；以上为工程记录，非法律意见。详见 `ASSET_AND_LICENSE_PLAN.md` §5.1。
2. **React / ReactDOM（18.3.1）、Three.js（0.160.0）、@react-three/fiber（8.18.0）、@remotion/three（4.0.550）**：MIT；**TypeScript（5.6.3）**：Apache-2.0；保留许可文本。
3. **资产台账**：沿用 `Stage36PipelineValidation/ASSET_SOURCE_LEDGER.json`（57 条：45 VERIFIED / 9 PENDING / 3 REJECTED）；7 项 Stage36 正式资产在创建前保持 PENDING；REJECTED 历史原因不变、不下载不使用；详见 `ASSET_AND_LICENSE_PLAN.md`。
4. **音频**：默认无音频；如需音频必须原创合成或明确许可并登记。
5. **字体**：仅可核验开源许可字体并登记许可文件+SHA。
6. **外部素材**：禁止未经核验下载商业模型/HDRI/音乐/字体；AI 生成素材不自动免除版权风险。

---

## 10. 结论

- 技术架构完全沿用已验证的 `Blender 4.5.10 + Cycles CPU + Three.js r160 + Remotion 4.0.550 + Node 22.23.2 + FFmpeg 9.1` 链路；Cycles GPU（CUDA）仅作已验证的小规模能力，不作为生产能力宣称；OptiX/HIP/oneAPI 与 Cycles→Remotion 集成为 NOT_TESTED，正式开发中如需使用须单独验证。
- 分工清晰：Blender 做几何/材质/灯光/相机/Cycles；Three.js 做同源实时查看、回读、QA、离线镜头；Remotion 做时间轴/字幕/包装/成片；Node/Python 做契约与数值检查；FFmpeg 做客观校验。
- 跨引擎一致性靠"单一换算源 + 同一契约/GLB + 数值对照 + 负向篡改 + 镜头来源表"保证，不靠画面相似。
- 本文件是设计文档，不代表 Stage36 已启动；正式开发须待独立审核与用户授权。
