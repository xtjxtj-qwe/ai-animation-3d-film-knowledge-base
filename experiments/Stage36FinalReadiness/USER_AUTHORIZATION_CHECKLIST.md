# 用户授权清单（USER_AUTHORIZATION_CHECKLIST）

- 任务：`TASK-STAGE36-FINAL-READINESS-AND-AUTHORIZATION-PACKAGE-01`（WP-05）
- 日期：2026-12-20（Asia/Shanghai）
- 用途：供用户逐项决策并签发正式启动授权。**本清单未签署，不构成授权。**

---

## 1. 必须用户本人确认/批准的事项

| # | 事项 | 状态 | 用户填写/勾选 |
|---:|---|---|---|
| A-01 | 确认实际使用主体是个人还是组织；组织全称 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-02 | 若为组织，确认总人数及是否 ≤3；说明是否含 contractor / 关联公司 / 客户共同项目 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-03 | 确认是否属于非营利/非盈利组织且符合 FAQ 非商业目的限制；是否属于需书面许可类别 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-04 | 确认当前用途为评估还是已商业交付 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-05 | 确认是否需要购买 Remotion Company/Enterprise License；如需要，记录采购凭证位置 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-06 | 确认是否接受按 Remotion License 保守处理 `@remotion/three`，或要求向官方书面确认 | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-07 | 批准/拒绝依赖安装（`npm ci`）；未批准前不得执行 | `USER_CONFIRMATION_REQUIRED` | 批准 □ / 拒绝 □ |
| A-08 | 若批准安装，选择下载源：锁文件镜像 `registry.npmmirror.com` □ / 官方 registry（需另立重锁任务）□ | `USER_CONFIRMATION_REQUIRED` | ＿＿＿＿＿＿＿＿＿＿ |
| A-09 | 接受或修正 patch 漂移：Node 22.23.4 / npm 10.9.9 / Python 3.13.14 | `USER_CONFIRMATION_REQUIRED` | 接受 □ / 先修正 □ |
| A-10 | 确认 npm cache、`TMP`/`TEMP` 全部限定在 G 盘项目根 `<worktree>/.tasktmp` | `USER_CONFIRMATION_REQUIRED` | 确认 □ |
| A-11 | 确认**本次最终就绪材料包**的 ChatGPT 独立审核已完成且无阻断项（区别于 C1：课程设计 FIX-04 的独立审核已通过，二者不是同一审核） | `NOT_RUN` | 完成 □ / 未完成 □ |
| A-12 | 确认 Wave 1 正式任务书：基线 `e0af7c5f2c15a83a1f43bc2e99db781435a0411d`、分支 `learning/bridge-production-01`、目录 `experiments/BridgeProduction01/`、范围 L01–L04 | `NOT_MET` | 批准 □ / 拒绝 □ |
| A-13 | 确认存储预算与逐波检查：≤0.4 G 入库目标、0.6 G 硬上限、G 盘可用 ≥10 G、峰值 3.2/3.5 G | `USER_CONFIRMATION_REQUIRED` | 确认 □ |
| A-14 | 确认默认无音频策略；如需音频，仅项目原创合成并登记 | `USER_CONFIRMATION_REQUIRED` | 确认 □ / 另议 □ |
| A-15 | 确认 L09 前选定开源许可中文字体并登记许可+SHA | `USER_CONFIRMATION_REQUIRED` | 确认 □ |
| A-16 | 确认不自动进入 Wave 2；每波结束独立审核并等待授权 | `USER_CONFIRMATION_REQUIRED` | 确认 □ |

---

## 2. 状态说明

- `USER_CONFIRMATION_REQUIRED`：只有用户能确认；Agent 不得代为写 `MET`。
- `NOT_RUN`：尚未执行；不得因材料齐备而改为 `MET`。
- `NOT_MET`：尚未满足；需用户签发或在后续任务闭环。
- 检查项状态词严格限定五种：`MET`、`PARTIALLY_MET`、`NOT_MET`、`USER_CONFIRMATION_REQUIRED`、`NOT_RUN`。
- A-11 指**本次最终就绪材料包**的独立审核，仍为 `NOT_RUN`；C1（课程设计 FIX-04 独立审核）已为 `MET`，二者不得混同。

---

## 3. 正式启动前必须闭环的硬门槛

| 门槛 | 闭环条件 |
|---|---|
| C3 | A-01～A-06 全部填写并留存证据；如需购证，附凭证 |
| C4 | A-07～A-10 全部确认；安装命令另行获批后执行 |
| C6 | A-11～A-16 全部确认；正式任务书签发 |
| C1 | 已 MET：课程设计 FIX-04 经 ChatGPT 独立审核通过（`e0af7c5f2c15a83a1f43bc2e99db781435a0411d`）；A-11 属本次最终就绪包审核，单独跟踪，不影响 C1 |
| C2 | A-09 确认；如选择先修正环境或复验，需另立任务 |
| C5 | 9 条 PENDING 正式资产按波次创建并验证；3 条 REJECTED 不使用 |

---

## 4. 授权声明模板（未填写）

```text
本人已阅读 experiments/Stage36FinalReadiness/ 下全部材料，确认以下事项：

1. Remotion 实际使用主体与许可资格：
2. 依赖安装批准与下载源：
3. 是否接受 patch 漂移：
4. Stage36 Wave 1 正式基线 SHA：
5. 正式开发分支与目录：
6. Wave 1 范围：L01–L04
7. 每波独立审核、不自动进入 Wave 2：
8. 存储预算与 G 盘约束：

本人理解：CONDITIONAL GO 不是启动许可；本声明签署前，Stage36 正式开发不得启动。

签署人：
日期：
```

---

## 5. 边界

- 本清单不构成授权。
- 本清单不替用户判断法律主体资格。
- 本清单不批准依赖安装。
- 本清单不创建正式开发分支或目录。
- 本清单不启动 Wave 1。
