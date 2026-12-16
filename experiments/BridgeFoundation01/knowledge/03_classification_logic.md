# 桥梁分类与判别逻辑

## 1. 六类分类表

见 `config/bridge_params.js` 的 `bridgeTypes`：梁桥、拱桥、刚构桥、斜拉桥、悬索桥、组合体系桥。每个条目记录 `label`、`stage`、`main_features`、`deck_load_path`、`archetypes`，并用于生成 6 张 `drawings/type_*.svg` 教学示意图。

## 2. 判别决策树

1. 输入空/非对象 → `invalid_input`。
2. 存在 `combined_systems`：长度 ≥ 2 → `composite`；否则 `invalid_composite_incomplete`。
3. 汇集主体系：拱特征、索体系特征、刚接特征、梁特征（有刚接时梁不重复计）。
4. 主体系数 > 1 且未声明组合 → `ambiguous_multiple_systems`。
5. 拱：需要至少两端 `springing_supports` → `arch`；否则 `invalid_arch_incomplete`。
6. 索体系：塔+主缆+吊索+锚碇 → `suspension`；塔+斜拉索+主梁锚固 → `cable_stayed`；混合主缆与斜拉索 → `ambiguous_multiple_systems`；其余 → `invalid_cable_system_incomplete`。
7. 刚接：需主梁或桥墩 → `rigid_frame`；否则 `invalid_rigid_frame_incomplete`。
8. 梁：需至少两处 `bearing_supports` → `beam`；否则 `invalid_beam_incomplete`。
9. 其他 → `invalid_no_primary_system`。

## 3. 负向样本

`tests/node_tests.mjs` 中覆盖：

- 空输入、`null` 输入；
- 拱缺拱脚支承；
- 索体系不完整；
- 梁缺支座数组；
- 梁+拱混合但未声明组合（歧义）；
- 组合体系只声明一个主体系。

所有负向样本必须返回 `invalid_*` 或 `ambiguous_*`，测试通过条件为“不误判为六类正样本”。

## 4. 适用范围

分类器是教学辅助，不读取真实工程资料，不做规范审查、荷载判定或选型推荐。不得把 `classifyBridge` 的结果当作工程可行性结论。