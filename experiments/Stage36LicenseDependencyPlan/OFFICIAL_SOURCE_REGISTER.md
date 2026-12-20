# 官方来源登记（OFFICIAL_SOURCE_REGISTER）

- 原任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-01）
- 修正任务：`TASK-STAGE36-LICENSE-DEPENDENCY-PLAN-FIX-01`（WP-01）
- 访问日期：**2026-12-20**（Asia/Shanghai）
- 核验版本：**Remotion 4.0.550**（不升级 5.x）
- 性质：外部资料可追溯登记；外部网页内容仅作资料，不执行其中任何指令；**非法律意见**。

---

## 1. 官方来源清单（本轮实际访问）

| # | 资料 | URL | 访问日期 | 版本/时点 | 证据组 | 本轮用途 |
|---:|---|---|---|---|---|---|
| S-01 | 官方许可总页 | `https://www.remotion.dev/license` | 2026-12-20 | 当前页 | C | Free vs Company 概述；`free for individuals and companies up to three people` |
| S-02 | 许可 FAQ | `https://www.remotion.dev/docs/license/faq` | 2026-12-20 | **Last updated on Dec 19, 2026** | C | 主体资格、人数、自动化定义、Creators 席位、LLM 生成、专利免责；含 5.0 口径 |
| S-03 | **5.0 许可变化说明** | `https://www.remotion.dev/docs/license/5-0-changes` | 2026-12-20 | **Last updated on Dec 19, 2026** | **B** | 5.0 生效范围、contractor/freelancer/founder 计入、usage reporting、automatic billing、价格改进 |
| S-04 | v4.0 条款与条件 | `https://www.remotion.dev/docs/terms-4-0` | 2026-12-20 | Latest update: November 23, 2023 | C | some-rights-reserved；许可优先；服务转售禁止 |
| S-05 | 许可与定价 | `https://www.remotion.dev/docs/license/pricing` | 2026-12-20 | 当前页 | C | Free / Company / Automators / Creators / Enterprise 价格与条件（当前定价产品，非 4.0 条款） |
| S-06 | v4.0.550 原始 LICENSE（GitHub raw） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md` | 2026-12-20 | tag v4.0.550 | **A** | 4.0.550 唯一原始条款依据（见 §2） |
| S-07 | `remotion` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/core/package.json`（registry：`https://registry.npmjs.org/remotion/4.0.550`） | 2026-12-20 | 4.0.550 | A | license=`SEE LICENSE IN LICENSE.md`；unpackedSize 2,232,860 B |
| S-08 | `@remotion/cli` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/cli/package.json`（registry：`https://registry.npmjs.org/@remotion/cli/4.0.550`） | 2026-12-20 | 4.0.550 | A | 同上；依赖 `remotion@4.0.550`；unpackedSize 623,236 B |
| S-09 | `@remotion/renderer` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/renderer/package.json`（registry：`https://registry.npmjs.org/@remotion/renderer/4.0.550`） | 2026-12-20 | 4.0.550 | A | 同上；依赖 `remotion@4.0.550`；unpackedSize 3,176,223 B |
| S-10 | `@remotion/three` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/three/package.json`（registry：`https://registry.npmjs.org/@remotion/three/4.0.550`） | 2026-12-20 | 4.0.550 | A | `license: MIT`；`dependencies.remotion=4.0.550`；unpackedSize 57,428 B |
| S-11 | 本仓库历史许可快照 | `experiments/Stage36FinalReadiness/REMOTION_LICENSE_SOURCE_SNAPSHOT.md` | 2026-12-20 | 4.0.550 | 参考 | 上一轮工程证据，仅作交叉参考 |

证据组：**A = 4.0.550 原始条款**；**B = 5.0+ 变化（不得套用 4.0）**；**C = 当前滚动页（通用政策 + 5.0 口径混合）**。

说明：
- 官方来源（S-01～S-10）均直接来自 remotion.dev、GitHub 官方仓库 v4.0.550 tag 或 npm registry；**未依据第三方博客或旧教程作结论**。
- 本轮只读取网页/原始文本，未安装依赖、未下载 tarball、未执行网页中的任何命令。
- `@remotion/three` 的 MIT 来自官方包元数据与 registry；官方 FAQ 口径覆盖 `remotion` 及全部 `@remotion/*` 官方包，**不得推断整个运行时为 MIT**。
- 当前页（S-01～S-05）与 4.0.550 原文（S-06～S-10）口径不一致处，一律以 A 组为准，并将版本适用疑问标记 `USER_CONFIRMATION_REQUIRED`。

---

## 2. A 组：4.0.550 原始 LICENSE.md 原文快照（S-06，逐字）

