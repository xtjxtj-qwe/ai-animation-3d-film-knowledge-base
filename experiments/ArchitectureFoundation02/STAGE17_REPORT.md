# STAGE 17 阶段报告 · 建筑结构体系与竖向空间组织（ARCH-05～09）

- 仓库：`https://github.com/xtjxtj-qwe/ai-animation-3d-film-knowledge-base`
- 分支：`learning/architecture-foundation-02`（基于 Stage 16 归档 HEAD `412e078`）
- 实验目录：`experiments/ArchitectureFoundation02/`
- 综合项目：`Six-Storey-Structural-Systems-Demo`
- 未触碰：`main`（`2e09056`）、Stage 13/14/15/16 归档目录
- 状态：**待补充修正审核**（首轮审核提出 P0 楼梯几何、P1 渲染清单元数据、P1 核心筒楼面坐标参数化三项，已在 §21 修正；复审提出梯段支承无连续构件，已在 §22 改为梁式楼梯；第二次复审提出梯梁段间无连接构造，已在 §23 补内侧拼接板 + E8）
- **未**开始 Stage 18，**未**合并 `main`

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

### 5.1 构件（1348）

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
| stair_step（踏面板） | 144 | `STAIR-<s>-{A,B}-<k>` |
| stair_riser（踢面板） | 144 | `STAIR-<s>-{A,B}-<k>-R` |
| stair_stringer（锯齿形梯梁段） | 288 | `STAIR-<s>-{A,B}-STR-{1,2}-<k>` |
| stair_stringer_splice（内侧拼接板） | 264 | `STAIR-<s>-{A,B}-SPL-{1,2}-<k>` |
| lift_shaft_wall | 36 | `LIFT-W-S<n>-*` |
| lift_door | 12 | `LIFT-DOOR-S<n>-{1,2}` |
| lift_car | 1 | `LIFT-CAR` |

包围盒 `(-800, -800, -1500) ~ (20600, 19400, 23400)`，尺寸 21400 × 20200 × 24900 mm。模型哈希 **`7621a315`**（`STAGE17-FIX3` 前为 `77a5b717`／1084，`STAGE17-FIX2` 前为 `9b9ebbf9`／940，`STAGE17-FIX` 前为 `49c3bd29`／652）。

> 楼梯不再用"一级一个从楼面堆到该级顶部的实体块"表达：每级由踏面板 280×1200×60、踢面板 30×900×90、两侧锯齿形梯梁段 250–280×150×300 组成，接缝再由 200×12×150 内侧拼接板跨接，构件名即几何尺寸；构造类型为梁式楼梯（分段梁 + 连接板）。详见 §22–§23 与 `renders/compare/stair_before_after.png`（平面 / 侧面 / 三维 / 接缝局部）。

### 5.2 关系（1952）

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
| stair_tread_on_stringer | 288 | 每级踏面两端各一根梯梁托住（z 向面接触 150×280） |
| stair_stringer_segment_link | 264 | 锯齿梁段 k → k+1（每跑每侧 11 条，竖直接缝重叠 150） |
| stair_splice_on_stringer | **528** | 每块拼接板 2 条（分别指向前段与后段，y 向贴面，教学级连接表达） |
| stair_flight_base / top | 36 / 12 | 梯梁下端抵平台（每跑每侧 1 条 + 起步踢面 1 条）／末级踏面到达平台 |
| stair_landing_on_floor | 5 | 楼层平台由楼面支承 |
| shaft_wall_continues | 25 | 井壁逐层连续 |
| lift_door_in_opening | 12 | 层门在门洞内 |
| lift_car_in_shaft | 1 | 轿厢在井道内 |

体系归属：`foundation 16 / frame 325 / core 58 / envelope 24 / partition 12 / shear_wall 12 / circulation 637`（circulation 含 stair_step 144 + stair_riser 144 + stair_stringer 288 + landing 12 + 电梯 49）。

### 5.3 关系公式（不写死）

- 板边：`slab_on_beam = Σ(每层板数 × 4)`；层数、分格、筒体范围均由 `config` 推导。
- 梁端柱：`2 × 主梁数`（X 向 + Y 向）。
- 次梁端：`2 × 次梁数`。
- 柱连续：`(层数−1) × 柱数`，屋面层不再向上。
- 墙连续：按每道墙的分段数 − 1 累加。

3 层变体 → 419 关系；8 层变体 → 1134 关系，均自动推导，未出现 404/196 之类的硬编码（旧 Stage 16 公式 332 = 2×板数 已废弃）。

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
| E1 | 踢面逐级 | 26 个高差逐个 150（A-1…A-12 顶 → 中平台顶 → B-1…B-12 顶 → 上层楼面）；每级必须有踢面板，踢面板高 + 踏面厚 = 150，顶面贴踏面底、位于踏面前缘 |
| E2 | 踏面与梯段 | 踏面深 280、厚 60、宽 1200，不越井；逐级无缝；沿上行方向逐级升高（A 跑 +x、B 跑 −x，接反即报错）；梯段板 120 厚托住踏面底；同层楼梯构件两两无穿插 |
| E3 | 平台标高与搭接 | 中平台顶 = +1950（13×150）、楼层平台顶 = 楼层标高、平台板厚 = 踢面高 150；四处真实面接触（A-1 踢面↔LOW、B-1 踢面↔MID、A-12 踏面↔MID、B-12 踏面↔上层 LOW） |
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

- 双跑楼梯 6 套（每层 A/B 两跑，26 级 = 13 个竖向高差 × 2）
- 每级由踏面板 / 踢面板 / 梯段板三件组成（§5.1），平台板厚 = 踢面高，平台边缘自身构成该跑第 13 级踢面
- 电梯井 + 轿厢，层门 2 扇/层
- 核心交通空间 = 核心筒（楼梯井 + 电梯井 + 走道板），走道板范围由 `core.walk` 布局参数推导（§21.3）
- 冲突检查：F1–F4
- 负向：T29（删踏面）、T30（轿厢移出井道）、T36–T43（8 项楼梯几何变异）全部被检出

---

## 8. 三状态场景

| 状态 | 内容 | 浏览器验证 |
|------|------|-----------|
| A 完整建筑 | 外围护/隔墙可见（fade 到不透明），结构在内部 | B06 |
| B 结构裸露 | 外围护/隔墙隐藏，框架 + 剪力墙 + 核心筒 + 楼梯电梯可见 | B07 |
| C 分层拆解 | 6 层沿竖向分离，按 `levelIndex × 层高 × 1.15` 位移 | B08 |

时间线（180 帧 / 30 fps，`seekFrame` 纯函数，数值取自 `demo_scene.js` 的 `timeline()`）：

