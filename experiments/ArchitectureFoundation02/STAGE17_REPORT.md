# STAGE 17 阶段报告 · 建筑结构体系与竖向空间组织（ARCH-05～09）

- 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`learning/architecture-foundation-02`（基于 Stage 16 归档 HEAD `412e078`）
- 实验目录：`experiments/ArchitectureFoundation02/`
- 综合项目：`Six-Storey-Structural-Systems-Demo`
- 未触碰：`main`（`2e09056`）、Stage 13/14/15/16 归档目录
- 状态：完成本阶段既定范围，等待审核；**未**开始 Stage 18

---

## 1. 本阶段回答了什么

| 问题 | 落点 | 证据 |
|------|------|------|
| 结构体系有哪些主要类型 | 砌体 / 框架 / 剪力墙 / 框架-剪力墙 / 框架-核心筒 / 钢框架 六类 | `knowledge/ARCH05`、`src/systems/samples.js`、`renders/systems/*.png` |
| 各体系构件组成与空间特点 | 每类给出构件清单、空间限制、适用形态对照表 | `ARCH05` §2–§3 |
| 梁柱板如何组成框架 | 轴网 → 柱 → 主梁（X/Y）→ 次梁 → 板，四边支承 | `src/core/model.js`、`ARCH06` |
| 剪力墙/核心筒位置与作用 | 核心筒居平面中部偏北，含楼梯井 + 电梯井 + 走道板 | `ARCH07`、`renders/keyframes/f090_state_B_core_lift.png` |
| 竖向结构如何跨层连续 | 柱链、墙链、井壁链三类关系 + D1/D2/E6 三项独立重算检查 | `ARCH08` §3、`checks.js` |
| 楼梯电梯如何与楼层协调 | 26 级×150、平台标高、井道净空、轿厢净距、层门洞 | `ARCH09`、E1–E6 检查 |
| 如何转化为可复用构件与动画 | 7 个可复用模块 + 三状态拆解时间线 | §8、§9 |

---

## 2. 环境

| 项 | 值 |
|----|----|
| 主机 | Windows（`DESKTOP-LIUV0SU`） |
| Node | v26.11.1 |
| ffmpeg / ffprobe | 9.1 |
| Three.js | r160（复用 `experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js`） |
| 浏览器 | 无头 Chrome，CDP 端口 9402–9419，profile 在 `logs/.chrome-cdp-profile`（不入库） |
| 时区 | Asia/Shanghai (UTC+8) |

---

## 3. 分支与提交

```text
main                      2e09056   （未修改）
learning/architecture-foundation-01  412e078   （Stage 16 归档，未修改）
└─ learning/architecture-foundation-02   ← 本阶段
```

本阶段分两个提交：

1. **代码与证据提交**：`fdc063d63388f245bca2a9faac6de49270dda8e5` — `config/ src/ tests/ tools/ logs/ renders/ validation/ knowledge/`
2. **文档提交**：`STAGE17_REPORT.md`、`README.md`、`00_Overview/*`、根 `.gitignore`（SHA 见交付说明；本报告随该提交入库，无法自指自身 SHA）

---

## 4. 参数（`config/demo.js`）

| 参数 | 值 | 性质 |
|------|----|------|
| 轴网 x | 6000 / 7800 / 6000（总 19800） | 教学取值 |
| 轴网 y | 6000 / 6600 / 6000（总 18600） | 教学取值 |
| 层数 | 6（F1–F6），层高 3900，总高 23400 | 教学取值 |
| 板厚 | 120 | 教学取值 |
| 柱 | 600×600 | 教学取值 |
| 主梁 | 300×600（X/Y 双向） | 教学取值 |
| 次梁 | 250×500 | 教学取值 |
| 独立基础 | 1600×1600×1500，埋深 −1500 | 教学取值 |
| 核心筒 | B2 分格 x 6600–13200 / y 6600–12000，壁厚 200 | 教学取值 |
| 楼梯 | 26 级 × 踢面 150 / 踏步 280，梯段宽 1200 | 教学取值 |
| 电梯井 | 净空 x 7000–9000 / y 9800–11600，壁厚 200 | 教学取值 |
| 轿厢 | 1800×1600×2300，停 F3 | 示意 |
| 剪力墙 | SW-A（x≈3000）、SW-B（y≈3000），厚 200，2 段/层 | 教学假设 |
| 外围护 | 厚 250，非结构 | 教学假设 |
| 隔墙 | 厚 100，非结构 | 教学假设 |