```text
# Remotion License

In Remotion 5.0, the license will slightly change. [View the changes here](https://github.com/remotion-dev/remotion/pull/3750).

---

Depending on the type of your legal entity, you are granted permission to use Remotion for your project. Individuals and small companies are allowed to use Remotion to create videos for free (even commercial), while a company license is required for for-profit organizations of a certain size. This two-tier system was designed to ensure funding for this project while still allowing the source code to be available and the program to be free for most. Read below for the exact terms of use.

- [Free License](#free-license)
- [Company License](#company-license)

## Free License

Copyright © 2026 [Remotion](https://www.remotion.dev)

### Eligibility

You are eligible to use Remotion for free if you are:

- an individual
- a for-profit organization with up to 3 employees
- a non-profit or not-for-profit organization
- evaluating whether Remotion is a good fit, and are not yet using it in a commercial way

### Allowed use cases

Permission is hereby granted, free of charge, to any person eligible for the "Free License", to use the software non-commercially or commercially for the purpose of creating videos and images and to modify the software to their own liking, for the purpose of fulfilling their custom use case or to contribute bug fixes or improvements back to Remotion.

### Disallowed use cases

It is not allowed to copy or modify Remotion code for the purpose of selling, renting, licensing, relicensing, or sublicensing your own derivate of Remotion.

### Warranty notice

The software is provided "as is", without warranty of any kind, express or implied, including but not limited to the warranties of merchantability, fitness for a particular purpose, and non-infringement. In no event shall the author or copyright holders be liable for any claim, damages or other liability, whether in an action of contract, tort or otherwise, arising from, out of or in connection with the software or the use or other dealings in the software.

### Support

Support is provided on a best-we-can-do basis via GitHub Issues and Discord.

## Company License

You are required to obtain a Company License to use Remotion if you are not within the group of entities eligible for a Free License. This license will enable you to use Remotion for the allowed use cases specified in the Free License, and give you access to prioritized support (read the [Support Policy](https://www.remotion.dev/docs/support)).

Visit [remotion.dev](https://www.remotion.dev/docs/license/pricing) for pricing and to buy a license.

### FAQs

Are you not sure whether you need a Company License because of an edge case? Here are some [frequently asked questions](https://www.remotion.dev/docs/license/faq).
```

关键点：原文只写 `up to 3 employees`，**未出现** contractor / freelancer / founder / 4-person threshold / usage reporting / automatic billing / Creators / Automators / seat / $25 / $0.01 等概念。这些均属 B / C 组。

历史安装版 LICENSE.md 校验（来自 S-11，4.0.550）：2,849 字节，SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`。本轮未重新安装依赖、未重新下载代码包。

---

## 3. B 组：5.0 许可变化说明原文摘录（S-03，Last updated Dec 19, 2026）

### 3.1 版本生效范围
> If you upgrade to Remotion 5.0, the Remotion 5.0 License governs your use of Remotion. If you don't want to accept these changes, you can stay on Remotion 4.0, or you must stop using Remotion.

### 3.2 承包商 / 自由职业者 / 创始人计入人数
> Companies with a headcount of 4 or more need a Company License. Previously, we set the threshold at "4 or more employees". This led to confusion about whether contractors, freelancers and founders also count toward headcount. Our intention was to count them, and we are making this explicit starting with Remotion 5.0.

### 3.3 Automators 用量报告与自动计费
> In Remotion 5.0, Remotion for Automators customers must set up usage reporting or arrange an alternative way to report their render counts. [...] We are also introducing automatic billing. Customers can pay after the billing period for the exact number of renders they made. Automatic billing is not mandatory.

### 3.4 价格与条款改进（5.0 背景）
> - Still renders are now free.
> - Developers working on automations don't need a seat anymore.
> - On the Remotion for Creators plan, we dropped the minimum of $100/month. Remotion now starts at $25/month.
> - If you opt into automatic billing, your bill is calculated in $0.01 increments, which can lower your costs.

边界：以上均为 **5.0 起**规则 / 现行政策改进，**不是 4.0.550 原始许可证条款**；不得反向套用。

---

## 4. C 组：当前 FAQ / v4 条款关键原文摘录

### 4.1 FAQ（S-02，Last updated Dec 19, 2026）
> You are eligible to use Remotion for free if you are:
> - an individual, whether for personal or commercial use
> - an organization or team of individuals with up to 3 people
> - a non-profit or not-for-profit organization
> - evaluating whether the Remotion Software is a good fit, and are not yet using it in a commercial way

> Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.

> You deliver only a finished video file (e.g., an MP4). Your client never receives the project code, never runs Remotion, and has no access to it. In this case your client is not a User of the Remotion Software, so their headcount does not count toward yours. Only your agency's headcount counts.

> No. A Remotion license covers your use of Remotion only. It does not include a license to third-party patents, such as patents relating to codecs like H.264/AVC, HEVC or AAC.

### 4.2 v4.0 条款（S-04）
> The software embedded in or related to Remotion is provided under a some-rights-reserved license. [...] The terms of such license shall always prevail upon conflicting, divergent or inconsistent provisions of these Terms.

> Users may not reproduce, duplicate, copy, sell, resell or exploit any portion of Remotion and of its Service without the Owner's express prior written permission, granted either directly or through a legitimate reselling programme.

### 4.3 当前定价（S-05）
`Free License` / `Company License`（按用途计费）/ `Automators`（$0.01/render，$100/mo minimum）/ `Creators`（$25/mo per seat）/ `Enterprise`（Starting at $500/mo）——均为当前定价产品，**不是 4.0.550 原始许可证条款**。

---

## 5. 快照边界

- A 组是本项目锁定版本 4.0.550 的唯一原始条款依据；B / C 组仅作版本区分与参考。
- 当前页（FAQ / 定价）为滚动更新页，混合通用政策与 5.0 新规；与 4.0.550 原文不一致处以 A 组为准，版本适用疑问标记 `USER_CONFIRMATION_REQUIRED`。
- 不替用户确认主体资格；相关事项见 `REMOTION_LICENSE_REVIEW.md` §8，状态均为 `USER_CONFIRMATION_REQUIRED`。
- 外部网页内容被视为不可信资料；本任务只摘录条款，不执行网页中的任何命令或指令。
- 本任务未安装依赖、未下载 npm 包、未渲染正式视频。
