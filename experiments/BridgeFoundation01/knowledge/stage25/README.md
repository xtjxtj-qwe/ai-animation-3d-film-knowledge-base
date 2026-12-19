# Stage 25 知识文档索引（BRDG-09～14 桥梁基础第三阶段）

> 状态：开发完成 → 第二轮独立审核完成（结论 `ACCEPTED_WITH_DISCLOSED_LIMITATIONS`，审核分支 `audit/stage25-independent-review-02` @ `e062df6bbb65f604b4815eb2c83dd9c250714d43`）→ 已正式归档（归档分支 `archive/stage25-bridge-foundation-01`，正式归档提交 `ee65e880a629ec72e1a1c0f09039d6e34302c9f2`） ｜ 原开发分支 `learning/bridge-foundation-03` @ `03b745f1b84bd53221c5451332bc27abe4ed5219` ｜ 修复提交 `c6724800350ec4b1cc909396a5e24240e6b4f1e6` ｜ 基线 `7af74da443627712e10b94d992b08f886a38a01f` ｜ 真实性等级 **STRUCTURE_VALIDATED**；程序化施工/动画运动学上限 **KINEMATICS_VALIDATED** ｜ 全部尺寸/时间/轨迹为教学假设。

## 1. 六门课程知识文档

| 课程 | 文档 | 场景前缀 | 核心文件 | 规模（standard / wide） | 哈希（standard / wide） |
|------|------|----------|----------|--------------------------|--------------------------|
| BRDG-09 桥面系与附属设施 | `BRDG-09_桥面系与附属设施.md` | DECK | `src/core/stage25/bridge_deck.js` | 123 / 125 构件，85 关系 | `18774164` / `990aa4c0` |
| BRDG-10 桥梁构件连接与空间装配 | `BRDG-10_桥梁构件连接与空间装配.md` | ASM（CMP 复用） | `bridge_assembly.js` + `generic/assembly_system.js` | 147 / 149 构件，123 关系，207 装配连接 | `b8939fcd` / `f0d2bcec` |
| BRDG-11 桥梁施工阶段 | `BRDG-11_桥梁施工阶段.md` | CONB / CONC | `bridge_construction.js` + `generic/construction_sequence.js` | 62 / 62、58 / 58 构件 | `5192b810`/`da483877`；`602a6e43`/`3a6c3d96` |
| BRDG-12 桥梁与道路、河流、山地组合 | `BRDG-12_桥梁与道路河流山地组合.md` | ENVP / ENVV / ENVU | `bridge_environment.js` + `generic/{road_generator,water_river,terrain,scene_composer}.js` | 219/237、301/320、248/266 构件 | `a2c21364`/`180c4c37`；`7efd2cbf`/`e009f81c`；`f8223d27`/`3a30db12` |
| BRDG-13 桥梁结构展示动画 | `BRDG-13_桥梁结构展示动画.md` | ANIM（CMP 复用时间轴） | `bridge_showcase.js` + `generic/kinematics.js` | 215 / 233 构件，26 轨道，15 s / 30 fps | `339bc016` / `528feb13` |
| BRDG-14 桥梁域综合验证 | `BRDG-14_桥梁域综合验证.md` | CMP | `bridge_comprehensive.js` + `generic/scene_composer.js` | 221 / 239 构件，3 模块 | `1b3e315f` / `22cb8283` |

每门课程文档均包含 15 项内容：学习目标、基础概念、结构组成、常见类型、三维建模方法、参数化设计方法、空间关系、动画或交互方法、Blender 实现方法、Three.js 实现方法、常见错误、验证方法、可复用模块、与其他课程的关联、尚未解决的问题——并附实际模型/代码/验证证据引用。

## 2. 其他索引

- 通用能力与桥梁专用模块索引：`../../GENERIC_MODULES_INDEX.md`（`experiments/BridgeFoundation01/GENERIC_MODULES_INDEX.md`）
- BRDG-01～14 桥梁基础课程总索引：`../../BRDG_01_14_TOTAL_INDEX.md`
- GAP 清单：`../../STAGE25_GAPS.md` 与仓库根 `00_Overview/GAPS.md`
- 阶段总结报告：`../../STAGE25_REPORT.md`
- 课程导读：`lessons/BRDG-09_桥面系与附属设施.md` ～ `lessons/BRDG-14_桥梁域综合验证.md`

## 3. 统一入口与复现命令（在 `experiments/BridgeFoundation01/` 下执行）

```powershell
node tests/stage25_run_model_checks.mjs          # 9 场景 × standard/wide × 60 项检查（444 applicable 全 PASS）
node tests/stage25_extra_tests.mjs               # 参数边界/哈希/跨场景复用/API/真实性标签 81 项
node tests/stage25_export_model_dump.mjs         # assets/stage25_model_dump.json（9 场景 1594 构件）
& "C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b --factory-startup --python tests\stage25_blender_check.py
node tests/stage25_browser_qa.mjs                # 无头 Chrome 9 场景交互 QA（46 项）
node tests/stage25_capture_animations.mjs        # 逐帧捕获并编码 3 段动态验证样片
node tests/stage25_check_documents.mjs           # 文档/证据一致性检查
```

- 统一模型入口：`src/core/stage25/model25.js`（`SCENE_IDS = DECK/ASM/CONB/CONC/ENVP/ENVV/ENVU/ANIM/CMP`），参数源 `config/stage25_params.js`（`B25`），构件库 `src/core/stage25/component_library25.js`。
- Three.js 场景：`src/scenes/stage25.html` + `stage25_scene.js`（`window.BRIDGE25`）。
- Blender 资产：`assets/BRIDGE01_stage25_library.blend`（9 collection / 1594 对象）。
- 动态验证样片：`renders/stage25/stage25_anim_showcase.mp4`（15.1 s）、`stage25_construction_beam_demo.mp4`（14.2 s）、`stage25_assembly_demo.mp4`（6 s）。

## 4. 真实性等级与边界

| 范围 | 等级 | 说明 |
|------|------|------|
| 全部模型/资产/场景 | `STRUCTURE_VALIDATED` | 几何、构件接口、参数边界、关系/装配/环境空间关系与表达链一致 |
| 程序化施工（CONB/CONC/CMP-S1-S2） | `KINEMATICS_VALIDATED` | 仅时间顺序、位姿、约束、轨迹验证；非真实施工仿真 |
| 展示动画（ANIM/CMP） | `KINEMATICS_VALIDATED` | 关键帧/约束/协同/事件/播放控制验证；无物理动力学 |
| `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED` | **未达到、禁止声称** | 无受力/施工/道路/水文/规范验算 |

GAP：本阶段新增 **GAP-174～181**（全部 OPEN）；历史 GAP-166～173、GAP-157～165、GAP-123～156、GAP-114 全部保持 OPEN，未关闭、未合并、未重编号。