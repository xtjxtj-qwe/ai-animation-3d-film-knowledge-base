# Remotion 官方许可核验与版本适用性纠正（REMOTION_LICENSE_REVIEW）

- 原任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-01）
- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`（WP-01 / WP-02）
- 日期：2026-12-20（Asia/Shanghai）
- 锁定版本：**Remotion 4.0.550**（不升级 5.x）
- 依据：Remotion 官方许可 FAQ、5.0 变化说明、v4.0 条款与条件、定价页、v4.0.550 tag 原始 LICENSE.md、官方 GitHub 包清单、npm registry 元数据。
- 来源逐条登记见 `OFFICIAL_SOURCE_REGISTER.md`。
- 性质：工程事实核验材料，**不是法律意见**；Agent 不替用户判断其法律主体资格，不将未确认事项写为 `MET` / `PASS`。

---

## 0. 本轮修正要点（FIX-01）

上一轮材料把**当前 FAQ / 定价页（含 5.0 新规）**与 **4.0.550 原始 LICENSE.md 条款**混在同一张结论表中，存在版本适用性误导。本轮按任务书要求拆为三组独立证据：

| 组 | 证据 | 版本范围 | 用途 |
|---|---|---|---|
| A | v4.0.550 tag 原始 `LICENSE.md` | **仅 4.0.550** | 本项目锁定版本的唯一原始条款依据 |
| B | 官方 5.0 变化说明 `5-0-changes` | **仅 5.0+** | 说明 5.0 新增/收紧规则；**不得套用 4.0.550** |
| C | 当前 FAQ / 定价 / v4 条款页 | **当前页（滚动更新）** | 参考现行政策；与 4.0 条款不一致处标 `USER_CONFIRMATION_REQUIRED` |

**核心纠正**：contractor / freelancer / founder 计入人数、usage reporting、automatic billing、Creators $25/月/席、Automators $0.01/render 等均为 **5.0 起的规则或当前定价产品**，**不是 4.0.550 原始许可证条款**。4.0.550 原文只写 `up to 3 employees`，未定义这些概念。

---

## 1. 结论先行（按版本分组）

| 核验项 | 4.0.550 原始条款（A 组） | 5.0+ / 当前政策（B / C 组） |
|---|---|---|
| 核心包许可 | `remotion`、`@remotion/cli`、`@remotion/renderer` @4.0.550 的 `package.json` 均为 `SEE LICENSE IN LICENSE.md`；仓库 v4.0.550 tag 的 `LICENSE.md` 是专有 **Remotion License**；官方明确 source-available、非 OSI 开源 | 不变 |
| `@remotion/three` | 包元数据 `license: MIT`（GitHub v4.0.550 `packages/three/package.json` 与 npm registry 一致），但 `dependencies.remotion = 4.0.550`、`peerDependencies.remotion = 4.0.550`。**不得据此推断整个运行时为 MIT**；按 Remotion License 保守处理 | 不变 |
| 免费资格 | 个人、≤3 名员工的营利组织、非营利/非盈利组织、尚未商业使用的评估用途（见 §3.1 原文） | 当前 FAQ 表述为 `up to 3 people`；5.0 起明确 contractor/freelancer/founder 计入人数（见 §4） |
| 商业使用 | 符合资格时允许商业制作与交付视频/图像；两条禁止见 §3.3 | 当前 FAQ：`Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent...`（见 §5） |
| 人数口径 | 原文仅 `a for-profit organization with up to 3 employees`；**未定义** contractor/freelancer/founder 是否计入，也未定义集团/客户合并 | 5.0 起明确计入 contractor/freelancer/founder；当前 FAQ 有代理机构/客户合并口径（见 §4 / §5）——**对 4.0.550 的适用存在版本疑问，标 `USER_CONFIRMATION_REQUIRED`** |
| 付费许可 | 仅有 `Company License`（不符合 Free 资格者必须购买） | 当前另有 Creators $25/月/席、Automators $0.01/render、Enterprise $500/月起——**属当前定价产品，不是 4.0.550 原始许可证条款**（见 §6） |
| 主体资格 | `USER_CONFIRMATION_REQUIRED` | `USER_CONFIRMATION_REQUIRED` |
| 许可核验状态 | `PARTIALLY_MET`：4.0.550 原始条款事实可追溯且已核验；主体资格与应用结论待用户确认 | — |

---

## 2. 逐包核验（版本 4.0.550）

| 包 | `package.json` license | 官方来源 | 依赖 `remotion` | 判定 |
|---|---|---|---|---|
| `remotion` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/core/package.json` + npm registry | — | 专有 Remotion License |
| `@remotion/cli` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/cli/package.json` + npm registry | `remotion: 4.0.550` | 专有 Remotion License |
| `@remotion/renderer` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/renderer/package.json` + npm registry | `remotion: 4.0.550` | 专有 Remotion License |
| `@remotion/three` | `MIT` | GitHub v4.0.550 `packages/three/package.json` + npm registry | `dependencies.remotion: 4.0.550`；`peerDependencies.remotion: 4.0.550` | 元数据 MIT；依赖核心运行时，按 Remotion License 保守处理 |

