# Stage36 资产与许可证计划（ASSET_AND_LICENSE_PLAN）

- 任务：`TASK-STAGE36-CURRICULUM-DESIGN-AND-LAUNCH-PACKAGE-01`（WP-07）
- 日期：2026-12-20（Asia/Shanghai）
- 基线：`audit/stage36-pipeline-validation-01` @ `2ac7c296322306a7f76da6579b0fc13f21913a46`
- 台账事实源（只读，未修改）：`experiments/Stage36PipelineValidation/ASSET_SOURCE_LEDGER.json` / `.md`（前序：`experiments/Stage36Preflight/ASSET_SOURCE_LEDGER.json` 57 条，SHA-256 `2006c2c7…`）
- 性质：**资产与许可规划文档，不是 Stage36 正式开发**。未创建任何 Stage36 正式资产、未下载任何外部素材、未修改任何台账记录或状态。
- 修正：`TASK-STAGE36-CURRICULUM-DESIGN-FIX-01`（F-03）补充 Remotion 4.0.550 逐包许可证清单（§5.1.1）与 Free License 资格范围/个人商业使用/4.0 与 5.0 条款区分（§5.1.2）；`REM-LIC-001` 仍为带条件 VERIFIED；非法律意见。

---

## 1. 台账现状（必须原样继承，不得改写）

| 统计 | 预检（Stage36Preflight） | 验证后（Stage36PipelineValidation） | 说明 |
|---|---:|---:|---|
| 原始记录总数 | 57 | **57** | 同 57 条，未删除、未重建 |
| VERIFIED | 42 | **45** | 42 条预检 VERIFIED 原样保留；3 条由 PENDING 解决（`REM-LIC-001` 带条件、`REM-REF-001/002` 仅可选只读参考） |
| PENDING | 12 | **9** | 7 条尚未创建的 Stage36 正式资产 + `AUD-000`（非资产盘点）+ `AUD-NEW-001`（可选音频） |
| REJECTED | 3 | **3** | 原拒绝记录与原因保留；未下载、未使用 |
| 验证专用资产（另列，不计入 57） | 0 | **5 条记录 / 10 文件** | `VAL-ASSET-001..005`，自编通用测试场景/渲染/证据，**不是 Stage36 课程资产** |

**状态规则（强制）**：
- 保留原有资产记录与全部字段（asset_id、asset_name、category、source_type、source_location、source_revision、license、attribution、modification、target_use、dependency、integrity、status）。
- **不改变 REJECTED 资产的历史原因**：`MAT-EXT-001`（外部贴图/HDRI）、`AUD-EXT-001`（外部音频）、`REF-EXT-001`（网络参考图）保持 REJECTED，不下载、不使用。
- **不把 PENDING 擅自改成 VERIFIED**：9 条 PENDING 在对应资产实际创建、校验并登记 SHA-256 之前保持 PENDING。
- 正式课程资产尚未创建的一律保持 PENDING；已创建但未通过验证的不得标 VERIFIED。
- 状态只允许 `VERIFIED` / `PENDING` / `REJECTED`；变更必须留 `validation_update`/审计轨迹（前序台账已采用该结构）。

---

## 2. 逐项处理（9 PENDING + 3 REJECTED）

### 2.1 保持 PENDING 的 9 条

