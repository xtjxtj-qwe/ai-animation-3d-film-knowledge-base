# Remotion 许可证最终确认材料（REMOTION_LICENSE_FINAL_REVIEW）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-01）
- 日期：2026-12-20（Asia/Shanghai）
- 锁定版本：**Remotion 4.0.550**
- 基线：`audit/stage36-curriculum-design-fix-04` @ `e0af7c5f2c15a83a1f43bc2e99db781435a0411d`（远程实际 HEAD）
- 性质：工程事实核查材料，**不是法律意见**；Agent 不替用户判断其法律主体资格。

---

## 1. 结论先行

| 项 | 结论 |
|---|---|
| 核心包许可事实 | `remotion`、`@remotion/cli`、`@remotion/renderer` 4.0.550 的 `package.json` 均写 `SEE LICENSE IN LICENSE.md`，包内 `LICENSE.md` 为专有 **Remotion License**，不是 MIT / OSI 开源 |
| `@remotion/three` | 包元数据写 `MIT` 且无独立 LICENSE 文件；但它依赖 `remotion@4.0.550`，官方 FAQ 口径覆盖 `remotion` 及全部 `@remotion/*` 官方包。**不得据此推断整个 Remotion 运行时是 MIT**；本材料按 Remotion License 保守处理 |
| Free License 资格 | 个人 / ≤3 人营利组织 / 非营利非盈利组织 / 尚未商业使用的评估用途可免费；商业视频制作本身允许 |
| 明确禁止 | 为出售、出租、许可、再许可、分许可 **Remotion 代码或其衍生品** 而复制或修改代码；不得把 Remotion 当作产品本身出售或提供他人上传自有 Remotion 工程代渲染的服务 |
| 用户主体资格 | **USER_CONFIRMATION_REQUIRED**。未确认前不得写 `PASS`，不得视为已获许可 |
| 启动门槛 C3 | **USER_CONFIRMATION_REQUIRED**，仍为正式生产前阻断门 |

---

## 2. 逐包核查（版本 4.0.550）

| 包 | 声明版本 | `package.json` license | 包内 LICENSE | 工程判定 |
|---|---:|---|---|---|
| `remotion` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | 有，Remotion License（2,849 B） | 专有 Remotion License |
| `@remotion/cli` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | 有，与核心包相同 | 专有 Remotion License |
| `@remotion/renderer` | 4.0.550 | `SEE LICENSE IN LICENSE.md` | 有，与核心包相同 | 专有 Remotion License |
| `@remotion/three` | 4.0.550 | `MIT` | 无（unpkg 文件清单无 LICENSE） | 元数据 MIT，但依赖 `remotion@4.0.550`；按 Remotion License 合规处理，不视为 MIT 例外 |

补充：React 18.3.1 / ReactDOM 18.3.1 / Three.js 0.160.0 / `@react-three/fiber` 8.18.0 为 MIT；TypeScript 5.6.3 为 Apache-2.0。这些许可证不改变 Remotion 核心运行时约束。

---

## 3. 4.0.550 `LICENSE.md` 关键原文

来源：`https://raw.githubusercontent.com/remotion-dev/remotion/v4.0.550/LICENSE.md`；访问日期 2026-12-20。

### 3.1 Free License 资格（Eligibility）

> You are eligible to use Remotion for free if you are:
>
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

### 3.5 版本提示

4.0.550 `LICENSE.md` 顶部写明：`In Remotion 5.0, the license will slightly change.` 本任务锁定 4.0.550，不升级 5.x；4.0 与 5.0 条款不可混用。

---

## 4. 官方 FAQ 细化口径（访问 2026-12-20）

官方 FAQ `https://www.remotion.dev/docs/license/faq` 页面标注 Last updated on Dec 19, 2026。关键口径：

