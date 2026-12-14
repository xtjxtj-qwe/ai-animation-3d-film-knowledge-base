# 机械三维动画的确定性帧驱动规范（Stage 11）

> 证据等级：**VERIFIED**（浏览器 11/11 + 独立进程 10/10 + 144 帧真实回读）。
> 摄像机隔离 **VERIFIED**；几何接触 **UNVERIFIED**。

## 1. 核心原则

机械动画的每一帧必须是**可独立计算的函数值**，不是播放过程的累积结果：

```
state = evaluate_frame(frame_index, fps, config)   // 纯函数，stage-10
applyFrameState(state, sceneObjects)               // 绝对赋值，stage-11
render(scene, camera)                              // 只画，不推进时间
```

禁止：
- 用 `delta time` 累计推进机械角度。
- 读取上一帧 `Object3D.position/quaternion` 作为本帧输入。
- 用 `requestAnimationFrame` 循环改机械状态（本阶段无动画循环）。
- 用摄像机移动冒充机械运动（HUD/测试都分开记录）。

## 2. 接口契约

`applyFrameState(frame_state, scene_objects)`：

1. 对 `frame_state.mechanism.parts` 中每个 id，找到已注册 `Object3D`（缺失即抛错，不静默跳过）。
2. `position = mechToThree(part.position_m)`，`quaternion = eulerToQuaternion(part.rotation_rad, 'XYZ')`，`scale = [1,1,1]`。
3. 覆盖写入，不读取对象旧值；`updateMatrixWorld(true)` 后可读 `matrixWorld`。
4. 摄像机由独立函数 `applyCameraState()` 控制；两者互不读写对方字段。

## 3. 必须执行的测试

| 测试 | 通过标准 |
|---|---|
| 坐标适配器单测 | 10/10（单轴/任意轴/局部世界/父子/单位/矩阵回读/隔离/历史无关） |
| 144 帧顺序 | 144 个唯一 `transform_hash` |
| 随机 20 帧 | 与顺序基线一致 |
| 重复 10 帧 ×3 | 插入干扰帧后哈希仍一致 |
| 独立进程 10 帧 ×2 | 不同 Chrome 进程哈希一致 |
| dwell 停歇 | 同一分度周期内输出件四元数完全不变 |
| 静止件 | 144 帧变换恒定（位置可非零，如输出轴在 0.22 m） |
| 摄像机隔离 | 改摄像机后机械哈希不变 |
| matrixWorld | 全部有限值；与 TRS 数学一致 |

## 4. 常见错误与本规范的处理

| 错误 | 后果 | 本规范 |
|---|---|---|
| 销作为曲柄旋转子对象 | 销吃两次曲柄角 | 销用帧状态绝对坐标，动画父级为未旋转 root |
| Euler 顺序不声明 | 角度多解/万向节锁 | 显式 `'XYZ'`，其他顺序抛错 |
| 单位隐含 | mm 当 m，机构大 1000 倍 | `unitScale(from,to)` 显式，默认 m→m |
| "静止件没人动" | 复用对象时被残留变换污染 | 静止件也每帧绝对写入 |
| 用 CSS 旋转冒充三维 | 无真实 matrixWorld | 必须 Three.js BufferGeometry + matrixWorld 回读 |
| 把 dwell 全周期当同一角度 | 误判停歇失败 | 停歇按分度周期分组比较（每完成一次分度停在新角度） |

## 5. 与视频框架的关系

本规范**独立于** Remotion / HyperFrames。机械状态与 Object3D 变换在 JS 里完成，与编排框架无关。

- 官方 HyperFrames 若可用：用其逐帧定位机制调用同一个 `applyFrameState()`；GSAP 只做非机械视觉。
- 未安装/被阻断：用本地 `?frame=N` + headless Chrome 截图 + FFmpeg 合成，仍满足确定性，但不得称为官方 HyperFrames 验证。

## 6. 边界

- 确定性指"同帧同状态"，不等于"画面像素绝对一致"（GPU/驱动差异可能导致抗锯齿微小差别）。
- 本规范不覆盖动力学、接触力、碰撞连续性；运动学可行不等于工程可行。
