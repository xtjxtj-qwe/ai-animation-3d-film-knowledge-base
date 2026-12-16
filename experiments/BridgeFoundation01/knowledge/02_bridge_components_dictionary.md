# 桥梁构件字典与命名规范

## 1. 构件字典（与代码一致）

`src/core/classifier.js` 的 `COMPONENT_PARTS` 定义了 25 类构件及其四分法归属：

| 分类 | 构件 type |
|------|-----------|
| 上部结构 `superstructure` | `deck_slab`、`girder_web`、`girder_flange`、`box_top`、`box_bottom`、`box_web`、`diaphragm`、`hollow_slab`、`wet_joint`、`arch_rib_segment`、`spandrel_fill`、`spandrel_column`、`spandrel_arch_segment`、`transverse_brace` |
| 支座 `bearing` | `bearing` |
| 下部结构 `substructure` | `abutment`、`pier`、`pier_cap`、`foundation` |
| 附属设施 `accessory` | `barrier`、`sidewalk`、`median`、`lane`、`approach_road`、`riverbed_terrain` |

所有构件都带 `category`（`structural` / `non_structural`）、`group`（四分法归属）、`attrs.structural`、`attrs.teaching_assumption`，并通过 `OV04` 检查一致。

## 2. 命名规范

- 构件 ID 使用 `<TYPE>-<层级>-<位置>` 全大写连字符格式：`^[A-Z0-9]+(?:-[A-Z0-9]+)+$`。
- 示例：`GIRDER-T-WEB-01`、`BOX-GIRDER-BOTTOM-01`、`HOLLOW-SLAB-UNIT-01`、`ARCH-RIB-1-SEG-01`、`BEARING-ELASTOMERIC-ABUT-L-01`。
- 关系 ID：`REL-001` 递增；负向测试派生关系使用 `REL-NEG-*`，不写入正式模型。
- 洞口/记录 ID：`VOID-HOLLOW-01` 等。
- 场景 ID：`S/C/H/A/P`；参数变体：`standard` / `wide`。
- SVG 文件：`S_plan.svg`、`A_elevation.svg`、`type_arch.svg` 等，名称自解释且与场景/视图一致。

## 3. 关系字段（跨领域协议）

每条关系统一为：

```json
{ "id": "REL-001", "type": "support", "from": "GIRDER-T-WEB-01", "to": "BEARING-ELASTOMERIC-ABUT-L-01", "contact": "bearing", "tolerance_mm": 0.5, "note": "..." }
```

- `type`：`support` / `connect` / `opening_in` / `attach`。
- `contact`：`bearing` / `seat` / `surface` / `fixed` / `springing` / `joint` / `void`。
- `support` 的 `from` 为被支承构件，`to` 为支承构件；`OV07`、`BEAM05` 禁止非结构构件参与支承。