⚠ 全部参数为**教学假设**，未逐条引用规范条文（见 GAP-109）。结构身份**不靠厚度**推断：最薄结构墙 200 > 最厚非结构墙 100，且类型标签为唯一判定入口（`G1` 检查）。

---

## 5. 模型

### 5.1 构件（652）

| 类型 | 数量 | ID 规则 |
|------|------|---------|
| foundation | 16 | `FND-<x><y>` |
| column | 96 | `COL-S<n>-<x><y>` |
| beam_x | 72 | `BMX-<L>-<yAx>-<i>` |
| beam_y | 72 | `BMY-<L>-<xAx>-<j>` |
| beam_secondary | 36 | `BMS-<L>-<bay>` |
| slab | 49 | `SLB-<L>-<bay>` |
| core_floor | 10 | `CORE-FLOOR-<L>-{N,S}` |
| wall_envelope | 24 | `ENV-*` |
| wall_partition | 12 | `PRT-*` |
| wall_shear | 12 | `SW-S<n>-{1,2}` |
| wall_core | 48 | `CORE-W-S<n>-{W,N,S-1,S-2,S-L,E-1,E-2,E-L}` |
| stair_landing | 12 | `STAIR-<s>-{LOW,MID}` |
| stair_step | 144 | `STAIR-<s>-{A,B}-<k>` |
| lift_shaft_wall | 36 | `LIFT-W-S<n>-*` |
| lift_door | 12 | `LIFT-DOOR-S<n>-{1,2}` |
| lift_car | 1 | `LIFT-CAR` |

包围盒 `(-800, -800, -1500) ~ (20600, 19400, 23400)`，尺寸 21400 × 20200 × 24900 mm。模型哈希 **`49c3bd29`**。

### 5.2 关系（842）

| 关系 | 数量 | 含义 |
|------|------|------|
| slab_on_beam | **196** | 49 板 × 4 边（X_MIN/X_MAX/Y_MIN/Y_MAX），真实接触面 + 方向 + 面积 |
| slab_on_secondary | 36 | 次梁托板（分格内板边） |
| beam_end_on_column | 288 | 主梁两端落在柱面 |
| beam_end_on_beam | 72 | 次梁端落在主梁侧 |
| column_continues_through_slab | 80 | 柱穿板（相邻柱段连接，不是互不相关） |
| wall_continues_through_slab | 35 | 剪力墙/筒壁跨层连续 |
| core_floor_on_wall | 10 | 核心筒楼面由筒壁 z 向支承 |
| foundation_supports_column | 16 | 基础承柱 |
| envelope_attached_to_column | 24 | 外围护挂柱（非承重） |
| partition_under_beam | 12 | 隔墙位于梁下（非承重） |
| stair_landing_on_wall | 12 | 平台搭筒壁 |
| stair_flight_base / top | 12 / 6 | 梯段起终点 |
| stair_landing_on_floor | 5 | 楼层平台由楼面支承 |
| shaft_wall_continues | 25 | 井壁逐层连续 |
| lift_door_in_opening | 12 | 层门在门洞内 |
| lift_car_in_shaft | 1 | 轿厢在井道内 |

体系归属：`foundation 16 / frame 325 / core 58 / envelope 24 / partition 12 / shear_wall 12 / circulation 205`。

### 5.3 关系公式（不写死）

