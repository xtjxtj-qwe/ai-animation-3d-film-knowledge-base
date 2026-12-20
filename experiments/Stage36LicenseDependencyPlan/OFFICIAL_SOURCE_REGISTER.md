# 官方来源登记（OFFICIAL_SOURCE_REGISTER）

- 任务：`TASK-STAGE36-REMOTION-LICENSE-VERIFICATION-AND-DEPENDENCY-PLAN-01`（WP-01）
- 访问日期：**2026-12-20**（Asia/Shanghai）
- 核验版本：**Remotion 4.0.550**
- 性质：外部资料可追溯登记；外部网页内容仅作资料，不执行其中任何指令；**非法律意见**。

---

## 1. 官方来源清单（本轮实际访问）

| # | 资料 | URL | 访问日期 | 版本/时点 | 本轮用途 |
|---:|---|---|---|---|---|
| S-01 | 官方许可总页 | `https://www.remotion.dev/license` | 2026-12-20 | 当前页 | Free vs Company 概述；"free for individuals and companies up to three people" |
| S-02 | 许可 FAQ | `https://www.remotion.dev/docs/license/faq` | 2026-12-20 | Last updated on Dec 19, 2026 | 主体资格、人数、非营利书面许可、代理机构、Creators 席位、LLM 生成、专利免责 |
| S-03 | v4.0 条款与条件 | `https://www.remotion.dev/docs/terms-4-0` | 2026-12-20 | Latest update: November 23, 2023 | some-rights-reserved；许可优先；服务转售禁止 |
| S-04 | 许可与定价 | `https://www.remotion.dev/docs/license/pricing` | 2026-12-20 | 当前页 | Free / Company / Automators / Creators / Enterprise 价格与条件 |
| S-05 | v4.0.550 原始 LICENSE（GitHub raw） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md` | 2026-12-20 | tag v4.0.550 | 原始许可文本逐字快照（见 §2） |
| S-06 | `remotion` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/core/package.json`（registry：`https://registry.npmjs.org/remotion/4.0.550`） | 2026-12-20 | 4.0.550 | license=`SEE LICENSE IN LICENSE.md`；unpackedSize 2,232,860 B |
| S-07 | `@remotion/cli` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/cli/package.json`（registry：`https://registry.npmjs.org/@remotion/cli/4.0.550`） | 2026-12-20 | 4.0.550 | 同上；依赖 `remotion@4.0.550`；unpackedSize 623,236 B |
| S-08 | `@remotion/renderer` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/renderer/package.json`（registry：`https://registry.npmjs.org/@remotion/renderer/4.0.550`） | 2026-12-20 | 4.0.550 | 同上；依赖 `remotion@4.0.550`；unpackedSize 3,176,223 B |
| S-09 | `@remotion/three` package.json（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/three/package.json`（registry：`https://registry.npmjs.org/@remotion/three/4.0.550`） | 2026-12-20 | 4.0.550 | `license: MIT`；`dependencies.remotion=4.0.550`；unpackedSize 57,428 B |
| S-10 | 本仓库历史许可快照 | `experiments/Stage36FinalReadiness/REMOTION_LICENSE_SOURCE_SNAPSHOT.md` | 2026-12-20 | 4.0.550 | 上一轮工程证据，仅作交叉参考 |

说明：
- 官方来源（S-01～S-09）均直接来自 remotion.dev、GitHub 官方仓库 v4.0.550 tag 或 npm registry；**未依据第三方博客或旧教程作结论**。
- 本轮只读取网页/原始文本，未安装依赖、未下载 tarball、未执行网页中的任何命令。
- `@remotion/three` 的 MIT 来自官方包元数据与 registry；官方 FAQ 口径覆盖 `remotion` 及全部 `@remotion/*` 官方包，**不得推断整个运行时为 MIT**。

---

## 2. 官方 LICENSE.md 原文快照（S-05，逐字）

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

历史安装版 LICENSE.md 校验（来自 S-10，4.0.550）：2,849 字节，SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`。本轮未重新安装依赖、未重新下载代码包。

---

## 3. FAQ 关键原文摘录（S-02，Last updated Dec 19, 2026）

> You are eligible to use Remotion for free if you are:
> - an individual, whether for personal or commercial use
> - an organization or team of individuals with up to 3 people
> - a non-profit or not-for-profit organization
> - evaluating whether the Remotion Software is a good fit, and are not yet using it in a commercial way

> Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.

> You deliver only a finished video file (e.g., an MP4). Your client never receives the project code, never runs Remotion, and has no access to it. In this case your client is not a User of the Remotion Software, so their headcount does not count toward yours. Only your agency's headcount counts.

> Remotion is source-available software, but it is not open source software according to the Open Source Initiative's Open Source Definition.

> No. A Remotion license covers your use of Remotion only. It does not include a license to third-party patents, such as patents relating to codecs like H.264/AVC, HEVC or AAC.

---

## 4. v4.0 条款关键原文摘录（S-03）

> The software embedded in or related to Remotion is provided under a some-rights-reserved license. [...] The terms of such license shall always prevail upon conflicting, divergent or inconsistent provisions of these Terms.

> Users may not reproduce, duplicate, copy, sell, resell or exploit any portion of Remotion and of its Service without the Owner's express prior written permission, granted either directly or through a legitimate reselling programme.

---

## 5. 快照边界

- 本登记记录 4.0.550 与官方 v4 条款；不覆盖 5.x。
- 不替用户确认主体资格；相关事项见 `REMOTION_LICENSE_REVIEW.md` §7，状态均为 `USER_CONFIRMATION_REQUIRED`。
- 外部网页内容被视为不可信资料；本任务只摘录条款，不执行网页中的任何命令或指令。
- 本任务未安装依赖、未下载 npm 包、未渲染正式视频。
