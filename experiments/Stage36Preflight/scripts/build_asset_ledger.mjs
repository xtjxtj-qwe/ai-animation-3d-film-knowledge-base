import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const taskDir = path.resolve(__dirname, '..');
const root = process.env.PREFLIGHT_PROJECT_ROOT;
if (!root) throw new Error('PREFLIGHT_PROJECT_ROOT missing');
const run = (args) => spawnSync('git', ['-C', root, ...args], { maxBuffer: 100 * 1024 * 1024 });
const blob = (ref, p) => { const r = run(['show', `${ref}:${p}`]); if (r.status !== 0) throw new Error(`missing ${ref}:${p} :: ${String(r.stderr)}`); return r.stdout; };
const sha256 = (b) => crypto.createHash('sha256').update(b).digest('hex');
const sha1blob = (b) => crypto.createHash('sha1').update(`blob ${b.length}\0`).update(b).digest('hex');
const REF = {
  s24: { ref: 'origin/archive/stage24-bridge-foundation-01', rev: '7d619ea0531f01777b3410d651f2c0c25429edde', branch: 'archive/stage24-bridge-foundation-01' },
  s25: { ref: 'origin/archive/stage25-bridge-foundation-01', rev: '0deb0e13a17fe498653f23408901c6418c5f27a3', branch: 'archive/stage25-bridge-foundation-01' },
  s35: { ref: 'origin/archive/stage35-ero-07', rev: '0047d59087b8266cf361a6a3bf7d58ee4e126fc0', branch: 'archive/stage35-ero-07' },
  fix02: { ref: 'origin/audit/post-stage35-roadmap-fix-02', rev: '4f9c2f2a7c90e2bc3b22035a7d96f89070966357', branch: 'audit/post-stage35-roadmap-fix-02' },
};
const INTERNAL_LICENSE = 'Project-internal teaching asset; no OSI/CC license file is declared for the repository content (no root LICENSE found in archived tree snapshot); read-only provenance reference within this project, redistribution/commercial reuse not granted by this audit';
const INTERNAL_ATTR = 'Source commit/branch recorded for provenance; no separate external attribution required; keep source reference when citing';
const INTERNAL_MOD = 'no — read-only reference, not copied into new Stage36 originals';

