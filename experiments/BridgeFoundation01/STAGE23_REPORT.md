# Stage 23 阶段报告 · BRIDGE-FOUNDATION-01（BRDG-01～04）

## 1. 任务与基线信息

- 仓库：`xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`learning/bridge-foundation-01`（由 `learning/architecture-foundation-07` 基线 `caec301e747959042ecdb8e9ccc5442291e95637` 创建）
- 上游基线/上游分支：`caec301e747959042ecdb8e9ccc5442291e95637` / `learning/architecture-foundation-07`
- 阶段编号：**Stage 23**
- 课程范围：**BRDG-01 桥梁类型与基本组成、BRDG-02 桥梁总体布置与孔径、BRDG-03 梁桥、BRDG-04 拱桥**
- 当前状态：**开发完成 / 待独立审核**（未提前标记正式通过或归档）
- 当前真实性等级：**STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED；未达到且不得声称 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）
- 保护基线：`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；ARCH-01～19 历史实验目录、机械历史成果、跨领域统一验收标准未修改；3 个既有未跟踪 `.miora` 用户文件未纳入提交。

## 2. 跨领域技术复用清单

开工前已阅读 `00_Overview/CROSS_DOMAIN_3D_FOUNDATION.md`、`DOMAIN_FOUNDATION_ACCEPTANCE_STANDARD.md`、`AGENT_USAGE.md`、`MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`，并按以下边界复用：

### 2.1 直接复用（未复制通用底座）

| 能力 | 来源 | 复用方式 |
|------|------|----------|
| 单位/容差/哈希/stabilize 序列化 | `experiments/ArchitectureFoundation01/src/core/units.js` | 直接 `require`（`mm`、`TOL_MM=0.5`、FNV-1a、`stableStringify`） |
| 跨领域坐标与基面约定 | `CROSS_DOMAIN_3D_FOUNDATION.md` | X 纵向、Y 横向、Z 向上、桥面 0 mm 基准、数据 mm / 场景 m |
| 场景对象与关系字段范式 | ARCH 01/07 模型与检查 | 沿用 `components/relations/openings/zones/hash` 结构与 `support/connect` 关系字段 |
| Three.js 交互场景骨架 | ARCH-19/ARCH-01 scenes | 复用 THREE 场景搭建、相机与交互结构，按桥梁模型适配 |
| Blender 检查范式 | ARCH-19 `blender_build_check.py` | 复用工厂启动、对象创建/复核、保存 .blend 与 JSON 报告模式 |
| Remotion 确定性时间轴 | ARCH-19 Remotion | 复用 12 s/360 帧/30 fps/1280×720 时间轴与逐帧对象证据方法 |
| 浏览器 QA 与截图 | ARCH-19 `capture_scene.mjs` / CDP | 复用本地 Chrome headless 截图与零页面错误检查模式 |
| 自动测试/日志/JSON 报告 | ARCH-19 tests | 复用 Node .mjs 断言、追加日志与机器可读 `validation/*.json` 组织方式 |
| 依赖环境 | `experiments/ArchitectureFoundation05/node_modules` | 通过不入库 Junction 复用 React/Remotion/Three.js 等，不重复安装/复制 |

### 2.2 需要桥梁专用适配

- 总体布置生成器 `src/core/layout.js`：跨径/支座站点/桥墩站点、横断面分带、桥面/梁底/河床标高、引道衔接；按桥宽比例推导分带并强制闭合。
- 拱轴线生成器 `src/core/arch_axis.js`：circle/parabola/倒置 catenary 三种方程、矢高/矢跨比、离散样本与轴线长度；`ARCH01` 逐点回代误差 ≤ 1 mm。
- 桥型判别器 `src/core/classifier.js`：六类桥型特征组合与负向返回码（`invalid_*` / `ambiguous_multiple_systems`），以及 25 类构件四分法。
- 五场景模型 `src/core/model.js`：T 梁（腹板+翼缘）、连续箱梁（单底板跨中墩）、空心板（6 单元 + 5 湿接缝 + 6 void）、实腹式拱（旋转拱段 + 填充）、空腹式拱（旋转拱段 + 立柱 + 横向联系 + 腹拱）。
- 检查 `src/validation/checks.js`：桥型组成、布局、梁桥、连续梁、空心板、拱轴/拱脚/拱上、负向破坏检测，三分类返回。

### 2.3 当前不存在的能力（未伪造，已登记 GAP）

- 桥梁承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全计算 → GAP-157。
- 规范或实测标定参数 → GAP-158（全部参数标记 `teaching_assumption: true`）。
- 基础/桩基/河床/冲刷/水文精细模型 → GAP-159。
- 光滑拱壳/实体网格与推力效应 → GAP-160。
- 斜拉桥、悬索桥、刚构桥、组合体系的独立参数化模型 → GAP-161（仅完成分类表与 6 张教学示意 SVG）。
- 完整桥面系/支座/伸缩缝/排水/施工阶段 → GAP-162。
- 跨域 Stage 编号统一命名空间与 TERR 阶段重排 → GAP-163。
- 跨 GPU 像素一致性、BIM/IFC、工程规范审查 → GAP-164。

### 2.4 真实性/验证限制

- 所有场景只达到几何与结构关系验证（`STRUCTURE_VALIDATED`）；`NOT_APPLICABLE` 单列不计 PASS；负向测试必须真实触发预期 FAIL。
- 浏览器截图只证明页面正常运行与画面可见；动画固定相机、逐帧对象几何变化证明构件真实状态变化，不证明受力/施工可行性。
- 空心板 void 为 AABB 孔洞记录而非布尔挖洞网格；拱段为离散旋转盒体近似而非光滑壳体。

## 3. 跨领域路线编号冲突修正

已将 `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` 的桥梁阶段拆分由冲突的 `Stage 20～22` 修正为：

- **Stage 23：BRDG-01～04**（本轮）
- **Stage 24：BRDG-05～08**
- **Stage 25：BRDG-09～14**

并在 `INDEX.md`、`CHANGELOG.md`、`GAPS.md` 中同步登记；保留桥梁 14 模块全部内容与顺序，不删减、不压缩；同时保留地形 TERR 原 `Stage 23～25` 内容不删改，仅登记编号复用冲突 `GAP-163`（地形启动前需重排，本轮不修改其他领域规划顺序）。路线图明确：BRDG 基础体系共 14 个模块、全部必修；桥梁基础完成后才进入地形、城市、人物车辆等其他领域后续基础学习；所有领域基础完成后再统一开展工程与物理进阶。

## 4. 四门课程完成情况

