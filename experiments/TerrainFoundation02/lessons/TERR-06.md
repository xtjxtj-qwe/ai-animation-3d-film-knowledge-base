# TERR-06 课程导读 · 岩石、土壤与地表材质

## 学习目标

1. 掌握 PBR 基础参数（Base Color/Roughness/Normal/Displacement）及 5 种教学材质参数。
2. 掌握高程/坡度/朝向/高度坡度联合/combined 五种混合模式。
3. 理解三平面投影权重/UV 及接缝控制原理。
4. 理解岩层/节理/裂隙教学表达与 Blender/Three.js 材质一致性边界。

## 学习路径

1. 读知识文档 §1–§3 与材质参数表。
2. 运行 `node tests/test_terr06.mjs`，查看 `validation/terr06_tests.json`。
3. 打开 Three.js 场景 → 课程 TERR-06，切换 combined/height_slope/triplanar。
4. 在 Blender 中打开 `assets/TERRAIN02_stage27_library.blend`，查看 `TERR06_Surface_Materials` collection 与 5 个 `TERR06_PBR_*` 材质节点。

## 关键数字

- 5 种材质：rock/soil/grass/sand/gravel。
- combined：grass 1927 / rock 82 主导单元；最大邻接权重差 0.812（≤0.9）。
- 接缝一致性 `max_delta=0`；三平面权重和=1；岩层 4 层、节理 2 组、平均裂隙密度 0.295。

## 达成检查

- [ ] 能解释 `slope` 模式在陡崖处权重阶跃为何不等于公式错误。
- [ ] 能说明三平面投影相比 UV 贴图的优点与仍存在的限制。
- [ ] 能列出 Blender 节点与 Three.js 顶点色演示的差异。

## 边界提醒

材质参数与权重为教学公式与教学近似，不代表真实材质扫描、岩土力学、风化或地表覆盖调查；真实性等级 GEOMETRY_VALIDATED。