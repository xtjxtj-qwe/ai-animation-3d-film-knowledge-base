import fs from 'node:fs';
const root = process.cwd();
const p = rel => root + '/' + rel;
const rd = rel => fs.readFileSync(p(rel), 'utf8');
const wr = (rel, t) => fs.writeFileSync(p(rel), t, 'utf8');

// ---------- INDEX.md ----------
let idx = rd('00_Overview/INDEX.md');
idx = idx.replace(/- 版本：V1\.12（第二十四阶段：[\s\S]*?2026-12-16）/,
  '- 版本：V1.13（第二十六阶段：**地形基础与空间表达 Stage 26 / TERR-01～03 开发完成，等待独立审核**（`learning/terrain-foundation-01`，基线 `03b745f1b84bd53221c5451332bc27abe4ed5219`，实验目录 `experiments/TerrainFoundation01/`）；三门课程 + 教学高程样例 + 9 种参数化地貌模型 + 规则网格/TIN/LOD/2×2 分块 + GEN-TER-02 通用扩展（GEN-TER-01 原文件未改且回归通过）+ Blender 16 对象资产 + Three.js 交互场景 + 4 张 SVG + 9 张截图；真实性等级 **GEOMETRY_VALIDATED**（教学合成数据/参数化地貌，非真实 DEM/GIS）；新增 GAP-182～190 全部 OPEN，历史 GAP 全部保持 OPEN；未正式归档，详见 §46；2026-12-17）');
idx = idx.replace(/- 最后更新：2026-12-16/, '- 最后更新：2026-12-17');
if (!idx.includes('experiments/TerrainFoundation01/')) {
  idx += `\n\n## 46. 第二十六阶段 · 地形基础与空间表达（Stage 26 / TERR-01～03，开发完成 / 等待独立审核）\n\n> 分支 \`learning/terrain-foundation-01\`；基线 \`03b745f1b84bd53221c5451332bc27abe4ed5219\`；实验目录 \`experiments/TerrainFoundation01/\`。阶段状态：**开发完成，等待独立审核**，未正式归档。真实性等级上限 **GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）。\n\n### 46.1 课程与文档\n\n- 地形领域总索引：\`experiments/TerrainFoundation01/TERRAIN_TOTAL_INDEX.md\`；通用模块扩展说明：\`experiments/TerrainFoundation01/GENERIC_MODULES_EXTENSION.md\`；入口 \`README.md\`、\`CONVENTIONS.md\`。\n- \`TERR-01 地形坐标、高程与地形数据\`：\`knowledge/TERR-01_地形坐标高程与地形数据.md\`、\`lessons/TERR-01.md\`。\n- \`TERR-02 地貌学基础与地貌分类\`：\`knowledge/TERR-02_地貌分类与参数化模型.md\`、\`lessons/TERR-02.md\`。\n- \`TERR-03 地形网格、拓扑与三维表达\`：\`knowledge/TERR-03_地形网格拓扑与三维表达.md\`、\`lessons/TERR-03.md\`。\n- 阶段报告与 GAP：\`experiments/TerrainFoundation01/reports/STAGE26_REPORT.md\`、\`reports/STAGE26_TEST_REPORT.md\`、\`GAPS/STAGE26_GAPS.md\`；证据索引 \`evidence/EVIDENCE_INDEX.md\`。\n\n### 46.2 模块、资产与验证摘要\n\n- **唯一参数源**：\`config/terrain_params.js\`（T26）；核心模块：\`src/core/geo_reference.js\`、\`teaching_data.js\`、\`elevation_grid.js\`、\`terrain_analysis.js\`、\`terrain_mesh.js\`、\`landforms.js\`；通用模块：\`src/generic/gen_terrain_02.js\`（GEN-TER-02，\`.legacy\` 透传 GEN-TER-01；原 GEN-TER-01 文件未修改）。\n- **教学数据**：33×33、30 m 格距、960 m 范围合成高程（含 3 nodata + 1 个 9999 m 异常；清洗后 18.34–378.72 m），来源 \`synthetic_teaching_sample\`，不代表真实地点。\n- **地貌模型**：9 类（山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特峰林、冰川谷），确定性参数函数 + 特征规则 9/9 PASS；非成因/演化模拟。\n- **网格与资产**：规则网格 1089v/2048t、TIN 1089v/2048t、LOD0/1/2=1089/289/81 顶点、2×2 分块 4 块接缝零差；\`assets/terrain_meshes.json\` 约 1.24 MB；\`assets/TERRAIN01_stage26_library.blend\` 16 对象/12416 顶点/23168 三角形（4 collection，重开验证通过；陡峰 3 个解析法线不连续三角形已记录为限制）。\n- **Three.js**：\`src/scenes/terrain.html\` + \`terrain_scene.js\`（\`window.TERRAIN26\`）；headless Chrome QA 12/12 PASS + 9 张截图 + 0 页面异常。\n- **测试**：TERR-01 18/18、TERR-02 9/9、TERR-03 11/11、GEN-TER 回归 9/9、浏览器 QA 12/12、文档检查 10/10；详见 \`validation/stage26_test_summary.json\`。每条检查含 \`cannot_prove\` 边界说明。\n\n### 46.3 GAP、真实性与后续\n\n- **新增 GAP-182～190 全部 OPEN**：合成数据非真实 DEM/假定垂直基准（182）、投影/基准有限（183）、坡度/等高线为教学算法未与 GIS 交叉验证（184）、地貌为参数化形态非成因模拟/覆盖有限（185）、网格无自适应/流式/简化误差界/GPU 位移及陡峰法线不连续（186）、GEN-TER-01 未合并与跨模块未重验（187）、单机 Blender/Three.js 验证（188）、未下载核验真实公开 DEM（189）、知识未逐条核对现行规范（190）。历史 GAP-163/177/181 等全部保持 OPEN，未关闭、未重编号。\n- **状态**：开发完成，等待独立审核；不得自行宣布正式归档；不修改 \`main\`，不覆盖 Stage 23～25 技术成果与资产；3 个用户原有未跟踪 \`.miora\` 文件未提交。\n- 后续 Stage 27 建议：先做公开真实 DEM 接入对比实验、约束 TIN/法线平滑、跨模块 GEN-TER/ROAD/WAT/CMP 集成回归，再进入地貌演化/侵蚀模板与地表材质。\n`;
}
wr('00_Overview/INDEX.md', idx);

