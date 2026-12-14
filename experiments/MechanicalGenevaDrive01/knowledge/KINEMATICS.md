# 外日内瓦机构：运动学

## 1. 采样接口

`GenevaDrive.sample(theta)` 以**曲柄角**为自变量，返回：

| 字段 | 含义 |
|---|---|
| `crank_angle_rad` | 输入角 |
| `wheel_angle_rad` | 槽轮绝对转角 |
| `phase` | `index` / `dwell` |
| `slot_angle_rad` | 当前槽线角 |
| `index_fraction` | 本次分度完成比例 0–1 |
| `output_omega_ratio` | 输出/输入角速度比 |

## 2. 分度段

在 \(u=\theta\bmod 2\pi\) 落入 \(u\le\beta\) 或 \(u\ge 2\pi-\beta\) 时：

\[
f=\frac{\pi+\alpha-\phi(\theta)}{2\alpha}
\]

\[
\theta_w=-k\Delta\theta-\Delta\theta f
\]

其中 \(k=\operatorname{round}((\theta+\beta)/2\pi)\) 为当前分度周期。用整数周期而不是浮点累计，保证跨 \(2\pi\) 连续。

## 3. 停歇段

\[
\theta_w=-k\Delta\theta-\Delta\theta,\quad k=\left\lfloor\frac{\theta+\beta}{2\pi}\right\rfloor
\]

停歇期间输出角速度严格为 0。

## 4. 边界连续性

- 进入：\(\theta=-\beta+2\pi k\)，\(f=0\)，轮角等于上一周期结束值。
- 退出：\(\theta=+\beta+2\pi k\)，\(f=1\)，轮角等于下一驻留值。
- 入口/出口速度比为 0，避免阶跃。

## 5. 整周关系

每转一圈曲柄，槽轮转过：

\[
\Delta\theta=\frac{2\pi}{n}
\]

四槽每圈 90°，六槽每圈 60°。曲柄分度区间分别是 90° 和 120°；其余为停歇。

## 6. 反向

`theta` 减小同样有效：槽轮角沿正方向返回。反向不是把正向角速度简单取负，而是同一几何关系的反向采样。

## 7. 峰值速度

A 组（4 槽）峰值比 \(2.414\)；B 组（6 槽）峰值比 \(1.000\)。峰值出现在 \(\theta=0\) 附近，即销位于两心连线方向的时刻。

## 8. 积分验证

对 \(\omega_{\text{out}}/\omega_{\text{in}}\) 在分度区间数值积分，应等于 \(\Delta\theta\)。A 组 2000 点中点积分误差约 \(5.1\times10^{-8}\) rad。

## 9. 限制

没有接触力、间隙、冲击、摩擦、惯性、锁止面变形；`dwell` 是理想保持。