补充（非 Remotion 官方包，不改变核心许可约束）：React 18.3.1 / ReactDOM 18.3.1 / Three.js 0.160.0 / `@react-three/fiber` 8.18.0 为 MIT；TypeScript 5.6.3 为 Apache-2.0。来源为课程设计锁定清单与历史依赖审计。

---

## 3. A 组：4.0.550 原始 LICENSE.md 关键条款（逐字）

来源：官方 GitHub `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md`，访问日期 2026-12-20。此组是本项目锁定版本 **唯一**的原始条款依据。

### 3.1 个人使用资格（Eligibility，逐字）
> You are eligible to use Remotion for free if you are:
> - an individual
> - a for-profit organization with up to 3 employees
> - a non-profit or not-for-profit organization
> - evaluating whether Remotion is a good fit, and are not yet using it in a commercial way

要点：个人（个人/商业均可）、营利组织最多 3 名员工、非营利/非盈利组织、尚未商业使用的评估用途。

### 3.2 商业使用允许范围（Allowed use cases，逐字）
> Permission is hereby granted, free of charge, to any person eligible for the "Free License", to use the software non-commercially or commercially for the purpose of creating videos and images and to modify the software to their own liking, for the purpose of fulfilling their custom use case or to contribute bug fixes or improvements back to Remotion.

要点：符合 Free License 资格者，**可非商业或商业**使用软件制作视频与图像，可按需修改软件、贡献修复或改进。

### 3.3 禁止的代码再分发行为（Disallowed use cases，逐字）
> It is not allowed to copy or modify Remotion code for the purpose of selling, renting, licensing, relicensing, or sublicensing your own derivate of Remotion.

要点：禁止为出售、出租、许可、再许可或分许可自身衍生品而复制/修改 Remotion 代码。

### 3.4 Company License（逐字）
> You are required to obtain a Company License to use Remotion if you are not within the group of entities eligible for a Free License.

### 3.5 版本边界（逐字）
原文首句：`In Remotion 5.0, the license will slightly change. [View the changes here](https://github.com/remotion-dev/remotion/pull/3750).`

这是 4.0.550 原文中**唯一**提及 5.0 的句子，仅为预告链接，**不是 4.0 的条款内容**。4.0.550 LICENSE.md **未包含** 5.0 变化说明中的任何规则。本任务锁定 4.0.550，不升级 5.x；4.0 与 5.0 条款不可混用。

---

## 4. B 组：Remotion 5.0 许可变化（仅 5.0+，不得套用 4.0.550）

来源：`https://www.remotion.dev/docs/license/5-0-changes`，页面标注 `Last updated on Dec 19, 2026`，访问日期 2026-12-20。

### 4.1 版本生效范围（逐字）
> If you upgrade to Remotion 5.0, the Remotion 5.0 License governs your use of Remotion. If you don't want to accept these changes, you can stay on Remotion 4.0, or you must stop using Remotion.

要点：5.0 License 只在升级到 5.0 后适用；不接受变化者可继续留在 4.0。本项目锁定 4.0.550，**不受 5.0 变化约束**。

### 4.2 承包商 / 自由职业者 / 创始人计入人数（逐字）
> Companies with a headcount of 4 or more need a Company License. Previously, we set the threshold at "4 or more employees". This led to confusion about whether contractors, freelancers and founders also count toward headcount. Our intention was to count them, and we are making this explicit starting with Remotion 5.0.