| 课程 | 核心内容 | 文档/知识产出 | 代码/验证产出 | 状态 |
|------|----------|----------------|----------------|------|
| BRDG-01 桥梁类型与基本组成 | 六类桥型识别特征与判别逻辑；上部/下部/支座/附属四分法；通用构件字典与命名规范；基本尺度 | `lessons/BRDG-01.md`、`knowledge/01`、`02`、`03`、`lessons/GLOSSARY.md`、6 张 `type_*.svg` | `config.bridgeTypes`、`classifier.js`、Node 正样本 6 + 负向/歧义 9 | 完成 |
| BRDG-02 总体布置与孔径 | 桥位/桥长/桥宽/跨径/孔径；多跨连续布置；横断面分带；纵坡/横坡/竖曲线字段；引道衔接；跨河/谷/道路定性差异；平面/立面/横断面↔三维 | `lessons/BRDG-02.md`、`knowledge/04`、`GLOSSARY.md` | `layout.js` 总体布置生成器；多跨 `[10000,12000,8000]` 样本；15 张模型 SVG 与 3 视图对应；参数变体 64/64 | 完成 |
| BRDG-03 梁桥 | 简支/连续梁；T 梁/箱梁/空心板三种独立截面族；主梁支承关系表；湿接缝/横隔板；中支点与跨中定性差异 | `lessons/BRDG-03.md`、`knowledge/05`、`GLOSSARY.md` | S/C/H 三独立模型（33/35/40 构件；30/35/52 关系；H 含 6 void）；`BEAM01~05`、`S01~04`、`C01~05`、`H01~04`；负向 NEG-01~12、19~21 | 完成 |
| BRDG-04 拱桥 | 主拱圈；圆弧/抛物线/悬链线拱轴；矢高/矢跨比/拱脚/拱顶；实腹式/空腹式；拱上立柱/横向联系/腹拱；推力定性；几何与结构关系错误清单 | `lessons/BRDG-04.md`、`knowledge/06`、`GLOSSARY.md` | `arch_axis.js`；A/P 两独立模型（57/97 构件；64/116 关系；旋转拱段 32/40）；`ARCH01~07`、`AS01~03`、`P01~04`；18 组拱轴×矢跨比变体；负向 NEG-13~18、22 | 完成 |

## 5. 模型、场景与构件数量

| 场景 | 类型 | standard 构件 | 关系 | 洞口 | standard hash | wide hash |
|------|------|---------------|------|------|---------------|-----------|
| S | 简支 T 梁桥 | 33 | 30 | 0 | `e89a586d` | `a4705e52` |
| C | 连续箱梁桥 | 35 | 35 | 0 | `48530166` | `2e804027` |
| H | 空心板梁桥 | 40 | 52 | 6 | `306aaa89` | `4abcccbf` |
| A | 实腹式拱桥 | 57 | 64 | 0 | `b69145e7` | `2a91f500` |
| P | 空腹式拱桥 | 97 | 116 | 0 | `cefc40a3` | `405b7092` |

- 5 个独立参数化场景、2 个参数变体（standard/wide），共 10 组模型检查实例；Blender 5 场景共 **262 对象**（33/35/40/57/97）。
- 旋转拱段：A 32 段（2 片 × 16）、P 40 段（2 片 × 20）；P 另含 16 根拱上立柱、8 道横向联系、16 段腹拱；A 含 8 块实腹填充；H 含 6 块空心板、5 道湿接缝、6 个 void 记录。
- 构件类型 25 类（`COMPONENT_PARTS`），ID 全大写连字符；关系字段统一 `{id,type,from,to,contact,tolerance_mm}`。
- SVG 21 张；浏览器截图 6 张；关键帧 13 张；视频采样帧 18 张。

## 6. 测试总数与分类结果

### 6.1 模型/结构关系检查

- 总项：**480**（5 场景 × 2 变体 × 48 项/场景）
- **PASS：266**（适用且通过）
- **FAIL：0**
- **NOT_APPLICABLE：214**（单列，不计入 PASS）
- 分场景（standard / wide 相同结构）：S 25 PASS + 23 NA；C 26 PASS + 22 NA；H 25 PASS + 23 NA；A 28 PASS + 20 NA；P 29 PASS + 19 NA。

### 6.2 专项测试

| 类别 | 结果 | 关键覆盖 |
|------|------|----------|
| Node 功能测试 | **39/39 PASS** | 桥型 6 正样本 + 9 负向/歧义、四分法/25 类字典、桥长/横断面、拱轴三方程、模型计数/确定性、S vs C 结构差异、C 单底板跨中墩、实腹/空腹互斥、命名、Blender payload 等 |
| 负向测试 | **22/22 PASS** | 缺支座、梁错位、支座悬空、桥面断开、缺中墩、底板断开、腹板脱离、墩偏位、void 越界、缺湿接缝、非结构支承、截面族错误、拱脚脱离、拱轴样本错误、填充穿模、缺横向联系、立柱失联、腹拱脱脚、桥面板支承断开、ID 重复、属性矛盾、拱段方向退化；均真实触发预期检查 FAIL |
| 哈希测试 | **21/21 PASS** | 同参数确定性、wide/standard 差异、参数敏感性、覆盖字段（构件/关系/洞口/zones）等 |
| 参数变体测试 | **64/64 PASS** | standard/wide 检查与哈希、A/P × 3 拱轴 × 3 矢跨比、额外跨径配置等 |
| SVG 参数对应 | **78/78 PASS** | 21 张 SVG 的 `data-scene/data-mode/data-hash`、参数页脚、传力路径文字与模型 dump 参数一致 |
| Blender 几何检查 | **5/5 场景 PASS，262 对象** | 对象数量、拓扑/非流形、旋转拱段应用变换后的世界 bbox 与模型 bbox 一致（容差 ≤ 2 mm） |
| 浏览器 QA | **28/28 PASS** | 5 场景 × standard/wide 切换、进度推进、可见计数/哈希与模型一致、compare 视图、零页面错误；截图 6 张 |
| 视频检查 | **10/10 PASS** | 12 s / 360 帧 / 30 fps / 1280×720 / H.264；freezedetect 无冻结；关键帧/采样帧互异；固定相机 S/C/P 各 119/119 帧对对象几何变化、`unchangedPairs=0`、`camera_motion_used=false` |
| 文档一致性检查 | **24/24 PASS**（`validation/document_consistency_report.json`、`logs/document_consistency.log`） | 真实读取 README/STAGE23_REPORT/INDEX/ROADMAP/CHANGELOG/GAPS/config 等文件校验当前状态、分支/基线、四课、14 模块精确 Stage 映射、Stage 23/24/25、GAP-123～164 全部 OPEN、真实性等级与验证汇总一致性等 |
| 渲染清单 | **11/11 PASS，78 个文件绑定**（`validation/render_manifest.json`、`logs/render_manifest.log`） | 绑定模型 dump、Blender 库、视频、关键帧 13、采样帧 18、截图 6、SVG 21、验证报告、核心配置与文档的字节数与 SHA256，并与视频/截图/浏览器报告交叉校验 |