| 帧段 | phase | 真实发生的位移/材质变化 |
|------|-------|------------------------|
| 0–22 | A | 外围护/隔墙不透明，镜头环绕 |
| 22–42 | A→B | 外围护/隔墙透明度 1 → 0（真实透明变化），结构露出 |
| 44–78 | B | 核心筒自发光 44–70 渐显；轿厢 48–104 帧上行 7.8 m |
| 78–108 | B→C | 拆解量 0 → 1，各层沿 `levelIndex × 层高 × 1.15` 分离，构件组横向错开（frame/核 core ±1.35、circulation 0.7） |
| 108–142 | C | 拆解保持，可观察竖向连续性与构件层级；f090 关键帧即此段 |
| 138–168 | C→A2 | 轿厢回落；142–176 拆解量 1 → 0（楼层重新组合） |
| 168–180 | A2 | 外围护淡入，回到完整建筑 |

确定性：同帧两次求值位置完全一致（B09）；首帧≠拆解帧（B10）；第 60 帧介于两者之间、无跳变（B11）。

---

## 9. 测试结果

### 9.1 Node（57/57）

- 建模与几何：T01–T23（哈希稳定、生成顺序确定、四边支承、梁端/柱链/墙链独立重算、标高协调、无穿插、楼梯电梯、体系标记、六样本自检）
- 负向变异：T24–T33 + T36–T43（20 项）+ T47–T51（5 项梯段支承，见 §22）+ T52–T56（5 项段间连接，见 §23）
- 参数变体：T34–T35、T45（核心筒换平面尺寸）
- 正算：T46（梯梁链独立重算：24 条链 / 264 处接缝）、T57（264 块拼接板逐一验证 + 路径首尾）
- 元数据负向：T44（渲染清单模型信息）

| ID | 变异 | 必须失败于 | 结果 |
|----|------|-----------|------|
| T24 | 删某层一段柱 | D1 柱链连续 | ✅ 检出 |
| T25 | 筒壁错开 100 mm | D2 墙链连续 | ✅ 检出 |
| T26 | 主梁抬高 80 mm | B1 / C1 / C2 / A3 | ✅ 检出 |
| T27 | 板抬高 100 mm | C2 板梁标高 | ✅ 检出 |
| T28 | 逐条删除 196 条板边关系（每条都试） | C1 四边支承 | ✅ 196/196 检出 |
| T29 | 删任一级踏面 | E1 / E2 | ✅ 检出 |
| T30 | 轿厢移出井道 | E4 轿厢 | ✅ 检出 |
| T31 | 隔墙标成结构墙 | G1 体系标记 | ✅ 检出 |
| T32 | 板边关系指向错误梁 | C1 接触面 | ✅ 检出 |
| T33 | 回退"每板两条边梁"旧实现 | C1 四边支承 | ✅ 检出（负向对照） |
| T36 | 某级踏面抬高 30 mm | E1 逐级 150 | ✅ 检出 |
| T37 | 某级踏面底部压低 40 mm | E2 踏面厚度 | ✅ 检出 |
| T38 | 某级踏面做薄 20 mm | E2 踏面厚度 | ✅ 检出 |
| T39 | 删除一块踏面 | E1 缺失踏面 | ✅ 检出 |
| T40 | 删除一块踢面板 | E1 缺失踢面 | ✅ 检出 |
| T41 | 第一跑镜像（上行方向接反） | E2 方向 | ✅ 检出 |
| T42 | 某级踏面横移 40 mm（缝隙） | E2 逐级无缝 | ✅ 检出 |
| T43 | 中间平台抬高 40 mm | E3 平台标高 | ✅ 检出 |
| T44 | 清空 / 置 0 / 改错渲染清单模型元数据 | 渲染清单必须判失败 | ✅ 4 个坏清单全部 exit=1 |
| T45 | 核心筒平面换成 6400–13600 / 壁 220 | 27 项必须全过且楼面范围随之变化 | ✅ 27/27，楼面分界随之改变 |
| T46 | 正算：每跑两侧梯梁 12 段链 + 两端连接 | 不允许失败 | ✅ 24 条链 / 264 处接缝全部成立 |
| T47 | 删除一段梯梁 | E7 支承路径 | ✅ 检出（11/12 段、链断） |
| T48 | 一段梯梁下移 60 mm | E7 支承路径 | ✅ 检出（梁顶 ≠ 踏面底） |
| T49 | 起步段梯梁沿 x 挪 200 mm | E7 下端连接 | ✅ 检出（未抵平台、接缝断开） |
| T50 | 删除某一跑一整侧梯梁 | E7 支承路径 | ✅ 检出（12 段缺失） |
| T51 | 某级踏面沿 y 挪出支承范围 | E7 每级支承 | ✅ 检出（接触面积 0，原因限定为支承缺失） |
| T52 | 删除一块段间拼接板 | E8 段间连接 | ✅ 检出（断点 x/z + 缺失板 ID） |
| T53 | 拼接板沿 y 移出接触 60 mm | E8 贴面接触 | ✅ 检出（双侧均"无有效贴面接触"） |
| T54 | 拼接板缩到单侧覆盖 40 mm | E8 覆盖范围 | ✅ 检出（40 < 60） |
| T55 | 拼接板减薄到 2 mm | E8 板厚 | ✅ 检出（2 < 6 + 尺寸与参数不一致） |
| T56 | 删除中段梯梁（验证断点定位） | E8 路径完整 | ✅ 检出（给出缺失段 ID 与 x≈/z≈ 坐标） |
| T57 | 正算：264 块拼接板逐一验证 | 不允许失败 | ✅ 全部通过，最小单侧覆盖 100 mm / 竖向 150 mm |

T28 与 T36–T43 是本阶段最关键的证据：都不是数量断言，而是真实几何变异——逐条抽掉 196 条边关系、逐个改动踏面标高/厚度/位置/方向/平台，每次都必须让对应检查报错。

### 9.2 浏览器（14/14）

B01 加载构建 / B02 哈希一致 / B03 构件关系数量一致 / B04 板边关系 = 板数×4 / B05 浏览器内 27 项检查全过 / B06–B08 三状态 / B09–B11 帧确定性 / B12 剖切 / B13 六样本渲染 / B14 无页面异常。

Node 与浏览器共用同一份 `model.js`、`checks.js`、`units.js`、`grid.js`、`slab_support.js`，哈希同为 `7621a315`（B02 实测一致）。

### 9.3 参数变体