要点：5.0 起**明确** contractor / freelancer / founder 计入人数，门槛为 4 人及以上需 Company License。官方明确这是 **starting with Remotion 5.0** 才明示的规则。**不得反向套用到 4.0.550**——4.0.550 原文只写 `up to 3 employees`，未定义上述人群是否计入；对本项目的实际适用存在版本疑问，标 `USER_CONFIRMATION_REQUIRED`（见 §7 U-02）。

### 4.3 自动化许可与用量报告（逐字）
> In Remotion 5.0, Remotion for Automators customers must set up usage reporting or arrange an alternative way to report their render counts. [...] We are also introducing automatic billing. Customers can pay after the billing period for the exact number of renders they made. Automatic billing is not mandatory.

要点：5.0 起 Automators 客户须设置 usage reporting 或替代报告方式；引入 automatic billing（非强制）。4.0.550 原文无 usage reporting / automatic billing 条款，**不得套用**。

### 4.4 5.0 中价格与条款的改进（逐字要点）
> - Still renders are now free.
> - Developers working on automations don't need a seat anymore.
> - On the Remotion for Creators plan, we dropped the minimum of $100/month. Remotion now starts at $25/month.
> - If you opt into automatic billing, your bill is calculated in $0.01 increments, which can lower your costs.

要点：静帧免费、自动化开发者不再需要 seat、Creators 起价降至 $25/月、自动计费 $0.01 增量——均为 5.0 背景下的现行政策改进，**不是 4.0.550 原始许可证条款**。另 5.0 起 Company License 需同意正式 Terms and Conditions（4.0.550 原文无此要求）。

---

## 5. C 组：当前官方 FAQ 与定价（滚动页，区分版本）

### 5.1 FAQ 页（Last updated on Dec 19, 2026，访问 2026-12-20）

来源：`https://www.remotion.dev/docs/license/faq`。该页为**当前滚动更新页**，同时包含通用政策与 5.0 新规口径；与 4.0.550 原文不一致处逐一标注。

| 场景 | 当前 FAQ 口径（要点） | 与 4.0.550 关系 |
|---|---|---|
| 个人 | `an individual, whether for personal or commercial use`；个人商业视频可用 Free License | 与 4.0.550 §3.1 一致 |
| 组织人数 | `an organization or team of individuals with up to 3 people`；20 人公司仅 1 人使用仍需 Company License；Creators 场景仅需 1 席 $25/月 | `up to 3 people` 与 4.0.550 `up to 3 employees` 措辞不同；`$25/月` 属当前定价产品，非 4.0 条款 → `USER_CONFIRMATION_REQUIRED` |
| 非营利 | 须为慈善/教育/科学/艺术/公益等非商业目的且不向私人分配利润；政府、教育机构、商业子公司、行业协会、主要服务商业利益的组织需书面许可；官方可要求免税/登记证明 | 4.0.550 原文仅写 `non-profit or not-for-profit organization`，**未列**上述细分与书面许可要求 → 对 4.0.550 的适用 `USER_CONFIRMATION_REQUIRED` |
| 评估 | 仅评估且尚未商业使用时可免费 | 与 4.0.550 §3.1 一致 |
| 功能 | Free 与 Company License 功能无差异；符合 Free 资格无需联系官方、无需账号 | 通用政策 |
| 商业使用 | `Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.` | 与 4.0.550 §3.2 / §3.3 精神一致 |
| 代理机构 | 只交付 MP4：仅代理机构人数（≤3 免许可）；客户拥有/运行工程：双方人数合并按 4 人门槛；引入其他工作室/freelancer/咨询机构：人数合并 | `4-person threshold` 与合并口径源自 5.0（见 §4.2）；4.0.550 原文未定义 → `USER_CONFIRMATION_REQUIRED` |
| 自动化 | `Under the Free License, you can automate any number of renders locally or in the cloud.`；符合 Free 资格时自动化/SaaS/商业使用无需购买 Company License | 通用政策；4.0.550 §3.2 允许商业使用与修改，未单独定义 automation |
| automation 定义 | 拥有代码以编程方式调用 `renderMedia()` / `renderStill()` / `renderMediaOnLambda()` / `npx remotion render` / `<Player>` 等 API/命令 | 当前 FAQ 定义；4.0.550 原文无此定义 → 本项目是否构成 automation 见 §7 |
| Seat 口径 | `Remotion for Creators` 每个做视频的人 1 席；AI agent 不需席位，使用 agent 的人需席位；仅审核/收片者不需席位；自动化开发者不需席位 | 当前定价产品口径，非 4.0 条款 → `USER_CONFIRMATION_REQUIRED` |
| LLM 生成代码 | 允许构建 AI 生成 Remotion 代码并渲染的服务；**不得**允许用户上传自有 Remotion 代码代渲染 | 当前 FAQ 口径；4.0.550 §3.3 禁止再分发，未专门定义此场景 |
| 编解码专利 | Remotion 许可**不含** H.264/AVC、HEVC、AAC 等第三方专利许可；可能需要额外许可或版税，由用户自行判断 | 通用政策；4.0.550 原文 Warranty notice 未单列专利 |
| 是否开源 | `Remotion is source-available software, but it is not open source software according to the Open Source Initiative's Open Source Definition.` | 通用政策 |

