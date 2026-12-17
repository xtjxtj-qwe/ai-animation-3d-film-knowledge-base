# TERR-04 课程导读 · 峡谷、悬崖与陡坡

## 学习目标

1. 说出 V 形、U 形、箱形峡谷的形态差异与判别特征。
2. 理解峡谷横断面/纵断面参数如何映射成高度场。
3. 解释悬崖顶部/崖壁/崖脚/崩积坡分区及陡坡网格的拉伸/法线问题。
4. 能调用 `canyon_cliff.js` 生成 6 个案例并在 Three.js/Blender 中检查。

## 学习路径

1. 读知识文档 §1–§3（概念、分类、几何原理）。
2. 运行 `node tests/test_terr04.mjs`，查看 `validation/terr04_tests.json`。
3. 打开 `src/scenes/terrain27.html` → 课程 TERR-04，切换 6 个案例与显示方式。
4. 阅读 `reports/STAGE27_REPORT.md` 与 `reports/TASK_B_MESH_ADVANCED_REPORT.md` 中陡坡细分/崖面网格部分。

## 关键数字

- V/U/箱形：49×49、10 m 格距，2401 顶点/4608 三角形；max slope 58.967°/63.345°/81.415°；`flat_floor_fraction` 0.10/0.364/0.714。
- 悬崖/陡坡/崩积坡：49×41、8 m 格距，2009 顶点/3840 三角形。
- 近垂直崖壁在高度场上仅约 81° 弦线坡，需独立崖面网格或局部细分。

## 达成检查

- [ ] 能区分 V/U/箱形峡谷规则与参数。
- [ ] 能说明高度场不能表达悬挑/凹腔。
- [ ] 能指出 TERR-04 测试中的负例与限制说明。

## 边界提醒

所有案例为教学合成参数化形态，不是真实地质演化、边坡稳定或工程地质模型；真实性等级 GEOMETRY_VALIDATED。

## DEM 坐标与非等距网格说明（DEM-XY-01）

- 真实 DEM 采样（TASK-A，17×17 Mount Rainier 小窗口）从 EPSG:4326 经纬度转换到局部米制时，X/Y 实际间距不相等：`dx=190.332348 m`（经度向，`0.0025°×111320×cos(46.85°)`），`dy=276.35 m`（纬度向，`0.0025°×110540`）；网格坐标 `x(i)=i*dx, y(j)=j*dy, z=原始高程`，物理范围 `3045.3176 × 4421.6 m`（Y/X≈1.451934）。
- 不得把两个方向平均为单一 `cell_size_m=233.3 m`：旧做法会把平面错误表示为 3732.8×3732.8 m（末列/末行误差约 ±688.141216 m）；现使用 `buildNonUniformDemMesh`，网格 `cell_size_m=null`、`non_uniform_grid=true`，法线 `dz/dx` 与 `dz/dy` 分别除以 dx/dy。
- 该换算为**局部等距圆柱近似**，仅适用于当前教学小窗口 lat 46.83～46.87 / lon −121.78～−121.74；不是 UTM/标准投影、GIS/测绘/工程坐标，无基准转换（GAP-183）。真实 DEM 只验证采样/坐标/网格/可视化管线，不代表测绘或工程精度（GAP-189 保持 OPEN）。
- 对应证据：`validation/dem_nonuniform_geometry_report.json`、`validation/pre_fix_dem_geometry_snapshot.json`、`reports/DEM_X_Y_SPACING_INVESTIGATION.md`；测试 `node tests/test_dem.mjs`（DEM-10～19）。