# RC-001 参考案例拆解 · TC-001

- 参考作品：three.js webgl - animation - keyframes
- 来源：https://threejs.org/examples/webgl_animation_keyframes.html
- 模型：Littlest Tokyo by Glen Fox（CC Attribution）
- 访问日期：2026-12-12

## 五层拆解

1. 叙事意图：展示骨架关键帧动画的可控播放，无叙事目标，纯技术演示。→ 关联 TA-001
2. 镜头设计：固定中景机位，主体居中，无焦距变化。→ 关联 CINE-001
3. 运动设计：AnimationMixer 驱动 AnimationClip 循环，动作在 clip 内已设计好 Timing/Spacing。→ 关联 AP-001
4. 视觉/灯光：默认环境光 + 方向光，材质由模型提供；无复杂布光。→ 关联 LMR-001、VD-001
5. 技术实现：GLTFLoader 加载模型，AnimationMixer/clipAction/play，renderer.setAnimationLoop 循环，Clock 提供 delta。→ 关联 TA-001

## 提炼规则

1. 使用关键帧 clip 时必须显式管理 mixer 的时间基准，禁止依赖真实时间（TA-001）。
2. 固定机位展示动作时，焦距不动，避免干扰对运动本身的观察（CINE-001）。

## 结论

五层齐全，所有观察均关联条目 ID。PASS。
