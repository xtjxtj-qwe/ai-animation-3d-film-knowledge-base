# Whitworth 急回机构：原理

## 1. 机构组成

- **曲柄**：绕 \(O\) 连续旋转，曲柄销在长槽中滑动。
- **长槽摇杆**：绕 \(Q\) 摆动，槽通过曲柄销。
- **连杆与滑块**：摇杆端部 \(E\) 通过连杆驱动水平滑块，滑块做往复直线运动。

## 2. 死点与极位

曲柄销到摇杆枢轴的连线在极位时与曲柄圆相切，即 \(OP\perp QP\)。设曲柄半径 \(r\)，曲柄中心到摇杆枢轴距离 \(h\)：

\[
\sin\beta=\frac{r}{h}
\]

两个极位曲柄角为：

\[
\theta_1=\beta,\qquad \theta_2=\pi-\beta
\]

## 3. 急回比

工作行程与回程的曲柄转角：

\[
\Delta\theta_{\text{work}}=\pi+2\beta
\]

\[
\Delta\theta_{\text{return}}=\pi-2\beta
\]

匀速输入时：

\[
K=\frac{t_{\text{work}}}{t_{\text{return}}}
=\frac{\Delta\theta_{\text{work}}}{\Delta\theta_{\text{return}}}
=\frac{\pi+2\beta}{\pi-2\beta}
\]

## 4. 摇杆与滑块

摇杆角：

\[
\alpha(\theta)=\operatorname{atan2}(r\sin\theta-h,\ r\cos\theta)
\]

摇杆端：

\[
E=Q+L(\cos\alpha,\sin\alpha)
\]

滑块水平位置由连杆闭链求得：

\[
x_S=x_E+\operatorname{sign}(x_E)\sqrt{c^{2}-(y_s-y_E)^{2}}
\]

其中 \(c=y_s-(h-L)\) 取为摇杆竖直时端点到滑块线的距离，使 \(x_E=0\) 时根号项为零，滑块过中心连续、无分支跳变。

## 5. A/B 参数与结果

| 组 | 曲柄半径 r | 枢轴高度 h | β | K | 行程 |
|---|---:|---:|---:|---:|---:|
| A | 0.055 m | 0.100 m | 33.367° | 2.1784 | 0.2894 m |
| B | 0.065 m | 0.100 m | 40.542° | 2.6394 | 0.3331 m |

共同：摇杆长 0.180 m，滑块线 \(y_s=-0.030\) m，连杆 0.050 m。

## 6. 适用边界

理想刚性平面机构。没有间隙、摩擦、弹性、惯性、驱动力矩和滑块负载。急回比由几何真实计算，不是手工写死的动画节奏。