> 说明：`NOT_APPLICABLE` 单列不计 PASS；日志为追加写入，可能保留早期重试记录，最终以 `validation/*.json` 最新结果为准；未手工改写任何技术 JSON 或伪造执行结果。

## 7. 动画参数与真实运动证据

- 文件：`renders/BRIDGE01_bridge_foundation_lesson.mp4`
- 参数：1280×720、30 fps、360 帧、12.0 s、H.264；文件大小 1,407,560 B；SHA256 `8697365cf83de9ad76dc388d1170d39634dad007feb942ce5cfb6f27be67bc26`。
- 章节：S 简支 T 梁（帧 0–119）、C 连续箱梁（帧 120–239）、P 空腹式拱桥（帧 240–359）。
- 真实状态变化：`simulation.js` 按构件推进可见性与尺寸/位置/旋转（拱段按进度生长旋转）；固定相机 `camera_motion_used=false`；逐帧对象证据 `validation/video_frame_object_evidence.json` 记录每帧可见构件数、进度和、几何 hash，S/C/P 各 119/119 帧对几何变化、0 未变帧；freezedetect 无 ≥0.5 s 冻结。
- 如实标注：H 空心板与 A 实腹式拱未纳入本短片章节（仅交互场景/图纸/截图展示），不在动画中声称其运动验证；各章节中未单独运动的静态构件不冒充运动证据。

## 8. 已验证内容、未验证内容与新增 GAP

### 8.1 已验证（STRUCTURE_VALIDATED）

- 五场景构件组成、几何尺寸/位置、桥面分带与桥长/跨径/桥宽参数关系、标高层次与引道衔接。
- 桥型判别 6 类正样本与 9 个负向/歧义输入；25 类构件四分法与命名规范。
- 梁桥：简支/连续结构差异、C 单底板跨中墩与中墩支座、T/箱/空心板独立截面族、H 湿接缝与 void 边界。
- 拱桥：三拱轴线方程回代、矢高/矢跨比、拱脚 springing、分段旋转拱段方向与连接、实腹填充/空腹立柱/横向联系/腹拱的支承关系、拱上构件不穿入桥面板。
- 参数变体、确定性哈希、SVG 参数对应、Blender 几何复核、浏览器互操作与固定相机对象真实动画。
- 文档/状态一致性（真实文件读取检查）。

### 8.2 未验证与工程边界（GAP-157～164，全部 OPEN）

| GAP | 内容 | 状态 |
|-----|------|------|
| GAP-157 | 未做承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全验算 | OPEN |
| GAP-158 | 全部参数为教学假设，未按规范/实测标定 | OPEN |
| GAP-159 | 基础/桩基/河床/冲刷/水文仅占位示意 | OPEN |
| GAP-160 | 拱桥为离散旋转盒体分段近似，未验证光滑拱壳/推力/稳定 | OPEN |
| GAP-161 | 斜拉/悬索/刚构/组合仅分类表+示意 SVG，未建独立参数化模型 | OPEN |
| GAP-162 | 桥面系/支座/伸缩缝/排水/护栏/施工阶段为简化块体 | OPEN |
| GAP-163 | Stage 编号跨域复用/冲突登记（TERR 原 Stage 23～25 待启动前重排） | OPEN |
| GAP-164 | 未做跨 GPU 像素一致性、BIM/IFC、工程规范审查 | OPEN |

历史 GAP-123～156 保持原状态未修改；GAP-114 保持 OPEN。

## 9. 提交记录与文件变更清单

### 9.1 提交记录

| 分组 | 内容 | 提交 SHA |
|------|------|----------|
| `feat(bridge)` | 配置、核心模型/布局/拱轴/判别/模拟/检查、Three.js 场景、Remotion 时间轴、`.gitignore`、`package.json` | `694034ba03b03576b9f0c2ce2f7055a383832d35` |
| `test(bridge)` | tests、validation、logs、assets、drawings、renders（101 files） | `111f722676df0db601acc288c88961be5ba80fd7` |
| `docs(bridge)` | lessons、knowledge、README/CONVENTIONS/STAGE23_REPORT/tests/README、`00_Overview` 同步 | 本提交（文档同步提交）；SHA 为 amend 后分支最终 HEAD，以 `git rev-parse HEAD` 为准（最终交付报告列明） |

> 分支基线 `caec301e747959042ecdb8e9ccc5442291e95637`；本轮未重做 ARCH 历史提交，未修改 `main`；推送远程 `learning/bridge-foundation-01` 后等待独立审核。

### 9.2 文件变更范围

| 目录/文件 | 变更 |
|-----------|------|
| `experiments/BridgeFoundation01/config/bridge_params.js` | 新增唯一参数源、14 模块阶段映射、六类桥型分类表、教学假设声明 |
| `experiments/BridgeFoundation01/src/core/{layout,arch_axis,classifier,model,simulation}.js` | 新增总体布置、拱轴线、判别器、五场景模型、装配模拟 |
| `experiments/BridgeFoundation01/src/validation/checks.js` | 新增三分类模型/场景检查 |
| `experiments/BridgeFoundation01/src/scenes/{index.html,scene.js,compare.html}` | 新增 Three.js 交互查看与对照页 |
| `experiments/BridgeFoundation01/src/remotion/index.tsx` | 新增 12 s 确定性教学动画 |
| `experiments/BridgeFoundation01/tests/*` | 新增 15 个测试/验证/导出/清单/文档检查脚本与 `tests/README.md` |
| `experiments/BridgeFoundation01/validation/*.json` | 新增真实执行结果 JSON（含文档一致性与渲染清单） |
| `experiments/BridgeFoundation01/logs/*.log` | 新增真实执行日志 |
| `experiments/BridgeFoundation01/assets/` | 新增 `model_dump.json`、`BRIDGE01_bridge_library.blend` |
| `experiments/BridgeFoundation01/drawings/*.svg` | 新增 21 张 SVG |
| `experiments/BridgeFoundation01/renders/` | 新增 MP4、关键帧 13 张、视图截图 6 张、采样帧 18 张 |
| `experiments/BridgeFoundation01/lessons/`、`knowledge/` | 新增四课、术语表、8 份知识文档 |
| `experiments/BridgeFoundation01/{README,CONVENTIONS,STAGE23_REPORT}.md` | 新增 |
| `00_Overview/{MULTI_DOMAIN_3D_LEARNING_ROADMAP,INDEX,CHANGELOG,GAPS}.md` | 同步桥梁阶段编号、Stage 23 状态、进度看板、证据索引、GAP-157～164 |
| `.gitignore`、`package.json` | BridgeFoundation01 日志放行/临时目录忽略/共享 node_modules 忽略；Remotion 脚本 |