- 板边：`slab_on_beam = Σ(每层板数 × 4)`；层数、分格、筒体范围均由 `config` 推导。
- 梁端柱：`2 × 主梁数`（X 向 + Y 向）。
- 次梁端：`2 × 次梁数`。
- 柱连续：`(层数−1) × 柱数`，屋面层不再向上。
- 墙连续：按每道墙的分段数 − 1 累加。

3 层变体 → 416 关系；8 层变体 → 1126 关系，均自动推导，未出现 404/196 之类的硬编码（旧 Stage 16 公式 332 = 2×板数 已废弃）。

---

## 6. 检查（25 项 / A–G）

| 组 | 检查 | 判定方式 |
|----|------|---------|
| A1 | 构件合法性 | 类型白名单、尺寸 > 0、ID 唯一 |
| A2 | 标高基准 | 楼层标高来自 config，非硬编码 |
| A3 | 无体积穿插 | 两两 AABB + 实体积比对 |
| A4 | 关系完整性 | 每条关系两端构件真实存在，类型匹配 |
| B1 | 梁端在柱 | 独立重算梁端面与柱面接触 |
| B2 | 次梁在主梁 | 次梁端落在主梁侧面 |
| B3 | 柱在轴网 | 柱中心与轴网交点一致 |
| C1 | 板四边支承 | 复用 Stage 16 `slab_support.js`，四边各自校验接触面/方向/面积 |
| C2 | 板顶=标高、梁顶=板底 | 逐板逐梁重算 |
| C3 | 核心筒楼面真实 z 向支承 | 板底与墙顶接触 ≥ 100 mm 嵌入 |
| D1 | 柱链连续 | 逐层相邻柱段顶底对接 |
| D2 | 墙链连续 | 剪力墙/筒壁/井壁逐层对接 |
| D3 | 各层板数齐全 | 每层板数 = 分格扣除核心筒 |
| D4 | 层高/净高/总高 | 与 config 推导一致 |
| E1 | 踢面逐级 | 26 级，逐级 150 |
| E2 | 踏步连续 | 相邻踏步间隙 0，不越出楼梯井 |
| E3 | 平台标高与搭接 | 中平台 +1950 = 13×150；楼层平台 = 楼层标高 |
| E4 | 轿厢在井内 | 四侧净距 ≥ 100，不跨层 |
| E5 | 每层 2 扇层门 | 门底 = 楼层标高，位于门洞内 |
| E6 | 井壁连续 | 逐层对接，过滤 `-L` 过梁段 |
| F1 | 核心筒无梁 | 梁 bbox 与筒体净空求交 |
| F2 | 楼梯井专属 | 井内构件白名单 |
| F3 | 楼梯不穿板 | 楼梯 × 板 两两体积比对 |
| F4 | 井道净空专属 | 井道内只允许电梯构件 |
| G1 | 体系标记与角色自洽 | 结构/非结构由类型判定，不靠厚度；剪力墙不得标成隔墙 |

全部为几何/参数判定，**无一项**依赖"数量等于某个常数"。

---

## 7. 五模块交付对照

### ARCH-05 结构体系分类

- 知识文档：`knowledge/ARCH05_STRUCTURE_SYSTEMS.md`（六体系组成、空间特点、限制、表现方法对照）
- 6 个三维样本（统一 2 层 / 3×2 分格 / 3600 层高底盘，各自调色板 + facts）

| id | 构件 | 哈希 | 说明 |
|----|------|------|------|
| masonry | 22 | `ced05224` | 承重砖墙 + 圈梁，无柱无梁网 |
| frame | 70 | `8927ad70` | 柱网 + 双向主梁 + 板 |
| shear_wall | 26 | `2ee57a3d` | 纵横剪力墙 + 板，无框架柱 |
| frame_shear | 74 | `2cd4849e` | 框架 + 两道剪力墙 |
| frame_core | 76 | `69482a30` | 框架 + 中部核心筒 |
| steel_frame | 70 | `3278b6e8` | 钢柱钢梁（H 型断面盒体近似） |

