# 行星齿轮运动学

## 1. 符号

- `ωs`：太阳轮绝对角速度，CCW 为正。
- `ωr`：内齿圈绝对角速度。
- `ωc`：行星架绝对角速度。
- `ωp`：单个行星轮绕自身中心的绝对角速度。
- `Zs, Zp, Zr`：太阳轮、行星轮、内齿圈齿数。
- `θc`：行星架转角；`θc = ωc t`（初始为 0）。

## 2. Willis 约束

简单行星排的刚体速度约束：

\[
Z_s(\omega_s-\omega_c) + Z_r(\omega_r-\omega_c)=0
\]

也可写成：

\[
\omega_s Z_s + \omega_r Z_r = \omega_c (Z_s+Z_r)
\]

因此：

\[
\omega_c = \frac{Z_s\omega_s + Z_r\omega_r}{Z_s+Z_r}
\]

Willis 残差在代码中直接计算：

```python
kin.willis_residual(state)
```

A/B 两组的三种状态残差均为 `0.0`（浮点误差小于 `1e-12`）。

## 3. 行星轮自转

行星轮相对行星架的自转由太阳轮相对行星架的转速决定：

\[
\omega_{p/c} = \frac{Z_s}{Z_p}(\omega_c-\omega_s)
\]

绝对自转：

\[
\omega_p = \omega_c + \omega_{p/c}
= \omega_c + \frac{Z_s}{Z_p}(\omega_c-\omega_s)
\]

内齿圈侧也给出同一个行星轮自转；在齿数关系成立时，两侧不冲突。不能只用内啮合或只用外啮合单独设定行星轮转速，否则会破坏一致约束。

## 4. 三种状态

### A. 内齿圈固定 `ωr=0`

\[
\omega_c = \frac{Z_s}{Z_s+Z_r}\omega_s
\]

\[
\omega_p = \left(1+\frac{Z_s}{Z_p}\right)\frac{Z_s}{Z_s+Z_r}\omega_s - \frac{Z_s}{Z_p}\omega_s
\]

A 组 `Zs=20, Zp=20, Zr=60`：

- `ωc/ωs = 0.25`
- `ωp/ωs = -0.5`
- 太阳轮与行星架同向；行星轮自转反向。

B 组 `Zs=24, Zp=18, Zr=60`：

- `ωc/ωs = 0.2857142857`
- `ωp/ωs = -0.6666666667`

### B. 太阳轮固定 `ωs=0`

\[
\omega_c = \frac{Z_r}{Z_s+Z_r}\omega_r
\]

A 组：`ωc/ωr=0.75`，`ωp/ωr=1.5`。
B 组：`ωc/ωr=0.7142857143`，`ωp/ωr=1.6666666667`。

内齿圈与行星架同向；行星轮自转与内齿圈同向。

### C. 行星架固定 `ωc=0`

\[
\omega_r = -\frac{Z_s}{Z_r}\omega_s
\]

A 组：`ωr/ωs=-1/3`，`ωp/ωs=-1`。
B 组：`ωr/ωs=-0.4`，`ωp/ωs=-1.3333333333`。

太阳轮与内齿圈反向；行星轮只自转，不公转。

## 5. 方向表

| 状态 | 输入 | 输出 | 方向关系 | 行星轮自转 |
|---|---|---|---|---|
| A 齿圈固定 | 太阳轮 | 行星架 | 同向 | 与太阳轮反向 |
| B 太阳轮固定 | 内齿圈 | 行星架 | 同向 | 与内齿圈同向 |
| C 行星架固定 | 太阳轮 | 内齿圈 | 反向 | 与太阳轮反向 |

“同向/反向”指绝对角速度的符号，不是从某个特定视角看到的表观方向。Blender 中 `rotation_euler.y` 的符号还需按场景坐标约定转换，本实验使用 `rotation_y = -angle`。

## 6. 时间采样

`PlanetaryKinematics.sample(state, t)` 返回：

- `sun_angle_rad = ωs t`
- `ring_angle_rad = ωr t`
- `carrier_angle_rad = ωc t`
- `planet_centres`：各行星轮中心 `(x,z)`
- `planet_angles_rad = 安装相位 + ωp t`
- `willis_residual`

关键点：太阳轮/内齿圈的几何轮廓已经带有 `180/Zs`、`180/Zr` 的齿相位，`sample()` 返回的是**相对初始姿态的刚体转角**，不是齿形相位本身。若在 Blender 中把 `180/Zs` 再加一次，会出现双重相位，表现为初始重叠。

## 7. 数值示例

B 组 A 工况 `ωs=1 rad/s`：

```python
from planetary_geometry import PlanetaryGearSet
from planetary_kinematics import PlanetaryKinematics

gears = PlanetaryGearSet(0.025, 24, 18, 60, 3)
kin = PlanetaryKinematics(gears)
state = kin.ring_fixed(1.0)
print(state.omega_carrier_rad_s)  # 0.2857142857142857
print(state.omega_planet_rad_s)   # -0.6666666666666666
print(kin.willis_residual(state)) # 0.0
```

## 8. 4 秒样片的运动参数

样片使用 A 组、A 工况：

- `ωs = π rad/s`（4 s 内 2 转；由于 96 帧的时间采样，末帧为 `712.5°`，视频时长为 4.000 s）
- `ωc = 0.25π rad/s`（4 s 内 0.5 转，末帧 `178.125°`）
- `ωp = -0.5π rad/s`（4 s 内 -1 转，末帧 `-356.25°`）
- 内齿圈固定，`ωr=0`

以上为刚体运动学设定；Blender CSV 记录的角度误差在 `1e-5 deg` 量级，行星中心半径误差在 `2e-8 m` 量级。

## 9. 适用条件与失效

成立条件：

- 标准简单行星排，`Zr=Zs+2Zp`；
- 齿面无滑动，构件刚体；
- 三个构件共轴，行星轮中心在同一个 `a` 圆上；
- 不考虑齿侧间隙、弹性、摩擦和载荷。

失效/不适用：

- 复合行星排、双排、锥齿轮差速器；
- 有齿面分离、跳跃、打滑或过盈；
- 行星轮数量/相位导致无法装配；
- 需要瞬时接触速度、重合度、齿面力和效率时。

Willis 公式成立不等于真实机构动力学成立；本轮只验证前者。
