# 蜗轮蜗杆运动学与验证

## 1. 输入输出

`WormDrive`：

- 默认 `input_member="worm"`：输入蜗杆角速度；
- `input_member="wheel"`：输入蜗轮角速度，用于几何反算；
- `direction_sign`：整体换向。

`WormState`：

- `theta_worm_rad`、`theta_wheel_rad`；
- `omega_worm_rad_s`、`omega_wheel_rad_s`；
- `ratio_wheel_to_worm`；
- `worm_revolutions`、`wheel_revolutions`；
- `hand`、`lead_angle_deg`、`wheel_positive`、`input_member`。

## 2. 基本关系

\[
i=\frac{z_{wheel}}{starts}
\]

\[
\omega_{wheel}=\frac{\omega_{worm}}{i}
\]

\[
\Delta\theta_{wheel}=360°\cdot\frac{starts}{z_{wheel}}\quad\text{每蜗杆一圈}
\]

## 3. 两组数值

### A 组

- `p=0.011 m`，`starts=1`，`lead=0.011 m`；
- `z_wheel=30`，`i=30`；
- 蜗杆一圈 → 蜗轮 `12°`；
- `ω_worm=2π` → `ω_wheel=2π/30`；
- `λ≈9.93°`。

### B 组

- `p=0.012 m`，`starts=2`，`lead=0.024 m`；
- `z_wheel=40`，`i=20`；
- 蜗杆一圈 → 蜗轮 `18°`；
- `ω_worm=2π` → `ω_wheel=2π/20=0.314159 rad/s`；
- `λ≈19.15°`。

## 4. 正转、反转与左旋

- 右旋、正转：蜗轮正转（本模块定义）。
- 反转：蜗轮角度取反。
- 左旋：转向符号再反。
- 不要用“顺时针/逆时针”文字代替旋向和观察方向；必须给出轴方向与观察端。

## 5. 蜗杆驱动 / 蜗轮反驱

几何反算：

```python
WormDrive(spec, omega_wheel, input_member="wheel")
```

它只回答“如果蜗轮以这个角速度转，蜗杆几何上应转多快”。它不回答：

- 蜗轮能否真正反驱蜗杆；
- 需要多大扭矩；
- 是否自锁；
- 效率是否足够。

真实反向驱动必须结合摩擦、效率、自锁条件和载荷。

## 6. 摩擦与自锁

简化判据：

\[
\tan\lambda<\mu
\]

本实验：

- A：`tan9.93°=0.175`；`μ=0.10` 偏不自锁，`μ=0.40` 偏自锁。
- B：`tan19.15°=0.347`；`μ=0.30` 仍偏不自锁，`μ=0.40` 偏自锁。

实际自锁还取决于材料、润滑、牙型、载荷、振动和刚度。**不能把简化判据当安全结论。**

## 7. 自动测试

命令：

```powershell
python validation/run_worm_tests.py
```

结果：**88 PASS, 0 FAIL**。

覆盖：

- `i=z/starts`、导程、导程角；
- 每蜗杆一圈的蜗轮角度；
- 角速度比；
- 正转、反转、左旋；
- 蜗轮输入几何反算；
- 简化自锁指示；
- 几何：主体、螺纹、轮盘、轮齿、中心距、轴关系；
- 两组参数；
- 非法输入拒绝。

## 8. Blender 实测

B 组样片：

- 720×720，24 fps，96 帧，4.000 s；
- 蜗杆 4 圈，蜗轮 `4*18°=72°`；
- 采样帧实际蜗轮角度与 `worm_theta*starts/z` 最大误差约 `2.05e-6°`；
- 蜗杆红色标记、蜗轮红色标记均可见；
- 轮轴沿 `+Y`，用来显示交错轴关系；
- 视频 `renders/MechanicalWormGear01_B_4s.mp4`。

这是 Blender 关键帧运动学实测，不是接触/摩擦/效率仿真。

## 9. 适用与不适用

适用：

- 蜗杆—蜗轮传动比、转向、角速度；
- 交错轴几何关系；
- 教学级自锁指示；
- Blender 驱动。

不适用：

- 真实接触、接触应力、重合度；
- 效率、温升、磨损、寿命；
- 反向驱动可行性、自锁安全；
- 蜗轮滚刀/制造参数。

## 10. 分级

- 理论成立：传动比、每圈角度、导程角。
- 代码验证：88 项测试。
- Blender 实测：B 组 96 帧 + 5 帧角度数据。
- 工程验证：无。
