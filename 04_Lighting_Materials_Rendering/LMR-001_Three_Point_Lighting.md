---
id: "LMR-001"
title: "三点布光"
category: "04_Lighting_Materials_Rendering"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：TC-001 单球体三点布光与亮度分位数 p5=25.1/p95=90.9。"
  - "未验证：电影级材质、复杂场景光比、色彩科学链路。"
applicable_tools: 
  - "Three.js 0.160.1 lights"
  - "Blender 4.x（范围未验证）"
applicable_scenarios: 
  - "单主体棚拍式布光"
  - "基础明暗分离"
principles: 
  - "主光造型、补光控比、轮廓光分离主体。"
exceptions: 
  - "高调/低调风格可突破 5%-95% 范围，须写明风格目标。"
implementation_methods: 
  - "先定情绪目标与光比。"
  - "再用直方图核对暗部与亮部。"
acceptance_criteria: 
  - "光比符合方案目标。"
  - "无死黑与过曝溢出。"
common_failures: 
  - "补光投影造成双重阴影。"
  - "环境光过强抹平层次。"
source: 
  - "https://docs.blender.org/manual/en/latest/render/lights/index.html"
  - "https://threejs.org/docs/#api/en/lights/Light"
last_reviewed: "2026-12-12"
verification: "TC-001 lighting-log.md + qc-threshold-report.json（TH-012）"
tech_version: "Three.js 0.160.1"
related: 
  - "VD-001"
  - "CINE-001"
  - "QC-002"
supersedes: null
---

# 三点布光

用主光（Key）、补光（Fill）、轮廓光（Rim）三盏灯建立主体的体积、层次与分离度。是绝大多数叙事镜头的布光基线。

## 所属专业领域

04_Lighting_Materials_Rendering · 与 03_Visual_Design（视觉层级）、02_Cinematography（景别）联动。

## 核心原理

1. **主光**：定义主要明暗关系与投影方向，决定形体感。位置：主体前方 30°-45° 偏转、高于视线 30°-45°。
2. **补光**：抬亮暗部，控制对比度。位置：主光对侧，低于主光。强度一般为主光的 1/4 - 1/2（明暗比 2:1 - 4:1）。
3. **轮廓光**：从主体后方/侧后方打，分离主体与背景。强度约为主光的 1/2 - 1:1。
4. **明暗比决定情绪**：2:1 平和明亮；4:1 戏剧；8:1 以上低调、悬疑。
5. **环境光/世界光**只负责底色，不承担主光职能；过强的环境光会抹平所有层次。

## 解决什么问题

- 主体"贴"在背景上，缺乏空间分离。
- 暗部死黑或亮部过曝，丢失材质细节。
- 多灯乱打导致多重阴影、互相抵消。

## 专业制作方法

1. 先确定情绪目标 → 选明暗比（2:1 / 4:1 / 8:1）。
2. 只开主光，调整角度至形体满意，确认投影方向符合场景光源逻辑。
3. 加补光：从暗侧打，强度按明暗比计算；补光不产生第二个明显投影。
4. 加轮廓光：从后侧打，检查主体边缘是否出现连续亮边；避免直接射入镜头。
5. 在世界环境/环境光加极弱底色填充（≤ 主光 10%），防止死黑。
6. 用示波器/直方图检查：暗部不低于 5% 亮度，亮部不高于 95%（高调/低调风格除外）。
7. 逐镜头核对光源方向一致性；同一场景不得出现无理由的阴影换向。

## 视觉效果标准

- 主体存在明确的亮面、暗面、过渡面（三阶层次）。
- 明暗比符合目标（2:1 / 4:1 / 8:1，误差 ±0.5 档）。
- 主体边缘与背景有明显分离（轮廓光可见但不刺眼）。
- 暗部保留材质信息（不全黑），亮部无大面积过曝。
- 投影数量与主光源数量一致（无多余投影）。
- 同一场景光源方向一致。