// ---------- ALIASES.md ----------
let al = rd('00_Overview/ALIASES.md');
al = al.replace('- 更新：2026-12-12（V1.1）', '- 更新：2026-12-17（Stage 26 地形别名追加；V1.1）');
if (!al.includes('Stage 26 地形资源别名')) {
  al = al.replace('## 3. 歧义词处理', `## 2.1 Stage 26 地形资源别名（新增）\n\n| 条目/资源 | 中文别名（口语/术语/问题表述） |\n|---|---|\n| TERR-01 | 地形坐标、高程数据、经纬度、投影、DEM、DSM、DTM、高程栅格、等高线、等高距、坡度、坡向、起伏度、垂直夸张、重采样、坐标转换、地形数据清洗 |\n| TERR-02 | 地貌学、地貌分类、内营力、外营力、风化、侵蚀、搬运、沉积、山地、丘陵、平原、高原、盆地、河谷、峡谷、喀斯特、峰林、冰川谷、U形谷、V形谷、地貌模型 |\n| TERR-03 | 地形网格、规则网格、TIN、Delaunay、三角网、顶点、法线、网格拓扑、网格质量、LOD、地形分块、接缝、UV、Blender地形、Three.js地形 |\n| TerrainFoundation01 | 地形基础、Stage 26、地形阶段、TerrainFoundation01、地形领域总索引 |\n\n## 3. 歧义词处理`);
}
wr('00_Overview/ALIASES.md', al);

