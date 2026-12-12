# 知识缺口登记

> Agent 遇到知识缺口时先在此登记，再开展研究。关闭需产出 VERIFIED 条目并更新 INDEX。

| 缺口 ID | 主题 | 关联领域 | 发现日期 | 优先级 | 状态 | 关闭条件 |
|---------|------|----------|----------|--------|------|----------|
| GAP-001 | 各领域首批 VERIFIED 条目（02-10 除 CINE-001 外） | 02-10 | 2026-12-12 | P1 | CLOSED | 已补齐 8 条；10 个领域均有 1 条 VERIFIED（2026-12-12） |
| GAP-002 | 量化视觉验收标准库（帧数/位移/角度/容差阈值） | 08 | 2026-12-12 | P1 | CLOSED | QC-002 PRODUCTION；`QC_THRESHOLDS.json` 18 项 + 校验脚本；TC-001 报告 18/18 PASSED |
| GAP-003 | 工具版本基线锁定与 API 变更登记 | 00/06/07 | 2026-12-12 | P2 | CLOSED | `TECH_BASELINE.md` 锁定范围/锚点/5 项触发条件/升级闭环；CHANGELOG 记录复审规则 |
| GAP-004 | 中文别名索引（自然语言→条目 ID） | 00 | 2026-12-12 | P2 | CLOSED | `ALIASES.md` + `aliases.json`（11 条目 / 118 别名 / 9 歧义词）；INDEX 增中文检索入口 |
| GAP-005 | PRODUCTION 级条目的实际项目验证 | 全部 | 2026-12-12 | P2 | CLOSED | TC-001 PASSED（10/10 断言，无 P0/P1）；成片 `artifacts/TC-001/preview.mp4`；10 条目升 PRODUCTION |
