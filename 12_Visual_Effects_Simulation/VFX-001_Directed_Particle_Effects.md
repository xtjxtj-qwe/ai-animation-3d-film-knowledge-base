---
id: "VFX-001"
title: "有向粒子效果与生命周期控制"
category: "12_Visual_Effects_Simulation"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender 4.5 粒子系统章节与 Three.js `Points`/`BufferGeometry` 文档入口；官方 examples 索引存在 GPGPU birds/water 与 WebGPU compute particles 示例（见 RC-008）。"
  - "未验证：大规模 GPU 粒子的性能数据、跨设备确定性、烟火真实感；GPU 路线不得自动等同更高画质或更强确定性。"
applicable_tools: ["Blender 4.5 LTS Particle System", "Three.js Points / BufferGeometry", "GLSL ShaderMaterial", "GPGPU / WebGPU（按项目需要）"]
applicable_scenarios: ["火花、尘埃、轨迹等有向效果", "实时轻量特效"]
principles: ["粒子效果必须服务于动作因果，不是装饰性堆数量。", "发射、生命周期、消亡三段都要可量化。", "CPU/GPU 是路线选择，不按术语数量决定。"]
exceptions: ["抽象视觉可不为物理因果，但须在方案中说明视觉意图。"]
implementation_methods: ["先定义发射源/方向/速度区间。", "再设 lifetime 与尺寸/透明度曲线。", "用固定 seed 生成初始分布，按帧号求值。" ]
acceptance_criteria: ["粒子不穿出设计区域。", "同帧重复求值结果一致（参考 TA-001）。"]
common_failures: ["Math.random 导致每次不同。", "粒子数量过多掩盖主体。"]
source: ["https://docs.blender.org/manual/en/latest/physics/particles/index.html", "https://threejs.org/docs/#api/en/objects/Points"]
last_reviewed: "2026-12-12"
verification: "官方来源核验 + 逻辑自检；未做项目验证"
tech_version: "Blender 4.5 LTS / Three.js（版本见 TECH_BASELINE.md）"
related: ["TA-001", "VD-001"]
supersedes: null
---

# 有向粒子效果与生命周期控制

## 所属专业领域
12_Visual_Effects_Simulation · 程序化效果的基础层。

## 核心原理
粒子不是「随机撒点」，而是由发射源、方向场、生命周期曲线组成的因果系统。Agent 应先定义效果要解释什么事件，再决定粒子行为。

## 解决什么问题
- 效果与动作无因果关系，像贴上去的装饰。
- 随机源未固定，导致重渲染不一致。
- 粒子抢占主体视觉焦点。

## 专业制作方法
1. 写出效果意图：由哪个事件触发、解释什么运动。
2. 定发射源几何、方向锥、初速区间。
3. 定 lifetime、尺寸/透明度/颜色曲线。
4. 用 seeded RNG 生成初始状态；每帧状态由帧号求值。
5. 缩略图检查粒子是否压过主体。

## 视觉效果标准
效果有明确起点与消亡；不遮挡主焦点；生命周期连续；重复渲染一致。

## 技术实现方法：CPU 与 GPU 的适用条件

| 路线 | 适用条件 | 风险 / 边界 |
|------|----------|-------------|
| Blender 粒子系统 / Geometry Nodes 实例（CPU 侧求值） | 中等数量、需与物体交互、要在 Blender 内烘焙缓存 | 缓存体积与求解时间随数量增长；烘焙后才稳定 |
| Three.js `Points` + `BufferGeometry`（CPU 更新） | 小规模火花/尘埃、易调试、需按帧精确求值 | 大规模时 CPU 更新成为瓶颈 |
| GPGPU / WebGPU compute（纹理或计算着色器） | 大规模、规则统一的群体/流体感效果 | 跨 GPU 浮点与执行顺序差异可能破坏逐像素一致性；跨设备确定性待验证 |

Blender：Emitter + Force Fields；需要可重复结果时烘焙缓存（与 VFX-002 的缓存机制区分）。
Three.js：先在 `Points` 上用纯函数按帧计算位置/透明度；只有规模或物理需求超出时才升级 GPGPU。
GLSL：用 shader 做尺寸衰减与软边，减少 CPU 更新。

**待验证**：GPU 粒子在目标设备上的性能与逐帧一致性；本库没有相关实测成片。

## Blender / Three.js / Remotion 实现示例

```js
// 帧号 + seed 决定粒子位置，禁止状态累积
const p = (i, f) => seedRand(i) * f + origin(i);
```

## 常见失败案例
- **现象**：粒子在主角脸上闪烁。根因：深度排序/透明度叠加错误。修正：限制发射区域并启用软粒子。
- **现象**：每次渲染分布不同。根因：`Math.random()`。修正：seeded RNG（TA-001）。

## Agent 执行规范
先写效果意图与发射表，再写粒子代码。粒子数量与颜色是项目参数，不得写成通用标准。

## 验收标准
- [ ] 发射表存在
- [ ] 生命周期曲线可检查
- [ ] 同帧结果一致
- [ ] 缩略图主焦点未被覆盖

## 参考来源
- Blender Manual · Particle System（访问 2026-12-12）
- Three.js Docs · Points（访问 2026-12-12）

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，未做项目验证。
