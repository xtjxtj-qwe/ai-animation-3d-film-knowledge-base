# 空间干涉与碰撞验证报告

> 第八阶段 · 数据提交 SHA：`1991b4edb0c3a535f0b59db1c1de1fd379e11593`  
> 数据来源：`collision_test_results.json`、`scene_collision_results.json`、`blender_readback.json`

---

## 1. 结论

空间检查分级执行：AABB/OBB 逐帧筛查，精确三角面相交与间隙采样按抽样帧执行。

- **0 个非预期精确碰撞**；齿轮副 0 个精确碰撞。
- **116 次精确相交全部为设计接触对**：Slider–GuideRail、GearDriver–Motor、ClampPad–Workpiece。
- **352 次 coarse-only 候选**均为上述接触对在未启用精确检查的帧，未被误报为几何碰撞。
- 非接触间隙对最小采样间隙 **0.017 m**，高于 0.003 m 阈值。
- 六类规定场景单测 **6/6 PASS**。

---

## 2. 方法与分级

| 级别 | 方法 | 用途 | 是否等于真实碰撞 |
|---|---|---|---|
| broad | AABB | 快速筛查 | 否 |
| narrow | OBB / SAT | 旋转包围盒筛查 | 否 |
| exact | 三角面相交 | 几何表面碰撞判定 | 是（表面级，非物理仿真） |
| clearance | 顶点-三角面采样 | 最小间隙估计 | 否（APPROXIMATION） |

关键约束：**AABB/OBB 相交只记录为候选，不改写为碰撞结论。**

---

## 3. 六类规定测试

| 测试 | 场景 | 结果 | 判定 |
|---|---|---|---|
| T1 | 两物体完全分离 | PASS | `safe`，AABB=false |
| T2 | 两物体轻微相交 | PASS | `collision`，exact=true |
| T3 | 一物体完全包含另一物体 | PASS | `candidate_only`（表面未相交） |
| T4 | 旋转包围盒相交但网格不相交 | PASS | `candidate_only`，AABB=true / exact=false |
| T5 | 两运动物体某帧碰撞 | PASS | 第 4–6 帧精确碰撞 |
| T6 | 运动区间保持安全间隙 | PASS | 0 碰撞，最小间隙 0.110 m |

---

## 4. 场景逐帧验证

对象来自重开的 `.blend`，网格为对象真实三角面，世界坐标由 `matrix_world` 变换。

| 项目 | 数值 |
|---|---:|
| 帧数 | 192 |
| 检查对象对 | 11 |
| 总 pair-check | 2112 |
| 间隙阈值 | 0.003 m |
| AABB/OBB 检查 | 192 帧全部 |
| 精确相交 + 采样间隙 | 每 4 帧；齿轮副每 16 帧 |
| `safe` | 1640 |
| `collision` | 116（全部为设计接触对） |
| `candidate_only` | 352 |
| `clearance_warning` | 4（均为 ClampPad–Workpiece 松开瞬间） |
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

## 5. 粗筛与精确的差异价值

T4 证明 AABB 假阳性：两根平行斜杆 AABB 相交，但三角面不相交，判定为 `candidate_only`。

场景内 352 次 `candidate_only` 均来自设计接触对在抽样帧关闭精确检查的情况；该结果保留候选状态，没有升级为碰撞。这是防止“粗筛冒充精确”的关键。

---

## 6. 限制

- 精确相交是表面级三角形测试，不含体积穿透求解。
- 采样间隙取决于顶点密度；AABB 下界可能高估真实间隙。
- 齿轮啮合按理想渐开线几何检查，未建齿隙与制造公差。
- 未做动力学接触力、摩擦、弹性变形。