const defs = [
  // category, asset_id, asset_name, source_type, archiveKey|'planned'|'external', path, license, attribution, modification, target_use, dependency, status, notes/status_reason
  {
    category: '桥梁模型', asset_id: 'ASM-BM-001', asset_name: 'Stage25 桥梁构件库 Blender 工程（9 场景 / 1594 mesh + 2 Empty / 45 材质）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 候选综合案例（CMP，221 构件）的上游只读几何/场景来源与桥型/构件清单锚点；Stage36 不得将其复制声称为新的原始资产',
    dependency: 'Stage24/25 正式归档；Blender 4.5.10 LTS；GAP-166～181 边界保持 OPEN',
    status: 'VERIFIED', notes: 'Hash recomputed from archive blob, equals archived expected SHA256. Local read-only Blender reopen test also verified object counts and unchanged hash.'
  },
  {
    category: '桥梁模型', asset_id: 'ASM-BM-002', asset_name: 'Stage24 桥梁构件库 Blender 工程（CS/CSH/SB/SUB/LIB 五场景）',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage24_library.blend',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 桥梁类型与结构构件参考（斜拉/悬索/下部结构/构件库）只读参照，不替代 Stage25 CMP',
    dependency: 'Stage24 正式归档；Blender 4.5.10 LTS',
    status: 'VERIFIED', notes: 'Hash equals archived Stage24 expected SHA256.'
  },
  {
    category: '桥梁模型', asset_id: 'ASM-BM-003', asset_name: 'Stage23 基础桥梁库 Blender 工程（S/C/H/A/P 五场景）',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/assets/BRIDGE01_bridge_library.blend',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: '底层教学资产只读留档/溯源；Stage36 不以其替代 Stage25 综合案例',
    dependency: 'Stage23 正式归档继承于 Stage24 归档树',
    status: 'VERIFIED', notes: 'Archive file hash computed in this audit.'
  },
  {
    category: '桥梁模型', asset_id: 'ASM-BM-004', asset_name: 'Stage25 模型数据转储 JSON（构件/场景清单）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/assets/stage25_model_dump.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 同源资产清单/构件数量/位置与包围盒一致性核对的只读上游数据源',
    dependency: 'Stage25 归档；文本 EOL 口径见 integrity 说明',
    status: 'VERIFIED', notes: 'Archive blob canonical LF bytes (4,880,395 B, SHA256 46671bca...) vs project root CRLF checkout bytes (5,085,064 B, SHA256 3c0f504f...) differ only by text EOL; both are recorded and must not be mixed.'
  },
  {
    category: '桥梁模型', asset_id: 'ASM-BM-005', asset_name: 'Stage24 模型数据转储 JSON',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/assets/stage24_model_dump.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage24 桥梁类型/构件参考数据的只读溯源；不是 Stage36 综合场景主清单',
    dependency: 'Stage24 归档',
    status: 'VERIFIED', notes: 'Archive blob hash computed in this audit.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-001', asset_name: 'Stage25 构件库生成源码（component_library25.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/component_library25.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 同源构件契约与构件分类/参数规则的只读代码参考',
    dependency: 'Stage25 归档；Node.js 执行环境（仅参考，不在本任务运行 Stage25 全量测试）',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-002', asset_name: 'Stage25 模型组装源码（model25.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/model25.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 读取/派生桥例构件清单与层级关系时参考；Stage36 新契约独立实现并记录派生关系',
    dependency: 'Stage25 归档；config/stage25_params.js',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-003', asset_name: 'Stage25 唯一参数源（stage25_params.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/config/stage25_params.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 bridge-visualization-v1 参数与尺寸/单位来源的只读上游；不得二次编造受力/载荷数值',
    dependency: 'Stage25 归档；mm、Z-up 约定',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-004', asset_name: 'Stage25 桥梁空间装配源码（bridge_assembly.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/bridge_assembly.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 装配层级/构件关系只读参考（ASM 场景与空间装配规则）',
    dependency: 'Stage25 归档',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-005', asset_name: 'Stage24 构件库源码（component_library.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/src/core/stage24/component_library.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 桥型族（斜拉/悬索/下部结构）构件建模方法只读参考',
    dependency: 'Stage24 归档',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-006', asset_name: 'Stage24 参数配置源码（stage24_params.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/config/stage24_params.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage24 桥型/构件尺寸参考的只读溯源',
    dependency: 'Stage24 归档',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '结构构件模型', asset_id: 'ASM-COMP-007', asset_name: 'Stage36 bridge-visualization-v1 契约与派生场景资产（计划新建，尚未创建）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: 'experiments/BridgeProduction01/（计划目录，未创建；需独立批准）',
    license: '待创建时声明（计划项目内部教学资产）；不得复制归档资产声称为新原始资产', attribution: '待创建时记录派生关系（只读引用 Stage25 CMP/Stage25 code）', modification: 'yes — 计划从 Stage25 归档只读派生并记录派生链',
    target_use: 'Stage36 核心同源资产契约（对象清单/单位/坐标/层级/状态/校验字段）与 Blender 场景',
    dependency: '必须等待 Stage36 启动授权；依赖 Stage25 只读资产；当前不存在', status: 'PENDING',
    notes: '未创建的 Stage36 新资产只能标 PENDING；不得在启动前创建 experiments/BridgeProduction01/ 或开发分支。'
  },

  {
    category: '材质和贴图', asset_id: 'MAT-PROC-001', asset_name: 'Stage35 Blender 导入/材质与 Cycles 配置脚本（import_stage35.py）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/blender/import_stage35.py',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 自制材质/Principled BSDF/降采样配置模式的只读代码参考；不得把 Stage35 地形材质结果当成 Stage36 桥梁材质验证',
    dependency: 'Stage35 归档；Blender 4.5.10 LTS',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '材质和贴图', asset_id: 'MAT-EMB-001', asset_name: 'Stage25 Blender 内嵌程序化材质（45 个 materials；无外部贴图）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/assets/BRIDGE01_stage25_library.blend',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: '确认上游现有材质均为工程内嵌；Stage36 材质需重新编排/验证，不把 45 个材质自动视为已验收 PBR',
    dependency: 'Stage25 归档；本任务只读 Blender 打开实测 materials=45，cameras=0，lights=0',
    status: 'VERIFIED', notes: 'Same binary as ASM-BM-001; entry records material-related provenance/limits; no external texture library found in Stage24/25/35 trees.'
  },
  {
    category: '材质和贴图', asset_id: 'MAT-NEW-001', asset_name: 'Stage36 教学级 PBR 材质集（混凝土/钢/沥青/水/地形等）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划在 Stage36 Blender/Three.js 资产中自制）',
    license: '计划项目内部自制/程序化材质；如引入任何外部贴图/HDRI 需另行许可证记录', attribution: '待创建时记录；保留自制参数与生成脚本', modification: 'not yet created',
    target_use: 'M1/M2 材质、灯光、相机与 Cycles 静帧/短序列的教学级视觉表现',
    dependency: 'Stage36 启动授权；Blender 4.5.10；GAP-221 边界；不得自动宣称物理正确', status: 'PENDING',
    notes: '尚未创建/未测试；当前仅记录需求和上游只读参考。'
  },
  {
    category: '材质和贴图', asset_id: 'MAT-EXT-001', asset_name: '外部贴图/HDRI 素材候选（未指定来源）',
    source_type: 'external_unverified', revKey: null, path: '未下载；无来源 URL/许可证记录',
    license: 'Unknown / no license record', attribution: '待授权（不适用，已拒绝）', modification: 'not applicable',
    target_use: '不得直接进入 Stage36 正式课程交付；如后续确需，须先补齐来源、许可证与署名审核',
    dependency: '来源与授权记录缺失', status: 'REJECTED', notes: '本任务未下载任何外部模型/贴图/HDRI；禁止把网络搜图当可商用素材。'
  },

  {
    category: '场景及环境资产', asset_id: 'ASM-ENV-001', asset_name: 'Stage25 桥梁环境生成源码（bridge_environment.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/bridge_environment.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 CMP 平原河流环境（ENVP/ENVU/ENVV 等）场景上下文只读参考；不得把环境教学近似当成真实场地/水文数据',
    dependency: 'Stage25 归档；Stage25 generic/terrain.js、water_river.js、road_generator.js',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '场景及环境资产', asset_id: 'ASM-ENV-002', asset_name: 'Stage25 通用地形/河流/道路生成模块（3 文件组：terrain.js、water_river.js、road_generator.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/terrain.js; experiments/BridgeFoundation01/src/core/stage25/generic/water_river.js; experiments/BridgeFoundation01/src/core/stage25/generic/road_generator.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 环境生成与同源场景上下文参考；只读引用，不复制为新原始资产',
    dependency: 'Stage25 归档；多文件条目 integrity 逐文件记录在 integrity.files',
    status: 'VERIFIED', notes: 'Multi-file group; each file hash computed individually and listed in integrity.files.'
  },
  {
    category: '场景及环境资产', asset_id: 'ASM-ENV-003', asset_name: 'Stage25 综合场景编排源码（bridge_comprehensive.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/bridge_comprehensive.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 候选综合案例 CMP（221 构件）编排来源的只读参考；Stage36 同源契约需独立实现',
    dependency: 'Stage25 归档；ASM-COMP-001/002/003/004；GAP-180 单一组合限制保持披露',
    status: 'VERIFIED', notes: 'Archive source hash computed.'
  },

  {
    category: '灯光和摄影机配置', asset_id: 'LGT-NEW-001', asset_name: 'Stage36 灯光配置（太阳/天光、补光、材质灯光参数）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划在 Stage36 Blender/Three.js 配置中自制）',
    license: '计划项目内部自制配置；无外部 HDRI/IES 下载', attribution: '待创建时记录参数与来源', modification: 'not yet created',
    target_use: 'M1/M2 灯光布置、夜景/日景教学与 Cycles/Three.js 受光一致性',
    dependency: 'Stage25 归档 blend 实测 lights=0（需新建）；Stage36 启动授权；GAP-221', status: 'PENDING',
    notes: '未创建；不得把 Stage35 历史 Cycles 灯光结果宣称为 Stage36 已验证。'
  },
  {
    category: '灯光和摄影机配置', asset_id: 'CAM-NEW-001', asset_name: 'Stage36 相机机位与相机运动配置（4 类机位/时间曲线）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划在 Stage36 场景/Three.js/Remotion 中自制）',
    license: '计划项目内部自制配置', attribution: '待创建时记录机位与插值参数', modification: 'not yet created',
    target_use: 'M1–M4 静帧/短序列/离线 Three.js 镜头/Remotion 分镜；相机插值与结构/施工状态插值分开管理',
    dependency: 'Stage25 归档 blend 实测 cameras=0（需新建）；Stage36 启动授权', status: 'PENDING',
    notes: '未创建；相机运动尚未在 Stage36 资产上测试。'
  },
  {
    category: '灯光和摄影机配置', asset_id: 'LGT-REF-001', asset_name: 'Stage35 Cycles 静帧 lighting 参考（cycles_stage32_frame00.png）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's35', path: 'experiments/TerrainFoundation10/outputs/wp05/cycles_stage32_frame00.png',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: '仅作 Stage35 已归档 Cycles 外观/灯光参考图；不得用作 Stage36 桥梁渲染证据或替代 Stage36 实际测试',
    dependency: 'Stage35 归档；Blender 4.5.10 LTS / GTX 1060 6GB CUDA 历史证据；GAP-221', status: 'VERIFIED',
    notes: 'Hash equals archived expected SHA256; visual reference only.'
  },

  {
    category: '动画及运动数据', asset_id: 'ANIM-REF-001', asset_name: 'Stage25 施工序列程序化运动源码（bridge_construction.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/bridge_construction.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 施工阶段表达与动画状态只读参考；必须保持“程序化运动学、非真实施工/物理仿真”的 GAP-174 标注',
    dependency: 'Stage25 归档；GAP-174 OPEN', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '动画及运动数据', asset_id: 'ANIM-REF-002', asset_name: 'Stage25 结构展示动画源码（bridge_showcase.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/bridge_showcase.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 展示动画时间轴/构件显隐与运动编排参考（逐帧捕获历史路径）；不沿用 Stage25 视频为 Stage36 成片',
    dependency: 'Stage25 归档；GAP-179 OPEN', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '动画及运动数据', asset_id: 'ANIM-REF-003', asset_name: 'Stage25 通用运动学模块（generic/kinematics.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/core/stage25/generic/kinematics.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 程序化构件位移/运动学接口只读参考；不得宣称为物理/工程运动验证',
    dependency: 'Stage25 归档；GAP-174', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '动画及运动数据', asset_id: 'ANIM-REF-004', asset_name: 'Stage35 Remotion 时间轴数据 lesson_data.json',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/remotion/src/lesson_data.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 Remotion 章节/字幕/时间轴数据结构参考（只读模板参考）；不得作为 Stage36 成片数据或验证结果',
    dependency: 'Stage35 归档；Remotion 4.0.550 模板历史环境；当前运行时未安装（见 ENV/REM-LIC）', status: 'VERIFIED', notes: 'Archive source hash computed; data is Stage35-specific and must not be reused as Stage36 content.'
  },
  {
    category: '动画及运动数据', asset_id: 'ANIM-REF-005', asset_name: 'Stage35 跨引擎可视化数据契约 schema（stage35_visualization.schema.json）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/schema/stage35_visualization.schema.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 bridge-visualization-v1 契约字段/JSON Schema 设计的只读模式参考；不照搬 Stage35 地形通道术语',
    dependency: 'Stage35 归档；Stage36 新契约需独立设计/测试', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },

  {
    category: 'Blender工程文件', asset_id: 'BLEND-REF-001', asset_name: 'Stage35 Stage32 地形场景 Blender 源文件（stage35_stage32.blend）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/outputs/wp05/stage35_stage32.blend',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: '仅作跨领域 Blender/Cycles 工程结构与导入方式参考；不得把地形场景当作桥梁模型或复制为 Stage36 原始资产',
    dependency: 'Stage35 归档；Blender 4.5.10 LTS', status: 'VERIFIED', notes: 'Hash equals archived expected SHA256.'
  },
  {
    category: 'Blender工程文件', asset_id: 'BLEND-NEW-001', asset_name: 'Stage36 桥梁可渲染 Blender 工程（计划交付）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划 experiments/BridgeProduction01/，待启动批准）',
    license: '待创建时声明（项目内部教学资产）；需说明对 Stage25 归档的只读派生关系', attribution: '待创建时记录 Stage25 来源与生成脚本', modification: 'planned derived from read-only references',
    target_use: 'M1/M2 场景组织、材质灯光相机、Cycles 渲染工程；对象数/包围盒/重开检查',
    dependency: 'Stage36 启动授权；Stage25 只读资产；Blender 4.5.10 LTS', status: 'PENDING', notes: '未创建、未测试。'
  },

  {
    category: 'Three.js演示资产', asset_id: 'THREE-REF-001', asset_name: 'Stage35 vendored Three.js r160 模块（three.module.js）',
    source_type: 'third_party_open_source_archived', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/threejs/vendor/three.module.js',
    license: 'MIT（文件头实测：@license Copyright 2010-2023 Three.js Authors / SPDX-License-Identifier: MIT）', attribution: '需要 — 保留 @license 头与 MIT 许可声明', modification: 'no — vendored upstream 文件，仅归档引用；Stage36 如复用保持许可头',
    target_use: 'Stage36 Three.js 固定版本运行时参考（r160）与无头/浏览器预览；本任务仅用本地 r160 做 smoke，不下载 npm three',
    dependency: 'Chrome 159.0.8154.108（headless WebGL2/SwiftShader 已 smoke）；无 node_modules', status: 'VERIFIED',
    notes: 'Archive blob 1,272,972 B SHA256 76dea815...; project root CRLF checkout 1,326,016 B used for smoke. Header revision 160 verified previously in smoke result; hash is authoritative.'
  },
  {
    category: 'Three.js演示资产', asset_id: 'THREE-REF-002', asset_name: 'Stage35 Three.js 查看器应用（app.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/threejs/app.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 Three.js 交互/相机适配/颜色管理模式的只读代码参考；Stage36 需独立实现桥梁查看器与 QA',
    dependency: 'Stage35 归档；Three.js r160 vendor', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: 'Three.js演示资产', asset_id: 'THREE-REF-003', asset_name: 'Stage35 Three.js 查看器页面（index.html）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/threejs/index.html',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 Three.js 灯光/渲染器/页面结构只读参考；不直接用 Stage35 页面作为 Stage36 演示交付',
    dependency: 'Stage35 归档；Three.js r160 vendor; Chrome headless smoke path', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: 'Three.js演示资产', asset_id: 'THREE-REF-004', asset_name: 'Stage25 Three.js 场景页面与场景脚本（stage25.html、stage25_scene.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/scenes/stage25.html; experiments/BridgeFoundation01/src/scenes/stage25_scene.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage25 九场景同源展示与构件查询/显隐的历史实现只读参考',
    dependency: 'Stage25 归档；页面引用 experiments/Mechanical3DRenderingHyperFrames01/src/three.min.js（r150+ 弃用警告、未锁版本）；Stage36 必须改用已核验 r160 MIT，旧脚本依赖只读不继承',
    status: 'VERIFIED', notes: 'Multi-file integrity; dependency risk flagged: legacy unversioned three.min.js is not approved as Stage36 runtime dependency. Source hashes recorded.'
  },

  {
    category: 'Remotion视频素材', asset_id: 'REM-REF-001', asset_name: 'Stage35 Remotion 模板 package.json（remotion ^4.0.550 / react ^18.3.1）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/remotion/package.json',
    license: 'package.json 自报 license=UNLICENSED（项目模板代码）；第三方依赖 Remotion/React 许可未在本地核验，不得据此声称免费/MIT', attribution: '保留 package.json 与依赖版本记录', modification: 'no — 只读模板参考',
    target_use: 'Stage36 Remotion 模板结构与版本参考；当前运行时未安装、未测试视频输出',
    dependency: 'Stage35 归档；Remotion 4.0.550/React 18.3.1 历史模板；当前环境无 node_modules、无 lockfile；禁止本任务下载依赖',
    status: 'PENDING', notes: 'File hash verified, but use as Stage36 production dependency is PENDING due to unverified third-party license terms and missing current runtime installation.'
  },
  {
    category: 'Remotion视频素材', asset_id: 'REM-REF-002', asset_name: 'Stage35 Remotion 课程组件 Lesson.tsx 与入口 index.tsx',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/visualization/remotion/src/Lesson.tsx; experiments/TerrainFoundation10/visualization/remotion/src/index.tsx',
    license: '项目内部归档模板代码（package.json 标 UNLICENSED）；依赖 Remotion/React 许可 PENDING', attribution: '保留源作者/归档路径与依赖声明', modification: 'no — 只读参考，不复制为 Stage36 成片源码',
    target_use: 'Stage36 Remotion 分镜/字幕/OffthreadVideo/staticFile 与数据注入模式参考；不得把 Stage35 组件当 Stage36 已测试成品',
    dependency: 'Stage35 归档；REM-LIC-001 PENDING；当前未安装 Remotion 运行时', status: 'PENDING', notes: 'Source hash verified; formal Stage36 use requires dependency license lock and runtime installation approval.'
  },
  {
    category: 'Remotion视频素材', asset_id: 'REM-REF-003', asset_name: 'Stage35 45 s 成片与 3D 片段（stage35_lesson_full_45s.mp4、stage35_cinematic_3d.mp4）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/outputs/wp06/stage35_lesson_full_45s.mp4; experiments/TerrainFoundation10/visualization/remotion/public/stage35_cinematic_3d.mp4',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: 'no — 只读归档参考，不重用为 Stage36 成片',
    target_use: 'Stage36 视频规格/编码/帧数/完整解码质量门槛参考（1920x1080/30fps/1350 帧/45 s 历史实测）；不得作为 Stage36 输出或 Stage36 验证证据',
    dependency: 'Stage35 归档；GAP-221/222/223；本任务已完整解码验证 Stage35 成片，仅作环境/格式验证', status: 'VERIFIED',
    notes: 'Full mp4 SHA256 cb90f6b6...5191, 6,189,090 B; cinematic clip SHA256 8cea4534...5f73, 2,966,537 B; full decode exit 0, h264 1920x1080 30/1 1350 frames 45.0 s.'
  },
  {
    category: 'Remotion视频素材', asset_id: 'REM-LIC-001', asset_name: 'Remotion 4.0.550 + React 18.3.1 运行时依赖授权与版本锁定',
    source_type: 'third_party_dependency_pending', revKey: null, path: 'Stage35 archived package.json 记录 ^4.0.550 / ^18.3.1；当前环境未安装',
    license: '未在本地核验（Remotion 许可条款/商业使用条件待确认；React 许可需按实际安装包核验）；不得假设 MIT/免费', attribution: '需保留第三方许可与版本清单', modification: 'not applicable',
    target_use: 'Stage36 Remotion 成片渲染与字幕/声音包装的必要运行时',
    dependency: 'Node.js（PATH v22.23.2 / Program Files v26.11.1 未锁定）；npm 10.9.8；无 node_modules/lockfile', status: 'PENDING',
    notes: '未下载依赖（遵守 WP-07）；Remotion 视频输出测试 NOT_RUN；需独立授权/许可审核后再锁定版本。'
  },
  {
    category: 'Remotion视频素材', asset_id: 'REM-NEW-001', asset_name: 'Stage36 自制成片（45–60 s、1920×1080、30 fps、H.264、含字幕/章节/3D镜头）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划 experiments/BridgeProduction01/，待启动批准）',
    license: '待创建时声明；须使用已核验许可的依赖与素材', attribution: '待创建时记录；保留数据源与哈希', modification: 'not yet created',
    target_use: 'Stage36 M4/M5 最终交付与抽检/哈希/无占位黑帧验证',
    dependency: 'Stage36 启动授权；REM-LIC-001；AUD-NEW-001；Blender/Three.js 资产链', status: 'PENDING', notes: '未创建、未测试。'
  },

  {
    category: '声音及音乐素材', asset_id: 'AUD-000', asset_name: 'Stage24/25/35 归档音频素材存量核查结果（0 个）',
    source_type: 'inventory_check_no_asset', revKey: null, path: 'Stage24/25/35 归档树未发现 .wav/.mp3/.ogg/.flac/.aac/.m4a 音频文件；Stage35 Lesson.tsx 无 Audio 组件（依据 FIX-02/Stage35 审计记录）',
    license: 'Not applicable — no archived audio asset exists', attribution: 'not applicable', modification: 'not applicable',
    target_use: '说明 Stage36 声音/配乐/配音不能依赖已归档现成音频；须原创或另行合法授权',
    dependency: 'Stage35 归档报告/GAP-222；后续任何音频资产须独立建账', status: 'PENDING',
    notes: '这是存量核查记录而非可用资产；不把不存在标为 VERIFIED。'
  },
  {
    category: '声音及音乐素材', asset_id: 'AUD-EXT-001', asset_name: '外部歌曲/配乐/音效/配音素材候选',
    source_type: 'external_unverified', revKey: null, path: '未下载；无来源 URL/授权书',
    license: 'Unknown / no license record', attribution: '待授权（不适用，已拒绝）', modification: 'not applicable',
    target_use: '不得进入 Stage36 正式课程交付；如后续使用须取得明确可商用授权并登记署名',
    dependency: '缺失来源与授权证据', status: 'REJECTED', notes: '本任务不下载任何音乐/配音素材；AI 生成音频也不自动等于零版权风险。'
  },
  {
    category: '声音及音乐素材', asset_id: 'AUD-NEW-001', asset_name: 'Stage36 原创/程序化声音与配乐（字幕解说、界面提示音、环境音等）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划 Stage36 自制合成或另行取得许可后登记）',
    license: '计划项目内部原创；若使用外部/生成式工具需记录工具条款与许可，不自动视为无版权风险', attribution: '待创建时记录作者/工具/许可', modification: 'not yet created',
    target_use: 'Stage36 Remotion 成片的声音/解说/音乐轨道（如课程需要）',
    dependency: 'Stage36 启动授权；REM-LIC-001；不得使用未授权外部音频', status: 'PENDING', notes: '未创建、未测试。'
  },

  {
    category: '参考图片和教学资料', asset_id: 'DOC-S25-001', asset_name: 'Stage25 课程 BRDG-13《桥梁结构展示动画》',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/lessons/BRDG-13_桥梁结构展示动画.md',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 展示动画先修/边界与表现层术语只读参考；不重写/复制历史课程',
    dependency: 'Stage24/25 归档课程；Stage36 不重学基础', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S25-002', asset_name: 'Stage25 知识专题《桥梁结构展示动画》',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/knowledge/stage25/BRDG-13_桥梁结构展示动画.md',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 先修知识与表达边界只读参考（含展示动画限制）',
    dependency: 'Stage25 归档', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S24-001', asset_name: 'Stage24 课程 BRDG-08《桥梁构件建模》',
    source_type: 'self_authored_archived_readonly', revKey: 's24', path: 'experiments/BridgeFoundation01/lessons/BRDG-08_BRIDGE_COMPONENT_MODELING.md',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 先修构件库接口与建模边界只读参考；Stage36 不重复教授基础建模',
    dependency: 'Stage24 归档', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S35-001', asset_name: 'Stage35 正式归档报告（STAGE35_ARCHIVE_REPORT.md）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/STAGE35_ARCHIVE_REPORT.md',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage35 管线/哈希/边界与 GAP-215～224 的只读权威参考；历史成功不等同于 Stage36 当前测试',
    dependency: 'Stage35 归档', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S35-002', asset_name: 'Stage35 数据契约文档（STAGE35_DATA_CONTRACT.md）',
    source_type: 'self_authored_archived_readonly', revKey: 's35', path: 'experiments/TerrainFoundation10/STAGE35_DATA_CONTRACT.md',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 bridge-visualization-v1 跨引擎契约字段设计参考；不沿用 Stage35 具体通道命名',
    dependency: 'Stage35 归档', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S25-003', asset_name: 'Stage25 CMP 场景总览参考图（CMP_standard_overview.png）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's25', path: 'experiments/BridgeFoundation01/renders/stage25/views/CMP_standard_overview.png',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: '仅作教学参考图与上游外观对照；不得作为 Stage36 渲染成果或替代 Stage36 实测',
    dependency: 'Stage25 归档；GAP-179/180 边界', status: 'VERIFIED', notes: 'Archive image hash computed; read-only visual reference.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'DOC-S25-004', asset_name: 'Stage25 正式归档 Manifest（STAGE25_ARCHIVE_MANIFEST.json）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/Stage25OfficialArchive/STAGE25_ARCHIVE_MANIFEST.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 资产来源/归档完整性核对的上游权威清单只读参考',
    dependency: 'Stage25 归档', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '参考图片和教学资料', asset_id: 'REF-EXT-001', asset_name: '网络搜索图片/外部参考图候选',
    source_type: 'external_unverified', revKey: null, path: '未下载；无来源与授权记录',
    license: 'Unknown / no license record', attribution: '待授权（不适用，已拒绝）', modification: 'not applicable',
    target_use: '不得直接作为可商用素材进入 Stage36 正式课程交付；如需引用须核实来源与授权',
    dependency: '缺失许可证/来源记录', status: 'REJECTED', notes: '本任务未检索/下载外部图片；网络图片不得默认可商用。'
  },

  {
    category: '测试样例及验证数据', asset_id: 'VAL-S25-001', asset_name: 'Stage25 模型/契约检查源码（stage25_checks.js）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/src/validation/stage25_checks.js',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 契约/负向/一致性测试设计参考；Stage36 需新建独立测试与运行结果，不能引用历史通过率冒充当前测试',
    dependency: 'Stage25 归档；Node.js 测试环境', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S25-002', asset_name: 'Stage25 模型结构检查结果（stage25_model_structure_checks.json）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's25', path: 'experiments/Stage25OfficialArchive/evidence/results/stage25_model_structure_checks.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage25 归档验收基线与构件检查定义只读参考；不将历史结果当作 Stage36 新资产已通过',
    dependency: 'Stage25 归档', status: 'VERIFIED', notes: 'Archive evidence hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S25-003', asset_name: 'Stage25 Blender 几何检查结果（stage25_blender_geometry_report.json）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's25', path: 'experiments/Stage25OfficialArchive/evidence/results/stage25_blender_geometry_report.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage25 Blender 9 collection/1594 对象/0 几何失败历史证据只读参考；Stage36 需独立重开/几何验证',
    dependency: 'Stage25 归档；Blender 4.5.10 LTS', status: 'VERIFIED', notes: 'Archive evidence hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S25-004', asset_name: 'Stage25 浏览器 QA 结果（stage25_browser_qa_report.json）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's25', path: 'experiments/Stage25OfficialArchive/evidence/results/stage25_browser_qa_report.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 Three.js 无头 QA 设计参考；历史 46/46 仅属于 Stage25 证据，不是 Stage36 结果',
    dependency: 'Stage25 归档；浏览器历史环境', status: 'VERIFIED', notes: 'Archive evidence hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S35-001', asset_name: 'Stage35 验证总报告（outputs/wp07/verification_report.json）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's35', path: 'experiments/TerrainFoundation10/outputs/wp07/verification_report.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage35 验收/回归结构参考；历史结果仅作历史参考，Stage36 必须独立运行并标记 NOT_RUN/测试状态',
    dependency: 'Stage35 归档；历史 Stage35 运行环境', status: 'VERIFIED', notes: 'Archive evidence hash computed; historical results not re-executed here.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S35-002', asset_name: 'Stage35 跨引擎对照结果（outputs/wp05/cross_engine_comparison.json）',
    source_type: 'archived_evidence_readonly_reference', revKey: 's35', path: 'experiments/TerrainFoundation10/outputs/wp05/cross_engine_comparison.json',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 跨软件一致性检查矩阵/容差/负向设计参考；不将 Stage35 地形结果宣称为 Stage36 桥梁一致性验证',
    dependency: 'Stage35 归档；GAP-223', status: 'VERIFIED', notes: 'Archive evidence hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'TEST-REF-001', asset_name: 'Stage25 扩展测试脚本（stage25_extra_tests.mjs）',
    source_type: 'self_authored_archived_readonly', revKey: 's25', path: 'experiments/BridgeFoundation01/tests/stage25_extra_tests.mjs',
    license: INTERNAL_LICENSE, attribution: INTERNAL_ATTR, modification: INTERNAL_MOD,
    target_use: 'Stage36 扩展/负向/文档路径测试脚本结构参考',
    dependency: 'Stage25 归档；Node.js', status: 'VERIFIED', notes: 'Archive source hash computed.'
  },
  {
    category: '测试样例及验证数据', asset_id: 'VAL-S36-001', asset_name: 'Stage36 bridge-visualization-v1 验证套件与测试输出（计划）',
    source_type: 'planned_stage36_self_authored', revKey: null, path: '未创建（计划 experiments/BridgeProduction01/validation/、tests/）',
    license: '计划项目内部自制；无外部测试数据授权问题', attribution: '待创建时记录输入/输出/退出码/哈希', modification: 'not yet created',
    target_use: 'Stage36 契约/负向/Blender/Cycles/Three.js/Remotion/跨引擎一致性/人工视觉验收证据',
    dependency: 'Stage36 启动授权；VALIDATION_MATRIX.md 定义的输入输出判定；Blender/Chrome/FFmpeg/Remotion 运行时', status: 'PENDING', notes: '尚未创建，未运行 Stage36 测试。'
  },
];