图纸：`renders/systems/system_<id>.png`，全部由 `capture_scene.mjs` 实拍，非手绘。

### ARCH-06 梁柱框架

- 可配置柱网、层数、梁柱截面（config 全覆盖）
- 主次梁层级：主梁 `beam_end_on_column`，次梁 `beam_end_on_beam`，两种关系不混（`B1`/`B2`）
- 构件编号可追溯（§5.1 规则）
- 视图切换：`setState('B')` 隐藏外围护与隔墙 → 裸框架

### ARCH-07 剪力墙与核心筒

- 剪力墙样本：`samples.shear_wall`
- 框架-核心筒样本：`samples.frame_core`
- 框架+剪力墙组合：主模型（SW-A/SW-B + 核心筒 + 框架）+ `samples.frame_shear`
- 四类墙体区分：`wall_envelope`（挂柱）/`wall_partition`（梁下）/`wall_shear`/`wall_core`（关系链 + G1）
- 筒壁连续：`wall_continues_through_slab` 35 条 + `D2` 独立重算
- 开洞：电梯门洞、楼梯井开口由筒壁分段表达（`CORE-W-*-E-1/E-2/E-L`）

### ARCH-08 楼层与竖向连续性

- 6 层（F1–F6 有板层 = 5 层楼板 + 屋面）
- 楼层标高、柱墙竖向关系、每层梁板关系、屋面结构齐备
- 楼层分组 `system_counts` + `componentsByType`，`setState('C')` 按层拆解/重组
- 剖切：`setView('section')` 裁剪平面 `normal(0,0,1) constant 9.3`
- 负向：T24（删柱段）、T25（错开筒壁 100）、T26（抬梁 80）、T27（抬板 100）全部被检出

### ARCH-09 楼梯与电梯井

- 双跑楼梯 6 套（每层 A/B 两跑，26 级）
- 电梯井 + 轿厢，层门 2 扇/层
- 核心交通空间 = 核心筒（楼梯井 + 电梯井 + 走道板）
- 冲突检查：F1–F4
- 负向：T29（删踏步）、T30（轿厢移出井道）被检出

---

## 8. 三状态场景

| 状态 | 内容 | 浏览器验证 |
|------|------|-----------|
| A 完整建筑 | 外围护/隔墙可见（fade 到不透明），结构在内部 | B06 |
| B 结构裸露 | 外围护/隔墙隐藏，框架 + 剪力墙 + 核心筒 + 楼梯电梯可见 | B07 |
| C 分层拆解 | 6 层沿竖向分离，按 `levelIndex × 层高 × 1.15` 位移 | B08 |

时间线（180 帧 / 30 fps，`seekFrame` 纯函数）：

- 0–28：A 状态，镜头环绕
- 28–56：外围护/隔墙淡出 → B
- 56–112：B 状态，轿厢第 48–104 帧上行 7.8 m，第 90 帧切核心筒视角
- 112–168：C 状态分层拆解，第 138–168 帧轿厢回落
- 168–179：A 重组收束

确定性：同帧两次求值位置完全一致（B09）；首帧≠拆解帧（B10）；第 60 帧介于两者之间、无跳变（B11）。

---

## 9. 测试结果

### 9.1 Node（35/35）

- 建模与几何：T01–T23（哈希稳定、生成顺序确定、四边支承、梁端/柱链/墙链独立重算、标高协调、无穿插、楼梯电梯、体系标记、六样本自检）
- 负向变异：T24–T33（12 项，见 §7 与下表）
- 参数变体：T34–T35

