---
id: "QC-002"
title: "量化视觉验收阈值清单"
category: "08_Quality_Control"
status: "LIMITED_PRODUCTION"
evidence_level: "E3"
project_validated: true
verification_scope: 
  - "已验证：21 项阈值在 TC-001 单一项目上自动执行通过（7 硬性 / 6 原则 / 8 项目参数）。"
  - "未验证：跨项目阈值普适性；V1.1 起参数类规则须按项目声明。"
applicable_tools: 
  - "Node 22.x"
  - "sharp 0.33.x"
  - "原始 PNG 帧序列"
applicable_scenarios: 
  - "单项目自动自检"
  - "量化证据生成"
principles: 
  - "HARD_CONSTRAINT 阻断交付；原则与参数需解释或按项目配置。"
exceptions: 
  - "项目级参数不得视为行业统一标准。"
implementation_methods: 
  - "从 QC_THRESHOLDS.json 读取规则。"
  - "运行 validate_qc.mjs。"
acceptance_criteria: 
  - "HARD_CONSTRAINT 全通过。"
  - "偏离原则有书面理由。"
common_failures: 
  - "为过检改阈值。"
  - "把项目参数当通用定律。"
source: 
  - "本库 PRODUCTION→LIMITED_PRODUCTION 条目（V1.1 复核后）"
  - "artifacts/TC-001/qc-threshold-report.json"
last_reviewed: "2026-12-12"
verification: "21/21 PASSED（TC-001），仅证明脚本在单一项目可执行"
tech_version: "Three.js 0.160.1 / Node 22.23.4 / sharp 0.33.5"
related: 
  - "QC-001"
  - "AP-001"
  - "CINE-001"
  - "VD-001"
  - "LMR-001"
  - "MG-001"
  - "TA-001"
  - "FC-001"
supersedes: null
---

# 量化视觉验收阈值清单

把「流畅、好看、清楚」翻译成可计算的帧数、位移、角度、比率、像素差。阈值集中定义、脚本统一执行、结果可复现。

## 所属专业领域

08_Quality_Control · QC-001 的机器检查层。QC-001 负责人工五遍审片，本条目负责可自动判定的硬指标。

## 核心原理

1. **单一事实源**：阈值只在 `00_Overview/QC_THRESHOLDS.json` 定义，条目正文与脚本不得另写一套数字。
2. **来源可追溯**：每项检查必须带 `source`（来源条目 ID）与 `severity`（P0/P1）。
3. **机器可判定**：检查项写成 `kind + params`，由 `artifacts/TC-001/src/validate_qc.mjs` 执行，输出 `qc-threshold-report.json`。
4. **人工与自动互补**：自动检查通过后仍需 QC-001 五遍审片；自动失败则一票否决，不得靠主观解释绕过。
5. **阈值随成片校准**：新项目若需调整阈值，须在 CHANGELOG 登记原因并举出新证据，不得为过检而放宽。

## 解决什么问题

- 同一条目在不同项目里被解释出不同数字。
- 审片结论无法复现，换一个人就换一套标准。
- 代码运行成功掩盖视觉指标不达标。
- 量化检查散落在各证据文件，无法一次跑完。

## 专业制作方法

1. 定义输入：逐帧 `metrics.json`、关键帧图像、审片报告、源码。
2. 从 PRODUCTION 条目抽取阈值，标注来源 ID 与严重级。
3. 用 TC-001 实测值校准区间（区间必须包含实测值，但不能按实测值反向放宽到无意义）。
4. 运行校验脚本，输出逐项 PASS/FAIL 与实际值。
5. 任一 P0 失败 → 停止交付；任一 P1 失败 → 修复后重跑全部检查。
6. 报告随成片归档；阈值变更登记到 CHANGELOG。

## 视觉效果标准

V1.1 将规则分为三类，禁止把项目参数伪装成行业定律：

- **HARD_CONSTRAINT**（7 项）：真正不可违反，失败即阻断交付。
- **PROFESSIONAL_PRINCIPLE**（6 项）：专业原则，允许偏离但必须在方案中写明理由并接受人工审查。
- **PROJECT_PARAMETER**（8 项）：项目级参数，必须在项目方案中声明适用范围；换项目即重设。

