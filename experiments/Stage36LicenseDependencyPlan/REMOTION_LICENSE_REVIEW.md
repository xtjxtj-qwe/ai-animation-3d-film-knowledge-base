# Remotion 官方许可核验（REMOTION_LICENSE_REVIEW）

- 任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-01）
- 日期：2026-12-20（Asia/Shanghai）
- 锁定版本：**Remotion 4.0.550**（不升级 5.x）
- 依据：Remotion 官方许可页、许可 FAQ、v4.0 条款与条件、定价页、v4.0.550 tag 原始 LICENSE.md、官方 GitHub 包清单、npm registry 元数据。
- 来源逐条登记见 `OFFICIAL_SOURCE_REGISTER.md`。
- 性质：工程事实核验材料，**不是法律意见**；Agent 不替用户判断其法律主体资格，不将未确认事项写为 `MET` / `PASS`。

---

## 1. 结论先行

| 核验项 | 结论 |
|---|---|
| 核心包许可 | `remotion`、`@remotion/cli`、`@remotion/renderer` @4.0.550 的 `package.json` 均为 `SEE LICENSE IN LICENSE.md`；仓库 v4.0.550 tag 的 `LICENSE.md` 是专有 **Remotion License**，官方明确 **source-available，非 OSI 开源** |
| `@remotion/three` | 包元数据 `license: MIT`（GitHub v4.0.550 `packages/three/package.json` 与 npm registry 均一致），但 `dependencies.remotion = 4.0.550`、`peerDependencies.remotion = 4.0.550`。**不得据此推断整个 Remotion 运行时为 MIT**；本材料按 Remotion License 保守处理 |
| Free License 资格 | 个人（个人/商业均可）、≤3 人营利组织、非营利/非盈利组织、尚未商业使用的评估用途 |
| 商业视频 | 符合资格时允许商业使用与制作视频；任何商业用途均可，唯两条例外（见 §5） |
| 人数口径 | 按公司**总人数**，不是实际使用人数；20 人公司仅 1 人使用仍需 Company License |
| 付费许可 | Company License（按用途计费）、Remotion for Creators（$25/月/席）、Remotion for Automators（$0.01/render，$100/月最低）、Enterprise（$500/月起） |
| 主体资格 | `USER_CONFIRMATION_REQUIRED`。未确认前不得视为已获许可，不得启动生产使用 |
| 许可核验状态 | `PARTIALLY_MET`：官方条款事实可追溯且已核验；主体资格与应用结论待用户确认 |

---

## 2. 逐包核验（版本 4.0.550）

| 包 | `package.json` license | 官方来源 | 依赖 `remotion` | 判定 |
|---|---|---|---|---|
| `remotion` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/core/package.json` + npm registry | — | 专有 Remotion License |
| `@remotion/cli` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/cli/package.json` + npm registry | `remotion: 4.0.550` | 专有 Remotion License |
| `@remotion/renderer` | `SEE LICENSE IN LICENSE.md` | GitHub v4.0.550 `packages/renderer/package.json` + npm registry | `remotion: 4.0.550` | 专有 Remotion License |
| `@remotion/three` | `MIT` | GitHub v4.0.550 `packages/three/package.json` + npm registry | `dependencies.remotion: 4.0.550`；`peerDependencies.remotion: 4.0.550` | 元数据 MIT；依赖核心运行时，按 Remotion License 保守处理 |

补充（非 Remotion 官方包，不改编核心许可约束）：React 18.3.1 / ReactDOM 18.3.1 / Three.js 0.160.0 / `@react-three/fiber` 8.18.0 为 MIT；TypeScript 5.6.3 为 Apache-2.0。来源为课程设计锁定清单与历史依赖审计。

---

## 3. 4.0.550 原始 LICENSE.md 关键条款（逐字）

来源：官方 GitHub `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md`，访问日期 2026-12-20。

### 3.1 Free License 资格（Eligibility）
> You are eligible to use Remotion for free if you are:
> - an individual
> - a for-profit organization with up to 3 employees
> - a non-profit or not-for-profit organization
> - evaluating whether Remotion is a good fit, and are not yet using it in a commercial way

### 3.2 允许用途（Allowed use cases）
> Permission is hereby granted, free of charge, to any person eligible for the "Free License", to use the software non-commercially or commercially for the purpose of creating videos and images and to modify the software to their own liking, for the purpose of fulfilling their custom use case or to contribute bug fixes or improvements back to Remotion.

### 3.3 禁止用途（Disallowed use cases）
> It is not allowed to copy or modify Remotion code for the purpose of selling, renting, licensing, relicensing, or sublicensing your own derivate of Remotion.

### 3.4 Company License
> You are required to obtain a Company License to use Remotion if you are not within the group of entities eligible for a Free License.

### 3.5 版本边界
原文首句：`In Remotion 5.0, the license will slightly change.` 本任务锁定 4.0.550，不升级 5.x；4.0 与 5.0 条款不可混用。

---

## 4. 官方 FAQ 现行口径（Last updated on Dec 19, 2026）

来源：`https://www.remotion.dev/docs/license/faq`，访问日期 2026-12-20。相对上一轮材料，本轮 FAQ 已更新，新增/细化如下：

