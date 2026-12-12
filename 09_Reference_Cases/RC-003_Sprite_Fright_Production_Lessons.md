---
id: "RC-003"
title: "Sprite Fright · 角色表演与制作复盘"
category: "09_Reference_Cases"
status: "REVIEWED"
evidence_level: "E1"
project_validated: false
verification_scope:
  - "已验证：Blender Studio 官方作品页及多篇公开制作文章链接存在（Production Lessons、Set Dressing、Sculpting Advice）。"
  - "未验证：文章细节逐条落地、镜头参数测量。"
applicable_tools: ["Blender", "角色动画流程"]
applicable_scenarios: ["群像角色喜剧", "制作复盘方法", "场景陈设"]
principles: ["表演可读性优先于细节密度。", "制作复盘必须转成可复用规则。"]
exceptions: ["不复制官方角色/场景资产。"]
implementation_methods: ["按 RC-001 拆解后，额外读官方 Production Lessons。", "把教训映射到本库条目 ID。"]
acceptance_criteria: ["至少 3 条教训映射到条目 ID。"]
common_failures: ["只看成片不读制作解析。"]
source: ["https://studio.blender.org/films/sprite-fright/", "https://studio.blender.org/blog/more-sprite-fright-production-lessons/", "https://studio.blender.org/blog/sprite-fright-set-dressing-tips/"]
last_reviewed: "2026-12-12"
verification: "官方页面与文章链接核验；未做项目验证"
research_progress: "SOURCE_VERIFIED"
study_type: "作品研究（制作复盘，未逐镜头）"
tech_version: "Blender（官方版本未锁定）"
related: ["RC-001", "CA-002", "CA-003"]
supersedes: null
---

# RC-003 · Sprite Fright（Blender Studio）

- **作品名称**：Sprite Fright
- **原始来源**：https://studio.blender.org/films/sprite-fright/
- **作者 / 团队**：Blender Studio（第 13 部 Open Movie）
- **类别**：角色动画与表演 / 制作解析 / 场景陈设

## 为什么好 / 好在哪里
官方页面明确提供「12 条制作经验」「Set Dressing Tips」「Illusion of Simplicity」「Sculpting Advice」等公开复盘。它的参考值不只在成片，而在**把制作决策讲清楚**：Agent 可以学习「为什么这样设计」而非只看结果。

## 镜头语言
可研究点：群像角色 vs 小生物的体型差如何决定机位与景别（CINE-001）；喜剧节奏中的反应镜头（DS-001）。

## 构图与视觉设计
官方有「Illusion of Simplicity」设计文章：可研究如何用简化形状维持可读性（VD-001）。

## 动画节奏
可研究点：恐惧—反击的节奏转换，反应延迟与错帧（AP-001、CA-002）。

## 灯光与材质
可研究点：森林夜景的明暗分离与角色辨识；具体参数未核验。

## 技术实现线索
公开文章覆盖雕塑、场景陈设、制作经验；适合映射到 CA-001/CA-002/VD-001。素材不得直接复制。

## 可复现的制作方法
1. 读成片，写 5 条观察。
2. 读官方 Production Lessons，逐条标注对应专业领域。
3. 把至少 3 条转成 Agent 可执行规则（含例外）。
4. 在项目中用最小场景验证，验证前保持 REVIEWED。

## 可转成 Agent 规则的经验
- 制作复盘必须落到「规则 + 例外 + 验收」，否则只是感想。
- 场景陈设服务角色可读性，不是堆细节。

## 版权与素材使用说明
仅引用官方页面与公开文章；不复制角色、场景、贴图、音频或付费内容。

---
## 更新记录
- 2026-12-12：创建，状态 REVIEWED / E1，官方页面核验。