### 9.3 保护检查结果

- `main` 与 `origin/main`：保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`，未修改。
- ARCH-01～19 历史实验目录、机械历史成果、跨领域统一验收标准：零修改。
- 本轮不涉及 ARCH-19 模型/参数/场景/资产/视频/测试源码/验证结果；其归档状态保持 `caec301` 基线状态。
- 用户 3 个未跟踪 `.miora` 文件未纳入提交。
- 当前状态：开发完成 / 待独立审核；不启动 ARCH-20、桥梁 Stage 24/25、地形、城市、人物车辆等后续课程。

## 10. 结论

Stage 23（BRDG-01～04）已完成四门课程、八份知识文档、术语表、统一参数、五独立桥型场景（含 standard/wide 共 10 组检查实例）、桥型判别与负向样本、21 张 SVG、Blender 262 对象、Three.js 场景与浏览器 QA、12 s 固定相机真实构件变化动画以及全套测试/日志/JSON 证据；跨领域路线桥梁阶段编号已修正为 Stage 23/24/25 并同步总览文档。当前状态为 **开发完成 / 待独立审核**，真实性等级 **STRUCTURE_VALIDATED**，GAP-157～164 全部 OPEN，历史 GAP 未改动。等待独立审核，不自行标记正式通过/归档。
---

## 11. BRDG-STAGE23-REVIEW-FIX-01 审核修正记录

> 任务性质：根据 Stage 23 独立审核意见完成三项针对性修正，不是重新开发 Stage 23；所有修正均在既有分支与目录内完成。基线提交 `566c1c3df1ffda15901d4f0f14a01fce405d361b`；分支 `learning/bridge-foundation-01`；阶段状态保持 **开发完成 / 待独立审核**，未归档，不自行标记正式通过。

### 11.1 修正前后问题说明

| 项 | 修正前 | 修正后 |
|----|--------|--------|
| 桥型判别器 · 刚构桥 | 只要 `has_rigid_pier_joint=true` 且“主梁或桥墩”任一存在即判为刚构；仅有刚性连接标志也会误判 | 必须同时满足 `has_girder === true`、`has_pier === true`、`has_rigid_pier_joint === true`；缺一返回 `invalid_rigid_frame_incomplete`（主梁+桥墩无刚接且缺支座返回 `invalid_beam_incomplete`），不再判为刚构 |
| 桥型判别器 · 组合体系 | 只要 `combined_systems.length >= 2` 即判为组合体系，不检查名称、重复成员与结构特征 | 必须是两个及以上不同且已知的主体系（`arch`/`beam`/`rigid_frame`/`cable_stayed`/`suspension`）；未知体系返回 `invalid_composite_unknown_system`，重复成员返回 `invalid_composite_duplicate_system`，缺少对应基本结构特征返回 `invalid_composite_incomplete`；覆盖拱梁、斜拉梁、刚构梁组合与未知/重复/缺构件/单体系负向 |
| 引道纵坡 · 能力边界 | `layout.js` 仅保存 `approach_grade_pct` 字段；左右引道顶标高都固定为桥面 0，没有真实坡面几何，校验仅检查同高程与总坡度上限 | 明确采用“坡度% =（远端顶标高 − 连接端顶标高）/ 水平长度 × 100；+ 为远离桥台方向升高，− 为降低，0 为平坡”的约定；支持 `approach_grade_pct` 统一坡度和 `approach_grade_left_pct` / `approach_grade_right_pct` 左右独立坡度；按长度计算远端标高，生成引道连接端/远端标高、顶面端点与坡长几何；非零坡度模型生成 `ramp_slab` 旋转坡面板；`validateLayout()` 复算实际高程差、水平长度、计算坡度、端点标高、连接连续性与 4% 教学上限 |
| 文档引用 | `lessons/BRDG-01.md` 引用了 `knowledge/` 目录下一个不存在的旧文件名；无自动文档路径检查 | 修正为真实存在的 `knowledge/08_parameters_sources_and_assumptions.md`；同时修正 README 中组合桥型示意文件路径写法为 `drawings/type_*.svg`；新增 `tests/check_document_paths.mjs` 扫描 Stage 23 全部 Markdown 链接与代码路径，检查相对路径存在、缺失/已删除文件、目录误写，排除外部 URL，并带 7 项检查器自检 |

### 11.2 修改文件列表

- 核心模型/生成/检查：`src/core/classifier.js`、`src/core/layout.js`、`src/core/model.js`（新增 `rampBox` 与非零坡度引道几何；零坡度调用保持原样）、`src/core/simulation.js`（`ramp_slab` 按坡向生长）、`src/validation/checks.js`（`OV03` 支持 `ramp_slab`；`LAYOUT04` 校验连接端连续、坡面几何/坡长/旋转方向/端点属性）。
- 测试：`tests/node_tests.mjs`、`tests/negative_tests.mjs`、`tests/hash_tests.mjs`、`tests/variant_tests.mjs`、`tests/check_document_paths.mjs`（新增）、`tests/check_document_consistency.mjs`。
- 文档与总览：`lessons/BRDG-01.md`、`README.md`、`tests/README.md`、`STAGE23_REPORT.md`；`00_Overview/{CHANGELOG,INDEX,GAPS}.md`。
- 验证证据：`validation/{model_structure_checks,node_test_results,negative_test_results,hash_test_results,variant_test_results,document_path_report,document_consistency_report,render_manifest}.json`、`logs/{node_tests,negative_tests,hash_tests,variant_tests,model_checks,document_path_check,document_consistency,render_manifest}.log`。
- 未修改：`main`、ARCH-01～19 历史成果、机械历史实验成果、`config/bridge_params.js`、五场景标准模型几何导出、`assets/model_dump.json`、`assets/BRIDGE01_bridge_library.blend`、21 张 SVG、12 秒 MP4、13 张关键帧、18 张采样帧、6 张浏览器视图。

### 11.3 新增测试与真实执行结果

- Node 功能测试 **66/66 PASS**：原 39 项 + 刚构桥 5 类负向 + 组合体系 3 类正样本与 6 类负向 + 引道纵坡几何/方向/端点/连续/超限/模型坡面等测试；执行日志 `logs/node_tests.log`。
- 模型结构检查：5 场景 × 2 变体，480 总项 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列），与修正前一致；日志 `logs/model_checks.log`。
- 负向测试 **27/27 PASS**：原 22 项 + NEG-23 远端标高错误、NEG-24 连接端不连续、NEG-25 坡面几何退化为平坡、NEG-26 坡向反转、NEG-27 纵坡配置超限；均真实触发预期检查 `FAIL`；日志 `logs/negative_tests.log`。
- 参数变体测试 **73/73 PASS**：原 64 项 + 0% 平坡保持、+2%/-2%/4% 边界、左右独立 +2%/-2%、超 4% 拒绝、非零坡度模型检查通过；日志 `logs/variant_tests.log`。
- 哈希测试 **39/39 PASS**：含修正前五场景 standard/wide 哈希冻结断言、显式 0% 坡度等于 standard、非零坡度哈希确定且与平坡不同；日志 `logs/hash_tests.log`。
- SVG 参数对应 78/78（未改动图纸，沿用既有真实结果）。
- 文档路径检查：扫描 Stage 23 全部 17 份 Markdown，检查 Markdown 链接与反引号本地路径引用，审核修正当时共检查 **325 项**，**PASS 325 / FAIL 0**，检查器自检 **7/7 PASS**；归档文档新增引用后重跑为当前 **538/538 PASS（17 份 Markdown，FAIL 0）**，自检 **7/7**（以 `validation/document_path_report.json` 与 `logs/document_path_check.log` 为准，见 §12.1）。
- 文档一致性检查：**26/26 PASS**，日志 `logs/document_consistency.log`。
- 渲染清单：11/11 PASS，日志 `logs/render_manifest.log`（重新绑定更新后的验证报告与文档，资产文件本身未重渲）。

### 11.4 五场景模型哈希对照（零坡度保持不变）

| 场景 | 修正前 standard hash / hash_full | 修正后 standard hash / hash_full | wide hash（修正前后一致） | 构件/关系/洞口 |
|------|----------------------------------|----------------------------------|---------------------------|----------------|
| S 简支 T 梁桥 | `e89a586d` / `6f6b9dba` | `e89a586d` / `6f6b9dba` | `a4705e52` / `1adc7f29` | 33 / 30 / 0 |
| C 连续箱梁桥 | `48530166` / `bf6b8d45` | `48530166` / `bf6b8d45` | `2e804027` / `f3182ac0` | 35 / 35 / 0 |
| H 空心板梁桥 | `306aaa89` / `acaf329e` | `306aaa89` / `acaf329e` | `4abcccbf` / `2b9edf2e` | 40 / 52 / 6 |
| A 实腹式拱桥 | `b69145e7` / `1fee0a42` | `b69145e7` / `1fee0a42` | `2a91f500` / `d27e2a01` | 57 / 64 / 0 |
| P 空腹式拱桥 | `cefc40a3` / `3b3a057a` | `cefc40a3` / `3b3a057a` | `405b7092` / `954f1a13` | 97 / 116 / 0 |

- 零坡度路径不向 `layout` / 引道对象追加新字段，`addApproachRoad` 零坡度仍走原 `box` 分支，因此五场景 standard/wide 哈希与构件数量完全不变；显式 `approach_grade_pct: 0` 与默认 standard 哈希一致。
- 非零坡度属于新增变体：例如 S +2% 生成两个 `ramp_slab` 坡面引道，校验全部通过，哈希与平坡不同；不会改写原有五场景 standard/wide 资产。

### 11.5 资产保护与未验证边界

- 原有资产保留：五场景模型、Blender 262 对象、21 张 SVG、12 秒 MP4、13 张关键帧、18 张采样帧、6 张浏览器视图均未重建/删除；由于标准场景模型输出未变化，不需要重渲/重建；`validation/render_manifest.json` 仅重新绑定更新后的报告与文档哈希。
- 已验证：桥型判别对刚构与组合体系的必要条件/负向输入；引道 0%/±2%/±4% 与左右独立坡度的几何表达、连接端连续、端点标高与坡度一致性、超限拒绝与真实模型 `ramp_slab` 几何；Stage 23 文档本地路径引用与检查器自检。
- 未验证/新增 GAP：**GAP-165（OPEN）**——引道纵坡仅完成几何坡度表达，未做道路纵断面工程设计、竖曲线半径计算、排水设计或道路规范验算；GAP-157～164 全部保持 OPEN，历史 GAP-123～156 与 GAP-114 保持 OPEN；真实性等级保持 **STRUCTURE_VALIDATED**，不宣称任何工程验算或规范符合性。
- `main` 未修改证据：`git rev-parse main` 与 `git rev-parse origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`；本次修正仅在 `learning/bridge-foundation-01` 内提交并推送等待独立复核。



---

## 12. 正式归档记录（BRIDGE-STAGE23-FINAL-ARCHIVE-01）

- **任务**：Stage 23 桥梁基础第一阶段正式归档（仅归档状态、文档、索引与证据引用同步；不修改已通过审核的模型、核心算法或验证逻辑）。
- 阶段编号：**Stage 23**
- 课程范围：**BRDG-01～04**（BRDG-01 桥梁类型与基本组成、BRDG-02 桥梁总体布置与孔径、BRDG-03 梁桥、BRDG-04 拱桥；四门全部必修，未压缩阶段或减少课程）。
- 阶段状态：**正式归档 / 已通过独立审核**
- **审核结论**：通过独立技术审核（正式通过；审核日期：**2026-12-16**）。审核依据为审核通过 HEAD（审核通过 SHA）`2d8627e6811d767c7e34b79c6b4943497395980a`。
- **最终审核通过 SHA**：`2d8627e6811d767c7e34b79c6b4943497395980a`
- 本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3`（第一次归档提交，仅同步归档状态、文档、索引与证据引用；后续 SHA 回填提交为分支最终 HEAD，以 `git rev-parse HEAD` 为准，不在同一提交内预写自引用 SHA）
- **归档日期**：2026-12-16
- **分支与上游基线**：分支 `learning/bridge-foundation-01`；上游建筑基础归档基线 `caec301e747959042ecdb8e9ccc5442291e95637`；`main` / `origin/main` 保持 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f` 未修改；ARCH-01～19 历史归档成果未修改。
- **SHA 区分说明**：审核通过 SHA `2d8627e6811d767c7e34b79c6b4943497395980a` 与本次归档提交 SHA：`ea1113b82b7fe6a2e759b1eeb56ce50a163654a3` 是两个不同用途的提交标识；归档提交不冒充审核通过 SHA，所有技术验证结果沿用审核通过版本。

### 12.1 六项主要测试结果与模型结构检查

| 检查项 | 真实执行结果 | 证据路径 |
|---|---|---|
| 模型结构检查（5 场景 × 2 变体） | 480 总项 **PASS 266 / FAIL 0 / NOT_APPLICABLE 214**（NA 单列不计 PASS） | `experiments/BridgeFoundation01/validation/model_structure_checks.json`；`experiments/BridgeFoundation01/logs/model_checks.log` |
| Node 功能测试 | **66/66 PASS** | `experiments/BridgeFoundation01/validation/node_test_results.json`；`experiments/BridgeFoundation01/logs/node_tests.log` |
| 负向测试 | **27/27 PASS**（均真实触发预期检查 FAIL） | `experiments/BridgeFoundation01/validation/negative_test_results.json`；`experiments/BridgeFoundation01/logs/negative_tests.log` |
| 参数变体测试 | **73/73 PASS** | `experiments/BridgeFoundation01/validation/variant_test_results.json`；`experiments/BridgeFoundation01/logs/variant_tests.log` |
| 哈希确定性测试 | **39/39 PASS**（五场景 standard/wide 零坡度哈希基线不变） | `experiments/BridgeFoundation01/validation/hash_test_results.json`；`experiments/BridgeFoundation01/logs/hash_tests.log` |
| 文档路径检查 | **538/538 PASS**（17 份 Markdown，**FAIL 0**，检查器自检 **7/7 PASS**；本轮 fresh-log 单轮 run_id） | `experiments/BridgeFoundation01/validation/document_path_report.json`；`experiments/BridgeFoundation01/logs/document_path_check.log` |
| 归档状态一致性检查（含文档一致性、GAP、SHA 区分、证据/模型/哈希基线、证据链 lineage/时间顺序/日志 freshness/文件数一致性） | **24/24 PASS**（原有 24 项全部通过；A18/A20/A24 已增强证据链一致性校验，`tests/check_stage23_archive.mjs` 真实执行） | `experiments/BridgeFoundation01/validation/archive_consistency_report.json`；`experiments/BridgeFoundation01/logs/archive_consistency.log` |

- 其余沿用审核通过版本的技术证据：SVG 参数对应 78/78（`experiments/BridgeFoundation01/validation/svg_parameter_report.json`）；Blender 5 场景 262 对象（`experiments/BridgeFoundation01/validation/blender_geometry_report.json`）；浏览器 QA 28/28（`experiments/BridgeFoundation01/validation/browser_qa_report.json`）；视频检查 10/10 与固定相机对象逐帧变化证据（`experiments/BridgeFoundation01/validation/video_render_report.json`、`experiments/BridgeFoundation01/validation/video_frame_object_evidence.json`）；渲染清单 **79 文件 / 14 checks PASS（allOk=true，明确排除归档自引用证据）**（`experiments/BridgeFoundation01/validation/render_manifest.json`、`experiments/BridgeFoundation01/logs/render_manifest.log`）；只读最终审计 **9/9 PASS**（见 logs/archive_final_audit.log）。
- **归档前文档一致性报告口径说明**：`experiments/BridgeFoundation01/validation/document_consistency_report.json` 与 `experiments/BridgeFoundation01/logs/document_consistency.log` 中保留的 **26/26 PASS** 是归档前“开发完成 / 待独立审核”状态的文档一致性历史证据，归档任务未改写该验证逻辑或历史报告；归档后状态、文档、GAP、SHA 区分、证据存在性与零坡度哈希基线一致性以 `experiments/BridgeFoundation01/validation/archive_consistency_report.json` 与 `experiments/BridgeFoundation01/logs/archive_consistency.log` 为准。

### 12.2 五个桥梁模型名称、用途与资产位置

| 场景 | 模型名称 | 教学用途 | standard / wide 哈希 | 构件/关系/洞口 | 资产位置 |
|---|---|---|---|---|---|
| S | 简支 T 梁桥 | 简支梁桥支承关系、T 梁截面族、支座与横向连接（4 片 T 梁 + 8 支座） | `e89a586d` / `a4705e52` | 33 / 30 / 0 | `experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.S`）；`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html` |
| C | 连续箱梁桥 | 连续梁桥两跨 18000 + 22000 布置、中墩/盖梁/基础、支点与跨中定性差异（6 支座） | `48530166` / `2e804027` | 35 / 35 / 0 | `experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.C`）；`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html` |
| H | 空心板梁桥 | 空心板截面族、湿接缝与 void 洞口表达（6 块空心板 + 5 道湿接缝 + 6 个 void 记录） | `306aaa89` / `4abcccbf` | 40 / 52 / 6 | `experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.H`）；`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html` |
| A | 实腹式拱桥 | 圆弧拱轴线、拱脚/拱顶、实腹式拱上填充与桥台关系（2 片拱肋 × 16 旋转拱段 + 8 块实腹填充） | `b69145e7` / `2a91f500` | 57 / 64 / 0 | `experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.A`）；`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html` |
| P | 空腹式拱桥 | 抛物线拱轴线、空腹式拱上立柱、横向联系与腹拱（2 片拱肋 × 20 旋转拱段 + 16 根立柱 + 8 道横向联系 + 16 段腹拱） | `cefc40a3` / `405b7092` | 97 / 116 / 0 | `experiments/BridgeFoundation01/assets/model_dump.json`（`scenes.P`）；`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；交互入口 `experiments/BridgeFoundation01/src/scenes/index.html` |