| ID | 变异 | 必须失败于 | 结果 |
|----|------|-----------|------|
| T24 | 删某层一段柱 | D1 柱链连续 | ✅ 检出 |
| T25 | 筒壁错开 100 mm | D2 墙链连续 | ✅ 检出 |
| T26 | 主梁抬高 80 mm | B1 / C1 / C2 / A3 | ✅ 检出 |
| T27 | 板抬高 100 mm | C2 板梁标高 | ✅ 检出 |
| T28 | 逐条删除 196 条板边关系（每条都试） | C1 四边支承 | ✅ 196/196 检出 |
| T29 | 删任一级踏步 | E1 / E2 | ✅ 检出 |
| T30 | 轿厢移出井道 | E4 轿厢 | ✅ 检出 |
| T31 | 隔墙标成结构墙 | G1 体系标记 | ✅ 检出 |
| T32 | 板边关系指向错误梁 | C1 接触面 | ✅ 检出 |
| T33 | 回退"每板两条边梁"旧实现 | C1 四边支承 | ✅ 检出（负向对照） |

T28 是本次最关键的证据：**不是数量断言**，而是把 196 条边关系逐条抽掉，每次都必须让四边支承检查报错。

### 9.2 浏览器（14/14）

B01 加载构建 / B02 哈希一致 / B03 构件关系数量一致 / B04 板边关系 = 板数×4 / B05 浏览器内 25 项检查全过 / B06–B08 三状态 / B09–B11 帧确定性 / B12 剖切 / B13 六样本渲染 / B14 无页面异常。

Node 与浏览器共用同一份 `model.js`、`checks.js`、`units.js`、`grid.js`、`slab_support.js`，哈希同为 `49c3bd29`。

### 9.3 参数变体

| 层数 | 构件 | 关系 | 哈希 | 检查 |
|------|------|------|------|------|
| 3 | 334 | 416 | `ef8c6e36` | 25/25 |
| 6（默认） | 652 | 842 | `49c3bd29` | 25/25 |
| 8 | 864 | 1126 | `a53ee229` | 25/25 |

---

## 10. 归档保护与图纸

`tools/check_archives.mjs` 实跑结果：

- Stage 16 目录 `git status` clean
- 5 张图纸（`plan_F1/F2/F3.svg`、`elevation_south.svg`、`section_B.svg`）逐个 SHA256 与 Stage 16 `validation/drawing_model.json` 比对：全部 `svg-ok unchanged`
- `main..HEAD` 提交数仅记录，不做修改

图号 E1–E6 对应 Stage 16 已归档图纸，本阶段**未重绘、未改动**；本阶段新增的是"结构体系"，不新增施工图，因此不产生 E7。

---

## 11. 渲染与哈希

| 项 | 值 |
|----|----|
| 样片 | `renders/six_storey_structural_systems_6s.mp4` |
| 规格 | H.264 / 1280×720 / 30 fps / 180 帧 / 6.000 s |
| 字节 | 1,143,983 |
| SHA256 | `7dac98237e73ab3239a6c92f6e8128525de3c2eae4d9afcfad96f41e37f62e49` |
| 关键帧 | 9 张（`renders/keyframes/`） |
| 体系图 | 6 张（`renders/systems/`） |
| 逐帧 | 180 张（`renders/frames/`，不入库，由 `--frames` 可重跑） |
| 清单 | `validation/render_manifest.json`（`ok=true`，逐文件 SHA256 + 尺寸，与编码记录一致） |

`renders/frames/` 约 23.5 MB，gitignore 处理，留痕方式：`validation/frame_manifest.json` 记录 180 帧的序号、路径、字节、SHA256；重跑 `capture_scene.mjs --frames` 可逐帧核对。

---

## 12. 复用与代码归属

| 能力 | 来源 | 复用方式 |
|------|------|---------|
| 单位/容差/几何哈希 | Stage 16 `src/core/units.js` | 相对路径 require / script |
| 轴网与分格 | Stage 16 `src/core/grid.js` | 同一份文件双端运行 |
| 面接触/AABB/搭接 | Stage 16 `src/validation/geometry.js` | 全部几何判定走它 |
| 板四边支承校验 | Stage 16 `src/validation/slab_support.js` | 直接调用，**未改一行** |
| Three.js | Stage 11 `src/three.min.js` | 同一份文件 |

