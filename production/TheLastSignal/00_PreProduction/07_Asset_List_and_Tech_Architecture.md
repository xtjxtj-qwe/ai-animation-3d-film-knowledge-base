# 资产清单与技术架构

## 1. 资产清单（全部程序化生成，无外部下载）

| 资产 | 来源 | 参数化位置 | 复用范围 | 一致性约束 |
|---|---|---|---|---|
| 走廊/舱壁模块 | Three.js BoxGeometry + 噪声贴图（Canvas 生成） | `src/scene.js` WALL/CORRIDOR 常量 | S01–S10 | 同一材质实例 |
| 控制台 | Box + CanvasTexture 波形 | `src/console.js` | S04 | 波形由 signalPulse 驱动 |
| 观察窗 | CircleGeometry + 半透明材质 | `src/scene.js` | S07–S09 | 同一几何与材质 |
| 生物核心 | Icosahedron + ShaderMaterial | `src/core.js` | S07–S10 | 亮度/尺度由帧函数驱动 |
| 探索者 | Group 层级 + Capsule/Sphere/Cylinder | `src/explorer.js` | S01–S10 | 层级与尺寸锁定 |
| 尘埃 | Points，220 个确定性采样点 | `src/dust.js` | 全片 | seeded RNG，帧函数驱动 |
| 光脉冲 | PointLight + 发光环 | `src/signal.js` | 全片 | 单一周期函数 |
| 配乐/音效 | Node 生成 WAV | `scripts/audio.mjs` | 全片 | 与光脉冲同帧表 |
| SVG 图纸 | 手写矢量 | `00_PreProduction/visual/` | Phase A | 不参与渲染 |

## 2. 技术架构（Hybrid 裁剪版）

```
scripts/render.mjs  → puppeteer-core → Chrome(headless, SwiftShader)
                              ↓
              index.html (Three.js 0.160.1, importmap)
                              ↓
        src/{scene,explorer,core,signal,dust,console,camera,metrics}.js
                              ↓
     02_Render/frames/frame-0000.png … frame-1799.png  (1920×1080)
                              ↓
scripts/audio.mjs → 02_Render/audio/*.wav
                              ↓
scripts/compose.mjs → ffmpeg → 03_Post/TheLastSignal.mp4 (H.264/AAC)
                              ↓
04_QC/profile + media_qc.mjs → qc-report.json
```

## 3. 技术选型理由（为什么不是所有技术都上）

| 技术 | 使用 | 理由 / 不使用的理由 |
|---|---|---|
| Three.js 0.160.1 | 用 | 唯一有验证锚点的 3D 渲染栈（TC-001），无新依赖 |
| React + TypeScript | 不用 | 本片无交互界面需求；强行加入只增加构建链，无制作价值 |
| Remotion 4.x | 不用 | 未安装、无验证锚点；片头片尾与时间轴由确定性帧函数 + ffmpeg 直接完成，等价且零新增依赖 |
| Blender 4.x | 不用 | 未安装；本片资产为程序化几何，不依赖建模/物理缓存 |
| SVG / Canvas | 用 | 制作图纸与程序化噪声贴图/波形纹理 |
| FFmpeg 9.1 | 用 | 已验证合成与编码链路 |
| Node 22.23.4 | 用 | 已验证渲染链与确定性求值 |

## 4. 确定性规则（TA-001）

- 唯一时间输入：`frame`（整数 0–1799）。禁止 `Date.now()`、`Math.random()`。
- 所有运动/亮度/音频事件使用同一 `signalPulse(frame)` 与 easing 函数。
- 重复渲染同帧必须逐像素一致；证据：`determinism.json`。

## 5. 输出规格

1920×1080 / 16:9 / 24fps / 1800f / 75s / MP4 H.264 / AAC stereo 48kHz。
版本记录见根目录 `VERSIONS.md`。