| 资产 ID | 类别/用途 | 当前状态 | 正式创建前准入规则（未来必须满足） | 对应课程 |
|---|---|---|---|---|
| `ASM-COMP-007` | Stage36 契约/场景清单（核心，未创建） | PENDING | 仅在正式批准后创建；自编 `bridge-visualization-v1` 契约 + schema + 测试；含对象清单、单位/坐标契约、只读派生声明（`derived_from` Stage25 归档分支/SHA/源 SHA-256）、SHA-256、验证通过；不把归档复制为新原始资产 | L01 |
| `MAT-NEW-001` | 教学级 PBR 材质集（核心，未创建） | PENDING | 自编/程序化唯一命名材质（`MAT_S36_*`），记录 PBR 参数、SHA-256、Blender↔Three.js 数值对照；禁止外部贴图/HDRI（除非另立许可/署名/SHA 审批） | L03 |
| `LGT-NEW-001` | 桥梁灯光配置（核心，未创建） | PENDING | 自编配置，记录灯光类型/强度/色温/单位与任何 IES/HDRI 许可；Cycles 与 Three.js 分别验证 | L04/L07 |
| `CAM-NEW-001` | 相机 rig 与时间曲线（核心，未创建） | PENDING | 自编 rig/时间曲线，帧索引变换，Blender↔Three.js↔Remotion 换算证据 | L04 |
| `BLEND-NEW-001` | Stage36 `.blend`（核心，未创建） | PENDING | 仅正式批准后创建；记录与 Stage25 归档的只读关系、重开检查、对象统计、SHA-256、渲染验证；不得用 `test_scene.blend` 充当 Stage36 交付物 | L02/L03 |
| `REM-NEW-001` | 45–60 s 自编成片（核心，未创建） | PENDING | 仅正式批准后创建；依赖已许可；素材/字体/音频许可记录；SHA-256；`ffprobe`/完整解码/抽帧；人工视觉验收；`outputs/pipeline_validation.mp4`（12 s 测试样片）不得当课程成片 | L08–L10 |
| `VAL-S36-001` | `bridge-visualization-v1` 验证套件与输出（核心，未创建） | PENDING | 正式批准后创建；覆盖契约/负向/Blender/Cycles/Three/Remotion/跨引擎一致性/人工验收，含阈值与证据；验证任务的工具链证据不是 Stage36 桥梁测试结果 | L10 |
| `AUD-000` | 非资产盘点（记录 Stage24/25/35 归档音频存量为 0） | PENDING（非资产，不得转 VERIFIED 为资产） | 仅作历史盘点证据；任何真实音频须另立记录 | L09 |
| `AUD-NEW-001` | 可选音频（未创建） | PENDING（OPTIONAL） | 如 Stage36 需要音频：先定范围；项目原创/程序化合成或取得明确许可，登记来源/工具条款/作者/署名/SHA-256；禁止随意下载音乐；若不需要则明确声明无音频交付 | L09 |

### 2.2 保持 REJECTED 的 3 条（历史原因不变）

| 资产 ID | 状态 | 历史拒绝原因（保留） | 使用规则 |
|---|---|---|---|
| `MAT-EXT-001`（外部贴图/HDRI 候选） | **REJECTED** | 无来源/许可证记录 | 未下载、未使用；除非新记录具备来源 URL、明确许可、署名、SHA-256 并通过独立审核，否则永久禁用 |
| `AUD-EXT-001`（外部音频候选） | **REJECTED** | 无来源/许可证记录 | 未下载、未使用；除非具备可商用许可、来源、署名要求、SHA-256 并通过独立审核，否则永久禁用；AI 生成音频不自动无风险 |
| `REF-EXT-001`（网络搜索图片/外部参考图候选） | **REJECTED** | 无来源/许可证记录 | 未下载、未使用；除非新记录来源/许可/署名/SHA 通过审核，否则不得作为交付素材；参考用途亦须尊重版权 |

### 2.3 已解决为 VERIFIED 的 3 条（沿用条件，不得去掉 caveat）

| 资产 ID | 状态 | 条件/说明 |
|---|---|---|
| `REM-LIC-001` | VERIFIED（带条件） | 精确锁定版本在 Node 22.23.2 下安装/测试通过（Remotion 4.0.550、React/ReactDOM 18.3.1、Three.js 0.160.0、@react-three/fiber 8.18.0、TS 5.6.3）；官方许可文本/文档已存档；**逐包许可**：`remotion` / `@remotion/cli` / `@remotion/renderer` 为专有 **Remotion License**（非 OSI，`SEE LICENSE IN LICENSE.md`），`@remotion/three` 为 MIT（不改变 Remotion 运行时约束），React/ReactDOM、Three.js、@react-three/fiber 为 MIT，TypeScript 为 Apache-2.0；Free License 仅适用合格主体（个人 / ≤3 名员工营利组织 / 非营利 / 非商业评估），否则需 Company/Enterprise License；个人商业视频制作按 4.0.550 LICENSE 允许，但不得出售/出租/再许可 Remotion 本身；4.0 与 5.0 条款不可混用；无付费功能/账号；非法律意见 |
| `REM-REF-001` | VERIFIED（仅可选只读参考） | Stage35 归档 Remotion `package.json`（`UNLICENSED` 项目内部模板），只读参考，未复制、未再分发；Stage36 复用需重新决策+验证 |
| `REM-REF-002` | VERIFIED（仅可选只读参考） | Stage35 归档 `Lesson.tsx` / `index.tsx`（`UNLICENSED`），同上 |

---

## 3. Stage36 正式资产规划（未来新增/派生，全部先 PENDING）

> 新增资产在正式开发时按台账既有 ID 体系登记；下列为**规划条目**（尚未写入台账，不改变现有 57 条），每项创建后必须补 SHA-256、来源、许可与验证证据。