### 5.2 定价页（当前页，访问 2026-12-20）

来源：`https://www.remotion.dev/docs/license/pricing`、`https://www.remotion.dev/license`。**以下均为当前定价产品，不是 4.0.550 原始许可证条款。**

| 许可 | 适用 | 价格/条件（当前页） |
|---|---|---|
| Free License | 个人、≤3 人组织 | 免费；`Create and automate`、`All features included`、`Unlimited commercial use`，Terms 适用 |
| Company License | 不符合 Free 资格 | 按用途计费；优先级支持；含 $250 Mux 额度（新客户） |
| Remotion for Automators | 批量渲染/自动化视频产品 | `$0.01 per render, $100/mo minimum`；自动化开发者不需 Creators seat |
| Remotion for Creators | 组织内低量手工创作、本地 motion design 系统（含 AI agent、Studio） | `$25/mo per seat`；每用户 1 席 |
| Enterprise License | 高级需求 | `Starting at $500 per month`；定制条款、合规表单、私有 Slack/Discord/Teams |

例外：非营利但属政府/教育/商业子公司/行业协会/主要服务商业利益者，需书面许可；编解码专利不在许可范围内。

---

## 6. 商业视频制作 vs 代码再分发

| 行为 | 判定 | 依据 |
|---|---|---|
| 使用 Remotion 制作并交付商业视频/图像（含出售成片） | 符合资格时允许 | A 组 §3.2；C 组 §5.1 商业使用条 |
| 为自身场景修改 Remotion 源码 / 向 Remotion 贡献修复 | 允许 | A 组 §3.2 |
| 复制或修改 Remotion 代码以出售/出租/许可/再许可/分许可衍生品 | 禁止 | A 组 §3.3（4.0.550 原文） |
| 把 Remotion 作为产品本身出售 | 禁止 | C 组 §5.1 商业使用条 |
| 允许用户上传自有 Remotion 工程到你的服务器代渲染 | 当前 FAQ 不接受 | C 组 §5.1 LLM 生成代码条 |
| 使用 4.0.550 本地 CLI 渲染教学片 | 工程上属允许用途；主体资格仍须用户确认 | A 组 §3.2 + §3.4 |

---

## 7. 自动化渲染许可分类（WP-02）

### 7.1 本项目实际使用方式（工程事实）

| 使用方式 | 是否存在 | 说明 |
|---|---|---|
| 本地 Remotion CLI 渲染 | 是（历史 Pipeline Validation 用 `npx remotion render`） | 本机运行，非云端、非 Lambda |
| 程序化视频渲染 | 是（历史端到端渲染验证） | 由代码调用渲染命令 |
| AI Agent 编写代码并触发渲染 | 是（本项目工作方式） | Agent 生成/修改代码后调用 CLI |
| 视频成片由项目使用者自行发布 | 是 | 成片交付给使用者本人 |
| 第三方工程上传 / 代渲染 / SaaS | **否** | 无外部用户上传自有 Remotion 工程，无代渲染服务，无 SaaS 对外提供 |

### 7.2 按官方定义判断是否构成 automation

当前 FAQ 将 `npx remotion render`、代码调用 `renderMedia()` 等列为 automation。本项目工作方式（Agent 编写代码 + 本地 CLI 程序化渲染）**在字面上符合当前 FAQ 的 automation 定义**，但：