## 技术实现方法

- Blender：Area Light 尺寸决定阴影柔和度（尺寸越大越柔）；用 `Light linking` 限制灯只照特定对象。
- Three.js：`DirectionalLight` 作主光，`AmbientLight`/`HemisphereLight` 作极弱填充；补光关闭 `castShadow`。
- 强度比例用相对值管理，不硬编码绝对数值；先定主光，其余按比例派生。

## Blender / Three.js / Remotion 实现示例

Blender Python：

```python
import bpy
def add_light(name, location, energy, size, cast_shadow=True):
    data = bpy.data.lights.new(name, type='AREA')
    data.energy = energy; data.shape = 'DISK'; data.size = size
    data.use_shadow = cast_shadow
    obj = bpy.data.objects.new(name, data)
    bpy.context.collection.objects.link(obj)
    obj.location = location
    direction = (-location[0], -location[1], -location[2])
    obj.rotation_euler = direction  # 简化朝向目标原点
    return obj

key  = add_light("Key",  (3, -4, 5), 800, 2.0)   # 主光
fill = add_light("Fill", (-3, -2, 2), 250, 3.0, False)  # 补光 ≈ 1/3，无投影
rim  = add_light("Rim",  (1, 4, 4), 600, 1.5)    # 轮廓光
```

Three.js：

```js
const key = new THREE.DirectionalLight(0xffffff, 2.5);
key.position.set(3, 5, 4); key.castShadow = true;
const fill = new THREE.DirectionalLight(0xaaccff, 0.9); // ≈ 主光 1/3
fill.position.set(-4, 2, 3);
const rim = new THREE.DirectionalLight(0xffffff, 1.8);
rim.position.set(0, 3, -5);
const ambient = new THREE.AmbientLight(0x404040, 0.15); // 极弱底色
scene.add(key, fill, rim, ambient);
```

## 优秀参考案例

- Blender Manual · Lights — https://docs.blender.org/manual/en/latest/render/lights/index.html
- Three.js Docs · Light — https://threejs.org/docs/#api/en/lights/Light

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 环境光开太强 | 明暗层次被抹平 | 环境光 ≤ 主光 10% |
| 补光强度等于主光 | 无明暗关系，画面平 | 补光为主光 1/4 - 1/2 |
| 补光也投影 | 双重阴影 | 补光关闭 castShadow |
| 轮廓光直射镜头 | 镜头眩光、主体过曝 | 从后侧打，避开镜头轴线 |
| 每盏灯独立随机设置强度 | 比例失控、风格漂移 | 以主光为基准按比例派生 |

## Agent 执行规范

1. 布光前先声明目标明暗比与情绪。
2. 严格按主光→补光→轮廓光顺序搭建，禁止一次性随机布灯。
3. 补光不得产生第二个可辨识投影。
4. 所有灯强度必须以主光为基准按比例设定。
5. 交付前检查方向一致性、投影数量、暗部/亮部范围，并报告结果。
6. 不得仅凭"渲染成功"判定布光合格。

## 质量检查标准

- [ ] 明暗比符合目标 ±0.5 档
- [ ] 主体有亮/暗/过渡三阶层次
- [ ] 轮廓光可见且未射入镜头
- [ ] 暗部 ≥ 5% 亮度、亮部 ≤ 95%（风格化除外）
- [ ] 投影数量与主光源一致
- [ ] 同场景光源方向一致

## 参考来源

- Blender Manual · Lights — https://docs.blender.org/manual/en/latest/render/lights/index.html （访问 2026-12-12）
- Three.js Docs · Light — https://threejs.org/docs/#api/en/lights/Light （访问 2026-12-12）

---

## 更新记录
- 2026-12-12：创建，状态 VERIFIED（来源核验，仅来源核验）。
- 2026-12-12：TC-001 成片验证通过，升级 PRODUCTION（项目路径：`artifacts/TC-001/`）。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
