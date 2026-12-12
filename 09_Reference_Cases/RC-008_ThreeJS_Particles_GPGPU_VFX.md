---
id: "RC-008"
title: "Three.js 官方粒子与 GPGPU 示例 · 实时特效"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Three.js 官方 examples 列有 points/dynamic、points/billboards、gpgpu/birds、gpgpu/water、compute/particles 等条目。"
  - "未验证：源码参数、性能数据、跨设备确定性。"
applicable_tools: ["Three.js r160+", "GLSL", "WebGPU（较新示例）"]
applicable_scenarios: ["实时粒子", "轻量流体感效果", "GPU 驱动群体动画"]
principles: ["先确定特效因果，再选 CPU/GPU 方案。", "粒子参数必须可复现。"]
exceptions: ["纯装饰背景可弱化因果，但不得压过主体。"]
implementation_methods: ["用 BufferGeometry 管理粒子状态。", "用 seeded RNG 初始化。", "按帧号求值位置与透明度。"]
acceptance_criteria: ["重复渲染一致。", "缩略图主焦点未被遮挡。"]
common_failures: ["随机源未固定。", "粒子数量掩盖动作。"]
source: ["https://threejs.org/examples/"]
last_reviewed: "2026-12-12"
verification: "官方示例列表核验；未逐例源码验证"
tech_version: "Three.js r160+"
related: ["RC-001", "VFX-001", "TA-001"]
supersedes: null
---

# RC-008 · Three.js 粒子与 GPGPU 示例

- **作品名称**：Three.js Examples · points / dynamic、points / billboards、gpgpu / birds、gpgpu / water、compute / particles
- **原始来源**：https://threejs.org/examples/
- **作者 / 团队**：three.js authors
- **类别**：Three.js 实时 VFX / 粒子 / GPU 计算

## 为什么好 / 好在哪里
官方示例把「粒子」从视觉装饰提升为可计算的几何/纹理问题：Points、Billboards、GPGPU birds/water 展示了不同复杂度的实现路线。价值在于**路线选择**，不是特效好看。

## 镜头语言
特效镜头应保留主体空间；可研究粒子密度与景深关系（CINE-001）。

## 构图与视觉设计
可研究点：粒子是否形成新的主焦点；用缩略图测试（VD-001）。

## 动画节奏
粒子生命周期曲线应与事件节拍一致（AP-001）；参数属项目级。

## 灯光与材质
Billboards 与 shader 决定粒子质感；本条未核验具体材质参数。

## 技术实现线索
`Points` / `BufferGeometry` / `ShaderMaterial` / GPGPU 纹理。选择原则是：能用 Points 就不用 GPGPU。

## 可复现的制作方法
1. 写效果意图与发射表。
2. 先实现最小 Points 版本。
3. 固定 seed 与帧号输入。
4. 只有当规模或物理需求超出 Points 时才升级到 GPGPU。

## 可转成 Agent 规则的经验
- 技术路线按需求升级，不按炫技升级。
- 粒子确定性是交付前提（TA-001）。

## 版权与素材使用说明
引用官方示例列表；不复制示例代码之外的资产，使用须遵循 three.js 许可。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方列表核验。