- 统一对照入口：`experiments/BridgeFoundation01/src/scenes/compare.html`；模型构建源：`experiments/BridgeFoundation01/src/core/model.js`；唯一参数源：`experiments/BridgeFoundation01/config/bridge_params.js`。
- 五场景资产未在归档阶段修改或重渲；零坡度 standard/wide 哈希基线保持与审核通过版本一致。

### 12.3 视频、图纸、关键帧与浏览器视图证据索引

- **教学动画（12 秒 MP4）**：`experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4`（12.0 s / 360 帧 / 30 fps / 1280×720 / H.264；SHA256 `8697365cf83de9ad76dc388d1170d39634dad007feb942ce5cfb6f27be67bc26`；报告 `experiments/BridgeFoundation01/validation/video_render_report.json`、`experiments/BridgeFoundation01/validation/video_frame_object_evidence.json`）。
- **SVG 图纸（21 张）**：`experiments/BridgeFoundation01/drawings/`，含五场景平/立/横断面 15 张：`experiments/BridgeFoundation01/drawings/S_plan.svg`、`experiments/BridgeFoundation01/drawings/S_elevation.svg`、`experiments/BridgeFoundation01/drawings/S_section.svg`、`experiments/BridgeFoundation01/drawings/C_plan.svg`、`experiments/BridgeFoundation01/drawings/C_elevation.svg`、`experiments/BridgeFoundation01/drawings/C_section.svg`、`experiments/BridgeFoundation01/drawings/H_plan.svg`、`experiments/BridgeFoundation01/drawings/H_elevation.svg`、`experiments/BridgeFoundation01/drawings/H_section.svg`、`experiments/BridgeFoundation01/drawings/A_plan.svg`、`experiments/BridgeFoundation01/drawings/A_elevation.svg`、`experiments/BridgeFoundation01/drawings/A_section.svg`、`experiments/BridgeFoundation01/drawings/P_plan.svg`、`experiments/BridgeFoundation01/drawings/P_elevation.svg`、`experiments/BridgeFoundation01/drawings/P_section.svg`；六类桥型示意 6 张：`experiments/BridgeFoundation01/drawings/type_beam.svg`、`experiments/BridgeFoundation01/drawings/type_arch.svg`、`experiments/BridgeFoundation01/drawings/type_rigid_frame.svg`、`experiments/BridgeFoundation01/drawings/type_cable_stayed.svg`、`experiments/BridgeFoundation01/drawings/type_suspension.svg`、`experiments/BridgeFoundation01/drawings/type_composite.svg`；参数对应报告 `experiments/BridgeFoundation01/validation/svg_parameter_report.json`。
- **关键帧（13 张）**：`experiments/BridgeFoundation01/renders/keyframes/S_frame_0000.png`、`experiments/BridgeFoundation01/renders/keyframes/S_frame_0030.png`、`experiments/BridgeFoundation01/renders/keyframes/S_frame_0059.png`、`experiments/BridgeFoundation01/renders/keyframes/S_frame_0119.png`、`experiments/BridgeFoundation01/renders/keyframes/C_frame_0120.png`、`experiments/BridgeFoundation01/renders/keyframes/C_frame_0150.png`、`experiments/BridgeFoundation01/renders/keyframes/C_frame_0180.png`、`experiments/BridgeFoundation01/renders/keyframes/C_frame_0239.png`、`experiments/BridgeFoundation01/renders/keyframes/P_frame_0240.png`、`experiments/BridgeFoundation01/renders/keyframes/P_frame_0270.png`、`experiments/BridgeFoundation01/renders/keyframes/P_frame_0300.png`、`experiments/BridgeFoundation01/renders/keyframes/P_frame_0330.png`、`experiments/BridgeFoundation01/renders/keyframes/P_frame_0359.png`。
- **采样帧（18 张）**：`experiments/BridgeFoundation01/renders/video_frames/`（18 张；首帧 `experiments/BridgeFoundation01/renders/video_frames/sample_0000.png`，末帧 `experiments/BridgeFoundation01/renders/video_frames/sample_0359.png`；完整 18 张路径与 SHA256/字节数记录于 `experiments/BridgeFoundation01/validation/render_manifest.json` 与视频报告）。
- **浏览器视图（6 张）**：`experiments/BridgeFoundation01/renders/views/S_overview.png`、`experiments/BridgeFoundation01/renders/views/C_overview.png`、`experiments/BridgeFoundation01/renders/views/H_overview.png`、`experiments/BridgeFoundation01/renders/views/A_overview.png`、`experiments/BridgeFoundation01/renders/views/P_overview.png`、`experiments/BridgeFoundation01/renders/views/compare_view.png`；问答报告 `experiments/BridgeFoundation01/validation/browser_qa_report.json`、截图记录 `experiments/BridgeFoundation01/validation/scene_screenshots.json`。
- **Blender 资产**：`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`（5 场景 262 对象；报告 `experiments/BridgeFoundation01/validation/blender_geometry_report.json`）。