本阶段新增（不复制旧核心逻辑）：`config/demo.js`、`src/core/model.js`、`src/validation/checks.js`、`src/systems/samples.js`、`src/scenes/demo_scene.*`、`tests/*`、`tools/*`。

唯一"重复"的是 `tests/browser_harness.mjs`：Stage 16 的 harness 把实验目录与 profile 路径写死，直接复用会把截图写回旧阶段目录（违反"不改归档"）。因此本阶段写一层薄粘合（起静态服务 + 启动无头 Chrome + CDP 截图），不含模型/校验/图纸逻辑，约 150 行。已在 §12 明确记录为"部分复用"。

---

## 13. 修复过程（保留失败记录）

| # | 现象 | 原因 | 修法 |
|---|------|------|------|
| 1 | 南/东立面出现"透视穿帮" | 模型 Z-up，Three 场景 Y-up，用 `root.rotation.x = −π/2` 旋转整棵树导致世界矩阵与背面剔除错乱 | 改为在 `box()` 内换轴：`BoxGeometry(sx, sz, sy)`、`position(x, z, −y)`；拆解位移改 `p.y += …` |
| 2 | 拆解状态第 6 层出画 | 相机距离固定 | `overview` 由可见构件包围盒推导 `dist = diag/(2·tan(fov/2))·1.18 + 2` |
| 3 | 室内结构全被板遮挡 | 楼板不透明 | 楼板/核心筒楼面固定 `alpha 0.34`；外围护/隔墙共用材质、随时间改 `opacity`，`transparent = a < 0.995` |
| 4 | T27/T31 "变异未被检出" | 模型是构建期闭包，对返回值浅拷贝再改数组，检查看不到 | 改为 `mutated(fn)`：每次 `build()` 后就地改内部数组 |
| 5 | 删踏步抛 TypeError 而非报错 | E1/E2 未处理缺失 | 加"缺失踏步/平台"防御分支，改为返回明确错误 |
| 6 | 电梯井壁与核心筒西壁体积重叠（A3 失败） | 井道初始位置偏西 300 mm | 井道内移到 x 7000–9000 |
| 7 | 核心筒楼面 N/S 板互相重叠 | S 板起始位置错 | S 板 x 收到 9200 |
| 8 | C3 核心筒楼面 z 向"无接触" | 板边与墙顶仅相切 | 板向墙内伸 100 mm 形成真实接触 |
| 9 | 楼梯中平台搭接关系指错墙 | 指向 `E-2`，实际贴 `E-1` | 改为 `CORE-W-S<n>-E-1` |
| 10 | D2/E6 把过梁段当墙段，报"不连续" | `-L` 段是门洞过梁，不参与竖向链 | 分组时 `/-L$/` 过滤 |
| 11 | 隔墙与剪力墙/次梁空间冲突 | 隔墙原在 C3 轴 | 移到 C2 轴 |
| 12 | PowerShell 内联 node -e 改写文件报 "Expected unicode escape" | 转义层数过多 | 所有文件改写改走编辑器工具，不再用 `node -e` 内联 replace |

`logs/` 中保留了上述过程里的失败执行（非全部，仅被 `run_with_log.mjs` 捕获的那些），不做删改。

---

## 14. 日志

| 日志 | 内容 | 退出码 |
|------|------|--------|
| `logs/node_tests.log` | Node 35 项全量 | 0 |
| `logs/browser_qa.log` | 浏览器 14 项 | 0 |
| `logs/drawings.log` | 图纸/归档只读校验（`check_archives.mjs`） | 0 |
| `logs/capture_keyframes.log` | 关键帧 + 剖切/平面 + 体系图 | 0 |
| `logs/capture_video.log` | 180 帧抓取 | 0 |
| `logs/render_ffmpeg.log` | ffmpeg 编码 | 0 |
| `logs/render_manifest.log` | 渲染清单与 SHA256 核对 | 0 |

