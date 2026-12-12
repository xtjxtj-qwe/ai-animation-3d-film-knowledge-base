# MG-001 文字节奏记录 · TC-001

- 文案主标题：技术服务于视觉（7 字）
- 副标题：AI 代码动画与 3D 影视制作知识库
- 时序常量（源码 `TIMING` 逻辑，帧号 24fps）：
  - 入场：f108 - f117，共 10 帧，ease-out cubic，位移 18px→0
  - 停留：f118 - f141，共 24 帧，opacity = 1
  - 退场：f142 - f147，共 6 帧，ease-in-out cubic，opacity 1→0
  - 尾部：f148 - f149，opacity = 0
- 停留帧数核对：主标题 7 字 → 24f ≥ max(24, 7×2)=24f。PASS
- 入场/退场：10f / 6f，符合 8-12f / 6-10f 标准。PASS
- 位移：18px ÷ 字高 96px = 18.75% ≤ 30%。PASS
- 暂停帧可读性：frame-0130.png 标题完全不透明、位移为 0，可读。PASS
- 灰度/缩略图：frame-0130-gray.png、frame-0130-thumb.png 已生成供审片核对。PASS