| ID | 检查 | 阈值 | TC-001 实测 | 类别 | 来源 |
|----|------|------|-------------|------|------|
| TH-001 | 帧数与规格一致 | =150 | 150 | HARD | TC-001 |
| TH-002 | 控制台错误 | =0 | 0 | HARD | QC-001 |
| TH-003 | 下落段位移 | 逐帧增量单调不减 | 0.000148→0.245721 | PRINCIPLE | AP-001 |
| TH-004 | 触地过冲 | 1.03-1.08（项目参数） | 1.06 | PARAM | AP-001 |
| TH-005 | 附属错帧 | 2±0 帧（项目参数） | 2 | PARAM | AP-001 |
| TH-006 | S02 焦距 | 50mm ±0.01（项目参数） | 50 | PARAM | CINE-001 |
| TH-007 | S02 机位 | 5→2.6m ±0.01（项目参数） | 5→2.6 | PARAM | CINE-001 |
| TH-008/009 | 主体占比 | 0.30-0.35 → 0.55-0.65（项目参数） | 0.3296 → 0.6459 | PARAM | CINE-001 |
| TH-010 | 近景焦距 | ≥50mm | 85 | PRINCIPLE | CINE-001 |
| TH-011 | 标题灰度对比 | ≥30% | 72.5% | PRINCIPLE | VD-001 |
| TH-012 | 明暗范围 | p5≥13, p95≤242 | 25.1 / 90.9 | PRINCIPLE | LMR-001 |
| TH-013 | 双渲染一致 | 像素差=0 | 0 | HARD | TA-001 |
| TH-014 | 标题停留 | ≥24 帧（项目参数） | 25 | PARAM | MG-001 |
| TH-015 | 入场/退场窗口 | f108≤0.01, f117/f141≥0.99, f147≤0.01（项目参数） | 全通过 | PARAM | MG-001 |
| TH-016 | 标题位移 | ≤字高 30% | 18.75% | PRINCIPLE | MG-001 |
| TH-017 | 审片阻塞项 | 无 P0 / 未关闭 P1 | 通过 | HARD | QC-001 |
| TH-018 | 禁用代码模式 | 有机运动不得全程 linear；机械/UI 可例外并说明 | 通过 | PRINCIPLE | FC-001 |
| TH-019 | 帧序列完整 | frame-0000…0149 全存在 | missing=0 | HARD | QC-001 |
| TH-020 | 无非预期黑帧 | 平均亮度 ≥8 | 49.26 | HARD | QC-001 |
| TH-021 | 无未设计位置跳变 | 相邻帧 |Δ| ≤0.5 | 0.2776 | HARD | DS-001 |

> 阈值文件与脚本是唯一执行依据；本表仅供快速查阅。非 HARD 项失败时脚本报 `REVIEW` 而非阻断，Agent 必须给出偏离理由。

## 技术实现方法

```bash
cd artifacts/TC-001
node src/validate_qc.mjs
# 输出 qc-threshold-report.json；全部 PASS 时 exit 0，否则 exit 1
```

- 阈值文件：`00_Overview/QC_THRESHOLDS.json`（schema `qc-thresholds/v1`）
- 校验脚本：`artifacts/TC-001/src/validate_qc.mjs`（kind 驱动，新增检查只需加 JSON 项 + 对应 kind）
- 报告：`artifacts/TC-001/qc-threshold-report.json`（schema `qc-threshold-report/v1`）

## Blender / Three.js / Remotion 实现示例

- Three.js：从 `evaluateFrame(f)` 纯函数导出 `metrics.json`（帧号、镜头、焦距、机位距离、主体占比、挤压、阴影、标题透明度、标题位移）。
- Blender：Python 每帧读取对象变换与包围盒投影，按同一字段结构写 `metrics.json`；渲染 PNG 序列供图像类检查。
- Remotion：用 `useCurrentFrame()` 导出时序指标；`npx remotion still` 抽帧供灰度/亮度/确定性检查。
- 图像类检查统一用 `sharp` 读取原始像素；确定性比对按字节逐像素计数，不做有损压缩后比较。

## 优秀参考案例

- TC-001 V1.1 执行（21/21 自动检查通过，含 7 项硬性约束）：`artifacts/TC-001/qc-threshold-report.json`
- 人工审片对照：`artifacts/TC-001/qc-report.md`

## 常见错误

| 错误 | 后果 | 正确做法 |
|---|---|---|
| 阈值散落在多个条目 | 标准不一致 | 只读 JSON 单一事实源 |
| 为通过检查反向放宽阈值 | 质量失控 | 登记变更原因 + 新证据 |
| 注释里写 `Math.random` 就判失败 | 误报 | 检查前剥离注释 |
| 自动检查通过就交付 | 漏掉叙事与美感问题 | 仍执行 QC-001 五遍审片 |
| 用有损 MP4 做逐像素比对 | 假失败 | 用原始 PNG 帧比对 |
| 新增检查只改脚本不改 JSON | 不可复现 | 先定义 JSON 再实现 kind |

## Agent 执行规范

1. 任何动画任务交付前必须运行本条目校验脚本。
2. 不得修改 JSON 阈值来让当前项目通过；变更须走 CHANGELOG 登记。
3. P0 检查失败立即停止交付；P1 失败修复后重跑全部检查。
4. 报告必须归档，且与实际成片路径对应。
5. 新检查项须先写入 JSON，再实现 kind，并附一条实测数据验证。
6. 自动检查不能替代 QC-001 人工五遍审片。

## 质量检查标准

- [ ] `QC_THRESHOLDS.json` 存在且 schema 正确
- [ ] 校验脚本 exit code = 0
- [ ] 报告中 failed = 0
- [ ] 每项阈值可追溯到来源条目 ID
- [ ] 报告路径与成片路径一一对应
- [ ] QC-001 五遍审片另行通过

## 参考来源

- 内部 PRODUCTION 条目（逐项阈值来源），访问 2026-12-12
- TC-001 成片与证据：`artifacts/TC-001/`，执行 2026-12-12

---

## 更新记录
- 2026-12-12（V1.0）：创建；18/18 项阈值经 TC-001 成片自动校验通过，状态 PRODUCTION（后经 V1.1 复核降级）。
- 2026-12-12（V1.1）：按状态体系降为 LIMITED_PRODUCTION；规则分为 7 硬性 / 6 原则 / 8 项目参数，新增 3 项硬性约束，21/21 通过；状态与证据边界见 `00_Overview/STATUS_SYSTEM.md`。
- 2026-12-12（V1.1）：按 STATUS_SYSTEM.md 复核证据，状态调整为 LIMITED_PRODUCTION（E3）。