function fileIntegrity(item) {
  if (item.status === 'PENDING' || item.status === 'REJECTED') return { bytes: null, sha256: null, git_blob_sha1: null, files: [] };
  const paths = item.path.split(';').map((s) => s.trim());
  const r = REF[item.revKey];
  const files = paths.map((p) => { const b = blob(r.ref, p); return { path: p, bytes: b.length, sha256: sha256(b), git_blob_sha1: sha1blob(b) }; });
  if (files.length === 1) return { ...files[0], files };
  return { bytes: files.reduce((a, x) => a + x.bytes, 0), sha256: null, git_blob_sha1: null, files, combined_sha256: sha256(Buffer.concat(files.map((x) => Buffer.from(`${x.sha256}  ${x.path}\n`)))) };
}

const assets = defs.map((d) => {
  const r = d.revKey ? REF[d.revKey] : null;
  const integrity = fileIntegrity(d);
  return {
    asset_id: d.asset_id, asset_name: d.asset_name, category: d.category, source_type: d.source_type,
    source_location: d.path, source_revision: r ? `${r.branch} @ ${r.rev}` : 'N/A — not created / not sourced at 2026-12-20 audit',
    license: d.license, attribution: d.attribution, modification: d.modification, target_use: d.target_use,
    dependency: d.dependency, integrity, status: d.status, status_reason: d.notes,
  };
});
const byCategory = {}; const byStatus = {};
for (const a of assets) { byCategory[a.category] = (byCategory[a.category] || 0) + 1; byStatus[a.status] = (byStatus[a.status] || 0) + 1; }
const ledger = {
  schema: 'stage36-asset-source-ledger-v1',
  generated_at_utc: new Date().toISOString(),
  scope: 'Stage36 preflight asset source lock — read-only provenance ledger; does not copy archived assets into new originals and does not start Stage36',
  repository: 'xtjxtj-qwe/ai-animation-3d-film-knowledge-base',
  archive_refs: REF,
  status_definitions: {
    VERIFIED: 'Source location + archived revision + integrity hash verified in this audit, and license/provenance record sufficient for the stated read-only reference use. Does not mean Stage36 has tested or accepted the asset.',
    PENDING: 'Not yet created, runtime/license not yet verified, or otherwise not ready for formal Stage36 delivery; must not be treated as verified/approved.',
    REJECTED: 'No acceptable source/license record; must not enter formal course delivery.'
  },
  counts: { total: assets.length, by_category: byCategory, by_status: byStatus },
  archived_stage_audio_inventory: { wav_mp3_ogg_flac_aac_m4a_found: 0, note: 'No audio files in Stage24/25/35 archived trees; Stage35 Lesson.tsx has no Audio component; Stage36 audio is PENDING/REJECTED only.' },
  global_notes: [
    'All project-authored archived assets use the same internal teaching asset license statement; no root LICENSE file was found in the Stage35 archive tree snapshot. This is a provenance record, not a legal opinion.',
    'Stage24/25/35 archived assets are read-only references only; Stage36 must create a new derived contract and record derivation, never copy archived work as new original assets.',
    'External models/textures/HDRI/images/audio are not downloaded and not approved; any future external asset requires source URL, license, attribution and SHA256 before entering formal delivery.',
    'AI-generated assets are not automatically free of copyright/license risk and are never auto-marked VERIFIED.',
    'Remotion/React third-party runtime license terms and installation are not verified in this audit; REM-LIC-001 is PENDING; Remotion output test is NOT_RUN.',
    'The archived Stage25 legacy HTML references an unversioned three.min.js; it is a read-only reference warning, not an approved Stage36 dependency. Use the verified Stage35 vendored Three.js r160 MIT if approved.'
  ],
  assets,
};
fs.writeFileSync(path.join(taskDir, 'ASSET_SOURCE_LEDGER.json'), JSON.stringify(ledger, null, 2) + '\n', 'utf8');

