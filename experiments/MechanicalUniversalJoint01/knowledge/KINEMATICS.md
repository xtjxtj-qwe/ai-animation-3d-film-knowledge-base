# 十字轴万向节：运动学

## 1. 输入输出角度关系

输入转角 θ、输出转角 φ、轴线夹角 α：

\[
\tan\varphi = \cos\alpha\,\tan\theta
\]

**实现方式不是求 atan 再修正，而是直接用 atan2**：

\[
\varphi = \operatorname{atan2}\!\left(\cos\alpha\,\sin\theta,\ \cos\theta\right)
\]

这样得到的是 (−π, π] 内的主值，且四个象限全部正确。用 `atan(cosα·tanθ)` 在 θ 跨过 ±90° 时会把象限丢掉，φ 会跳 π。

在一个完整的输入圈内，φ 应当单调、连续、与 θ 同向增长。把主值展开成连续量用

\[
\varphi_{unwrapped} = \theta + \operatorname{wrap}\!\left(\varphi - \theta\right)
\]

注意不是"每逢 θ 过 π 就加 2π"。后者在 θ=π 处会多跳一个 2π（本实验早期版本的最大相邻步长因此达到 `6.29 rad`，测试 `output_continuous` 报错）。用上面的写法，最大相邻步长等于采样步长。

## 2. 瞬时角速度比

对 tanφ 关系求导：

\[
\sec^{2}\varphi\,\dot\varphi = \cos\alpha\,\sec^{2}\theta\,\dot\theta
\]

代入 `sec²φ = 1 + tan²φ` 并整理：

\[
\frac{\omega_{out}}{\omega_{in}}
= \frac{\cos\alpha}{1-\sin^{2}\alpha\,\sin^{2}\theta}
\]

（等价写法：`cos α / (cos²α + sin²α·cos²θ)`，两式恒等，可用于交叉校验。）

性质：

| 性质 | 表达式 | 数值（α=30°） |
| --- | --- | --- |
| 最小值 | `cosα`（θ=0, π） | 0.866025 |
| 最大值 | `1/cosα`（θ=±π/2） | 1.154701 |
| 周期 | `π` | 每圈两峰两谷 |
| 恒正 | 是 | 无反转 |

## 3. 积分恒等式（测度问题）

输入匀速时：

\[
\int_{0}^{2\pi} \frac{\omega_{out}}{\omega_{in}}\,\mathrm{d}\theta = 2\pi
\quad\Longrightarrow\quad
\text{平均角速度比} = 1
\]

但**按 θ 均匀采样取 `dθ/dφ` 的平均不是 1**：

\[
\left\langle \frac{\mathrm{d}\theta}{\mathrm{d}\varphi} \right\rangle_{\theta}
= \frac{1}{\pi}\int_0^{\pi}\frac{1-\sin^2\alpha\sin^2\theta}{\cos\alpha}\,\mathrm{d}\theta
= \frac{1-\tfrac{1}{2}\sin^2\alpha}{\cos\alpha}
\]

α=30° 时 `= 1.010363`。只有当采样测度换成"按 φ 均匀"时，`mean(dθ/dφ)` 才等于 1。

本实验的两条检查项分别对应这两件事：`integral_ratio_is_one_turn`（积分）与 `inverse_ratio_mean_one`（按 φ 均匀）。**不要**用 `mean(1/ratio) == 1` 去验算，那是一条错命题——这是本实验踩过的第二个坑。

## 4. 数值微分交叉验证

`UniversalJoint.numeric_ratio(theta, h)` 用中心差分：

\[
\frac{\mathrm{d}\varphi}{\mathrm{d}\theta} \approx
\frac{\varphi(\theta+h)-\varphi(\theta-h)}{2h},\qquad h=10^{-6}
\]

在 0°/15°/30° 三组、多个 θ 上，解析式与差分的差在 `1e-8` 量级（见 `validation/test_results.txt` 中 `ratio_numeric_matches_analytic` 的 `detail`）。差分用的是展开后的 φ，因此这项检查同时验证了"展开没破坏导数"。

## 5. Blender 中的实现

两台机器（模型 / 场景）之间的关系必须明确，否则"验证"就是自证：

- **输入叉**：绕自身 X 轴旋转 θ。关键帧记录 `rotation_euler.x`。
- **输出叉**：世界矩阵 `Rz(α)·Rx(φ)`。记录四元数，避免欧拉角在 ±π 处插值抖动。
- **十字轴**：世界矩阵的三列分别是 `(b×a, b, a)`。即局部 Y 对齐 `b`，局部 Z 对齐 `a`，局部 X 取叉积保证右手系。因为 `a⊥b` 恒成立（见 `GEOMETRY.md` 第 2 节），这个矩阵天然正交，不需要重正交化。

回读脚本 `scripts/check_universal_joint.py` 不读关键帧数值，而是 `frame_set()` 之后读 `matrix_world`，再与模型在同一 θ 下的 `axis_a / axis_b` 比角度。公差 `0.05°`，实测最大偏差 `0.0237°`（叉耳方向）与 `0.000024°`（正交性），残差来自 Blender 以 float32 存储变换，不是模型误差。

## 6. 角度比较的正确写法

比较两个角度时不要写 `(a-b+π) % 2π - π`——在 `a-b` 恰好接近 ±π 时会误判成 π 误差。用

\[
\Delta = \operatorname{atan2}\!\left(\sin(a-b),\ \cos(a-b)\right)
\]

这是本实验踩过的第三个坑（在 θ=±π/2 附近误报 π 误差）。

对**轴线**（无方向，如耳轴、轴管轴线）比较时，要用"轴夹角"：

\[
\Delta_{axis} = \arccos\left|\mathbf{u}\cdot\mathbf{v}\right|
\]

否则对称布置的叉耳（±Z 或 ±Y 两个耳）会被判成相差 180°。回读脚本里第一版就出现过 `max arm direction error: 180.000000 deg`，改用轴夹角后降到 `0.0237°`。

## 7. 边界与退化

| 情形 | 行为 | 说明 |
| --- | --- | --- |
| α=0 | φ=θ，ratio≡1 | `is_constant_velocity` 为 `True`；`ratio_max` 仍按 `1/cos0=1` 返回 |
| α→45° | ratio 摆幅 → 0.707…1.414 | 模型仍收敛，但已超出常规工程用法 |
| θ 任意 | φ 单调 | 无奇点：`cosα>0` 时 `dφ/dθ>0` 处处成立 |
| α=90° | 被 `UJSpec` 拒绝 | `tanφ` 关系退化，机构在此角度无物理意义 |