| 规划 ID（建议） | 资产 | 类别 | 来源/生成方式 | 许可 | 准入/验证要求 | 对应阶段 |
|---|---|---|---|---|---|---|
| `S36-A001` | `bridge-visualization-v1.json` + schema | 契约 | 自编脚本从 Stage25 dump 只读派生 | 项目内部教学资产（非 OSI/CC） | `derived_from` 记录 Stage25 归档分支/SHA/源 SHA-256；契约测试 ≥20 项；SHA-256 | P0 |
| `S36-A002` | `bridge_s36.blend`（含 P1–P4 快照） | 源工程 | Blender 4.5.10 后台脚本自编 | 项目内部教学资产 | 对象/层级/几何/包围盒检查；重开；SHA-256；只读派生声明 | P1–P5 |
| `S36-A003` | `bridge_s36.glb` | 传递资产 | 自编 Blender 导出 | 项目内部教学资产 | 往返/数值对照；确定性 SHA；来源记录 | P7 |
| `S36-A004` | 5 类程序化 PBR 材质 | 材质 | 自编 Python 节点/参数 | 项目内部教学资产 | 无外部贴图；跨引擎数值对照；SHA | P5 |
| `S36-A005` | 灯光配置 + 4 类机位 + 镜头表 | 灯光/相机 | 自编 | 项目内部教学资产 | 参数/换算/连续性检查；SHA | P6 |
| `S36-A006` | Three.js 查看器 + QA/回读/离线帧 | 实时资产 | 自编；Three.js r160 vendor 只读引用 Stage35 归档（MIT，SHA `76dea815…`） | 项目内部代码 + Three.js MIT | QA ≥30 项；回读 ≤1 mm；离线帧 ≥150；SHA | P7 |
| `S36-A007` | Cycles 静帧 ≥3 + 短序列 ≥36 帧（或降级披露） | 渲染产物 | 自编场景 + Cycles CPU 基线 | 项目内部教学资产 | 设备/采样/降噪/耗时日志；非空/非纯色；SHA；来源标注 | P7 |
| `S36-A008` | Remotion 工程 + 成片 `stage36_bridge_film.mp4` | 成片 | 自编；Remotion 4.0.550（条件见 `REM-LIC-001`） | 项目内部教学资产（Remotion 运行时受 Remotion License 约束） | 许可前置确认；ffprobe/完整解码/抽帧；人工验收；SHA | P8 |
| `S36-A009` | 字幕稿、图形包装、字体 | 课程/包装资产 | 自编；字体须开源许可（如 SIL OFL）并登记许可文件+SHA | 字体按其许可（OFL 等） | 字体许可文件+来源+SHA 入 `FONT_LEDGER`；禁止未授权字体 | L09 |
| `S36-A010` | 验证套件、报告、Manifest | 验证证据 | 自编脚本/输出 | 项目内部教学资产 | TV-01～TV-13 真实状态；SHA；manifest verify PASS | P8 |

**派生声明模板**（每条派生资产必须写）：
```
derived_from: {
  archive_branch: "archive/stage25-bridge-foundation-01",
  archive_sha: "0deb0e13a17fe498653f23408901c6418c5f27a3",
  source_path: "experiments/BridgeFoundation01/assets/stage25_model_dump.json",
  source_sha256_archive_blob: "46671bca…",
  modification: "只读抽取 CMP 子集并转换为 m/Z-up 契约；未修改源文件",
  new_original: false
}
```

---

## 4. 未来素材来源要求（按类别）

| 类别 | 允许来源 | 禁止 | 登记字段 |
|---|---|---|---|
| 桥梁参考图/教学资料 | 自绘示意图；Stage23–25 归档文档/模型截图（只读引用） | 网络搜索图片、未授权图库 | 来源路径/分支/SHA/用途/是否派生 |
| 桥梁模型/构件 | Stage25 只读派生子集；自编 Blender 脚本 | 下载商业/免费模型站模型（未核验许可）；把归档当新原始资产 | `derived_from` + SHA + 许可 |
| 贴图/HDRI | **默认无**；仅程序化节点 | 外部贴图/HDRI（`MAT-EXT-001` REJECTED） | 若未来需要：URL/许可/署名/SHA/独立审核 |
| 音频 | **默认无音频**；可选项目原创合成（脚本生成） | 下载音乐/音效/配音（`AUD-EXT-001` REJECTED） | 工具/条款/作者/来源/许可/署名/SHA |
| 字体 | 可核验开源许可字体（SIL OFL 等）或系统已授权字体 | 未授权商用字体、来源不明字体包 | 字体名/版本/许可文件/SHA/使用范围 |
| 软件依赖 | 已锁定版本（§TECHNICAL_ARCHITECTURE §1）；新增包须先报告并批准 | 未审批安装/升级（如 Remotion 5.x） | 包名/版本/registry/许可/lockfile SHA |
| AI 生成素材 | 默认不作为课程正式素材 | 用 AI 生图/生视频替代建模/渲染证据 | 如未来使用须单独许可与真实性评估 |