| 场景 | 口径 |
|---|---|
| 个人 | `an individual, whether for personal or commercial use`；个人商业视频制作可用 Free License |
| 组织人数 | `up to 3 people`；按公司总人数，不按实际使用人数。20 人公司仅 1 人使用仍需 Company License |
| 非营利 | 不限人数，但须为慈善/教育/科学/艺术/公益等非商业目的且不向私人分配利润；政府、教育机构、商业子公司、行业协会、主要服务商业利益的组织需书面许可 |
| 评估 | 仅评估且尚未商业使用时可免费 |
| 商业使用 | `Any commercial use case is allowed as long as you are not selling Remotion as a product itself or allowing people to circumvent cases where they would have to buy a license themselves.` |
| 代理机构 | 只交付 MP4、客户不接触工程时，只算代理机构人数；客户拥有/运行工程时双方人数合并 |
| 自动化 | Free License 下可本地或云端任意次数渲染 |
| 账号 | 符合 Free License 资格无需联系官方、无需账号 |

---

## 5. 商业视频制作 vs 代码再分发

| 行为 | 判定 | 依据 |
|---|---|---|
| 使用 Remotion 制作并交付商业视频/图像（含成片出售） | 符合资格时允许 | LICENSE.md Allowed use cases |
| 为满足自身场景修改 Remotion 源码 / 向 Remotion 贡献修复 | 允许 | LICENSE.md Allowed use cases |
| 复制或修改 Remotion 代码以出售/出租/许可/再许可/分许可自己的 Remotion 衍生品 | 禁止 | LICENSE.md Disallowed use cases |
| 把 Remotion 作为产品本身出售 | 禁止 | FAQ Allowed use cases |
| 允许第三方上传自己的 Remotion 工程到你的服务器代渲染 | 不接受 | FAQ unacceptable use case |
| 使用 4.0.550 本地 CLI 渲染教学片 | 工程上属允许用途；主体资格仍须用户确认 | LICENSE.md + FAQ |

---

## 6. 需要用户本人确认的事项（全部 `USER_CONFIRMATION_REQUIRED`）

| # | 待确认事项 | 状态 | 为何不能由 Agent 判断 |
|---:|---|---|---|
| U-01 | 实际使用主体是个人还是组织？组织全称是什么？ | `USER_CONFIRMATION_REQUIRED` | 法律主体身份只有用户能确认 |
| U-02 | 若为组织，总人数是否 ≤3？是否包含 contractor / 关联公司 / 客户共同项目？ | `USER_CONFIRMATION_REQUIRED` | 人数口径涉及雇佣与合作关系事实 |
| U-03 | 是否属于非营利/非盈利组织且符合 FAQ 非商业目的限制？是否属于需书面许可的政府/教育/协会/商业子公司等类别？ | `USER_CONFIRMATION_REQUIRED` | 需组织登记与目的证明 |
| U-04 | 当前用途是否仅为评估、还是已经产生商业交付？ | `USER_CONFIRMATION_REQUIRED` | 涉及实际使用情况 |
| U-05 | 是否存在超出 Free License 的组织或商业条件？ | `USER_CONFIRMATION_REQUIRED` | 同上 |
| U-06 | 若不符合 Free License，是否已购买或是否愿意购买 Company / Enterprise License？ | `USER_CONFIRMATION_REQUIRED` | 采购决定与合同由用户承担 |
| U-07 | 是否接受本材料按 Remotion License 保守处理 `@remotion/three`？是否需向 Remotion 官方书面确认该 MIT 字段？ | `USER_CONFIRMATION_REQUIRED` | 法律解释应由用户/法务决定 |

**未确认事项不得写成 PASS。** 在 U-01～U-07 全部闭环前，C3 保持 `USER_CONFIRMATION_REQUIRED`，Stage36 生产使用不得启动。

---

## 7. 建议的用户决策记录格式

用户完成确认后，建议在正式任务书或授权文件中记录：

```text
实际使用主体：
主体类型（个人 / 营利组织 / 非营利组织 / 其他）：
总人数及计算口径：
是否属于 Free License 资格：是 / 否
依据条款与 FAQ 条目：
官方许可快照 URL 与访问日期：
是否需 Company/Enterprise License：是 / 否 / 待购
采购凭证位置（如适用）：
确认人 / 日期：
```

---

## 8. 限制

- 本材料核查的是 **4.0.550**；不覆盖 5.x。
- 本材料不构成法律意见； ambiguities 应由用户及其法务向 Remotion 官方确认。
- 本材料不替用户确认主体资格，不将未确认事项写为 `MET` / `PASS`。
- 本材料不安装依赖、不渲染成片、不启动 Stage36。
