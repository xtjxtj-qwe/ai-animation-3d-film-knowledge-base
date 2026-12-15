# ArchitectureFoundation03 — Stage 18：建筑围护系统、材料与室内空间基础

> 分支：`learning/architecture-foundation-03`　基线：`4360717f89bd3f78b53d1cd1997e74a35774dfa0`（Stage 17 审核通过提交）
> 覆盖课程：**ARCH-10 门窗与幕墙 / ARCH-11 建筑材料与表面 / ARCH-12 室内空间与内部构造**
> 模型：**1731 构件 / 2092 关系 / hash `3ddaa824` / hash_full `990955ee`**（基底 Stage 17：1348 / 1952 / `7621a315`）
> 验证：结构检查 **26/26**（DW10 + M8 + IN8）、Node **50/50**、浏览器 **20/20**、渲染清单负向 **5/5** 全部识别
> 样片：`renders/envelope_materials_interior_8s.mp4`，240 帧 @30fps = **8.0 s**，1,383,301 B，sha256 `3d10e5a3ed9e78254f8dde8efb5e44f632441e2911d25982df886965fa7cf75b`（STAGE18-FIX 重渲）

本阶段不是"再做一栋楼"，而是**在已有六层主体上补齐围护、材料与室内三层表达**，并把 ARCH 编号口径统一（原 ARCH-05/08 定义迁移为 ARCH-17/18/19，见 `00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md` §3.1）。

---

## 1. 目录结构

```
ArchitectureFoundation03/
├── config/
│   └── demo.js                      # 唯一参数真值：洞口表 / 幕墙 / 室内 / 材料样板 / 时间轴
├── knowledge/
│   ├── 00_CROSS_MODULE_REUSE.md      # 三课共用坐标、注册、参数与验证的复用说明
│   ├── ARCH10_DOORS_WINDOWS_CURTAIN_WALL.md
│   ├── ARCH11_BUILDING_MATERIALS_SURFACES.md
│   └── ARCH12_INTERIOR_SPACES_CONSTRUCTION.md
├── src/
│   ├── core/model.js                # 模型生成：基底复用 + 围护 / 幕墙 / 室内 / 材料样板
│   ├── materials/library.js         # 15 种材质 / 10 类 + TYPE_MAP + LIMITS
│   ├── validation/checks.js         # DW1–DW10 / M1–M8 / IN1–IN8 共 26 项 + refit()
│   └── scenes/
│       ├── demo_scene.html
│       └── demo_scene.js            # 材质驱动外观 + 真实物体运动 + 7 视图预设
├── tests/
│   ├── run_node_tests.js            # 50 项 Node 测试（含 26 项负向）
│   ├── run_browser_qa.mjs           # B01–B20 浏览器 QA（含门方向专项）
│   ├── capture_scene.mjs            # 关键帧 / 逐帧 / 视图截图
│   ├── encode_video.mjs             # ffmpeg 编码 + ffprobe + SHA256
│   ├── write_render_manifest.mjs    # 渲染清单（绑定模型身份）
│   ├── manifest_negative.mjs        # 清单负向（4 类篡改必须被识别）
│   ├── browser_harness.mjs          # 无头 Chrome CDP 通用骨架（由 Exp02 复用）
│   ├── smoke.mjs / diag.mjs / diag2.mjs
├── tools/
│   ├── run_with_log.mjs             # 真实执行日志封装（原样记录 stdout/stderr/退出码）
│   └── check_archives.mjs           # 归档完整性检查（Stage16/17 未被改动）
├── validation/                      # 全部验证 JSON（见 §5）
├── renders/
│   ├── keyframes/                   # 8 张关键帧
│   ├── views/                       # 7 张观察视图
│   └── envelope_materials_interior_8s.mp4
└── logs/                            # 真实执行日志（含失败与排障过程，入库）
```

## 2. 快速运行

```powershell
cd experiments/ArchitectureFoundation03

# 模型 + 26 项检查
node -e "console.log(require('./src/validation/checks.js').run().summary)"

# 全量 Node 测试（50 项）
node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js

# 浏览器 QA（20 项，需要本机 Chrome）
node tools/run_with_log.mjs --log=logs/browser_qa.log --node=tests/run_browser_qa.mjs

# 截图 → 逐帧 → 编码 → 清单
node tests/capture_scene.mjs --views
node tests/capture_scene.mjs --frames
node tests/encode_video.mjs
node tests/write_render_manifest.mjs
node tests/manifest_negative.mjs
```

## 3. 三个模块的资产与验证