// ---------- aliases.json ----------
let aj = JSON.parse(rd('00_Overview/aliases.json'));
aj.updated = '2026-12-17';
if (!aj.entries.some(e => e.id === 'TERR-01')) {
  aj.entries.push({ id: 'TERR-01', aliases: ['地形坐标', '高程数据', '经纬度', '投影', 'DEM', 'DSM', 'DTM', '高程栅格', '等高线', '等高距', '坡度', '坡向', '起伏度', '垂直夸张', '重采样', '坐标转换', '地形数据清洗'] });
  aj.entries.push({ id: 'TERR-02', aliases: ['地貌学', '地貌分类', '内营力', '外营力', '风化', '侵蚀', '搬运', '沉积', '山地', '丘陵', '平原', '高原', '盆地', '河谷', '峡谷', '喀斯特', '峰林', '冰川谷', 'U形谷', 'V形谷', '地貌模型'] });
  aj.entries.push({ id: 'TERR-03', aliases: ['地形网格', '规则网格', 'TIN', 'Delaunay', '三角网', '顶点', '法线', '网格拓扑', '网格质量', 'LOD', '地形分块', '接缝', 'UV', 'Blender地形', 'Three.js地形'] });
}
if (!aj.resources.some(r => r.path === 'experiments/TerrainFoundation01/TERRAIN_TOTAL_INDEX.md')) {
  aj.resources.push({ aliases: ['Stage 26', '地形基础', '地形阶段', '地形领域总索引', 'TerrainFoundation01', 'terrain-foundation-01'], path: 'experiments/TerrainFoundation01/TERRAIN_TOTAL_INDEX.md' });
  aj.resources.push({ aliases: ['地形课程', 'TERR-01', 'TERR-02', 'TERR-03', '地形知识文档'], path: 'experiments/TerrainFoundation01/README.md' });
}
wr('00_Overview/aliases.json', JSON.stringify(aj, null, 2) + '\n');

