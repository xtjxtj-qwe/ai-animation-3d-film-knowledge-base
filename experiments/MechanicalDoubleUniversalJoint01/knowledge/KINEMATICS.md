# 双万向节：运动学

## 1. 单节的复用

第一节完全沿用 `MECH-UJ-001` 的关系：

\[
\tan\varphi_{mid} = \cos a\,\tan\theta,
\qquad
\frac{\mathrm{d}\varphi_{mid}}{\mathrm{d}\theta}
= \frac{\cos a}{1-\sin^{2}a\,\sin^{2}\theta}
\]

实现上取 `atan2(cos a·sinθ, cosθ)`，展开用 `θ + wrap(φ−θ)`。

## 2. 第二节的约束推导

把第二节的两根耳轴写在世界坐标里。设中间轴的世界旋转为

\[
R_{mid} = R_z(a)\,R_x(\varphi_{mid})
\]

第一节的中间侧耳轴、第二节的中间侧耳轴分别是

\[
\mathbf{b}_1 = R_{mid}(0,-1,0),\qquad
\mathbf{a}_2 = R_{mid}(0,-\cos\psi,-\sin\psi)
\]

输出侧耳轴（输出轴绕 `Rz(a−b)·X` 转 φ_out）

\[
\mathbf{b}_2 = R_{out}(0,-1,0),\qquad R_{out}=R_z(a-b)\,R_x(\varphi_{out})
\]

约束是 `a2 · b2 = 0`。展开时 `(sin a·sin(a−b) + cos a·cos(a−b)) = cos b` 把布置角消掉，只剩

\[
\cos b\,\cos s\,\cos\varphi_{out} + \sin s\,\sin\varphi_{out} = 0,
\qquad s=\varphi_{mid}+\psi
\]

解出

\[
\varphi_{out} = \operatorname{atan2}\!\left(-\cos b\,\cos s,\ \sin s\right)
\]

注意求解只用了几何正交关系，没有任何"手工关键帧"：给定 θ，φ_mid 与 φ_out 都是闭式算出来的。

## 3. 第二节的局部速度比

对上式求导（与单节完全同构，只是把 θ 换成 s）：

\[
\frac{\mathrm{d}\varphi_{out}}{\mathrm{d}\varphi_{mid}}
= \frac{\cos b}{1-\sin^{2}b\,\cos^{2}s}
\]

于是整链

\[
\frac{\omega_{out}}{\omega_{in}}
= \frac{\cos a}{1-\sin^{2}a\sin^{2}\theta}\cdot
  \frac{\cos b}{1-\sin^{2}b\cos^{2}(\varphi_{mid}+\psi)}
\]

数值微分（中心差分，h=1e−6）在三个工况上与解析式逐点吻合，最大偏差 `<1e-8`（见 `test_results.txt` 中 `numeric_ratio_matches`）。

## 4. 等速条件为什么是那三条

令 `a=b`、`ψ=0`，代入并利用 `tanφ_mid = cos a tanθ`：

\[
\varphi_{out} = \theta - \frac{\pi}{2}
\]

两边对 θ 求导得恒等于 1。这就是"平行轴 + 等夹角 + 同相位"三条件的数学来源。三个条件里任何一个被破坏，`φ_out − θ` 就不再是常数：

| 工况 | `φ_out − θ` 的极差 | 说明 |
| --- | --- | --- |
| A（ψ=0，a=b=20°） | `1.8e-15` | 常数 −90° |
| B（ψ=90°，a=b=20°） | 约 `0.25 rad` | 波动未被抵消 |
| C（ψ=0，a=15°, b=25°） | 约 `0.13 rad` | 角度不等 |

`output_offset_spread()` 就是量这个极差的函数，它对"等速与否"的判定比看画面可靠得多。

## 5. 为什么 90° 偏移不是误差

输出角比输入角固定少 90°，意味着输出法兰的"零位"比输入法兰转了 90°。这是装配钟位，不是相位误差：

- 角速度完全相同（导数为 1）；
- 输出转一圈，输入也转一圈；
- 实物上把输出叉架相对其轴转 90° 安装，偏移即消失。

因此在报告"等速"时，应给出的是**比值恒为 1** 与 **`φ_out − θ` 为常数**，而不是"`φ_out = θ`"。

## 6. 中间轴：会波动的那一根

等速工况下，输入与输出都匀速，但**中间轴不匀速**：

\[
\frac{\omega_{mid}}{\omega_{in}} \in [\cos a,\ 1/\cos a]
\]

20° 时是 `0.9397 … 1.0642`，摆幅 0.1245。样片里绿色中间轴上的金色标记会明显忽快忽慢，而蓝色输入与红色输出保持同步——这正是"等速补偿"的可见证据：波动没有消失，它被**限制在中间轴上**。

## 7. 数值实现要点

- `phi_mid_unwrapped = θ + wrap(φ_mid_raw − θ)`；`phi_out_unwrapped = s + wrap(φ_out_raw − s)`。直接用 `atan2` 主值做关键帧会在 ±π 处跳变。
- 回读时从 `matrix_world` 的局部 Y 轴反解 twist：先左乘 `Rz(−β)` 把布置角去掉，再 `atan2(z, y)`。
- 角度比较仍用 `atan2(sin Δ, cos Δ)`；轴线比较用 `arccos|u·v|`（无向）。