---

## 5. 许可证前置检查（正式生产前必须逐项确认）

### 5.1 Remotion 许可（强制前置门）

#### 5.1.1 已锁定版本 4.0.550 的包级许可证清单（以安装包元数据与 LICENSE 原文为依据）

| 包 | 版本 | package.json license | 许可归属 | 证据 |
|---|---|---|---|---|
| `remotion` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | **Remotion License**（专有，非 OSI） | `remotion_4.0.550_LICENSE.md`（SHA-256 `53e92b65…`） |
| `@remotion/cli` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | **Remotion License** | `remotion_cli_4.0.550_LICENSE.md` |
| `@remotion/renderer` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | **Remotion License** | `remotion_renderer_4.0.550_LICENSE.md` |
| `@remotion/three` | 4.0.550 | `MIT` | **MIT**（仅此集成包；peer 依赖 `remotion@4.0.550`，运行时仍受 Remotion License 约束，不得据此推断 Remotion 核心为 MIT） | `all_installed_license_metadata.json` |
| React / ReactDOM | 18.3.1 | `MIT` | **MIT** | `react_18.3.1_LICENSE.txt` / `react-dom_18.3.1_LICENSE.txt` |
| Three.js | 0.160.0 | `MIT` | **MIT** | `three_0.160.0_LICENSE.txt`；Stage35 vendor SHA `76dea815…` |
| @react-three/fiber | 8.18.0 | `MIT` | **MIT** | `all_installed_license_metadata.json` |
| TypeScript | 5.6.3 | `Apache-2.0` | **Apache-2.0**（开发工具） | `typescript_5.6.3_LICENSE.txt` |

> **禁止**把 `remotion` / `@remotion/cli` / `@remotion/renderer` 标记为 MIT 或 Apache-2.0；只有 `@remotion/three` 及 React/Three 生态包为 MIT，TypeScript 为 Apache-2.0。

#### 5.1.2 Remotion 4.0.550 Free License 资格范围与个人商业使用（LICENSE 原文要点）

| 项 | 4.0.550 LICENSE 原文要点 | 对 Stage36 的含义 |
|---|---|---|
| Free License 资格 | 个人；≤3 名员工的营利组织；非营利/非营利组织；正在评估且尚未商业使用的评估者 | 由实际使用主体确认（C3）；Stage36 不假设自动合格 |
| 个人商业视频制作 | 允许：原文 "Individuals and small companies are allowed to use Remotion to create videos for free (even commercial)"，并授予合格者 "use the software non-commercially or commercially for the purpose of creating videos and images" | 个人使用者在 Free License 下可制作商业视频（含本课程成片），无需付费 |
| 禁止行为 | 不得复制/修改 Remotion 代码用于出售、出租、许可、再许可自有衍生产品；不得提供"用户上传 Remotion 代码渲染"服务 | Stage36 不得转售/再许可 Remotion 或提供此类服务 |
| 不合格主体 | 不属于 Free License 范围须购买 Company License（或 Enterprise License） | 不满足时先购许可再生产/商业使用 |
| 4.0 与 5.0 不可混用 | 4.0.550 适用 4.0 条款；5.0 条款（生效于 Remotion 5.0）改变人数统计（承包商/创始人计入）与 Automators 遥测要求；官方说明可停留在 4.0 | 锁定 4.0.550，不升级 5.x；任何升级须重新审计许可 |
| 付费功能/账号 | 当前链路仅用本地 CLI（render/still/versions），未使用 Lambda/Cloud Run/Player/Studio 账号服务 | 如未来使用付费功能须另行购买许可 |
| 性质 | 工程记录，非法律意见 | 最终由使用主体确认 |

#### 5.1.3 正式生产前置检查表