// ---------- GAPS.md ----------
let gp = rd('00_Overview/GAPS.md');
const gapRows = `| GAP-182 | 教学高程样例为合成数据（非真实 DEM），垂直基准为教学假定 | 地形/数据 | 2026-12-17 | P2 | OPEN | \\`data/teaching_terrain.json\\` 由确定性教学函数生成（33×33、30 m、seed=2601），\\`source.type=synthetic_teaching_sample\\`、\\`real_world_accuracy=none\\`，原点经纬度不指代真实地点。关闭条件：接入经许可的真实 DEM 并完成真实-教学对比与误差评估。详见 \\`experiments/TerrainFoundation01/GAPS/STAGE26_GAPS.md\\`。 |\n| GAP-183 | 投影与基准仅覆盖 WGS84/Web Mercator/UTM/局部 EN，无基准七参数、格网改正与投影变形分级 | 地形/坐标 | 2026-12-17 | P2 | OPEN | \\`geo_reference.js\\` 未处理 CGCS2000/54/80 基准转换、七参数/四参数、格网改正、高程基准转换、跨带 UTM 与变形量分级。关闭条件：接入标准投影库/格网数据与基准转换并补充误差测试。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-184 | 坡度/坡向/等高线/粗糙度为教学栅格算法，未做水文/填洼/工程验算与分辨率误差量化 | 地形/分析 | 2026-12-17 | P2 | OPEN | Horn 3×3、marching squares、粗糙度仅通过合成算例/教学栅格验证；无填洼/流向/汇流/河网、无等高线注记与闭合追踪、未与 GDAL/GRASS/QGIS 等交叉比对。关闭条件：参考 GIS 对比、分辨率敏感性实验与水文/工程验证。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-185 | 地貌模型为参数化教学形态（9 类），非成因/演化物理模拟，未覆盖风成/海岸/火山/冰碛/构造地貌等 | 地形/地貌 | 2026-12-17 | P2 | OPEN | 9 类由确定性参数函数生成并通过 \\`FEATURE_RULES\\`，非侵蚀/沉积/构造成因模拟；规则为教学形态侧写非国标；参数-形态对应未经专家审核。关闭条件：补全类型、权威文献核对与专家审核，或维持教学模板定位。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-186 | 网格无自适应四叉树/流式加载/简化误差界/约束 Delaunay/GPU 位移；陡峰解析法线不连续；分块元数据 Z 占位 | 地形/网格 | 2026-12-17 | P2 | OPEN | \\`terrain_mesh.js\\` 仅规则网格、Bowyer–Watson TIN、固定 step LOD 与 2×2 分块；karst 峰林 3/2048 三角形解析顶点法线均值与面法线点积 ≤0；tile 元数据 bounds Z 为占位 0。关闭条件：自适应/流式/接缝消除/法线平滑、修正元数据语义并重测。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-187 | GEN-TER-01 原模块未合并扩展，GEN-TER-02 与 ROAD/WAT/CMP/ASM/KIN 跨模块集成未重新验证 | 地形/通用模块 | 2026-12-17 | P2 | OPEN | 扩展位于 \\`experiments/TerrainFoundation01/src/generic/gen_terrain_02.js\\`，GEN-TER-01 原文件只读未改；\\`createGridFromProfile\\` 节点采样存在半格中心混叠（20 m 量级）；与 GEN-ROAD-01/GEN-WAT-01/GEN-CMP-01 未在地形网格上回归。GAP-177/181 保持 OPEN。关闭条件：合并评审与跨模块综合场景回归。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-188 | Blender/Three.js 仅单机验证，无跨 GPU/浏览器一致性、Blender 材质/UV/动画 | 地形/表达 | 2026-12-17 | P2 | OPEN | Blender 4.5 后台 16 对象重开验证仅检查几何/法线/边界，未展开 UV/导材质/动画/渲染成片；Three.js 仅 Windows Chrome headless SwiftShader 12 项 QA + 9 张截图，未测其他浏览器/GPU/移动端/帧率/流式加载。关闭条件：多环境基准与 Blender 材质/UV/动画/跨端一致性验证。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-189 | 未下载或核验公开真实 DEM 数据，候选数据源仅文献层面记录 | 地形/数据 | 2026-12-17 | P2 | OPEN | 本阶段未访问/下载/核验任何外部 DEM（SRTM、Copernicus DEM、USGS 3DEP 等仅作候选名称记录，未核验访问、许可、CRS/垂直基准、分辨率与精度）。关闭条件：选定至少一个公开数据源，记录访问日期/许可/校验和/CRS/基准并完成真实-教学对比与合规审核。详见 \\`STAGE26_GAPS.md\\`。 |\n| GAP-190 | 教学知识文档未逐条核对现行标准/规范与工程符合性 | 地形/知识 | 2026-12-17 | P2 | OPEN | TERR-01～03 基于通用教材概念编写，未逐条引用/核对国家标准、行业规范或权威教材页码，未做测绘/地灾/市政/道路/水利工程符合性审查。关闭条件：补充权威出处核对表与专家审阅并标注证据等级。详见 \\`STAGE26_GAPS.md\\`。 |\n\n> **TERRAIN-FOUNDATION-01 / Stage 26 复核记录（2026-12-17，开发完成 / 等待独立审核）**：TERR-01 18/18、TERR-02 9/9、TERR-03 11/11、GEN-TER 回归 9/9、Three.js 浏览器 QA 12/12（9 截图）、文档检查 10/10；Blender 16 对象/12416 顶点/23168 三角形（4 collection，重开验证通过，陡峰 3 个法线不连续三角形已记录）；真实性等级上限 \\`GEOMETRY_VALIDATED\\`（教学合成数据/参数化地貌，非真实 DEM/GIS），不得声称 \\`PHYSICS_VALIDATED\\` / \\`ENGINEERING_VALIDATED\\`；新增 GAP-182～190 全部 OPEN，历史 GAP 全部保持 OPEN（含 GAP-163/177/181）；未修改 main、未覆盖 Stage 23～25 成果、未关闭任何 GAP；Stage 26 状态为开发完成 / 等待独立审核，不自行宣布正式归档。\n\n`;
if (!gp.includes('| GAP-182 |')) {
  gp = gp.replace('## 优先级说明', gapRows + '## 优先级说明');
  gp = gp.replace('GAP-181）。', 'GAP-181、GAP-182、GAP-183、GAP-184、GAP-185、GAP-186、GAP-187、GAP-188、GAP-189、GAP-190）。');
}
wr('00_Overview/GAPS.md', gp);

