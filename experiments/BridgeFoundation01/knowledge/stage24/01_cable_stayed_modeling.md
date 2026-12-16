# 斜拉桥参数化建模知识（BRDG-05）

> 对应课程：`lessons/BRDG-05_CABLE_STAYED_BRIDGE.md` ｜ 场景：CS、CSH ｜ 真实性等级：STRUCTURE_VALIDATED

## 1. 概念模型

斜拉桥的承重体系可概念化为 `主梁 → 斜拉索 → 索塔 → 索塔基础`。斜拉索直接连接索塔与主梁，是主要受拉构件；主梁受压弯；索塔受压/弯并把荷载传入基础。本阶段模型只验证几何、空间连接和参数更新，不计算任何内力、索力、稳定或抗风疲劳。

## 2. 模型参数与变体

| 参数 | 默认 | 允许/说明 |
|------|------|-----------|
| `tower_count` | 2 | 支持单塔、双塔、三塔变体 |
| `tower_distance_mm` | 18000 | 相邻塔距；三塔时塔位 `[L/2-d, L/2, L/2+d]` |
| `deck_length_mm` | 36000 | 主梁总长 |
| `tower_height_mm` | 22000 | 塔高 |
| `cable_planes` | 2 | 1 单索面 / 2 双索面 |
| `cables_per_side` | 6 | 每塔每侧索面索数 |
| `cable_arrangement` | `fan`（CS）/ `harp`（CSH） | `fan` 扇形 / `harp` 竖琴形 / `radial` 辐射形 |
| `tower_shape` | `h` | CS 支持 `h` / `portal` 等；LIB 覆盖 `h` / `a` / `portal` / `column_beam` |

默认模型：CS（扇形）168 构件 / 262 关系 / 2 装配，standard hash `7dfc3804`（full `e5a12916`），wide `a7191fa4`（full `5eb8ee02`）；CSH（竖琴形）168 构件 / 262 关系 / 2 装配，standard hash `a224820d`（full `b5bc30f3`），wide `096f3015`（full `65e79457`）。

## 3. 锚固与连接表达

- 斜拉索使用 `stay_cable`（定向段），必须带 `start_mm`、`end_mm`、`length_mm`、`direction` 与半径属性。
- 每根拉索两端分别对应 `cable_anchor`（`attrs.anchor_role = tower` / `deck`）与关系记录；塔端位于塔柱/鞍固区，梁端位于主梁锚固区。
- 检查 CS04 验证拉索端点和锚固对象一一对应；CS07 验证无悬空、无穿入桥面；CS08 验证支承/连接/锚固关系完整；CS09 验证参数边界与唯一性。
- 单索面/双索面差异由 `cable_planes` 与索面横向位置控制，检查 CS06 验证索面配置一致；变体测试含 `cables_per_side=7`、`cable_arrangement='harp'`、`cable_planes=1` 等。

## 4. 建模边界与常见问题

- 拉索不是装饰直线：必须可从模型查询到端点与锚固对象。
- 三塔变体必须按“相邻塔距”更新塔位与锚固区，不可把塔距当总宽。
- 单索面时不应再保留双索面两侧锚固副本。
- CS 与 CSH 通过拉索布置几何和哈希形成真实差异（`7dfc3804` vs `a224820d`）。

## 5. 关联 GAP

GAP-157、GAP-158、GAP-166（斜拉索/索塔教学几何，未做索力/找形/稳定/抗风疲劳验算）、GAP-169、GAP-173，全部 OPEN。