| 变体 | 构件 | 关系 | 哈希 | 检查 |
|------|------|------|------|------|
| 3 层 | 682 | 971 | `67ea4142` | 27/27 |
| 6 层（默认） | 1348 | 1952 | `7621a315` | 27/27 |
| 8 层 | 1792 | 2606 | `e106d31f` | 27/27 |
| 核心筒换平面（6400–13600 / 壁 220） | 1348 | 1952 | `48a6960c` | 27/27，楼面分界随布局改变 |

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
| 字节 | 1,150,829 |
| SHA256 | `648b0afc946417c2ed782007f78451bb9df7db95444c19b43d0e312bfe2be64d` |
| 关键帧 | 9 张（`renders/keyframes/`） |
| 体系图 | 6 张（`renders/systems/`） |
| 楼梯前后对比 | `renders/compare/stair_before_after.png`（+ 平面/侧面/三维/接缝局部 8 张 SVG，由 `tests/stair_compare.mjs` 从两版模型投影生成） |
| 逐帧 | 180 张（`renders/frames/`，不入库，由 `--frames` 可重跑） |
| 清单 | `validation/render_manifest.json`（`ok=true`，`model = 7621a315 / 1348 / 1952`，逐文件 SHA256 + 尺寸，与编码记录一致） |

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
| `logs/node_tests.log` | Node 45 项全量 | 0 |
| `logs/browser_qa.log` | 浏览器 14 项 | 0 |
| `logs/drawings.log` | 图纸/归档只读校验（`check_archives.mjs`） | 0 |
| `logs/capture_keyframes.log` | 关键帧 + 剖切/平面 + 体系图 | 0 |
| `logs/capture_video.log` | 180 帧抓取 | 0 |
| `logs/render_ffmpeg.log` | ffmpeg 编码 | 0 |
| `logs/render_manifest.log` | 渲染清单与 SHA256 核对 | 0 |
| `logs/stair_compare.log` | 楼梯几何修正前后对比图生成 | 0 |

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
| GAP-115 | 屋面板未开楼梯洞口：顶层第 6 跑末级踏面顶 = 屋面底 −30 mm，顶层"到达"由屋面板边缘（120 厚）与 30 mm 收口承担，未建洞口与屋面出屋面构造 | 顶层楼梯与屋面的真实关系不完整（E3 只核对 `roof.bottom − 末级踏面顶 = 踢面 − 板厚`） | 建筑进阶（屋面与洞口） |

历史 GAP 至 GAP-108，未覆盖、未改写。

> 口径说明：本阶段严格按第十七阶段任务书的 ARCH-05~09 定义执行（体系分类 / 梁柱框架 / 剪力墙核心筒 / 楼层竖向连续 / 楼梯电梯井）。路线图原定的"ARCH-05 地基基础""ARCH-08 楼盖板型"因此**未**在本阶段学习，已在 GAP-110、GAP-107、GAP-114 中显式登记，不假装覆盖。

---

## 17. 明确未做

- 承载力、配筋、刚度、位移、单向/双向板判定（GAP-107 未关闭）
- 门窗幕墙、女儿墙、屋顶构造、设备层/避难层/转换层；屋面楼梯洞口（GAP-115）
- 楼梯栏杆、电梯导轨、缓冲器、机房；梯梁虽已建立（两侧锯齿形，见 §22），但只是几何支承构件，不是配筋计算的梁（无内力、无箍筋、无锚固）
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
node tools/run_with_log.mjs --log=logs/stair_compare.log --node=tests/stair_compare.mjs
node tools/run_with_log.mjs --log=logs/manifest_negative.log --node=tests/manifest_negative.mjs
```

预期：Node 57/57、浏览器 14/14、`render_manifest.ok = true` 且 `model = 7621a315 / 1348 / 1952`、样片 SHA256 `648b0afc…fe2be64d`（同机同版本 ffmpeg）。

`write_render_manifest.mjs` 现在支持 `--keyframes= --checks= --out=`，并在模型信息为 null / 0 / 与 `model_checks.json` 不一致时直接 exit 1。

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
│          encode_video.mjs,write_render_manifest.mjs,manifest_negative.mjs,stair_compare.mjs,
│          node_test_results.json,browser_test_results.json}
├── tools/{run_with_log.mjs,check_archives.mjs}
├── logs/{node_tests,browser_qa,drawings,capture_keyframes,capture_video,render_ffmpeg,
│         render_manifest,stair_compare}.log
├── renders/keyframes/*.png（9）
├── renders/systems/*.png（6）
├── renders/compare/{stair_before_after.png,stair_before.svg,stair_after.svg,stair_before_after.html}
├── renders/six_storey_structural_systems_6s.mp4
└── validation/{model_checks,keyframe_manifest,keyframe_runs,frame_manifest,render_encode,
                render_manifest,manifest_negative_results,stair_compare}.json
```

`renders/frames/`（180 张）与 `tests/_qa_shots/` 为可重跑产物，已 gitignore，留痕见 `validation/frame_manifest.json` 与 `tests/browser_test_results.json`。

---

## 20. 结论

本阶段把"结构体系"从文字分类推进到**可计算的三维空间关系**：六类体系各有可渲染样本，六层教学建筑具备框架 + 剪力墙 + 核心筒 + 竖向交通的完整几何链，25 项检查全部依赖真实几何而非数量断言，20 项负向变异（含逐条抽掉 196 条板边关系、8 类楼梯几何破坏、4 类渲染清单元数据破坏）全部能被检出。

首轮审核指出的三个问题已在 `STAGE17-FIX` 修正：楼梯从"每级堆到顶的实体块"改成踏面板 / 踢面板 / 梯段板三件套；渲染清单不再继承 `null / 0` 的模型信息（不一致即失败）；核心筒楼面坐标由布局参数推导并新增换尺寸变体。详见 §21。

真实达到的是 `STRUCTURE_VALIDATED`；承载、构造、动力、控制都未做，不做任何越级声明。等待审核，不合并 `main`，不开始 Stage 18。

---

## 21. STAGE17-FIX 补充修正（针对首轮审核意见）

### 21.1 P0 楼梯三维几何：从"堆叠实体块"到踏面/踢面/梯段板

原实现（`model.js` 第 320–331 行）对每一级 `k` 生成一个从本层楼面 `z0` 到 `z0 + k×150` 的长方体，第一跑从 `z0` 起、第二跑从中间平台起。构件名叫 `stair_step`，实际几何却是"楼面到该级顶部的整块实体"——高度 150…1800 mm 逐级递增，体积合计 3.931 m³/跑。

现改为每级三个独立构件，尺寸即名称：

| 构件 | ID | 尺寸（mm） | 说明 |
|------|----|-----------|------|
| 踏面板 | `STAIR-<s>-{A,B}-<k>` | 280 × 1200 × 60 | 顶面 = 该级标高 `z_k` |
| 踢面板 | `STAIR-<s>-{A,B}-<k>-R` | 30 × 1200 × 90 | 顶面顶住踏面底，组合踢面 = 90 + 60 = 150 |
| 梯段板 | `STAIR-<s>-{A,B}-<k>-W` | 250 × 1200 × 120 | 从踏面前缘退让 30 起，托在踏面下，随行进方向逐级错台 |

