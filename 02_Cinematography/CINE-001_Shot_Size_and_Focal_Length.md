---
id: "CINE-001"
title: "景别与焦距的选择"
category: "02_Cinematography"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 中 35/50/85mm 焦距、机位 5→2.6m、主体占比 0.3296→0.6459 的几何关系。"
  - "未验证：真实摄影机光学、人物表演构图、复杂场面调度。"
applicable_tools: 
  - "Three.js 0.160.1 PerspectiveCamera"
  - "Blender 4.x（范围未验证）"
applicable_scenarios: 
  - "简单 Web 3D 镜头"
  - "几何景别规划"
principles: 
  - "景别由主体画幅占比定义，焦距决定透视关系。"
exceptions: 
  - "风格化变形宽银幕或许可用广角拍近景，须注明创作意图。"
implementation_methods: 
  - "写分镜表：景别/焦距/机位/占比。"
  - "用投影包围盒核算主体占比。"
acceptance_criteria: 
  - "焦距与机位距离记录在 shot-log.md。"
  - "主体占比落在方案声明区间。"
common_failures: 
  - "用机位距离冒充焦距改变透视。"
  - "近景焦距过短导致五官变形。"
source: 
  - "https://docs.blender.org/manual/en/latest/render/cameras.html"
  - "https://threejs.org/docs/#api/en/cameras/PerspectiveCamera"
  - "https://www.remotion.dev/docs/"
last_reviewed: "2026-12-12"
verification: "TC-001 shot-log.md + qc-threshold-report.json（TH-006~010）"
tech_version: "Three.js 0.160.1"
related: 
  - "AP-001"
  - "DS-001"
  - "QC-002"
supersedes: null
---

# 景别与焦距的选择

景别决定**观众看什么**，焦距决定**空间如何被压缩**。二者独立：景别是构图结果，焦距是光学手段。混淆二者会导致"用变焦代替走位"，空间关系失真。

## 所属专业领域

02_Cinematography · 摄影机与镜头语言。与 05_Directing_Storytelling 的场面调度、03_Visual_Design 的构图共同作用。

## 核心原理

1. **景别（Shot Size）按主体在画幅中的占比划分**：
   - 大远景 EWS：人物占比 < 10%，环境主导
   - 远景 WS：人物约 10%-25%，全身 + 环境
   - 中景 MS：人物约 25%-50%，腰部以上
   - 近景 CU：人物约 50%-75%，肩部以上
   - 特写 ECU：局部（眼睛/手），占比 > 75%
2. **焦距决定视角与透视压缩**：
   - 广角（< 35mm 全画幅等效）：视角广、近大远小夸张、空间感强
   - 标准（35-50mm）：接近人眼观察，几何自然
   - 长焦（> 85mm）：视角窄、背景压缩、主体与背景"贴合"
3. **改变景别的正确手段优先是改变机位距离**，而非改焦距。改焦距会改变透视关系，破坏空间连续性。
4. **景别 = 信息量控制**：越近，细节与情绪越强，空间信息越少；越远，环境信息越强，情绪越弱。
5. **焦距选择表达心理距离**：长焦让观众"旁观/侵入感弱"，广角让观众"在场/参与感强"。

## 解决什么问题

- 画面"说不清重点"：景别与目标信息不匹配。
- 空间关系跳切混乱：相邻镜头焦距/机位不连贯。
- 人物脸部变形：近景用广角导致五官夸张。
- 背景杂乱或主体被环境吞没：焦距与机位组合错误。

## 专业制作方法

1. **先写镜头意图**：这个镜头要让观众看到什么、感到什么。一句话。
2. **定景别**：按信息优先级选择——先看动作空间关系 → 远景；看表情 → 近景；看细节 → 特写。
3. **定焦距与机位**：
   - 需要空间感和运动张力 → 广角 + 近距离
   - 需要自然对话/人物关系 → 标准焦距 + 中距离
   - 需要背景压缩/虚化、突出主体 → 长焦 + 远距离
4. **保持场景内焦距一致性**：同一场景相邻镜头焦距变化不超过约 1.5 倍，除非有明确意图（如从广角转长焦制造心理突变）。
5. **遵守 180 度线**：同一场景机位保持在轴线一侧，避免越轴（后续在 `05_Directing_Storytelling` 建条目详述）。
6. **预留剪辑空间**：动作镜头首尾各多留 8-12 帧 handle；对话镜头留 4-8 帧。
7. **用缩略图检查**：把镜头缩到 320px 宽，仍能读懂主体与动作才算合格。

## 视觉效果标准

- 主体占比落在所选景别的百分比区间内（±5%）。
- 人物近景（CU 及以上）不使用 < 35mm 等效焦距，除非明确要求变形风格。
- 地平线/垂直线保持水平（除非荷兰角是有意设计）。
- 主体眼睛位于上三分线附近（肖像构图基线），偏差 ≤ 画幅高度的 5%。
- 相邻镜头焦距比 ≤ 1.5x（无意图变化时）。
- 相邻镜头机位方向不越 180 度线。
- 缩略图测试通过：320px 宽仍能识别主体与动作。