每条日志由 `tools/run_with_log.mjs` 生成，包含：UTC+8 时间、主机名、Node 版本、cwd、完整命令行、stdout、stderr、退出码、耗时。失败也照写（`exit_code` 非 0 时保留 stderr）。根 `.gitignore` 已加 `!experiments/ArchitectureFoundation02/logs/*.log` 放行。

> 说明：`logs/` 中的日志对应本分支 `config` 与 `src` 的当前版本；若修改模型后未重跑，日志与 JSON 会失配，验收时以 `validation/render_manifest.json` 与 `logs/*.log` 的哈希/数量交叉核对。

---

## 15. 真实性等级

| 模块 | 等级 | 依据 | 未达到的原因 |
|------|------|------|-------------|
| ARCH-05 体系分类 | `GEOMETRY_VALIDATED` | 6 样本构件/关系几何自检、互不相同 | 体系"适用性"是定性知识，无量化判据 |
| ARCH-06 梁柱框架 | `STRUCTURE_VALIDATED` | 梁端真实落在柱面（独立重算）、主次梁层级、板四边支承 | 无节点构造、无刚接判定、无内力 |
| ARCH-07 剪力墙核心筒 | `STRUCTURE_VALIDATED` | 墙链连续、筒壁分段、开洞几何、身份判定 | 墙厚/位置为教学假设，无图纸 |
| ARCH-08 竖向连续 | `STRUCTURE_VALIDATED` | 柱链/墙链/井壁链三项独立重算 + 4 项负向 | 分段连接靠几何对接，无构造做法 |
| ARCH-09 楼梯电梯 | `STRUCTURE_VALIDATED` | 踏步/平台/井道/轿厢/层门几何全核对 | 轿厢位移是展示变换，非控制系统 |
| 拆解动画 | 未升级 | 纯渲染变换 | 非结构动力学 |

禁止项自检：未凭外观认定结构正确（全部走几何重算）；未凭名称认定支承（`A4` 校验两端真实存在 + `C1` 校验接触面）；未用视觉穿插代替连接（`A3` 体积比对）；未把教学参数当规范（§4 全部标注）；未把几何检查包装成承载力（无任何强度/配筋计算）；未把拆解当动力学（§15 明示）。

---

## 16. 新增 GAP

| 编号 | 内容 | 影响 | 建议阶段 |
|------|------|------|---------|
| GAP-109 | 教学假设参数（轴网/层高/截面/踏步/轿厢）无规范条文依据，未做地区差异（住宅/公建/抗震）区分 | 不能用作文档化设计依据 | 建筑进阶 |
| GAP-110 | 墙下基础、地下结构、地下室、筏板/桩基未建；核心筒仅到 ±0 独立基础 | 竖向传力链在基底处断 | 建筑进阶 |
| GAP-111 | 墙体结构身份由"类型标签 + 厚度阈值"判定，无工程图纸佐证 | 无法从几何反推真实结构身份 | 建筑进阶（需图纸或 BIM 数据） |
| GAP-112 | 梁柱节点仅几何接触，无节点域、无刚接/铰接判定、无钢筋构造 | 节点行为不可信 | 结构进阶 |
| GAP-113 | 拆解动画与轿厢位移为渲染变换/展示位移，非结构动力学、非电梯控制系统 | 不可作为施工模拟或运行仿真 | 动画进阶 / 控制仿真 |
| GAP-114 | ARCH 编号口径冲突：路线图 ARCH-05=地基基础 / ARCH-08=楼盖 / ARCH-09=竖向交通与屋顶，任务书 ARCH-05~09 另有定义 | 地基基础与楼盖板型本阶段未覆盖（见 GAP-110、GAP-107） | 文档收口（需统一编号或加映射表） |

