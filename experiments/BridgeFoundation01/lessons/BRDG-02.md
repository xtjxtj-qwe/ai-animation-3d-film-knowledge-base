# BRDG-02 桥梁总体布置与孔径

> Stage 23 · 桥梁基础主线第二课 · 状态：开发完成 / 待独立审核
> 学习目标：理解桥位、桥长、桥宽、跨径布置、桥面横断面与引道衔接的参数化表达。

## 1. 总体布置的输入与输出

总体布置生成器位于 `src/core/layout.js`，唯一默认参数来自 `config/bridge_params.js`。

输入（均为 mm / 百分比，教学假设）：

| 参数 | 含义 | 校验规则 |
|------|------|----------|
| `spans_mm` | 各跨跨径数组 | 非空且全部 > 0 |
| `abutment_thickness_mm` | 两端桥台厚度 | > 0 |
| `deck_width_mm` | 桥面总宽 | ≥ 6000 mm |
| `lane_count` | 车道数 | 偶数且 ≥ 2，便于中央分隔带对称布置 |
| `deck_thickness_mm` / `surface_thickness_mm` | 结构板厚 / 铺装层厚 | 决定梁底标高 |
| `riverbed_level_mm` | 河床占位标高 | 必须低于梁底标高 |
| `approach_length_mm` / `approach_grade_pct` | 引道长度 / 纵坡 | 纵坡绝对值 ≤ 4%（教学限值） |

输出 `layout` 包含：

- `total_bridge_length_mm = Σspans_mm + 2×abutment_thickness_mm`
- `support_stations_mm`：桥台与中间桥墩支承线位置
- `pier_stations_mm` / `pier_stations`：中间桥墩站点（单跨为空）
- `cross_section_segments`：护栏、人行道、车道、中央分隔带、人行道、护栏逐段 `minY/maxY/width/height`
- `deck_level_mm`、`deck_soffit_level_mm`、`riverbed_level_mm`
- `approach_roads`：左右引道范围、顶标高与厚度

## 2. 跨径与孔径布置

- 单跨（S、H、A、P）：`support_stations_mm = [abutment_thickness, total − abutment_thickness]`，无桥墩。
- 多跨连续（C，示例 18000 + 22000）：中间墩站点为 `abutment_thickness + 第一跨`，即 19200 mm。
- 任意多跨（如 `[10000, 12000, 8000]`）：桥长 = 30000 + 2×1200 = 32400 mm，墩站点 `[11200, 23200]`。
- 参数变体验证见 `validation/variant_test_results.json` 中 `layout ...` 相关测试，其中断言不同桥宽下横断面总和与车道净宽发生变化。

> “孔径”在本阶段仅表示跨径与支承站点布置，不进行通航、泄洪、冲刷或净空规范验算。

## 3. 桥面横断面

横断面按桥宽自动分带（示例 standard，12000 mm）：

`护栏(360) + 人行道(1020) + 4×车道(约 2310) + 中央分隔带(600) + 人行道(1020) + 护栏(360) = 12000 mm`

- 所有车道净宽必须 ≥ 1800 mm（教学下限）。
- 分带总宽与桥宽之差必须在 1e-6 mm 内，否则生成器抛错。
- 车道/人行道/中央分隔带/护栏均为 `non_structural` 附属构件，检查规则 `LAYOUT05` 禁止它们参与 `support` 关系。
- 在 Three.js/Blender/SVG 中，桥面系构件均按非结构颜色/透明度区分；它们只表达交通服务功能。

## 4. 竖向标高与引道衔接

统一标记：

- `deck_level_mm = 0`（桥面铺装顶面）
- 铺装层厚 `surface_thickness_mm = 40`
- 结构桥面板顶面 = `deck_level_mm − surface_thickness_mm`
- `deck_soffit_level_mm = deck_level_mm − surface_thickness_mm − deck_thickness_mm`
- 示例 S：桥面板顶 −40 mm、板底 −260 mm、T 梁底 −1660 mm、支座底/桥台顶 −1780 mm。
- 示例 A：板底 −260 mm，圆弧拱顶中心 −740 mm，起拱点中心 −5540 mm，河床 −8500 mm。

引道位于桥两端，顶标高与桥面同高（0 mm），纵坡为 0%；在模型中通过 `connect` 关系与左右桥台衔接，`LAYOUT04` 检查引道顶标高连续且关系存在。

## 5. 跨河、跨谷、跨道路的场景差异（定性）

- 跨河：需要表达 `riverbed_level_mm` 与桥面/梁底高差；真实水位、冲刷线、通航净空留待后续阶段（GAP-159）。
- 跨谷：当前以 `RIVERBED-TERRAIN-BASE` 平台占位替代谷地地形；地形耦合属 BRDG-12。
- 跨道路：本阶段没有独立道路下穿模型，只用引道与桥台衔接占位；后续 BRDG-12 再补跨线场景。不得把当前场景当作立交净空验证。

## 6. 平面/立面/横断面与三维的对应

- 平面图（X-Y）：表达桥面宽度、横断面分带、平面占用。
- 立面图（X-Z）：表达跨径、梁高/拱高、支座与墩台竖向关系。
- 横断面图（Y-Z）：在给定 X 切片附近投影，表达横断面分带与梁体/箱室/拱肋高度。
- 三维场景（Three.js / Blender）：数据层 mm → 场景层 m 只在 `src/scenes/scene.js` 与 Blender 脚本中转换。
- 15 张模型 SVG 的 `data-scene/data-mode/data-hash` 与参数页脚通过 `tests/check_drawings.mjs` 78/78 校验，确保图纸与 `assets/model_dump.json` 参数一致。

## 7. 本课产出

- 参数化总体布置生成器：`src/core/layout.js`。
- 五场景总体布置：`config/bridge_params.js` 中 `scenes.S/C/H/A/P`。
- 不同孔径布置样本：单跨 S/H/A/P、两跨连续 C、以及 Node 测试中的三跨 `[10000,12000,8000]`。
- 参数改变后的空间校验：`variant_tests.mjs` 中 64/64 项通过（含桥宽变化、拱轴与矢跨比变化）。

## 8. 常见误区

1. 把桥宽直接等于车道总宽，忘记人行道、中央分隔带和护栏。
2. 把引道顶标高设成与结构板顶相同，忽略铺装层厚。
3. 多跨桥只建一跨模型却声称“连续梁”；C 场景通过中墩 + 连续底板 + 中墩支座验证区分。
4. 用俯视截图判断竖向标高关系；必须以立面/横断面和数值校验为准。

## 9. 自检题

- 若将 `spans_mm` 改为 `[12000, 14000, 10000]`，桥长和桥墩站点分别是多少？
- 为什么横断面分带必须“精确”等于桥宽？如果分带不闭合，哪个测试会失败？
- `deck_soffit_level_mm` 为什么减去铺装层厚与板厚两项？