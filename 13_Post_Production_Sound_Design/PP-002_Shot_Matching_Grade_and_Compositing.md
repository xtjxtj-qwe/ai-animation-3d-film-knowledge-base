---
id: "PP-002"
title: "镜头匹配调色与分层合成"
category: "13_Post_Production_Sound_Design"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Compositor 与 Three.js EffectComposer 官方能力边界。"
  - "未验证：电影级调色、HDR 管线、跨镜头色彩科学一致性。"
applicable_tools: ["Blender Compositor", "Three.js EffectComposer", "ffmpeg（校验）"]
applicable_scenarios: ["镜头间色彩匹配", "分层合成", "轻量风格化调色"]
principles: ["先匹配镜头，再建立风格。", "合成层次顺序必须可审查，不能靠随机叠加。"]
exceptions: ["刻意的不匹配可用于叙事，但须在方案中说明。"]
implementation_methods: ["建立参考帧与示波器记录。", "先做一级曝光/白平衡匹配。", "再做二级局部调整与合成层。"]
acceptance_criteria: ["相邻镜头肤色/中性灰一致。", "合成层顺序可审查。", "无未设计光晕或边缘溢出。"]
common_failures: ["逐镜凭感觉调色导致跳变。", "合成顺序颠倒导致遮罩错误。"]
source: ["https://docs.blender.org/manual/en/latest/compositing/index.html", "https://threejs.org/docs/#examples/en/postprocessing/EffectComposer"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.x / Three.js r160+"
related: ["LMR-001", "VD-001", "QC-001"]
supersedes: null
---

# 镜头匹配调色与分层合成

## 所属专业领域
13_Post_Production_Sound_Design · 成片统一性的最后视觉关口。

## 核心原理
调色的第一任务是让相邻镜头看起来属于同一空间和时间，第二任务才是风格化。合成则是把不同来源的层按可解释的顺序重新组合。

## 解决什么问题
- 相邻镜头色温/曝光跳变。
- 合成层边缘溢色、遮罩错误。
- 风格化过度破坏灯光设计。

## 专业制作方法
1. 选每个镜头的参考帧，记录曝光、白平衡、肤色样本。
2. 先做一级匹配：曝光 → 白平衡 → 对比。
3. 再做二级调整：局部颜色、暗角、风格 LUT。
4. 合成层按「背景 → 主体 → 效果 → 光学」顺序排列。
5. 相邻镜头并排检查，必要时回到一级匹配。

## 视觉效果标准
镜头间中性色与肤色连续；层次可解释；风格不掩盖表演与空间。

## 技术实现方法
Blender：Compositor 节点 + Viewer 节点逐层检查。
Three.js：EffectComposer 串联 pass；记录 pass 顺序。
ffmpeg：用 `signalstats` 等滤镜做客观抽检（项目参数）。

## Blender / Three.js / Remotion 实现示例

```js
composer.addPass(new RenderPass(scene, camera));
composer.addPass(new UnrealBloomPass(resolution, strength, radius, threshold));
```

## 常见失败案例
- **现象**：镜头切换时肤色突变。根因：逐镜凭感觉调色。修正：以参考帧和中性灰为锚点。
- **现象**：光晕盖住主体。根因：合成层顺序错误。修正：把效果层置于主体之后并限制阈值。

## Agent 执行规范
先写参考帧与色偏记录，再调色。禁止仅用「电影感」作为调色理由。

## 验收标准
- [ ] 参考帧记录存在
- [ ] 一级匹配完成
- [ ] 合成层顺序可审查
- [ ] 相邻镜头并排检查通过

## 参考来源
- Blender Manual · Compositing（访问 2026-12-12）
- Three.js Docs · EffectComposer（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