历史 GAP 至 GAP-108，未覆盖、未改写。

> 口径说明：本阶段严格按第十七阶段任务书的 ARCH-05~09 定义执行（体系分类 / 梁柱框架 / 剪力墙核心筒 / 楼层竖向连续 / 楼梯电梯井）。路线图原定的"ARCH-05 地基基础""ARCH-08 楼盖板型"因此**未**在本阶段学习，已在 GAP-110、GAP-107、GAP-114 中显式登记，不假装覆盖。

---

## 17. 明确未做

- 承载力、配筋、刚度、位移、单向/双向板判定（GAP-107 未关闭）
- 门窗幕墙、女儿墙、屋顶构造、设备层/避难层/转换层
- 楼梯栏杆、梯梁、电梯导轨、缓冲器、机房
- 城市级规模、LOD、性能基线
- Stage 18 内容（未启动）

---

## 18. 复现

```powershell
cd experiments/ArchitectureFoundation02
node tools/run_with_log.mjs --log=logs/node_tests.log --node=tests/run_node_tests.js
node tools/run_with_log.mjs --log=logs/browser_qa.log --node=tests/run_browser_qa.mjs
node tools/run_with_log.mjs --log=logs/drawings.log --node=tools/check_archives.mjs
node tools/run_with_log.mjs --log=logs/capture_keyframes.log --node=tests/capture_scene.mjs
node tools/run_with_log.mjs --log=logs/capture_video.log --node=tests/capture_scene.mjs --frames
node tools/run_with_log.mjs --log=logs/render_ffmpeg.log --node=tests/encode_video.mjs
node tools/run_with_log.mjs --log=logs/render_manifest.log --node=tests/write_render_manifest.mjs
```

预期：Node 35/35、浏览器 14/14、`render_manifest.ok = true`、样片 SHA256 `7dac9823…7f62e49` 不变（同机同版本 ffmpeg）。

---

## 19. 文件清单

```text
experiments/ArchitectureFoundation02/
├── README.md
├── STAGE17_REPORT.md
├── config/demo.js
├── knowledge/{ARCH05_STRUCTURE_SYSTEMS,ARCH06_FRAME_STRUCTURE,ARCH07_SHEAR_WALL_CORE,
│              ARCH08_VERTICAL_CONTINUITY,ARCH09_VERTICAL_CIRCULATION}.md
├── src/core/model.js
├── src/validation/checks.js
├── src/systems/samples.js
├── src/scenes/demo_scene.html, demo_scene.js
├── tests/{browser_harness.mjs,run_node_tests.js,run_browser_qa.mjs,capture_scene.mjs,
│          encode_video.mjs,write_render_manifest.mjs,
│          node_test_results.json,browser_test_results.json}
├── tools/{run_with_log.mjs,check_archives.mjs}
├── logs/{node_tests,browser_qa,drawings,capture_keyframes,capture_video,render_ffmpeg,render_manifest}.log
├── renders/keyframes/*.png（9）
├── renders/systems/*.png（6）
├── renders/six_storey_structural_systems_6s.mp4
└── validation/{model_checks,keyframe_manifest,keyframe_runs,frame_manifest,render_encode,render_manifest}.json
```

`renders/frames/`（180 张）与 `tests/_qa_shots/` 为可重跑产物，已 gitignore，留痕见 `validation/frame_manifest.json` 与 `tests/browser_test_results.json`。

---

## 20. 结论

本阶段把"结构体系"从文字分类推进到**可计算的三维空间关系**：六类体系各有可渲染样本，六层教学建筑具备框架 + 剪力墙 + 核心筒 + 竖向交通的完整几何链，25 项检查全部依赖真实几何而非数量断言，12 项负向变异（含逐条抽掉 196 条板边关系）全部能被检出。

真实达到的是 `STRUCTURE_VALIDATED`；承载、构造、动力、控制都未做，不做任何越级声明。等待审核，不合并 `main`，不开始 Stage 18。