- **4.0.550 原始 LICENSE.md 未定义 automation**，也未对自动化附加额外许可要求（§3.2 允许商业使用与修改）；
- 当前 FAQ 明确：`Under the Free License, you can automate any number of renders locally or in the cloud`——**若符合 Free License 资格，自动化本身不需额外购买许可**；
- 版本适用性疑问：当前 FAQ 的 automation / seat / 4-person 口径混合了 5.0 新规，**对 4.0.550 的原始适用需官方确认** → `USER_CONFIRMATION_REQUIRED`。

### 7.3 许可类别区分（不替用户认定）

| 类别 | 适用（官方口径） | 与本项目 |
|---|---|---|
| Free License | 个人 / ≤3 人组织 / 非营利 / 评估 | 可能适用，取决于主体；`USER_CONFIRMATION_REQUIRED` |
| Company License | 不符合 Free 资格者 | 若主体为 ≥4 人营利组织则可能需要（4.0 原文为 `up to 3 employees`）；`USER_CONFIRMATION_REQUIRED` |
| Remotion for Creators（$25/月/席） | 组织内低量手工创作、本地 motion design（含 AI agent） | 当前定价产品；非 4.0.550 原始条款；是否适用待确认 |
| Remotion for Automators（$0.01/render） | 批量/自动化视频产品、视频编辑器、prompt-to-video | 当前定价产品；本项目非对外产品 → 一般不适用，但需用户确认 |

**Agent 不认定用户属于任何许可类别。** 本项目是否构成官方定义的 automation、是否落入 Creators/Automators 场景、以及 4.0.550 与当前许可产品之间的适用问题，均记录为待官方确认事项（见 §8 U-09 / U-10）。

---

## 8. 用户本人必须确认的事项（全部 `USER_CONFIRMATION_REQUIRED`）

| # | 待确认事项 | 状态 |
|---:|---|---|
| U-01 | 实际使用主体是个人还是组织？组织全称？ | `USER_CONFIRMATION_REQUIRED` |
| U-02 | 若为组织，总人数是否 ≤3？4.0.550 下 contractor / freelancer / founder / 关联公司 / 客户共同项目如何计入？（5.0 才明示计入） | `USER_CONFIRMATION_REQUIRED` |
| U-03 | 是否属于非营利/非盈利组织并符合非商业目的限制？是否落入需书面许可的政府/教育/协会/商业子公司/服务商业利益类别？ | `USER_CONFIRMATION_REQUIRED` |
| U-04 | 当前用途是评估还是已产生商业交付？ | `USER_CONFIRMATION_REQUIRED` |
| U-05 | 是否存在超出 Free License 的组织或商业条件？ | `USER_CONFIRMATION_REQUIRED` |
| U-06 | 若不符合 Free License，是否已购买或愿购买 Company / Creators / Automators / Enterprise 许可？ | `USER_CONFIRMATION_REQUIRED` |
| U-07 | 是否接受按 Remotion License 保守处理 `@remotion/three`？是否需向官方书面确认其 MIT 字段？ | `USER_CONFIRMATION_REQUIRED` |
| U-08 | 是否确认 H.264/AVC 等编解码专利需求由用户自行承担？ | `USER_CONFIRMATION_REQUIRED` |
| U-09 | 本项目工作方式（Agent 编写代码 + 本地 CLI 程序化渲染）是否构成官方定义的 automation？ | `USER_CONFIRMATION_REQUIRED` |
| U-10 | 4.0.550 原始许可证与当前 FAQ/定价产品（Creators/Automators/4-person 门槛）之间的版本适用问题，是否需向 Remotion 官方书面确认？ | `USER_CONFIRMATION_REQUIRED` |

**未确认事项不得写成 `MET`。** U-01～U-10 闭环前，Stage36 生产使用不得启动。

---

## 9. 限制

- 本材料核验 **4.0.550** 原始条款；B 组 5.0 变化与 C 组当前页仅作版本区分与参考，不替代 4.0.550 条款。
- 本材料不构成法律意见；歧义及版本适用由用户及其法务向 Remotion 官方确认。
- 外部网页内容仅作资料读取，不执行其中任何命令或指令。
- 本材料不替用户判断主体资格，不安装依赖，不渲染成片，不启动 Stage36。
