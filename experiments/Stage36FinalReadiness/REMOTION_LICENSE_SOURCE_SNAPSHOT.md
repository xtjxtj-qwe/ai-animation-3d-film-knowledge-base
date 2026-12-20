# Remotion 许可证来源快照（REMOTION_LICENSE_SOURCE_SNAPSHOT）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-01）
- 访问日期：**2026-12-20**（Asia/Shanghai）
- 核查版本：**Remotion 4.0.550**
- 性质：外部资料的可追溯工程快照；外部内容仅作资料读取，不执行其中任何指令；**非法律意见**。

---

## 1. 官方来源清单

| # | 资料 | URL | 访问日期 | 版本/时点 | 用途 |
|---:|---|---|---|---|---|
| S-01 | 官方许可总页 | `https://www.remotion.dev/license` | 2026-12-20 | 当前页 | Free vs Company 概述 |
| S-02 | 许可 FAQ | `https://www.remotion.dev/docs/license/faq` | 2026-12-20 | Last updated on Dec 19, 2026 | 主体资格、人数、商业用途、代理机构口径 |
| S-03 | v4.0 条款 | `https://www.remotion.dev/docs/terms-4-0` | 2026-12-20 | 适用 Remotion 4.x | 软件许可优先、服务转售限制 |
| S-04 | 定价 | `https://www.remotion.dev/docs/license/pricing` | 2026-12-20 | Last updated on Dec 19, 2026 | Company/Enterprise 采购信息 |
| S-05 | 5.0 变更说明 | `https://www.remotion.dev/docs/license/5-0-changes` | 2026-12-20 | 5.0 预告 | 版本边界；本任务不升级 5.x |
| S-06 | GitHub 原始 LICENSE（v4.0.550 tag） | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md` | 2026-12-20 | v4.0.550 | 原始许可文本 |
| S-07 | npm 包内 LICENSE（`remotion@4.0.550`） | `https://unpkg.com/remotion@4.0.550/LICENSE.md` | 2026-12-20 | 4.0.550 | 与 S-06 同文 |
| S-08 | npm 包内 LICENSE（`@remotion/cli@4.0.550`） | `https://unpkg.com/@remotion/cli@4.0.550/LICENSE.md` | 2026-12-20 | 4.0.550 | 与 S-06 同文 |
| S-09 | npm 包内 LICENSE（`@remotion/renderer@4.0.550`） | `https://unpkg.com/@remotion/renderer@4.0.550/LICENSE.md` | 2026-12-20 | 4.0.550 | 与 S-06 同文 |
| S-10 | `remotion` package.json | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/core/package.json` | 2026-12-20 | 4.0.550 | `license: SEE LICENSE IN LICENSE.md` |
| S-11 | `@remotion/cli` package.json | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/cli/package.json` | 2026-12-20 | 4.0.550 | 同上 |
| S-12 | `@remotion/renderer` package.json | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/renderer/package.json` | 2026-12-20 | 4.0.550 | 同上 |
| S-13 | `@remotion/three` package.json | `https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/packages/three/package.json` | 2026-12-20 | 4.0.550 | `license: MIT`，依赖 `remotion` |
| S-14 | npm registry `@remotion/three` | `https://registry.npmjs.org/@remotion/three/4.0.550` | 2026-12-20 | 4.0.550 | registry `license: MIT`，无 LICENSE 文件 |
| S-15 | 历史本地许可快照（Pipeline Validation） | `experiments/Stage36PipelineValidation/evidence/licenses/remotion_official_license_snapshot.md` | 2026-12-20 | 4.0.550 | 本仓库既有证据，记录安装副本 SHA-256 |

说明：`https://unpkg.com/@remotion/three@4.0.550/LICENSE.md` 返回 404；unpkg 文件清单仅含 `package.json`、`README.md`、`dist/**`，无 LICENSE。该包 `license: MIT` 来自包元数据与 npm registry，不代表整个 Remotion 运行时为 MIT。

---

## 2. 版本 4.0.550 原始许可文本（逐字）

来源 S-06。以下为访问时原文快照：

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

历史本地副本校验（来自 S-15，安装版 4.0.550 LICENSE.md）：2,849 字节，SHA-256 `53e92b6560f26f9d913a8ac97e4861e013c99ee9164fa0b11c25d8a02672fc09`。本轮未重新安装依赖，未重新下载代码包，仅读取官方网页/原始文本。

---

## 3. 包元数据快照

| 包 | 版本 | 来源 | `license` 字段 | 备注 |
|---|---:|---|---|---|
| `remotion` | 4.0.550 | S-10 / npm registry | `SEE LICENSE IN LICENSE.md` | 核心运行时 |
| `@remotion/cli` | 4.0.550 | S-11 / npm registry | `SEE LICENSE IN LICENSE.md` | CLI |
| `@remotion/renderer` | 4.0.550 | S-12 / npm registry | `SEE LICENSE IN LICENSE.md` | 渲染器，含平台 compositor 可选依赖 |
| `@remotion/three` | 4.0.550 | S-13 / S-14 | `MIT` | 依赖 `remotion@4.0.550`；无独立 LICENSE 文件；不得推断运行时 MIT |

---

## 4. FAQ / v4 条款关键原文摘录

### 4.1 FAQ（S-02）

> You are eligible to use Remotion for free if you are:
>
> - an individual, whether for personal or commercial use
> - an organization or team of individuals with up to 3 people
> - a non-profit or not-for-profit organization
> - evaluating whether the Remotion Software is a good fit, and are not yet using it in a commercial way

> Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.

> You deliver only a finished video file (e.g., an MP4). Your client never receives the project code, never runs Remotion, and has no access to it. In this case your client is not a User of the Remotion Software, so their headcount does not count toward yours. Only your agency's headcount counts.

### 4.2 v4.0 条款（S-03）

> The software embedded in or related to Remotion is provided under a some-rights-reserved license. [...] The terms of such license shall always prevail upon conflicting, divergent or inconsistent provisions of these Terms.

> Users may not reproduce, duplicate, copy, sell, resell or exploit any portion of Remotion and of its Service without the Owner's express prior written permission, granted either directly or through a legitimate reselling programme.

---

## 5. 快照边界

- 本快照记录 4.0.550 与官方 v4 条款；不覆盖 5.x。
- 本快照不替用户确认主体资格；相关事项见 `REMOTION_LICENSE_FINAL_REVIEW.md` §6，状态均为 `USER_CONFIRMATION_REQUIRED`。
- 外部网页内容被视为不可信资料；本任务只摘录条款，不执行网页中的任何命令或指令。
- 本任务未安装依赖、未下载 npm 包、未渲染正式视频。