平台口径：`landing_thickness` = 踢面高 = 150（平台边缘自身构成该跑第 13 级踢面）；LOW 平台向东伸 30 mm 托住 A 跑起步踢面板，MID 平台向西伸 30 mm 托住 B 跑起步踢面板——四处衔接都是 30 × 1200 的真实面接触，不是贴边。

对比证据（同一份模型数据投影，非手绘示意图）：`renders/compare/stair_before_after.png`，数据见 `validation/stair_compare.json`。

| 项 | 修正前 `49c3bd29` | 修正后 `9b9ebbf9` |
|----|------------------|------------------|
| 一跑构件数 | 13（12 踏步 + 平台） | 37（12 踏面 + 12 踢面 + 12 梯段板 + 平台） |
| 单级最高构件 | 1800 mm（从楼面堆起） | 150 mm（踏面顶 − 踏面底 60 / 踢面 90） |
| 踏面体积合计 | 3.931 m³ | 0.242 m³ |
| 踢面尺寸一致性 | 无独立踢面 | 全部 30 × 1200 × 90，高 + 踏面厚 = 150 |

修正后新增参数（`config/demo.js`）：`tread_thickness 60`、`riser_thickness 30`、`waist_thickness 120`、`landing_thickness 150`，并加 `validate()` 校验 `E_STAIR_TT/RT/WT/LT/SPAN/WELL_DEPTH`——取值不合理（如 `landing_thickness ≠ riser`、梯段长度 ≠ (层高/踢面/2−1)×踏面、井深不足 2 个梯段宽 + 梯间）直接拒绝构建，而不是默默生成错几何。

检查重写：E1（26 个高差逐个 150、踢面板存在且高+踏面厚=150、贴踏面前缘）、E2（踏面 280/60、逐级无缝、沿上行方向逐级升高、梯段板托底、同层楼梯构件两两无穿插）、E3（平台标高与板厚、四处真实面接触）。负向测试 8 项（T36–T43）逐项对应"改高度 / 改底部标高 / 改厚度 / 删踏面 / 删踢面 / 反向 / 缝隙 / 平台错位"，全部被对应检查检出，且不靠构件数量断言。

### 21.2 P1 渲染清单模型元数据

根因：`capture_scene.mjs` 在遍历完 6 个体系样本页之后才读 `getInfo()`，而样本页隐藏 HUD、模型是 sample，于是 `keyframe_manifest.json` 里 `model.hash = null`、`components/relations = 0`；`write_render_manifest.mjs` 只是把这份元数据搬过去，仍然 `ok = true`。

修法：
1. `capture_scene.mjs` 在主场景 `waitReady` 后立刻取 `info`，并校验 `hash` 为 8 位十六进制、`components/relations > 0`，否则直接抛错；关键帧清单写入 `{hash, components, relations, checks, three, scene_phase}`。
2. `write_render_manifest.mjs` 重写：支持 `--keyframes/--checks/--out`，逐项校验 hash 格式、数量为正整数、与 `model_checks.json` 的 `model.{hash,components,relations}` 完全一致、`model_checks.summary.ok === true`；任一不符即写入 `errors` 并 `exit 1`。
3. 新增 `tests/manifest_negative.mjs`（T44）：从真实清单派生 4 份坏清单，逐个 spawn 生成脚本并要求 `exit = 1`，再用真实清单要求 `exit = 0`：

| 坏例 | 变异 | 结果 |
|------|------|------|
| M1-NULL-MODEL | `model` 整体置空 | detected（"关键帧清单缺少 model 元数据"） |
| M2-ZERO-COUNTS | `components/relations` 置 0 | detected（4 条错误，含与 model_checks 不一致） |
| M3-HASH-MISMATCH | hash 改 `00000000` | detected |
| M4-COUNT-MISMATCH | components 改 939 | detected |

结果文件：`validation/manifest_negative_results.json`（`ok: true`，正向 `exit 0`）。当前 `validation/render_manifest.json` 为 `ok = true`、`model = 9b9ebbf9 / 940 / 848`，与 `validation/model_checks.json` 一致。

### 21.3 P1 核心筒楼面坐标参数化

原 `model.js` 第 221–225 行在核心筒楼面生成逻辑里写死 `9200`、`9700`。现改为由布局推导，写进 `p.derived.core_walk`：

```text
split_x = lift.void.x1 + lift.wall                       （默认 9000 + 200 = 9200）
N: x [split_x, core.x1 − embed] × y [well.y1, core.y1 − embed]
S: x [core.x0 + wall, split_x]  × y [well.y1, lift.void.y0 − lift.wall + embed]
```

默认参数下得到 `N: x 9200–13100 × y 9350–11900`、`S: x 6800–9200 × y 9350–9700`，与修正前的几何位置一致（关系与 C3 检查未改），但数值不再散落在生成逻辑里。新增 `core.walk.embed = 100`（板伸入墙内形成真实接触的深度），并校验 `E_CORE_WALK_EMBED`（须 > 0 且 < 墙厚）与 `E_CORE_WALK_N/S`（推导出的矩形必须为正，否则明确报"该布局组合不支持"，而不是生成负尺寸板）。

变体验证（T45）：核心筒改为 `6400–13600 / 6400–12200`、壁 220、门洞相应调整，模型 940 构件 / 848 关系 / 哈希 `1b422ba8`，25 项全过，且楼面分界随布局改变（不再是 9200）。

### 21.4 全量回归（本轮实跑）

| 项 | 结果 | 证据 |
|----|------|------|
| Node | 45/45 | `tests/node_test_results.json`、`logs/node_tests.log` |
| 结构检查 | 25/25 | `validation/model_checks.json`（`model 9b9ebbf9 / 940 / 848`） |
| 浏览器 QA | 14/14，哈希与 Node 一致 | `tests/browser_test_results.json`、`logs/browser_qa.log` |
| 参数变体 | 3 层 / 6 层 / 8 层 / 核心筒换尺寸 全部 25/25 | §9.3、T34/T35/T45 |
| 归档保护 | `protected_violations = 0`，5 张图纸 `unchanged` | `logs/drawings.log` |
| 关键帧 + 体系图 | 9 + 6 张重抓 | `logs/capture_keyframes.log`、`validation/keyframe_manifest.json` |
| 逐帧 | 180 帧重抓 | `logs/capture_video.log`、`validation/frame_manifest.json` |
| 编码 | 1,149,359 B / `973bad97…ebd54789` / h264 1280×720 30fps 6.000 s | `logs/render_ffmpeg.log`、`validation/render_encode.json` |
| 渲染清单 | `ok = true` | `logs/render_manifest.log`、`validation/render_manifest.json` |
| 楼梯对比图 | 生成成功 | `logs/stair_compare.log`、`renders/compare/*` |