### 12.4 逐项证据索引（归档证据真实仓库相对路径）

- **阶段报告与阶段入口**：`experiments/BridgeFoundation01/STAGE23_REPORT.md`、`experiments/BridgeFoundation01/README.md`、`experiments/BridgeFoundation01/CONVENTIONS.md`、`experiments/BridgeFoundation01/tests/README.md`。
- **四门课程与知识文档**：`experiments/BridgeFoundation01/lessons/BRDG-01.md`、`experiments/BridgeFoundation01/lessons/BRDG-02.md`、`experiments/BridgeFoundation01/lessons/BRDG-03.md`、`experiments/BridgeFoundation01/lessons/BRDG-04.md`、`experiments/BridgeFoundation01/lessons/GLOSSARY.md`；知识文档 `experiments/BridgeFoundation01/knowledge/01_bridge_principles_and_composition.md`、`experiments/BridgeFoundation01/knowledge/02_bridge_components_dictionary.md`、`experiments/BridgeFoundation01/knowledge/03_classification_logic.md`、`experiments/BridgeFoundation01/knowledge/04_layout_and_alignment_method.md`、`experiments/BridgeFoundation01/knowledge/05_girder_bridge_modeling.md`、`experiments/BridgeFoundation01/knowledge/06_arch_bridge_modeling.md`、`experiments/BridgeFoundation01/knowledge/07_validation_and_truthfulness.md`、`experiments/BridgeFoundation01/knowledge/08_parameters_sources_and_assumptions.md`。
- **五个桥梁模型资产**：`experiments/BridgeFoundation01/assets/model_dump.json`、`experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend`；源配置与模型生成 `experiments/BridgeFoundation01/config/bridge_params.js`、`experiments/BridgeFoundation01/src/core/model.js`、`experiments/BridgeFoundation01/src/core/layout.js`、`experiments/BridgeFoundation01/src/core/arch_axis.js`、`experiments/BridgeFoundation01/src/core/classifier.js`、`experiments/BridgeFoundation01/src/core/simulation.js`。
- **测试报告与日志**：
  - 模型结构：`experiments/BridgeFoundation01/validation/model_structure_checks.json`、`experiments/BridgeFoundation01/logs/model_checks.log`
  - Node：`experiments/BridgeFoundation01/validation/node_test_results.json`、`experiments/BridgeFoundation01/logs/node_tests.log`
  - 负向：`experiments/BridgeFoundation01/validation/negative_test_results.json`、`experiments/BridgeFoundation01/logs/negative_tests.log`
  - 参数变体：`experiments/BridgeFoundation01/validation/variant_test_results.json`、`experiments/BridgeFoundation01/logs/variant_tests.log`
  - 哈希回归：`experiments/BridgeFoundation01/validation/hash_test_results.json`、`experiments/BridgeFoundation01/logs/hash_tests.log`
  - SVG 参数对应：`experiments/BridgeFoundation01/validation/svg_parameter_report.json`
  - 归档前文档一致性（历史）：`experiments/BridgeFoundation01/validation/document_consistency_report.json`、`experiments/BridgeFoundation01/logs/document_consistency.log`
  - 文档路径：`experiments/BridgeFoundation01/validation/document_path_report.json`、`experiments/BridgeFoundation01/logs/document_path_check.log`
  - 归档状态一致性：`experiments/BridgeFoundation01/validation/archive_consistency_report.json`、`experiments/BridgeFoundation01/logs/archive_consistency.log`
