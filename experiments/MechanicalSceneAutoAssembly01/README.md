# MechanicalSceneAutoAssembly01 · 机械场景自动构建与多机构组合

第六阶段实验：把前五阶段沉淀的机构模块、几何与运动学，变成一台"会自己查资料、自己选机构、自己搭场景、自己验证"的机器。

一句话：**给定一句需求，系统应当自己决定用哪些已有机构、怎么接、怎么在 Blender 里动起来、以及怎么证明它真的动了。**

本轮交付的综合案例是「电机驱动的间歇送料与夹紧装置」：电机 → 12/36 齿轮副 → 4 槽日内瓦分度盘 → 凸轮推料 + 肘节夹紧，8 s / 2.67 个周期 / 192 帧逐帧回读。

---

## 1. 目录结构

```
MechanicalSceneAutoAssembly01/
├── knowledge/                     本阶段的知识文档（先读这里）
│   ├── PRINCIPLES.md              为什么要做"注册表 + 规划器 + 运行时"三层
│   ├── GEOMETRY.md                XZ 平面 / Y 层深约定、布局数值、相机
│   ├── KINEMATICS.md              通道图、相位窗口、工件流转、回读口径
│   └── IMPLEMENTATION_GUIDE.md    未来 Agent 的落地手册 + 排错表
├── reusable/                      纯 Python，全部可脱离 Blender 运行
│   ├── asset_registry.py          24 条资产记录 + 检索 + 结构校验
│   ├── asset_discovery.py         扫 experiments/ 生成注册表（--write）
│   ├── asset_registry.json        生成物：注册表快照
│   ├── asset_manifest.schema.json 资产记录 schema
│   ├── scene_spec.schema.json     场景描述 schema
│   ├── scene_planner.py           需求 → 结构化场景方案（不碰 Blender）
│   ├── scene_validator.py         SPEC-* / PLAN-* / RUN-* 三级校验
│   ├── module_adapter.py          5 个 adapter：唯一允许调用旧模块的地方
│   ├── assembly_graph.py          端口图、拓扑序、一次求值
│   ├── motion_runtime.py          统一时间轴、逐帧位姿、工件流转
│   ├── scene_controller.py        播放/暂停/继续/重置/定位
│   ├── coordinate_system.py       四元数、平面角、Blender 映射
│   └── schema_check.py            轻量 JSON-Schema 子集校验器（无第三方依赖）
├── scenes/
│   └── intermittent_feeding_machine.json   综合案例的场景描述（唯一输入）
├── scripts/
│   ├── build_scene.py             Blender：读 plan → 建几何 → 写关键帧 → 渲染
│   └── check_scene.py             Blender：重开 .blend → 逐帧回读 → 对账
├── validation/
│   ├── run_scene_tests.py         A–E 五组测试（纯 Python，D 组读回读 JSON）
│   ├── test_results.txt           最近一次运行结果
│   ├── VALIDATION_REPORT.md       验证报告
│   ├── KNOWN_LIMITATIONS.md       已知限制与升级路径
│   ├── blender_readback.json      192 帧 × 16 对象的 matrix_world 回读
│   ├── asset_discovery_results.json / scene_plan.json / assembly_validation.json / motion_samples.json
├── examples/minimal_example.py    最小可复制调用示例（不需要 Blender）
├── blend/MechanicalSceneAutoAssembly01.blend
└── renders/                       main_0001..0192.png、detail_0001..0192.png、
                                   MechanicalSceneAutoAssembly01_8s.mp4、contact_sheet.png
```

## 2. 三步跑通

```bash
cd experiments/MechanicalSceneAutoAssembly01

# 1) 纯 Python：资产 → 规划 → 校验（不需要 Blender，秒级）
python reusable/asset_discovery.py --write
python validation/run_scene_tests.py --fast

# 2) Blender：建场景 + 渲染两路镜头（Workbench，约 80 s）
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/build_scene.py -- --render --detail

# 3) Blender：重开 .blend 逐帧回读，然后跑完整测试（含 D 组）
"C:\Program Files\Blender Foundation\Blender 4.5\blender.exe" -b -P scripts/check_scene.py
python validation/run_scene_tests.py
```

最近一次结果：**A–E 55 项，PASS 54 / FAIL 0 / KNOWN 1**（KNOWN 为已记录的平面布局干涉，见 `validation/KNOWN_LIMITATIONS.md`）；另有 **F 组 runtime_validation 9/9**（plan vs runtime，单独计数，见 `VALIDATION_REPORT.md` §7.1）。

## 3. 这套系统到底做了什么

| 层 | 输入 | 输出 | 是否依赖 Blender |
|---|---|---|---|
| 资产注册（`asset_registry` / `asset_discovery`） | `experiments/` 目录 | 24 条带证据等级的资产记录 | 否 |
| 场景规划（`scene_planner`） | 场景描述 JSON | 结构化方案：选了谁、为什么、怎么接、什么时间做什么 | 否 |
| 模块适配 + 运行时（`module_adapter` / `assembly_graph` / `motion_runtime`） | 方案 | 每帧 `{position, rotation, scale}` | 否 |
| 建场与回读（`scripts/build_scene.py` / `check_scene.py`） | 方案 + 逐帧位姿 | `.blend`、PNG 序列、`blender_readback.json` | 是（只执行，不发明运动） |

关键约束：**Blender 里没有一行运动公式**。`build_scene.py` 只把 runtime 给出的四元数写成关键帧；`check_scene.py` 再把 `matrix_world` 读回来跟同一份 runtime 对账。三者一致，才说明"画面里的运动真的来自机构模型"。

## 4. 证据等级

沿用知识库口径，四级只在有证据时才升级：

- **VERIFIED**：本轮实际执行并通过（A/B/C/E 组、D 组回读 192 帧）。
- **DERIVED**：由几何/运动学推导，未做 Blender 回读的结论。
- **APPROXIMATION**：教学近似（如曲柄滑块旧模块、平面布局下的工件圆弧路径）。
- **UNVERIFIED**：尚未验证（见 `KNOWN_LIMITATIONS.md`）。

注册表里 24 条资产的分布是 VERIFIED 6 / DERIVED 15 / APPROXIMATION 1 / UNVERIFIED 2，等级只由证据决定，README 里写的"状态"不会被当成证据。

## 5. 交付物

- 样片 `renders/MechanicalSceneAutoAssembly01_8s.mp4`（1280×720，8 s，24 fps，右下角特写画中画）
- 接触表 `renders/contact_sheet.png`（12 帧）
- 工程 `blend/MechanicalSceneAutoAssembly01.blend`（192 帧关键帧）
- 报告 `validation/VALIDATION_REPORT.md`、`validation/KNOWN_LIMITATIONS.md`、`validation/test_results.txt`
- 数据 `validation/*.json`

## 6. 不要误读的地方

- 几何是**教学示意**，不是工业零件：没有公差、没有轴承座刚度、没有真实齿形修形。不要把包围盒尺寸当设计尺寸。
- 夹紧是**力放大不是行程**：肘节全行程只有 3.41 mm，压脚让位不足以让工件从圆弧路径上完全避开（已记为 KNOWN）。
- 工件是**开局预置**在台面上的，料仓只是示意，没有上料机构。
- 没有动力学：没有力、摩擦、惯量。推料与滑出都是几何驱动，不是碰撞求解。

细节见 `validation/KNOWN_LIMITATIONS.md` 与 `00_Overview/GAPS.md` 的 GAP-036～GAP-040。