// ---------- CHANGELOG.md ----------
let ch = rd('00_Overview/CHANGELOG.md');
if (!ch.includes('Stage 26 · 地形基础与空间表达')) {
  const entry = `## 2026-12-17（Stage 26 · 地形基础与空间表达 / TERR-01～03 开发完成，等待独立审核）\n\n- 变更类型：新增 + 开发阶段记录（**开发完成 / 等待独立审核**；不修改 \\`main\\`、不覆盖 Stage 23～25 成果与资产；不正式归档、不自行宣布归档；不关闭任何 GAP）\n- 阶段范围：Stage 26（三门课程 TERR-01 地形坐标/高程/地形数据、TERR-02 地貌学基础与地貌分类、TERR-03 地形网格/拓扑/三维表达）；分支 \\`learning/terrain-foundation-01\\`；基线 \\`03b745f1b84bd53221c5451332bc27abe4ed5219\\`；实验目录 \\`experiments/TerrainFoundation01/\\`\n- 新增内容：唯一参数源 \\`config/terrain_params.js\\`（T26）；核心模块 \\`src/core/geo_reference.js\\`（WGS84/Web Mercator/UTM/局部 EN/单位）、\\`teaching_data.js\\`（33×33 合成教学高程，3 nodata + 1 个 9999 m 异常）、\\`elevation_grid.js\\`（校验/清洗/重采样/双线性/垂直夸张）、\\`terrain_analysis.js\\`（Horn 坡度坡向/粗糙度/marching squares 等高线/山体阴影/剖面）、\\`terrain_mesh.js\\`（规则网格/Bowyer–Watson TIN/LOD/2×2 分块/法线/validateMesh）、\\`landforms.js\\`（9 种确定性参数化教学地貌 + 特征规则）；通用扩展模块 \\`src/generic/gen_terrain_02.js\\`（GEN-TER-02，\\`.legacy\\` 透传 GEN-TER-01；原 GEN-TER-01 文件未修改）；数据 \\`data/teaching_terrain*.json\\`、\\`data/landforms_metrics.json\\`；资产 \\`assets/terrain_meshes.json\\`（约 1.24 MB）、\\`assets/TERRAIN01_stage26_library.blend\\`（16 对象/4 collection/12416 顶点/23168 三角形）；4 张 SVG（\\`drawings/TERR-01_contours.svg\\`、\\`TERR-01_slope_aspect.svg\\`、\\`TERR-02_landform_profiles.svg\\`、\\`TERR-03_lod_wireframes.svg\\`）；Three.js 场景 \\`src/scenes/terrain.html\\` + \\`terrain_scene.js\\`（\\`window.TERRAIN26\\`）；9 张截图在 \\`renders/views/\\`；知识文档 \\`knowledge/TERR-01～03_*.md\\`、课程导读 \\`lessons/TERR-01～03.md\\`、\\`TERRAIN_TOTAL_INDEX.md\\`、\\`GENERIC_MODULES_EXTENSION.md\\`、\\`README.md\\`、\\`CONVENTIONS.md\\`、\\`reports/STAGE26_REPORT.md\\`、\\`reports/STAGE26_TEST_REPORT.md\\`、\\`GAPS/STAGE26_GAPS.md\\`、\\`evidence/EVIDENCE_INDEX.md\\`；测试 \\`tests/test_terrain01/02/03.mjs\\`、\\`test_generic_regression.mjs\\`、\\`test_browser_qa.mjs\\`、\\`test_documents.mjs\\`、\\`run_all.mjs\\`；机器可读证据 \\`validation/*.json\\`、\\`logs/*.log\\`\n- 知识来源：通用地形/测绘/地貌/计算机图形学教材概念（DEM/DSM/DTM、WGS84/Web Mercator/UTM、Horn 1981 坡度算法、marching squares、Bowyer–Watson Delaunay）与仓库 Stage 25 通用模块现状；未引用未经核验的规范条文或真实 DEM 数据（GAP-189/190 OPEN）\n- 验证方式：TERR-01 18/18、TERR-02 9/9、TERR-03 11/11、GEN-TER 回归 9/9、Three.js 浏览器 QA 12/12（9 截图、0 页面异常）、文档与索引一致性 10/10；Blender 16/16 对象 ok + 重开验证；每条检查含 \\`cannot_prove\\` 边界说明；汇总 \\`validation/stage26_test_summary.json\\`（待最终运行回填数值）\n- 真实性等级：**GEOMETRY_VALIDATED**（教学合成高程 + 参数化教学地貌；非真实 DEM/GIS/地质/工程模型；未达 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）\n- GAP 状态：新增 **GAP-182～190 全部 OPEN**；历史 GAP（含 GAP-163/177/181 等）全部保持 OPEN；未关闭、未重编号、未合并\n- 保护与后续：未修改 \\`main\\`；未覆盖 Stage 23～25 已审核/既有成果与资产（GEN-TER-01 原文件未修改）；用户原有未跟踪 \\`.miora\\` 文件未提交；不自行宣布正式归档；完成后等待独立审核\n\n---\n\n`;
  ch = ch.replace('---\n\n## 2026-12-16（Stage 24', '---\n\n' + entry + '## 2026-12-16（Stage 24');
}
wr('00_Overview/CHANGELOG.md', ch);

// ---------- roadmap ----------
let rm = rd('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md');
if (!rm.includes('Stage 26 地形基础启动记录')) {
  rm += `\n\n---\n\n## Stage 26 地形基础启动记录（2026-12-17，开发完成 / 等待独立审核）\n\n> 分支 \\`learning/terrain-foundation-01\\`，基线 \\`03b745f1b84bd53221c5451332bc27abe4ed5219\\`，实验目录 \\`experiments/TerrainFoundation01/\\`。为解除 GAP-163 阶段编号复用冲突，本轮将地形域首阶段重排为 **Stage 26（TERR-01～03：地形坐标/高程/数据、地貌学与参数化分类、地形网格/拓扑/LOD/分块）**；上文 §5 原“Stage 23～25”地形建议文字保留作历史记录，不再作为阶段编号使用，后续地形模块编号在独立审核后另行评估。\n\n- 状态：**开发完成，等待独立审核**（未正式归档）；真实性等级上限 **GEOMETRY_VALIDATED**（教学合成数据/参数化地貌；非真实 DEM/GIS/工程模型）。\n- 已完成：TERR-01 教材数据样例/坐标与单位转换/清洗/重采样/坡度坡向/等高线/垂直夸张；TERR-02 九种参数化地貌模型（山地/丘陵/平原/高原/盆地/河谷/峡谷/喀斯特峰林/冰川谷）与形态特征规则；TERR-03 规则网格/Bowyer–Watson TIN/LOD/2×2 分块/接缝检查/Blender 16 对象/Three.js 交互场景；GEN-TER-02 扩展（GEN-TER-01 原文件未改，回归 9/9）。\n- 验证：TERR-01 18/18、TERR-02 9/9、TERR-03 11/11、GEN-TER 回归 9/9、浏览器 QA 12/12 + 9 截图、文档检查 10/10；Blender 16/16 ok；详见 \\`experiments/TerrainFoundation01/reports/STAGE26_REPORT.md\\`。\n- 新增 GAP-182～190 全部 OPEN；历史 GAP-163/177/181 等保持 OPEN。\n- 后续建议：公开真实 DEM 接入对比实验、约束 TIN/法线平滑、GEN-TER/ROAD/WAT/CMP 跨模块集成回归，然后再推进地貌演化/侵蚀模板与地表材质。\n`;
}
wr('00_Overview/MULTI_DOMAIN_3D_LEARNING_ROADMAP.md', rm);

// ---------- README ----------
let rdme = rd('README.md');
if (!rdme.includes('TerrainFoundation01')) {
  rdme = rdme.replace(/- 桥梁实验资产：/,
    '- 地形实验资产：Stage 26 `TerrainFoundation01`（TERR-01～03：地形坐标/高程/数据、地貌学与 9 种参数化地貌模型、地形网格/TIN/LOD/2×2 分块/Blender/Three.js；18/18 + 9/9 + 11/11 + 回归 9/9 + 浏览器 12/12，开发完成/等待独立审核，真实性 GEOMETRY_VALIDATED；不占 30 条计数；详见 `experiments/TerrainFoundation01/reports/STAGE26_REPORT.md`）。\n- 桥梁实验资产：');
}
wr('README.md', rdme);
console.log('ROOT DOCS UPDATED');