- **渲染与表达证据**：`experiments/BridgeFoundation01/validation/render_manifest.json`、`experiments/BridgeFoundation01/logs/render_manifest.log`；`experiments/BridgeFoundation01/renders/BRIDGE01_bridge_foundation_lesson.mp4`；`experiments/BridgeFoundation01/renders/keyframes/`（13 张）；`experiments/BridgeFoundation01/renders/video_frames/`（18 张，首帧 `experiments/BridgeFoundation01/renders/video_frames/sample_0000.png` 等，完整清单见 `experiments/BridgeFoundation01/validation/render_manifest.json`）；`experiments/BridgeFoundation01/renders/views/`（6 张）；`experiments/BridgeFoundation01/drawings/`（21 张 SVG）；`experiments/BridgeFoundation01/src/scenes/index.html`、`experiments/BridgeFoundation01/src/scenes/compare.html`。
- **总览与索引**：`00_Overview/INDEX.md`、`00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md`、`00_Overview/GAPS.md`、`00_Overview/CHANGELOG.md`。

### 12.5 未解决 GAP 清单与真实性边界

- **未解决 GAP（全部保持 OPEN，不得因归档关闭）**：
  - **GAP-157**：桥梁承载力/抗震/抗风/疲劳/稳定/预应力/材料本构/施工安全与规范符合性未验算。
  - **GAP-158**：桥梁全部参数为教学假设，未按规范或实测资料标定。
  - **GAP-159**：桥梁基础/桩基/河床/冲刷/水文与地形仅占位示意。
  - **GAP-160**：拱桥为离散旋转盒体分段近似，未验证光滑拱壳、复杂拱上构造与推力效应。
  - **GAP-161**：斜拉桥/悬索桥/刚构桥/组合体系仅分类表与教学示意，未建独立参数化模型。
  - **GAP-162**：桥面系/支座/伸缩缝/排水/护栏与施工阶段为简化块体。
  - **GAP-163**：跨领域 Stage 编号复用冲突（地形 TERR 原 Stage 23～25 待重排）。
  - **GAP-164**：桥梁仅单机 Node/Blender/浏览器/12 s 短动画验证，未做跨 GPU、动力学、BIM/IFC 与工程 BIM 交换。
  - **GAP-165**：引道纵坡仅为几何坡面表达，未做道路纵断面/竖曲线/排水/道路规范验算。
  - 历史 **GAP-123～156** 全部保持 OPEN，未关闭/合并/重编号或删除；**GAP-114** 保持 OPEN；归档阶段未新增 GAP。