## 技术实现方法

Three.js PerspectiveCamera 的 fov 与焦距换算（全画幅传感器高度 24mm）：

```
fov = 2 * atan(sensorHeight / (2 * focalLength)) * 180 / PI
```

例：50mm → fov ≈ 27°；35mm → fov ≈ 38°；85mm → fov ≈ 16°。

Blender 相机 Lens 单位为 mm，Sensor Width 默认 36mm（全画幅），可直接设置 lens 值。

景别可通过「主体包围盒在画幅中的投影占比」量化：

```js
// 计算包围盒在 NDC 下的高度占比，用于景别自动检查
const box = new THREE.Box3().setFromObject(subject);
const corners = [];
for (const x of [box.min.x, box.max.x])
  for (const y of [box.min.y, box.max.y])
    for (const z of [box.min.z, box.max.z])
      corners.push(new THREE.Vector3(x, y, z).project(camera));
const ndcYs = corners.map(c => c.y);
const frameRatio = (Math.max(...ndcYs) - Math.min(...ndcYs)) / 2; // 0-1
```

## Blender / Three.js / Remotion 实现示例

Blender Python：

```python
import bpy, math
cam = bpy.data.objects["Camera"].data
cam.sensor_fit = 'HORIZONTAL'
cam.sensor_width = 36.0
cam.lens = 50.0            # 标准焦距
# 近景改用 85mm，并后退机位以保持透视自然
cam.lens = 85.0
bpy.data.objects["Camera"].location.y -= 2.5
```

Three.js：

```js
const SENSOR_HEIGHT = 24; // mm, 全画幅
function fovFromFocalLength(mm) {
  return 2 * Math.atan(SENSOR_HEIGHT / (2 * mm)) * 180 / Math.PI;
}
const camera = new THREE.PerspectiveCamera(fovFromFocalLength(50), 16 / 9, 0.1, 1000);
camera.position.set(0, 1.6, 4); // 中景机位
camera.lookAt(0, 1.4, 0);
```

Remotion（2D 场景用 CSS perspective 模拟视角，无真实光学焦距）：

```tsx
const scaleForShot = { WS: 0.45, MS: 0.7, CU: 1.15, ECU: 1.8 };
const style = {
  transform: `scale(${scaleForShot[shotSize]})`,
  transformOrigin: "50% 35%", // 眼睛对齐上三分线
};
```

## 优秀参考案例

- Blender Manual · Cameras：官方镜头参数与传感器设置说明。https://docs.blender.org/manual/en/latest/render/cameras.html
- Three.js PerspectiveCamera 文档：fov / aspect / near / far 定义。https://threejs.org/docs/#api/en/cameras/PerspectiveCamera

## 常见错误

| 错误 | 后果 | 正确做法 |
|------|------|----------|
| 用改焦距代替改机位 | 空间关系失真，剪辑后不连贯 | 优先移动机位；焦距服务于透视意图 |
| 广角拍人脸特写 | 五官变形、不讨喜 | 近景 ≥ 50mm，推荐 85mm |
| 同一场景焦距忽大忽小 | 观众感到空间跳动 | 焦距变化 ≤ 1.5x，除非有意 |
| 越轴机位 | 左右方向反转，空间混乱 | 遵守 180 度线 |
| 景别只看主观感觉 | 交付后与预期不符 | 用主体画幅占比量化 |
| 不留动作 handle | 剪辑点没有余量 | 动作镜头首尾多留 8-12 帧 |

## Agent 执行规范

1. 每个镜头输出必须写明：景别、焦距（mm 或等效 fov）、机位距离、机位方向。
2. 改景别优先改机位距离；改焦距必须同时说明透视意图。
3. 人物近景禁止使用 < 35mm 等效焦距，除非用户明确要求变形效果。
4. 同一场景相邻镜头焦距比 ≤ 1.5x；超出必须说明理由。
5. 交付前执行缩略图测试与 180 度线检查，并报告结果。
6. 不得仅凭"相机代码运行成功"判定镜头合格；必须对照景别占比与焦距标准。

## 质量检查标准

- [ ] 每个镜头有景别、焦距、机位三要素记录
- [ ] 主体占比在目标景别区间 ±5%
- [ ] 近景未使用 < 35mm
- [ ] 相邻镜头焦距比 ≤ 1.5x（或有意图说明）
- [ ] 未越 180 度线
- [ ] 眼睛位于上三分线 ±5%
- [ ] 动作镜头留有 8-12 帧 handle
- [ ] 缩略图测试通过

## 参考来源

- Blender Manual · Cameras — https://docs.blender.org/manual/en/latest/render/cameras.html （访问 2026-12-12）
- Three.js Docs · PerspectiveCamera — https://threejs.org/docs/#api/en/cameras/PerspectiveCamera （访问 2026-12-12）
- Remotion Docs — https://www.remotion.dev/docs/ （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源交叉核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION；执行中发现 50mm/5→3.5m 无法达 60% 占比，用例改为 5→2.6m 后通过。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