| 模块 | 资产 | 检查 | 关键负向测试 |
|------|------|------|--------------|
| ARCH-10 门窗与幕墙 | 参数化门族 / 窗族、洞口生成器（pier-spandrel-lintel 分段）、幕墙立柱-横梁-面板-连接件生成器、分格参数化、四种开启运动 | DW1–DW10 | `N1` 删立柱、`N2` 删连接件、`N3` 玻璃移出、`N4` 门开 −170°、`N5` 窗轴改 x、`N6` 洞口 +300、`N7` 删墙段、`N20` 删玻璃、`N21`–`N26` 门铰链/旋向 |
| ARCH-11 材料与表面 | 材质库 15 种 / 10 类、类型映射表、参数化绑定、三组分层样板、多材质对照场景、灯光相机预设 | M1–M8 | `N8` roughness=1.4、`N9` 玻璃改不透明、`N10` 层厚和不符、`N11` 绑定不存在材质、`N12` 混凝土柱绑木材 |
| ARCH-12 室内空间 | 房间/走廊边界、四道参数化隔墙、吊顶空腔生成器、地面三层、室内门、4 件家具、室内/剖切/平面相机 | IN1–IN8 | `N14` 删隔墙、`N15` 门洞移出墙、`N16` 吊顶上移、`N17` 家具悬空、`N18` 层序交换、`N19` 删层 |

## 4. 关键构造口径（评审关注点）

**洞口是真空缺，不是贴片。** 内核无 CSG，故用"整片墙替换 + 按洞口表切成 pier/spandrel/lintel"实现。实际替换 7 片 `WAL-ENV-*`：`S1-S, S2-S, S2-N, S3-S, S3-N, S4-N, S5-N`。`DW1` 检查洞口体积内无墙段，`DW2` 用 `Σ墙段 + Σ洞口 = (W+2×offset)×层净高` 面积平铺反证。

**幕墙必须连到结构，不是贴表皮。** 北立面 F2–F5 去墙后立柱在 y 18700…18800；连接件 `curtain_bracket` 150×100×**360** 同时与楼板边（y=18600 面，接触 18000 mm²）和立柱背面（y=18700 面，18000 mm²）双面接触，并桥接上下层立柱的 120 层间缺口。`DW8` 用面积阈值 5000 mm² 判定，不是"AABB 相交即连接"。

**几何与材质分离。** 几何 `hash` 排除全部材质字段，另有 `hash_full` 含材质（`3ddaa824` vs `990955ee`）。绑定由"类型 → 材质"推导，仅分层件（`assembly_layer` / `interior_floor_layer`）用 `attrs.material` 显式覆盖。

**净高是算出来的，不是写死的。** 3060 = 3900 − 120（板）− 620（空腔）− 20（吊顶板）− 80（地面层）。空腔变体 720 时净高降为 2960，`IN` 组仍全绿（`S08`）。

## 5. 验证产物

| 文件 | 内容 |
|------|------|
| `validation/model_checks.json` | 26 项检查逐条结果 + 模型身份 |
| `validation/node_test_results.json` | 50 项 Node 测试 + 构件分类计数 + 材料样板 |
| `validation/browser_test_results.json` | 20 项浏览器 QA |
| `validation/keyframe_manifest.json` / `keyframe_runs.json` | 8 关键帧 + 7 视图，含真实模型元数据 |
| `validation/render_encode.json` | 样片字节数 / SHA256 / ffprobe 元数据 |
| `validation/render_manifest.json` | 关键帧 + 视图 + 样片逐项 SHA256，绑定模型身份，`ok: true` |
| `validation/manifest_negative_results.json` | 清单篡改 4 类 + 正向对照，全部被识别 |
| `validation/frame_manifest.json` | 240 帧逐帧哈希与尺寸 |

## 6. 真实性等级

| 能力 | 等级 |
|------|------|
| 门窗洞口 / 框洞对应 / 分格 / 幕墙定位 | **GEOMETRY_VALIDATED** |
| 门扇、窗扇、幕墙面板、材料层的运动 | **KINEMATICS_VALIDATED** |
| 幕墙立柱—连接件—楼板的支承链 | **STRUCTURE_VALIDATED**（仅面积接触，无内力） |
| 材质参数 / 分层构造 / 剖切 | **GEOMETRY_VALIDATED** |
| 室内空间 / 净高 / 通行 / 构造层 | **GEOMETRY_VALIDATED** |

**明确未达到**：PHYSICS_VALIDATED、ENGINEERING_VALIDATED。本阶段无材料本构、无风压、无承载力、无疏散计算、无声光热环境。

## 7. 已知缺口

GAP-118（内核无布尔挖洞）、GAP-119（围护整片替换、非构件级口缺）、GAP-120（材质仅视觉参数）、GAP-121（幕墙连接教学级）、GAP-122（开启净空为采样扫掠）。Stage 17 遗留的 GAP-116（连续斜梁未实现）、GAP-115（屋面出口）、GAP-117（拼接板教学级）**均保持 OPEN**，本阶段未触碰。

## 8. 范围外

转角幕墙、推拉门、踢脚线与门套线脚、设备层实体（桥架/风管/喷淋）、疏散与声光热计算、ARCH-17~19（地基基础 / 地下结构 / 楼盖板型）。详见 `STAGE18_REPORT.md` §7。

## 9. 保护约束

- 未修改 `main`（仍 `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`）；
- 未修改 Stage 16 归档（`412e078`）与 Stage 17 成果（`4360717`）；
- 基底 Stage 17 模型以 `base` 直接复用，`S01` 每轮核对 hash / 构件 / 关系 / 检查未被改动。