- **真实性边界**：当前真实性等级保持 **STRUCTURE_VALIDATED**（含 GEOMETRY_VALIDATED），未达到且不得声称 **PHYSICS_VALIDATED** / **ENGINEERING_VALIDATED**。不得声称已通过桥梁承载力验算、抗震/抗风/疲劳/稳定验算、实际桥梁工程设计规范符合性、预应力/钢索应力/材料本构或施工安全验证。全部跨度、梁高、截面等参数为教学假设，不构成工程选型或设计依据。
- **后续阶段入口**：Stage 24（BRDG-05～08）待开展；Stage 25（BRDG-09～14）待开展；本归档任务不启动 Stage 24，不修改 ARCH-01～19 已归档状态；完成后停止，等待下一步指令。
### 12.6 归档证据链最终一致性修正补充（BRIDGE-STAGE23-ARCHIVE-EVIDENCE-FIX-01）

- **根因**：旧流程中归档一致性检查先于最终渲染清单执行、文档路径检查又在清单之后重跑；渲染清单用通配方式把 validation 下所有 JSON（含步骤 3 的 archive_consistency_report.json）纳入哈希绑定，形成清单与归档报告之间的循环依赖，导致清单记录 80 文件、归档报告 A20 仍读取旧清单 79 文件，三份报告时间顺序也不一致。
- **修正流程**：唯一调度入口 tests/run_archive_verification.mjs 以同一 STAGE23_ARCHIVE_RUN_ID 和 fresh-log 模式从干净日志状态依次执行：步骤 1 文档路径检查（覆盖生成本轮 document_path_report 与日志）→ 清理旧渲染清单/归档报告及对应旧日志 → 步骤 2 渲染清单（读取本轮最终文档路径报告并记录其 SHA256/时间/run_id）→ 步骤 3 归档一致性检查（读取前两步最终报告并记录 lineage、严格时间顺序、文件数与证据分类）→ 步骤 4 只读最终审计（不写三份报告，核对报告/日志/哈希/文件数/受保护目录与 main）。
- **显式排除规则**：渲染清单仅排除 validation/render_manifest.json（清单自身）、validation/archive_consistency_report.json 与 logs/archive_consistency.log（步骤 3 才生成的归档自引用证据），以避免循环依赖；普通课程文档、模型、图纸、视频、关键帧、浏览器视图与技术测试报告均照常绑定，未做规避性排除。修正后渲染清单绑定 **79 文件 / 14 checks PASS**，归档报告读取文件数 **79**，两者一致。
- **证据分类**：本轮新生成并重跑的是 document_path_report、render_manifest、archive_consistency_report 及最终只读审计日志；模型结构/Node/负向/参数变体/哈希/SVG/Blender/浏览器/视频及归档前文档一致性报告沿用审核通过版本历史证据，本轮未重跑、未伪装为新一轮结果；归档自引用证据不参与渲染清单绑定。
- **状态保持**：Stage 23 正式归档、BRDG-01～04 已完成、Stage 24/25 待开展、GAP-157～165 与历史 GAP 全部 OPEN、真实性等级 STRUCTURE_VALIDATED、main 与 origin/main 保持固定基线，均未改变。








