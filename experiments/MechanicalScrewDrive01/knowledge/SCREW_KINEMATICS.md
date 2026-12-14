# 丝杆螺母运动学与验证

## 1. 输入输出

`ScrewDrive` 的输入：

- `ScrewSpec`；
- `omega_rad_s`：丝杆相对螺母的角速度；
- `mode`：`nut_moving` / `screw_moving`；
- `backlash_m`：可选简化背隙；
- `initial_theta_rad`：可选初相位。

输出 `ScrewState`：

- `theta_rad`：相对转角；
- `relative_displacement_m`：螺母相对丝杆的位移；
- `nut_displacement_m` / `screw_displacement_m`：取决定安装方式后的世界位移；
- `relative_speed_m_s`、`nut_speed_m_s`、`screw_speed_m_s`；
- `relative_positive_x` / `nut_positive_x` / `screw_positive_x`；
- `hand`、`lead_m`、`lead_angle_deg`。

## 2. 基本公式

\[
x=\frac{lead}{2\pi}\theta
\]

\[
v=\frac{lead}{2\pi}\omega
\]

\[
lead=starts\cdot p
\]

正转一圈：

\[
x=lead
\]

反转：

\[
x=-\frac{lead}{2\pi}|\theta|
\]

右旋正转 → `+X`；左旋正转 → `-X`。`hand_sign` 在 `ScrewSpec` 中为：

- right：`+1`
- left：`-1`

## 3. 两种安装方式

### 螺母移动

```text
screw fixed in world, nut x = x0 + lead*theta/(2π)
screw_x = 0
```

### 丝杆移动

```text
nut fixed in world, screw x = x0 - lead*theta/(2π)
nut_x = 0
```

两种模式下 `relative_displacement_m` 相同。不要把 `screw_moving` 的负号误解成“反向传动比”；它只是世界坐标中的相对符号。

## 4. 背隙简化

背隙 `b` 对应转角死区：

\[
\theta_b=\frac{2\pi b}{lead}
\]

在 `|θ| ≤ θ_b` 内输出位移为 0；超过后按 `θ-θ_b` 计算。换向时先走空程，再带动负载。

这是纯运动学死区，不是：

- 弹性预紧；
- 牙侧接触变形；
- 摩擦滞回；
- 反向冲击。

## 5. 简化的自锁指示

\[
m=\tan\lambda-\mu
\]

`m<0`：在简化判据下偏自锁；`m>0`：偏不自锁。

A 组 `λ=4.94°`，`μ=0.10`：`m≈-0.0135`。

B 组 `λ=10.38°`，`μ=0.10`：`m≈+0.0832`。

必须写明限制：真实自锁取决于牙型、材料、润滑、载荷、振动与刚度；滚珠丝杆不按普通滑动螺纹判据。

## 6. 两组参数

| 组 | p (m) | starts | lead (m) | D (m) | lead angle | 每圈位移 |
|---|---|---|---|---|---|---|
| A | 0.005 | 1 | 0.005 | 0.020 | 4.94° | 5 mm |
| B | 0.004 | 4 | 0.016 | 0.030 | 10.38° | 16 mm |

B 组在 `ω=2π rad/s` 时：

- `t=0.5 s`：`θ=π`，`x=0.008 m`，`v=0.016 m/s`。
- `t=1.0 s`：`θ=2π`，`x=0.016 m`。
- 2 圈：`x=0.032 m`。

## 7. 自动测试

命令：

```powershell
python validation/run_screw_tests.py
```

结果：**97 PASS, 0 FAIL**。

覆盖：

- `lead=starts*p`、根径、中径、导程角；
- 一圈位移等于导程；
- 半圈、线速度公式；
- 右旋、左旋、正转、反转；
- 螺母移动 / 丝杆移动两种安装；
- 背隙死区与越过死区；
- 简单自锁指示；
- 主体/螺纹/螺母/内螺纹网格与边界；
- 螺纹轴向跨度、最大站距；
- 非法螺距、头数、旋向、模式拒绝。

## 8. Blender 实测

B 组样片：

- 720×720，24 fps，96 帧，4.000 s。
- 2 圈，螺母从 `x=0.045 m` 到 `x=0.077 m`，总行程 `0.032 m`。
- 采样帧实际螺母位置与 `x0+leadθ/2π` 的最大误差约 `1.79e-9 m`。
- 丝杆旋转、螺母平移、红色标记均可见；螺母前端开窗用于观察内孔。
- 视频：`renders/MechanicalScrewDrive01_B_4s.mp4`。

注意：这是 Blender 关键帧的**运动学**实测，不是摩擦/接触仿真。

## 9. 适用条件与不适用条件

适用：

- 刚体、无滑动、理想螺旋副；
- 两种安装方式的运动学换算；
- 背隙死区的教学演示；
- Blender 驱动和几何筛查。

不适用：

- 载荷、摩擦、效率、温升、磨损、寿命；
- 真实牙侧接触、接触应力、自锁安全；
- 临界转速、屈曲、振动；
- 滚珠丝杆预压/回流/刚度。

## 10. 分级

- 理论成立：转角—位移、速度、导程和两种安装方式。
- 代码验证：97 项测试。
- Blender 实测：B 组 96 帧样片和 5 帧位置数据。
- 工程验证：无。