未退化确认：梁柱（B1/B2/B3）、墙链（D2）、板四边支承（C1，196 条关系逐条仍成立）、体系标记（G1）在本轮 25 项与 45 项测试中全部保持通过；楼梯改动只新增了 `stair_riser` / `stair_waist` 两个类型与相应的 F2/F3/G1 白名单，未放宽任何既有判定。

### 21.5 本轮修正过程记录（保留失败）

| # | 现象 | 原因 | 修法 |
|---|------|------|------|
| 13 | 删掉旧踏步循环后 A3 仍报重叠 | 新循环被插在旧循环之前，旧 12 级大块仍在 | 删除旧循环体后重新构建 |
| 14 | T45 得到 NaN | 变体里没写 `lift.wall` | 取默认 `params.lift.wall` |
| 15 | 变体首版把楼梯井压到基础 / 嵌进筒壁 | `well.y0 = 6600` 落在 6400–6620 筒壁内，`well.x0 = 6620` 使 LOW 平台压到 `FND-2B` | 井道收到 `6800–12960 / 6620–9170`，梯段 `7800–11160` |
| 16 | T44 一直红 | 用的还是旧的 `null / 0` 关键帧清单 | 先重抓关键帧，再跑 T44 |
| 17 | 对比图标签互相压字、画布下方留白 | 三个标注统一 x 坐标、viewport 过高 | 逐个指定标注 x，viewport 收到 1880×648 |

失败执行仍保留在 `logs/`，未删改；本轮所有日志由 `tools/run_with_log.mjs` 覆盖写入，含命令行、stdout、stderr、退出码与耗时。

### 21.6 本轮新增 GAP

`GAP-115`：屋面板未开楼梯洞口，顶层第 6 跑末级踏面顶 = 屋面底 −30 mm，顶层"到达"由屋面板边缘 + 30 mm 收口承担；未建洞口与出屋面构造。已在 `00_Overview/GAPS.md` 与 §16 登记。GAP-109～114 全部保留，未关闭任何一个。

### 21.7 提交

本轮修正分两个提交，均在本分支 `learning/architecture-foundation-02`：

1. **代码与证据提交**：`936a5429dc9f26bf0ef9e9b1b90360f34b7252bc` — `config/ src/ tests/ logs/ renders/ validation/`（含楼梯对比图、清单负向结果、8 份日志、重编码样片）
2. **文档提交**：本报告、`README.md`、`knowledge/ARCH06|08|09`、`00_Overview/*`、根 `.gitignore`（父提交为上面的代码提交；本报告随该提交入库，无法自指自身 SHA）

`main` 未改动（仍 `2e09056`），Stage 13–16 归档目录 `git status` clean，未合并、未启动 Stage 18。

---

## 22. STAGE17-FIX2 梯段支承结构修正（针对复审）

### 22.1 复审指出的问题

上一轮的"梯段板"`stair_waist` 是**每级一块 250×1200×120 的水平垫块**，块与块之间在 x 方向还留 30 mm 缝隙：它托住了本级踏面，但既不是连续斜向梯段板，也不是梯梁，更没有侧向支承关系；`E2` 只验证"每块垫块托住对应踏面"，无法发现"整段梯段没有连续支承路径"。

### 22.2 构造类型的学习与选择

| 类型 | 主要传力构件 | 踏步支承方式 | 结论 |
|------|------------|------------|------|
| 板式楼梯 | 整块斜向梯段板 | 踏步坐在斜板上，板两端支承于平台梁/平台板 | 未采用 |
| 梁式楼梯 | 两侧（或单侧）斜梯梁 + 踏步板 | 踏步板两端搁在梯梁上，梯梁两端支承于平台 | **采用（锯齿形梯梁）** |
| 悬挑/无梁 | 单侧梯梁或墙 | 踏步悬挑 | 不适用（双跑居中井道） |

未采用板式的技术原因（已如实记入 ARCH-09 §1.1 与 GAP-116）：验证内核 `ArchitectureFoundation01/src/validation/geometry.js` 只有 AABB（`spanOverlap/pair/contact/containedIn`），A3 用 AABB 交集体积判穿插（阈值 1000 mm³）。旋转棱柱的 AABB 包围盒会与所有踏面、平台产生巨大虚假体积，A3 必然误报；同时斜面顶面与水平踏面底只能线接触（面积 0），`contact()` 判不出面接触，斜面端部与平台竖向侧面同样无法形成面接触。要建真斜板必须自建 OBB/SAT 层并改写 A3/F2/F3 的语义，等于把"无未声明穿插"的判定降级——因此本轮不这么做，而是选梁式并把偏差登记为缺口。

### 22.3 几何实现

| 构件 | ID | 尺寸 | 说明 |
|------|----|------|------|
| 踏面 | `STAIR-<s>-<F>-<k>` | 280 × 1200 × 60 | 顶面 = 该级标高；尺寸与标高与上一轮完全一致，未改 |
| 踢面 | `…-<k>-R` | 30 × 900 × 90 | 宽度收为净宽 900（= 1200 − 2×150），夹在两梁之间，不碰井壁 |
| 梯梁段 | `…-STR-<1|2>-<k>` | 250–280 × 150 × 300 | 梁顶 = 该级踏面底；A 跑 k=1 从平台外皮 `fx0+30` 起，B 跑 k=1 止于中间平台西面 |
| 平台 | `…-LOW` / `…-MID` | 厚 150 | 未改；边缘仍构成第 13 级踢面 |

支承链成立的条件（写进参数校验而不是靠"应该没问题"）：

1. 梁高 300 > 踢面 150 ⇒ 相邻梁段在竖直接缝处 z 向重叠 300 − 150 = **150 mm**、x 向平面相接 ⇒ 面接触 150×150，12 段首尾相接；
2. 梁段 1 的端面抵在平台竖向侧面上（z 向重叠 150 = 平台板厚），形成 150×150 面接触，不是贴边；
3. 每级踏面两端各压在梁顶（150×280），两级支承；
4. 上端经末级踏面与到达平台相接：A 跑 → 中间平台底，B 跑 → 上层楼层平台底（顶层按 GAP-115 只核对末级踏面标高）。

新增参数约束：`E_STAIR_STR_W`（两侧梁宽之和 < 梯段宽，保证踢面有净宽可放）、`E_STAIR_STR_D`（梁高 > 踢面高，否则接缝不重叠、链必然断）。删除了 `waist_thickness`。