| 场景 | 官方口径（要点） |
|---|---|
| 个人 | `an individual, whether for personal or commercial use`；个人商业视频可用 Free License |
| 组织人数 | `an organization or team of individuals with up to 3 people`；按**公司总人数**；20 人公司仅 1 人使用仍需 Company License |
| 单人公司 | 即使注册为法人，只要总人数 ≤3 即可用 Free License |
| 非营利 | 不论人数，但须为慈善/教育/科学/艺术/公益等非商业目的且不向私人分配利润；政府、教育机构、商业子公司、行业协会、主要服务商业利益的组织**需书面许可**；官方可要求免税/登记等证明 |
| 评估 | 仅评估且尚未商业使用时可免费 |
| 功能 | Free 与 Company License **功能无差异** |
| 账号 | 符合 Free License 资格无需联系官方、无需账号 |
| 商业使用 | `Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.` |
| 代理机构 | 只交付 MP4、客户不接触工程：仅算代理机构人数（≤3 免许可）；客户拥有/运行工程：双方人数合并按 4 人门槛；引入其他工作室/承包商：人数合并 |
| 自动化 | 符合 Free License 资格时，搭建自动化、SaaS、商业使用均无需购买 Company License |
| Seat 口径 | `Remotion for Creators` 每个做视频的人 1 席；AI agent 不需席位，使用 agent 的人需席位；仅审核/收片者不需席位 |
| LLM 生成代码 | 允许构建 AI 生成 Remotion 代码并渲染的服务；不得允许用户上传自有 Remotion 代码代渲染 |
| 编解码专利 | Remotion 许可**不含** H.264/AVC、HEVC、AAC 等第三方专利许可；可能需要额外许可或版税，由用户自行判断 |
| 是否开源 | `Remotion is source-available software, but it is not open source software according to the Open Source Initiative's Open Source Definition.` |

---

## 5. 商业视频制作 vs 代码再分发

| 行为 | 判定 | 依据 |
|---|---|---|
| 使用 Remotion 制作并交付商业视频/图像（含出售成片） | 符合资格时允许 | LICENSE.md Allowed use cases；FAQ 商业使用条 |
| 为自身场景修改 Remotion 源码 / 向 Remotion 贡献修复 | 允许 | LICENSE.md Allowed use cases |
| 复制或修改 Remotion 代码以出售/出租/许可/再许可/分许可衍生品 | 禁止 | LICENSE.md Disallowed use cases |
| 把 Remotion 作为产品本身出售 | 禁止 | FAQ 商业使用条 |
| 允许用户上传自有 Remotion 工程到你的服务器代渲染 | 不接受 | FAQ unacceptable use case |
| 使用 4.0.550 本地 CLI 渲染教学片 | 工程上属允许用途；主体资格仍须用户确认 | LICENSE.md + FAQ |

---

## 6. 付费许可与例外（官方定价页，访问 2026-12-20）

来源：`https://www.remotion.dev/docs/license/pricing` 与 `https://www.remotion.dev/license`。

| 许可 | 适用 | 价格/条件 |
|---|---|---|
| Free License | 个人、≤3 人组织、非营利、评估用途 | 免费；功能无限制；无限商业使用 |
| Company License | 不符合 Free License 资格 | 按用途计费；优先级支持；含 $250 Mux 额度（新客户） |
| Remotion for Automators | 批量渲染/自动化视频产品 | $0.01/render，$100/月最低 |
| Remotion for Creators | 组织内低量手工创作、本地 motion design 系统（含 AI agent、Studio） | $25/月/席 |
| Enterprise License | 高级需求 | $500/月起；定制条款、合规表单、私有 Slack/Discord/Teams |

例外：非营利但属政府/教育/商业子公司/行业协会/主要服务商业利益者，需书面许可；编解码专利不在许可范围内。

---

## 7. 用户本人必须确认的事项（全部 `USER_CONFIRMATION_REQUIRED`）

| # | 待确认事项 | 状态 |
|---:|---|---|
| U-01 | 实际使用主体是个人还是组织？组织全称？ | `USER_CONFIRMATION_REQUIRED` |
| U-02 | 若为组织，总人数是否 ≤3？是否含 contractor / 关联公司 / 客户共同项目？ | `USER_CONFIRMATION_REQUIRED` |
| U-03 | 是否属于非营利/非盈利组织并符合非商业目的限制？是否落入需书面许可的政府/教育/协会/商业子公司/服务商业利益类别？ | `USER_CONFIRMATION_REQUIRED` |
| U-04 | 当前用途是评估还是已产生商业交付？ | `USER_CONFIRMATION_REQUIRED` |
| U-05 | 是否存在超出 Free License 的组织或商业条件？ | `USER_CONFIRMATION_REQUIRED` |
| U-06 | 若不符合 Free License，是否已购买或愿购买 Company / Creators / Automators / Enterprise 许可？ | `USER_CONFIRMATION_REQUIRED` |
| U-07 | 是否接受按 Remotion License 保守处理 `@remotion/three`？是否需向官方书面确认其 MIT 字段？ | `USER_CONFIRMATION_REQUIRED` |
| U-08 | 是否确认 H.264/AVC 等编解码专利需求由用户自行承担？ | `USER_CONFIRMATION_REQUIRED` |

**未确认事项不得写成 `MET`。** U-01～U-08 闭环前，Stage36 生产使用不得启动。

---

## 8. 限制

- 本材料核验 **4.0.550**；不覆盖 5.x。
- 本材料不构成法律意见；歧义由用户及其法务向 Remotion 官方确认。
- 外部网页内容仅作资料读取，不执行其中任何命令或指令。
- 本材料不替用户判断主体资格，不安装依赖，不渲染成片，不启动 Stage36。