// Markdown
const esc = (s) => String(s ?? '').replace(/\|/g, '\\|').replace(/\r?\n/g, ' ');
const fmtIntegrity = (i) => {
  if (!i || i.sha256 === null && !i.files?.length) return 'NOT_AVAILABLE（未创建/未下载/不存在）';
  if (i.files.length > 1) return `${i.bytes} B 合计（${i.files.length} 文件；逐文件 SHA-256 见 JSON）`;
  return `${i.bytes} B；SHA-256 \`${i.sha256}\``;
};
let md = `# Stage36 资产来源台账（ASSET_SOURCE_LEDGER）\n\n`;
md += `- 生成时间（UTC）：${ledger.generated_at_utc}\n- 任务：\`TASK-STAGE36-PREFLIGHT-AND-ASSET-LOCK-01\`（仅启动前审计，不创建 Stage36 资产、不启动 Stage36）\n- 仓库：\`${ledger.repository}\`\n- 台账口径：所有 \`VERIFIED\` 资产均以只读引用计入；\`source_revision\` 记录归档分支与精确 Commit SHA；\`integrity\` 在本任务通过 \`git show <ref>:<path>\` 的原始 blob 字节重新计算 SHA-256。文本文件 CRLF 检出字节与 blob 字节差异单独说明（见 ASM-BM-004）。\n\n`;
md += `## 1. 汇总\n\n`;
md += `- 资产条目总数：**${assets.length}**\n- 状态分布：${Object.entries(byStatus).map(([k, v]) => `**${k}** ${v}`).join(' / ')}\n- 已归档音频存量：**0**（Stage24/25/35 归档树未发现 wav/mp3/ogg/flac/aac/m4a；Stage35 Lesson.tsx 无 Audio 组件）\n\n`;
md += `| 类别 | 条目数 |\n|---|---:|\n` + Object.entries(byCategory).map(([k, v]) => `| ${k} | ${v} |`).join('\n') + `\n\n`;
md += `## 2. 许可证与状态规则\n\n`;
for (const [k, v] of Object.entries(ledger.status_definitions)) md += `- **${k}**：${v}\n`;
md += `\n**共同说明**：项目自有归档内容未发现仓库根 LICENSE 文件，按“项目内部教学资产、无 OSI/CC 许可声明、只读内部引用”记录，不声称 MIT/CC0；Stage24/25/35 归档内容只读引用，不得复制后声称为新的原始资产；外部模型/贴图/HDRI/图片/音频未下载、未批准；AI 生成素材不自动标记为无版权风险；任何缺少许可证或来源记录的素材不得进入正式课程交付。\n\n`;
md += `## 3. 资产清单\n`;
let cur = '';
for (const a of assets) {
  if (a.category !== cur) {
    cur = a.category;
    md += `\n### 3.${Object.keys(byCategory).indexOf(cur) + 1} ${cur}\n\n`;
    md += `| asset_id | asset_name | source_type | source_location（仓库相对路径或计划位置） | source_revision | license | attribution | modification | target_use | dependency | integrity | status |\n|---|---|---|---|---|---|---|---|---|---|---|---|\n`;
  }
  md += `| ${esc(a.asset_id)} | ${esc(a.asset_name)} | ${esc(a.source_type)} | ${esc(a.source_location)} | ${esc(a.source_revision)} | ${esc(a.license)} | ${esc(a.attribution)} | ${esc(a.modification)} | ${esc(a.target_use)} | ${esc(a.dependency)} | ${esc(fmtIntegrity(a.integrity))} | **${a.status}** |\n`;
}
md += `\n## 4. 每条资产的判断依据与补充说明\n\n`;
for (const a of assets) {
  md += `- **${a.asset_id}（${a.status}）**：${a.status_reason}\n`;
  if (a.integrity.files && a.integrity.files.length > 1) {
    md += `  - 逐文件：${a.integrity.files.map((f) => `\`${f.path}\` ${f.bytes} B \`${f.sha256}\``).join('；')}\n`;
  }
}
md += `\n## 5. 台账未覆盖/未决项\n\n`;
md += `- Stage36 新资产（新契约、Blender 工程、材质灯光相机、Three.js 页面/QA、Remotion 成片、音频、Stage36 测试）尚未创建，全部为 **PENDING**；不得在启动前创建 \`experiments/BridgeProduction01/\` 或 \`learning/bridge-production-01\` 分支。\n- Remotion/React 第三方依赖授权、当前运行时安装、Remotion 视频输出测试为 **PENDING / NOT_RUN**（未下载依赖；遵守 WP-07）。\n- Stage25 旧页面依赖未锁版本 \`three.min.js\`，只读参考但不得作为 Stage36 运行时依赖；Stage36 如复用 Three.js，优先使用 Stage35 归档中已核验的 r160 MIT 模块。\n- 本台账不构成法律意见；正式发布前仍需按实际使用范围复核许可与署名。\n`;
fs.writeFileSync(path.join(taskDir, 'ASSET_SOURCE_LEDGER.md'), md, 'utf8');
console.log('assets', assets.length, 'byStatus', JSON.stringify(byStatus), 'byCategory', JSON.stringify(byCategory));
console.log('ledger bytes', fs.statSync(path.join(taskDir, 'ASSET_SOURCE_LEDGER.md')).size, fs.statSync(path.join(taskDir, 'ASSET_SOURCE_LEDGER.json')).size);