### 22.4 检查 E7（26 项中的新增一项）

`E7-STAIR-STRINGER-PATH` 的判定全部为逐段几何计算，不看构件数量：

| 判定 | 做法 |
|------|------|
| 段间连续 | 相邻段 `contact()` 必须是 x 轴、面积 > 0、间隙 ≤ 1 mm；梁顶逐级上升 = 踢面 150 |
| 下端连接 | 梁段 1 与起始平台 x 向面接触（A→LOW，B→MID） |
| 上端连接 | A 跑末级踏面 ↔ 中间平台；B 跑末级踏面 ↔ 上层楼层平台（z 向面接触） |
| 每级支承 | 每级踏面与两根梁各一次 z 向面接触，面积 ≥ 梁宽 × 200（实际 150×280 = 42000） |
| 无穿插 | 梯梁 × `slab`/`core_floor`/`wall_core`/`lift_shaft_wall`/两块平台，AABB 体积 > 1000 mm³ 即失败 |

同时 `E2` 改为抽检梁宽/梁高/梁顶（不再找 `-W`），F2 楼梯井白名单、F3 楼梯构件集合、G1 `circulationTypes` 全部由 `stair_waist` 换成 `stair_stringer`；`demo_scene.js` 的 `PALETTE` 同步换色，避免渲染时楼梯少一类构件。

### 22.5 负向测试（T46–T51）

| ID | 变异 | 必须失败于 | 结果 |
|----|------|-----------|------|
| T46 | 正算：每跑两侧 12 段链 | — | ✅ 24 条链 / 264 处接缝全部成立，梁高 300 > 踢面 150 |
| T47 | 删除 `STAIR-3-A-STR-1-6` | E7 | ✅ 检出（11/12 段、链断） |
| T48 | `STAIR-2-B-STR-2-8` 下移 60 mm | E7 | ✅ 检出（梁顶 ≠ 踏面底、上段接缝断开） |
| T49 | `STAIR-4-A-STR-1-1` 沿 x 挪 200 mm | E7 | ✅ 检出（未抵平台 + 与第 2 段断开） |
| T50 | 删除 `STAIR-5-A-STR-2-*` 整侧 12 段 | E7 | ✅ 检出（12 段缺失） |
| T51 | `STAIR-2-A-7` 沿 y 挪 300 mm 出支承范围 | E7 | ✅ 检出（接触面积 0），并额外断言失败原因必须含"未被…托住"，防止靠别的错误蒙对 |

未放宽任何既有断言：T15–T17 只把"梯段板托底"换成"两侧梯梁托底"，E1/E3 的标高与衔接判定原样保留；45 项旧测试全部仍在跑并通过。

### 22.6 全量回归（本轮实跑）

| 项 | 结果 | 证据 |
|----|------|------|
| Node | **51/51** | `tests/node_test_results.json`、`logs/node_tests.log` |
| 结构检查 | **26/26** | `validation/model_checks.json`（`model 77a5b717 / 1084 / 1424`） |
| 浏览器 QA | **14/14**，哈希与 Node 一致（`77a5b717`），浏览器内 26/26 | `tests/browser_test_results.json`、`logs/browser_qa.log` |
| 参数变体 | 3 层 550/707 `5c9830bf`、8 层 1440/1902 `6cd11ad9`、核心筒换尺寸 1084/1424 `0486b1c6`，全部 26/26 | §9.3、`logs/node_tests.log` |
| 归档保护 | `protected_violations = 0`，5 张图纸 `unchanged` | `logs/drawings.log` |
| 关键帧 + 体系图 | 9 + 6 张重抓 | `logs/capture_keyframes.log`、`validation/keyframe_manifest.json` |
| 逐帧 | 180 帧重抓 | `logs/capture_video.log`、`validation/frame_manifest.json` |
| 编码 | 1,149,319 B / `74948be6…f538a483` / h264 1280×720 30fps 6.000 s | `logs/render_ffmpeg.log`、`validation/render_encode.json` |
| 渲染清单 | `ok = true`，`model = 77a5b717 / 1084 / 1424` | `logs/render_manifest.log`、`validation/render_manifest.json` |
| 清单负向 | 4 个坏清单全部 exit 1，真实清单 exit 0 | `logs/manifest_negative.log`、`validation/manifest_negative_results.json` |
| 三视图对比 | 平面 / 侧面 / 三维 × 前后两版 | `logs/stair_compare.log`、`renders/compare/*` |

未退化确认：梁柱（B1/B2/B3）、墙链（D2）、板四边支承（C1，196 条关系逐条仍成立）、体系标记（G1）、井道与层门（E4–E6）在 26 项与 51 项测试中全部保持通过；本轮只替换了楼梯支承类型的白名单与新增 E7，未改动任何既有判定的严格度。

### 22.7 修正过程记录（保留失败）

| # | 现象 | 原因 | 修法 |
|---|------|------|------|
| 18 | E7 首跑报 `S1A 上端 STAIR-1-A-12 未接到 STAIR-2-LOW` | 把 A 跑的到达面写成"上层楼层平台"，实际 A 跑到达的是本层中间平台 | 按跑区分：A → 本层 MID，B → 上层 LOW |
| 19 | 用 PowerShell `-replace` 批改 `checks.js` 时整文件被压成一行，注释吃掉后续代码 | `Set-Content -NoNewline` 把数组拼成一行 | `git checkout` 恢复后改用编辑器逐处替换；此后所有源码修改不再走 shell 文本处理 |
| 20 | T46 首跑"梯梁总升高异常" | 断言按 12 个踢面算，链首到尾实际只有 11 个级差 | 断言改为 `(nT−1) × 踢面` |
| 21 | T44 变红（M4 报 939 ≠ 1084） | 关键帧/渲染清单还是上一轮的 `9b9ebbf9 / 940` | 先重抓关键帧、重编码、重生成清单，再跑 T44 |
| 22 | 对比图取旧版模型时报 `E_STAIR_STR_W/STR_D 梯梁宽 undefined` | 两版 `model.js` 共用 `ARCHKB.demoParams` 全局缓存，旧 config 串到新模型上 | 每次 require 前清 `ARCHKB.demoParams`，并让旧版用同提交的 `_legacy_demo.js` |
| 23 | 平面图看不出差异、三维图两者相似 | 踏面不透明盖住了下方支承；页面高度过大留白 | 踏面半透明、支承构件不透明；viewport 收到 1860×1420 |

失败执行保留在 `logs/`，未删改。

### 22.8 本轮新增 GAP

`GAP-116`：连续斜向梯段板/斜梁未建，现为锯齿形阶梯近似；根因是验证内核只有 AABB，缺 OBB/SAT 与斜平面面积接触判定。已写入 `00_Overview/GAPS.md`（P1）与 ARCH-09 §1.1。`GAP-109~115` 全部保留，`GAP-114`（编号口径）与 `GAP-115`（屋面楼梯洞口）明确不得删除。