| 检查项 | 要求 | 证据 |
|---|---|---|
| 使用主体资格（C3） | 确认是否属于 Free License 适用主体：个人 / ≤3 名员工营利组织 / 非营利 / 非商业评估；否则在生产/商业使用前购买 Company 或 Enterprise License | 主体确认记录（负责人/日期）+ 官方许可快照 `evidence/licenses/remotion_official_license_snapshot.md` |
| 版本锁定 | 保持 Remotion 4.0.550；不升级 5.x（5.x 改变人数统计/遥测条款；4.0 与 5.0 条款不可混用） | lockfile SHA `8878fc25…`；`remotion versions` 输出 |
| 包级许可核对 | 按 §5.1.1 逐包核对，核心三包不得标 MIT/Apache | `all_installed_license_metadata.json` + 各 LICENSE 文件 |
| 功能范围 | 不使用付费功能/云服务/账号门槛组件 | 渲染命令/日志（本地 CLI） |
| 不转售/不再分发 | 不把 Remotion 代码或衍生产品出售/出租/再许可；不提供"用户上传代码渲染"服务 | 使用范围声明 |
| 许可文本存档 | 保留 Remotion LICENSE.md 与官方条款快照 | `evidence/licenses/` |
| 升级触发 | 若升级/使用新功能/云服务，重新审计 | 变更记录 |
| 台账状态 | `REM-LIC-001` 保持带条件 VERIFIED，不改写为无条件许可 | 台账记录 |

> 说明：本节为工程合规记录，不构成法律意见；最终由使用主体确认。

### 5.2 非 Remotion 核心依赖许可（已核验，沿用）

| 包 | 版本 | 许可 | 证据 |
|---|---|---|---|
| @remotion/three | 4.0.550 | MIT（package.json；不改变 Remotion 核心许可，运行时仍受 Remotion License 约束） | `all_installed_license_metadata.json` |
| React / ReactDOM | 18.3.1 | MIT | `evidence/licenses/react_18.3.1_LICENSE.txt` 等 |
| Three.js | 0.160.0 | MIT | `three_0.160.0_LICENSE.txt`；Stage35 vendor SHA `76dea815…` |
| @react-three/fiber | 8.18.0 | MIT（package.json） | 同上 |
| TypeScript | 5.6.3 | Apache-2.0 | `typescript_5.6.3_LICENSE.txt` |
| @types/react / react-dom / three | 18.3.12 / 18.3.1 / 0.160.0 | MIT | 同上（仅开发类型） |

> `remotion` / `@remotion/cli` / `@remotion/renderer` 的许可见 §5.1.1（Remotion License，非 MIT/Apache）。

### 5.3 项目自有内容许可

- 仓库根未发现 `LICENSE` 文件；项目自有内容按**内部教学资产**记录（非 OSI/CC 许可），不声称 MIT/CC0。
- Stage36 新产物沿用该口径；若未来公开发布需另行决定许可。

---

## 6. 台账维护流程（正式开发时）

1. **开始前**：核对台账文件 SHA（`ASSET_SOURCE_LEDGER.json`）；确认 45/9/3 未被改动；记录只读引用资产 SHA。
2. **创建资产时**：新记录初始 `PENDING` → 校验通过后写 `VERIFIED`（附 SHA-256/证据/`validation_update`）；验证专用资产单列，不计入课程资产。
3. **每次波次结束**：重新统计 57 条 + 新增条目的状态分布；任何 PENDING→VERIFIED 必须附验证证据；REJECTED 记录保持不变。
4. **结束前**：生成 `EVIDENCE_MANIFEST.json`；确认无未授权外部资产；确认音频/字体/许可记录齐全。
5. **禁止**：删除历史记录、改 REJECTED 原因、把 PENDING 写成 VERIFIED、把验证资产混入课程资产、未经核验下载商业模型/HDRI/音乐/字体。

---

## 7. 结论

- 资产台账以 `Stage36PipelineValidation` 版本为准：**57 条 = 45 VERIFIED / 9 PENDING / 3 REJECTED**，另 5 条验证专用资产；本计划不改任何历史状态与原因。
- 7 项 Stage36 正式资产 + `AUD-000` + `AUD-NEW-001` 保持 PENDING，全部有明确准入规则；新增派生资产全部先 PENDING，逐项登记 SHA-256 与 `derived_from`。
- Remotion 许可条件已写入正式生产前置检查（§5.1）；逐包许可见 §5.1.1（核心三包为 Remotion License，`@remotion/three` 为 MIT）；外部贴图/HDRI/音频/图片/字体默认禁用或需严格准入；音频默认无音频。
- 本文件是规划文档，未创建/未下载/未修改任何资产或台账；许可核对为工程记录，非法律意见。
