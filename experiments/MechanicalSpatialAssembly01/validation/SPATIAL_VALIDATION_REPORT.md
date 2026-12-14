# 空间干涉与碰撞验证报告

> 第八阶段 · 补充修正版 · 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`  
> 修正 SHA 在本文件末尾记录。  
> 数据来源：`collision_test_results.json`、`scene_collision_results.json`、`blender_readback.json`

---

## 1. 结论

空间检查分级执行：AABB 逐帧筛查 → 真实 OBB/SAT 收窄 → 精确三角面相交 + 封闭实体包含判定；间隙按抽样帧采样。

- **0 个非预期精确碰撞**；齿轮副 0 个精确碰撞；实体包含碰撞 0、UNKNOWN 0。
- **116 次精确相交全部为设计接触对**：Slider–GuideRail 48、GearDriver–Motor 48、ClampPad–Workpiece 20。
  - 其中 `surface_intersection` 68 次、`partial_volume_overlap` 48 次。
- **352 次 coarse-only 候选**均为上述接触对在未启用精确检查的帧，未被误报为几何碰撞。
- 非接触间隙对最小采样间隙 **0.017 m**，高于 0.003 m 阈值。
- 原 6 类测试 **6/6 PASS**；补充 T7–T15 **9/9 PASS**，两组独立统计。
- 192 帧 Blender 回读复跑后 JSON SHA256 不变，`all_pass=true`。

---

## 2. 方法与分级

| 级别 | 方法 | 用途 | 是否等于真实碰撞 |
|---|---|---|---|
| broad | AABB | 快速筛查 | 否 |
| narrow | 真实 OBB / SAT | 局部包围盒 + `matrix_world` 旋转的 15 轴筛查 | 否；可排除假阳性，不能升级为碰撞 |
| exact | 三角面相交 | 几何表面碰撞判定 | 是（表面级，非物理仿真） |
| exact | 封闭流形点在体 | 实体包含 / 部分体积重叠 | 是（顶点采样，非凸体为近似） |
| clearance | 顶点-三角面采样 | 最小间隙估计 | 否（APPROXIMATION） |

关键约束：**AABB/OBB 相交只记录为候选；开放/非流形网格返回 `unknown`，不得写 `safe`。**

---

## 3. 测试矩阵（原测试 + 补充测试）

| 测试 | 场景 | 结果 | 判定 |
|---|---|---|---|
| T1 | 两物体完全分离 | PASS | `safe`，AABB=false |
| T2 | 两物体轻微相交 | PASS | `collision`，surface=true |
| T3 | 一物体完全包含另一物体 | PASS | `solid_containment_b_in_a`（已修正） |
| T4 | 平行斜杆 AABB 假阳性 | PASS | `candidate_only`，AABB=true / exact=false |
| T5 | 两运动物体某帧碰撞 | PASS | 第 4–6 帧精确碰撞 |
| T6 | 运动区间保持安全间隙 | PASS | 0 碰撞，最小间隙 0.110 m |
| T7 | 小实体完全在大实体内 | PASS | 实体干涉，表面不相交 |
| T8 | 两封闭实体部分体积重叠 | PASS | `partial_volume_overlap` |
| T9 | 两封闭实体表面相交 | PASS | `surface_intersection`，无内部顶点 |
| T10 | 开放网格 | PASS | `unknown_open_mesh` + `unknown` |
| T11 | 分离的封闭实体 | PASS | `safe` |
| T12 | 旋转 OBB 分离、AABB 重叠 | PASS | `safe_by_obb`，排除 AABB 假阳性 |
| T13 | 两个旋转 OBB 相交 | PASS | obb=true + 表面碰撞 |
| T14 | OBB 相交、真实网格不相交 | PASS | `candidate_only`，未升级 |
| T15 | 旋转变换往返 | PASS | OBB 中心/轴正确 |

---

## 4. 场景逐帧验证

对象来自重开的 `.blend`。保留局部网格顶点与 `matrix_world`，OBB 由局部包围盒 + 真实旋转构造。

| 项目 | 数值 |
|---|---:|
| 帧数 | 192 |
| 检查对象对 | 11 |
| 总 pair-check | 2112 |
| 间隙阈值 | 0.003 m |
| AABB/真实 OBB 检查 | 192 帧全部 |
| 精确相交 + 实体包含 + 采样间隙 | 每 4 帧；齿轮副每 16 帧 |
| `safe` | 1640 |
| `collision` | 116（全部为设计接触对） |
| `candidate_only` | 352 |
| `clearance_warning` | 4（均为 ClampPad–Workpiece 松开瞬间） |
| `unknown` | 0 |
| 实体包含碰撞 / AABB 假阳性被 OBB 排除 | 0 / 0（本场景未触发；T7/T12 单测覆盖） |
| 非预期精确碰撞 | 0 |
| 齿轮副精确碰撞 | 0 |

### 碰撞对象对

| 对象对 | 类别 | 精确相交帧数 | 解释 |
|---|---|---:|---|
| Slider–GuideRail | intended_contact | 48 | 滑块与导轨的设计接触 |
| GearDriver–Motor | intended_contact | 48 | 齿轮安装到电机轴的设计接触 |
| ClampPad–Workpiece | intended_contact | 20 | 夹紧时压头接触工件 |
| GearDriver–GearDriven | gear_mesh | 0 | 齿轮啮合未检出表面穿透 |

### 间隙

- 非接触间隙对最小采样间隙：**0.017 m**（ClampPad–Table）。
- 齿轮副最小采样间隙：**0.0219 m**。
- 1896 次 pair-check 使用保守 AABB 下界；216 次使用顶点-三角面采样。
- 采样间隙不是连续精确距离，不能当作物理接触仿真。

---

## 5. 粗筛、OBB 与精确的差异价值

- T4：两根平行斜杆 AABB 相交、三角面不相交 → `candidate_only`。
- T12：两根交叉旋转杆 AABB 相交，但真实 OBB 分离 → `safe_by_obb`，证明修正后的 OBB 使用真实旋转轴。
- T14：四面体 OBB 相交但网格不相交 → 仍是 `candidate_only`，粗筛不升级为精确碰撞。
- T7/T10：嵌套封闭实体必须判为实体干涉；开放网格返回 `unknown`，不误报 `safe`。
- 场景内 352 次 `candidate_only` 均来自设计接触对在抽样帧关闭精确检查的情况；保留候选状态。

---

## 6. 限制

- 运动碰撞是**离散帧采样**，不是连续扫掠体检测；高速穿越可能漏检。
- 精确相交是表面级三角形测试；实体包含依赖封闭流形前提与顶点采样，非凸体标 `APPROXIMATION`。
- 开放/非流形/未焊接网格返回 `unknown`，不做体积结论。
- 采样间隙取决于顶点密度；AABB 下界可能高估真实间隙。
- 齿轮啮合按理想渐开线几何检查，未建齿隙与制造公差；未做动力学接触力、摩擦、弹性变形。

---

补充修正提交 SHA：`bbdba1deea7fa982fe9a26f677d9edffd0a11cdd`