### 22.9 提交

本轮在本分支 `learning/architecture-foundation-02` 继续提交，`main` 未改、未合并、未启动 Stage 18。

| 状态 | 说明 |
|------|------|
| 分支 | `learning/architecture-foundation-02` |
| 代码与证据提交 | `7b96c9a23647b5e3f5d993e678378a72dada023b`（`config/ src/ tests/ logs/ renders/ validation/`，含三视图对比、重抓关键帧与 180 帧、重编码样片、重生成清单） |
| 文档提交 | 本报告、`README.md`、`knowledge/ARCH06|09`、`00_Overview/{INDEX,CHANGELOG,GAPS}`（父提交为上面的代码提交；报告无法自指自身 SHA） |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变） |
| Stage 16 归档 | `412e078af6bab4b99cd69f346b40bfb168ff7010`（未变，`git status` clean） |
| 模型 | 1084 构件 / 1424 关系 / `77a5b717` |
| 审核状态 | **待补充修正审核**（未标为正式通过；`STAGE17-FIX3` 后仍为该状态） |

---

## 23. STAGE17-FIX3 梯梁段间连接构造与连续支承真实性（针对第二次复审）

### 23.1 复审指出的问题

`STAGE17-FIX2` 的锯齿形梯梁虽然 12 段首尾相接、`E7` 也判了段间面接触，但**每段仍是独立长方体，段与段只有几何端面接触**，模型里没有任何连接构件；"连续支承"只体现在关系表标签上。`E7` 检查的是"每块支承板托住对应踏面 + 段间接触"，没有检查"接缝处是否真的存在连接构造"。

### 23.2 两种表达方式的评估

| 方案 | 内容 | 结论 |
|------|------|------|
| A 一体式锯齿形梯梁 | 每侧一个连续锯齿梁体，上缘逐级形成踏步支承面，从下平台连续延伸到上平台 | **不可行**。构件 schema 是"一构件 = 一个 AABB"，几何内核 `ArchitectureFoundation01/src/validation/geometry.js` 只有 AABB 的 `spanOverlap / pair / contact / containedIn`，`A3` 以 AABB 交集体积 > 1000 mm³ 判穿插。连续锯齿体只能是单一非轴对齐实体（schema 不支持），或用多个盒子拼成"一体"——后者在 A3 眼里仍是多构件叠合，会被判穿插。按用户给定规则"优先评估 A，不支持则采用 B 并如实记录局限"，转向 B。 |
| B 分段式梯梁 + 显式连接构造 | 保留 12 段/侧，每处接缝加一块真实存在于模型中的连接板，并验证板与两侧梁段的接触、位置与覆盖 | **采用**（内侧拼接板 `stair_stringer_splice`） |

### 23.3 几何实现与碰撞推演

| 项 | 值 |
|----|----|
| 板尺寸 | 200（x）× 12（y）× 150（z），参数 `stringer.splice = { thickness: 12, length: 200 }` |
| 板位 | 贴梯梁**内侧腹板面**：side1 梁 y `ay0…ay0+150` → 板 y `ay0+150…ay0+162`；side2 梁 y `ay1−150…ay1` → 板 y `ay1−162…ay1−150` |
| 接触 | 与两侧梁段均为 y 向**零体积面接触**，单侧面积 100 × 150 = 15 000 mm²（不靠体积叠合冒充连接） |
| 竖向范围 | 板高 150 = 梁高 300 − 踢面 150，正好覆盖接缝重叠区；板顶 = 该级踏面底 |
| 数量 | 6 层 × 2 跑 × 2 侧 × 11 处 = **264 块**；关系 `stair_splice_on_stringer` 2 条/块 = **528 条** |

为什么不用另外两种摆法（都已推演并排除，记在此处避免重复试错）：

- **跨缝夹在两段之间的薄板**（x 向 ±6）：与两段各有 6 × 150 × 150 = 135 000 mm³ 体积重叠，违反"无未声明穿插"，`A3`/`E2` 必报；
- **外侧贴板**（y `ay0−12…ay0`）：落在楼梯井 y0 = 6800 之外的筒壁内（核心筒壁 6600…6800），穿墙。

碰撞逐项推演：板 z 上限 = 该级踏面底，低于下一级踢面板底与下一级踏面底，故不与踢面/踏面体积重叠；板 x ±100 不触及踏面前缘 30 宽的踢面板区间（A 跑在 `xf…xf+30`，B 跑在 `xf+tread−30…xf+tread`）。实跑 `A3`/`E2` 零穿插成立。

### 23.4 新增检查 E8（27 项中的新增一项）

`E8-STAIR-STRINGER-JOINTS`：判定"接缝是否真被连接构件跨接"，**不把单纯 AABB 相交/接触认定为结构连接**。

| 判定 | 做法 / 阈值 |
|------|------------|
| 板存在、类型正确 | 缺失即报 `断点 x=… z=…：<前段> ↔ <后段> 之间缺少拼接板 <ID>` |
| 双侧贴面 | 与前后两段各一次 `contact()`，必须 axis = y、面积 > 0；仅相交不算 |
| 单侧覆盖 | ≥ 60 mm（`MIN_SPLICE_COVER_MM`），两侧分别判 |
| 竖向覆盖 | ≥ 接缝重叠高度的 60%（= 90 mm） |
| 板厚 | ≥ 6 mm，且尺寸与参数一致 |
| 路径首尾 | 梁段 1 抵下平台（x 向面接触）、末级踏面接到达平台（z 向面接触） |
| 断点定位 | 任一梁段缺失时报该段 ID 与 `x≈…, 梁顶 z≈…` |

`E2` / `E7` / `F2` / `F3` / `G1` 的白名单同步加入 `stair_stringer_splice`（F2 楼梯井排他、F3 不穿楼板、G1 交通体系）；`demo_scene.js` `PALETTE` 增加该类型深褐色，避免场景里少一类构件。

### 23.5 测试（T52–T57，且 T47–T51 未放宽）

