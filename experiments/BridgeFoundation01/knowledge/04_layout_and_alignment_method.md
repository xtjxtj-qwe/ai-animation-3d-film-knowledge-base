# 桥梁总体布置与孔径建模方法

## 1. 单一参数源

所有场景参数位于 `config/bridge_params.js`：`common`（公共桥台/板厚/河床/引道等）、`variants`（standard/wide 桥宽与车道数）、`scenes`（S/C/H/A/P 跨径、截面与拱参数）。`src/core/model.js` 的 `compute()` 为唯一合并入口；模型 body 不硬编码尺寸。

## 2. 总体布置生成流程

1. 合并 `common + scene + variant + overrides`。
2. `Layout.createLayout()` 计算桥长、支承站点、桥墩站点、桥面横断面分带、引道和竖向标高。
3. `validateLayout()` 校验：桥长关系、横断面闭合、墩站点数、竖向顺序、引道标高、纵坡、车道下限。
4. 场景 builder 根据 `layout` 和截面参数生成构件、关系、洞口和 zones。
5. `build()` 使用 `units.stableStringify` + FNV-1a 生成 `hash` 与 `hash_full`。

## 3. 横断面参数化

桥面分带由 `deck_width_mm` 推导：护栏 3%、人行道 8.5%、中央分隔带 5%，剩余宽度均分偶数车道并在最后一车道吸收整数余量；总和必须精确等于桥宽。这样 `wide` 变体自动改变桥宽、车道宽度、构件 bbox 和哈希，而不需要复制一套模型代码。

## 4. 跨径与引道

- `spans_mm` 任一正数数组可生成单跨/多跨；`pier_stations_mm` 为中间累积站点。
- 引道位于桥梁两端，`x ∈ [−6000, 0]` 与 `[total, total+6000]`，顶标高 = `deck_level_mm`，纵坡默认 0%。
- 桥面系附属构件设置为 `non_structural`，既满足横断面完整性，也通过 `LAYOUT05` 保证不参与支承。

## 5. 图纸/三维一致性

- SVG 使用 `assets/model_dump.json` 渲染并写入参数页脚与数据属性；`check_drawings.mjs` 验证 78 项。
- Three.js 场景在 `src/scenes/scene.js` 中统一 mm→m，不改变模型数据。
- Blender 脚本同样按 /1000 换算，并验证旋转拱段变换后的世界包围盒与模型 bbox 一致。

## 6. 边界

总体布置只验证几何与标高连续性；未进行通航、泄洪、冲刷、停车视距、线形规范或立交净空验证（GAP-159、GAP-162）。