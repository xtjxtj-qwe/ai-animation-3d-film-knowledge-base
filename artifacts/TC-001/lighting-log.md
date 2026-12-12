# LMR-001 布光记录 · TC-001

- 渲染帧：frame-0025.png / frame-0060.png / frame-0130.png
- 技术栈：Three.js r160.1，DirectionalLight + AmbientLight
- 光源配置（源码 `index.html`）：
  - 主光 Key：intensity 2.5，position (3,5,4)，castShadow = true
  - 补光 Fill：intensity 0.9，position (-4,2,3)，castShadow = false
  - 轮廓光 Rim：intensity 1.8，position (0,3,-5)，castShadow = false
  - 环境光 Ambient：intensity 0.15
- 比例：2.5 : 0.9 : 1.8 ≈ 1 : 0.36 : 0.72，符合 1/4 - 1/2 补光、1/2 - 1:1 轮廓光标准。
- 阴影：仅主光投影，补光与轮廓光不投影。
- 亮度测量（0-255）：
  - frame-0060：近黑像素（≤13）占比 0.16%，近白像素（≥242）占比 0.03%
  - frame-0130：灰度图 min 16 / max 255 / mean 66
- 结论：无大面积死黑或过曝；明暗层次保留。PASS。