| ID | 变异 | 必须失败于 | 结果 |
|----|------|-----------|------|
| T52 | 删除 `STAIR-3-A-SPL-1-6` | E8 | ✅ 检出：`断点 x=9680 z=8640：…STR-1-6 ↔ …STR-1-7 之间缺少拼接板 STAIR-3-A-SPL-1-6` |
| T53 | 该板沿 y 挪 60 mm 脱离梁侧 | E8 | ✅ 检出：与前后段均"无有效贴面接触" |
| T54 | 该板缩到单侧覆盖 40 mm | E8 | ✅ 检出：`前段/后段覆盖 40 < 60 mm（x=9680 接缝连接长度不足）` |
| T55 | 该板减薄到 2 mm | E8 | ✅ 检出：`板厚 2 < 6 mm` + 尺寸与参数不一致 |
| T56 | 删除 `STAIR-4-B-STR-2-7` | E8（同时 E2/E7 也报） | ✅ 检出：`梯梁断点：STAIR-4-B-STR-2-7 缺失（x≈9400, 梁顶 z≈14640）` |
| T57 | 正算：264 块板逐一验证 | — | ✅ 全部通过，最小单侧覆盖 100 mm / 最小竖向覆盖 150 mm；路径首尾接触成立 |

T47–T51 五条与 T46 正算原样保留（未删、未放宽）；T03 增加 `stair_stringer_splice = storeys × (treads−1) × 4`，T05 增加段间/板-梁/踏面-梁三条关系公式断言，T45 名称由"26 项"改为"27 项"。

### 23.6 全量回归（本轮实跑）

| 项 | 结果 | 证据 |
|----|------|------|
| Node | **57/57** | `tests/node_test_results.json`、`logs/node_tests.log` |
| 结构检查 | **27/27**（E 组 8 项） | `validation/model_checks.json`（`model 7621a315 / 1348 / 1952`） |
| 浏览器 QA | **14/14**，哈希与 Node 一致（`7621a315`），浏览器内 27/27 | `tests/browser_test_results.json`、`logs/browser_qa.log` |
| 参数变体 | 3 层 682/971 `67ea4142`、8 层 1792/2606 `e106d31f`、核心筒换尺寸 1348/1952 `48a6960c`，全部 27/27 | §9.3、`logs/node_tests.log` |
| 归档保护 | `protected_violations = 0`，5 张图纸 `unchanged` | `logs/drawings.log` |
| 关键帧 + 体系图 | 9 + 6 张重抓 | `logs/capture_keyframes.log`、`validation/keyframe_manifest.json` |
| 逐帧 | 180 帧重抓 | `logs/capture_video.log`、`validation/frame_manifest.json` |
| 编码 | 1,150,829 B / `648b0afc…fe2be64d` / h264 1280×720 30fps 6.000 s | `logs/render_ffmpeg.log`、`validation/render_encode.json` |
| 渲染清单 | `ok = true`，`model = 7621a315 / 1348 / 1952`，`checks 27/27` | `logs/render_manifest.log`、`validation/render_manifest.json` |
| 清单负向 | 4 个坏清单全部 exit 1（M1 null / M2 置 0 / M3 哈希不符 / M4 数量不符），真实清单 exit 0 | `logs/manifest_negative.log`、`validation/manifest_negative_results.json` |
| 楼梯对比 | 平面 / 侧面 / 整跑轴测 / 接缝局部三维，前后各一 | `logs/stair_compare.log`、`renders/compare/*`、`validation/stair_compare.json` |

未退化确认：梁柱（B1/B2/B3）、墙链（D2）、板四边支承（C1，196 条关系逐条仍成立）、体系标记（G1）、井道与层门（E4–E6）、楼梯标高与平台衔接（E1/E2/E3）、梯段路径（E7）全部保持通过；本轮只新增 E8 与拼接板类型，未放宽任何既有判定。

### 23.7 修正过程记录（保留失败）

| # | 现象 | 原因 | 修法 |
|---|------|------|------|
| 24 | Node 首次回归 56/57，`T44` 红：`M0-POSITIVE 真实清单应通过 exit=1`（`model.hash 00000000 ≠ 7621a315`、`components 1084 ≠ 1348`） | 关键帧/渲染清单仍是 `STAGE17-FIX2` 的旧哈希，模型已变 | 按"重抓关键帧 → 180 帧 → 重编码 → 重生成清单 → 再跑测试"的顺序重跑，T44 转绿（这条失败正是"清单未绑定真实模型就必须失败"在起作用） |
| 25 | 三视图对比首版只有 3 行，新增的接缝局部图被裁掉 | viewport 高度 1420 不够 4 行 | 视口加到 1860×2060 并给 `.wrap` 留底部 padding |
| 26 | 整跑轴测里看不到拼接板 | 板贴在梁内侧腹板面，被踏面与梁体遮住（本来如此） | 不伪造可见性，另加一张"接缝局部三维（仅两侧梯梁段 + 拼接板）"，如实呈现跨接关系 |
| 27 | 平面图拼接板只有 1.4 px 宽几乎看不见 | 12 mm 厚在 1:8 比例下过细 | 给该类型加描边（尺寸标注仍为真实值 200×12×150），不放大尺寸 |

### 23.8 本轮新增 GAP

`GAP-117`（P2）：拼接板为**教学级连接表达**——无螺栓、焊缝、连接板厚度/承载力验算，也未做节点详图；不得据此声称"已完成工程节点设计"。`GAP-116`（连续斜板/斜梁受 AABB 限制未建）**保持开放**，增加连接板不等于实现连续斜梁；`GAP-115`（屋面楼梯洞口）与 `GAP-114`（ARCH 编号口径）原样保留。真实性等级仍为 STRUCTURE_VALIDATED，未升级至 PHYSICS/ENGINEERING_VALIDATED。

### 23.9 提交

本轮在本分支 `learning/architecture-foundation-02` 继续提交，`main` 未改、未合并、未启动 Stage 18。

| 状态 | 说明 |
|------|------|
| 分支 | `learning/architecture-foundation-02` |
| 代码与证据提交 | 见 §23.10 的 commit SHA（`config/ src/ tests/ logs/ renders/ validation/`） |
| 文档提交 | 本报告、`README.md`、`knowledge/ARCH09`、`00_Overview/{INDEX,CHANGELOG,GAPS}` |
| `main` | `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`（未变） |
| Stage 16 归档 | `412e078af6bab4b99cd69f346b40bfb168ff7010`（未变，`git status` clean） |
| 模型 | 1348 构件 / 1952 关系 / `7621a315` |
| 审核状态 | **待补充修正审核** |

### 23.10 本轮 commit

| 提交 | SHA | 内容 |
|------|-----|------|
| 代码与证据 | `579621b8460d26600b8335fd428db5473de3cd50` | 拼接板几何 + 528 条关系 + E8 + T52–T57 + 全量回归日志 + 重抓关键帧/180 帧 + 重编码样片 + 重生成清单 + 四组对比图（44 文件，+997/−237） |
| 文档 | 本报告 §23、`README.md`、`ARCH09` §1.2/§11.3、`ARCH06` 数字、`00_Overview/{INDEX,CHANGELOG,GAPS}`（父提交为上面的代码提交；报告无法自指自身 SHA） |