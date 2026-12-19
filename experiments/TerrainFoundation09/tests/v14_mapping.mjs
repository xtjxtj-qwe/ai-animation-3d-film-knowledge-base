// FIX-02：Stage27 -> Stage34 跨模块几何映射的可失败验证逻辑。
// 正向 V14 与全部 V14-Nx 负向测试共用 verifyStage27Stage34Mapping()，
// 负向测试只篡改映射输入，不另写“只会失败”的演示函数。
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { createRequire } from 'node:module';
import { initialShoreline } from '../src/shoreline/one_line.js';

const require = createRequire(import.meta.url);
export const STAGE27_SHA256_EXPECTED = '272970165367fc00c4e5becd317075a32cfafba1b8ba0ac23fc55093b835e6ed';
export const STAGE27_REL_PATH = 'experiments/TerrainFoundation02/src/core/water_system.js';

const r6 = (v) => Number(v.toFixed(6));
const finite = (v) => typeof v === 'number' && Number.isFinite(v);
const assert = (cond, msg) => { if (!cond) throw new Error(msg); };

// 读取并实际执行 Stage27 只读接口，返回原始场景与哈希。
export function loadStage27(repoRoot) {
  const sourcePath = path.join(repoRoot, STAGE27_REL_PATH);
  assert(fs.existsSync(sourcePath), `Stage27 source missing: ${sourcePath}`);
  const bytes = fs.readFileSync(sourcePath);
  const sha256 = crypto.createHash('sha256').update(bytes).digest('hex');
  const ws = require(sourcePath);
  assert(typeof ws.generateCoastScene === 'function', 'generateCoastScene() missing');
  assert(typeof ws.validateCoastScene === 'function', 'validateCoastScene() missing');
  const scene = ws.generateCoastScene();
  const validation = ws.validateCoastScene(scene);
  return { sourcePath, sha256, scene, validation };
}

// Stage27 岸线按沿岸 x 升序；原点选择规则固定，不能为得到好看结果而调整。
export function sortedShoreline(scene) {
  const pts = scene?.coast?.shoreline;
  assert(Array.isArray(pts) && pts.length >= 20, `shoreline points insufficient: ${pts?.length}`);
  return [...pts].sort((a, b) => a.x - b.x);
}
export function observedTypes(scene) {
  return [...new Set(sortedShoreline(scene).map(p => p.coast_type))].sort();
}

// 规范化映射：Stage27 x 为沿岸、y 为横岸且向陆增大；
// Stage34 y 为沿岸、xs 为横岸且向海为正，因此 xs34 = refY - y27。
export function mappingOrigin(scene) {
  const pts = sortedShoreline(scene);
  return {
    x27_ref_m: Math.min(...pts.map(p => p.x)),
    y27_ref_m: pts.reduce((s, p) => s + p.y, 0) / pts.length,
    rule: 'x27_ref = min(observed shoreline x); y27_ref = arithmetic mean of observed shoreline y'
  };
}

// 确定性选取可追踪特征点：每个 coast_type 取按沿岸排序后的中位点。
export function canonicalFeatureSelection(scene) {
  const pts = sortedShoreline(scene);
  const byType = new Map();
  pts.forEach((p, i) => {
    if (!byType.has(p.coast_type)) byType.set(p.coast_type, []);
    byType.get(p.coast_type).push(i);
  });
  return [...byType.entries()].sort(([a], [b]) => a.localeCompare(b)).map(([type, idxs]) => {
    const sourceIndex = idxs[Math.floor((idxs.length - 1) / 2)];
    return { coast_type: type, sourceIndex, point: pts[sourceIndex], count_in_type: idxs.length };
  });
}

// 生成待验证映射。tamper 仅用于负向测试；正向调用不得传入 tamper。
export function buildMapping(scene, cfg, tamper = {}) {
  const pts = sortedShoreline(scene);
  const origin = mappingOrigin(scene);
  const selected = canonicalFeatureSelection(scene);
  const options = {
    along_scale: tamper.along_scale ?? 1,
    cross_scale: tamper.cross_scale ?? 1,
    reverse_along: tamper.reverse_along === true,
    swap_axes: tamper.swap_axes === true,
    origin_shift_m: tamper.origin_shift_m ?? 0,
    drop_types: tamper.drop_types ?? [],
    mislabel_types: tamper.mislabel_types ?? {}
  };
  const xRef = origin.x27_ref_m + options.origin_shift_m;
  const yRef = origin.y27_ref_m;
  const features = selected
    .filter(s => !options.drop_types.includes(s.coast_type))
    .map(s => {
      const p = s.point;
      const along = options.swap_axes ? (p.y - yRef) : p.x;
      const y34 = options.reverse_along ? (xRef - along) : (along - xRef);
      const cross27 = options.swap_axes ? p.x : p.y;
      const xs34 = options.cross_scale * (yRef - cross27);
      return {
        id: `${s.coast_type}@${p.x.toFixed(1)}m`,
        coast_type: options.mislabel_types[s.coast_type] ?? s.coast_type,
        source_index_sorted: s.sourceIndex,
        stage27_x_m: r6(p.x),
        stage27_y_m: r6(p.y),
        stage27_coast_type: p.coast_type,
        stage34_y_m: r6(y34 * options.along_scale),
        stage34_xs_m: r6(xs34)
      };
    });
  return {
    formula_along: 'y34_m = (x27_m - x27_ref_m) * along_scale',
    formula_cross: 'xs34_m = y27_ref_m - y27_m (cross_scale applied only in negative tests)',
    origin: { ...origin, effective_x27_ref_m: r6(xRef), effective_y27_ref_m: r6(yRef) },
    unit_conversion: 'm -> m (factor 1)',
    options,
    features
  };
}

// Stage34 目标几何基准：把 Stage27 岸线折线按规范映射插值到 Stage34 单元中心。
export function targetBaseline(scene, cfg) {
  const origin = mappingOrigin(scene);
  const pts = sortedShoreline(scene).map(p => ({
    y34_m: p.x - origin.x27_ref_m,
    xs34_m: origin.y27_ref_m - p.y
  }));
  const centers = [];
  for (let i = 0; i < cfg.grid.n; i++) {
    const y = cfg.grid.y0 + (i + 0.5) * cfg.grid.dy;
    if (y > pts[pts.length - 1].y34_m) break;
    const k = pts.findIndex(p => p.y34_m >= y);
    if (k <= 0) continue;
    const a = pts[k - 1], b = pts[k];
    const w = (y - a.y34_m) / (b.y34_m - a.y34_m);
    centers.push({ cell_i: i, y34_m: r6(y), xs34_m: r6(a.xs34_m + w * (b.xs34_m - a.xs34_m)) });
  }
  const interp = (y) => {
    const k = pts.findIndex(p => p.y34_m >= y);
    assert(k > 0, `target baseline interpolation outside mapped domain: ${y}`);
    const a = pts[k - 1], b = pts[k];
    const w = (y - a.y34_m) / (b.y34_m - a.y34_m);
    return a.xs34_m + w * (b.xs34_m - a.xs34_m);
  };
  return { description: 'Stage27 岸线折线按规范映射后，在 Stage34 单元中心的分段线性插值（几何基准，不是过程模型状态）', points: pts, cell_centers: centers, interp };
}

// 唯一正式验证器：任何条件不满足都抛错；正向与六个负向测试共用。
export function verifyStage27Stage34Mapping({ load, cfg, mapping }) {
  const checks = [];
  const pass = (name, cond, msg) => { assert(cond, msg); checks.push(name); };
  const { scene, validation, sha256, sourcePath } = load;

  pass('stage27_sha256_protected', sha256 === STAGE27_SHA256_EXPECTED, `Stage27 SHA256 changed: ${sha256}`);
  pass('stage27_scene_validation', validation.ok === true, `Stage27 validation failed: ${(validation.errors || []).join(',')}`);
  const g = scene.grid;
  pass('stage27_grid_scale', g.width === 49 && g.height === 49 && g.cell_size_m === 10, `unexpected Stage27 grid: ${g.width}x${g.height} @ ${g.cell_size_m}m`);
  pass('stage34_grid_si', cfg.grid.n === 41 && cfg.grid.y0 === 0 && cfg.grid.dy === 100, 'Stage34 grid is not the declared SI grid');

  const pts = sortedShoreline(scene);
  const required = observedTypes(scene);
  pass('required_types_nonempty', required.length >= 2, `observed coast types insufficient: ${required}`);
  const typesInMapping = [...new Set(mapping.features.map(f => f.coast_type))];
  for (const t of required) pass(`feature_type_present:${t}`, typesInMapping.includes(t), `missing feature category: ${t}`);
  pass('no_fabricated_type', typesInMapping.every(t => required.includes(t)), `fabricated coast type: ${typesInMapping.filter(t => !required.includes(t))}`);

  const origin = mappingOrigin(scene);
  const tol = 1e-6;
  const target = targetBaseline(scene, cfg);
  const deviations = [];
  for (const f of mapping.features) {
    pass(`feature_source_exists:${f.id}`, Number.isInteger(f.source_index_sorted) && !!pts[f.source_index_sorted], `source point missing: ${f.id}`);
    const src = pts[f.source_index_sorted];
    pass(`feature_source_coords:${f.id}`, Math.abs(src.x - f.stage27_x_m) <= tol && Math.abs(src.y - f.stage27_y_m) <= tol, `source coords tampered: ${f.id}`);
    pass(`feature_type_matches_source:${f.id}`, f.coast_type === src.coast_type, `coast type mislabelled: ${f.id}: ${f.coast_type} vs ${src.coast_type}`);
    const expectY = src.x - origin.x27_ref_m;
    const expectXs = origin.y27_ref_m - src.y;
    pass(`feature_along_mapping:${f.id}`, Math.abs(f.stage34_y_m - expectY) <= tol, `alongshore mapping wrong: ${f.id}: ${f.stage34_y_m} vs ${expectY}`);
    pass(`feature_cross_mapping:${f.id}`, Math.abs(f.stage34_xs_m - expectXs) <= tol, `cross-shore mapping wrong: ${f.id}: ${f.stage34_xs_m} vs ${expectXs}`);
    pass(`feature_finite:${f.id}`, finite(f.stage34_y_m) && finite(f.stage34_xs_m), `mapped value non-finite: ${f.id}`);
    pass(`feature_in_stage34_domain:${f.id}`, f.stage34_y_m >= cfg.grid.y0 && f.stage34_y_m <= cfg.grid.y0 + (cfg.grid.n - 1) * cfg.grid.dy, `mapped y34 outside domain: ${f.id}`);
    const baseline = target.interp(f.stage34_y_m);
    const dev = Math.abs(f.stage34_xs_m - baseline);
    deviations.push({ id: f.id, y34_m: f.stage34_y_m, mapped_xs_m: f.stage34_xs_m, baseline_xs_m: r6(baseline), abs_deviation_m: r6(dev) });
    pass(`feature_matches_target_baseline:${f.id}`, dev <= 1e-3, `feature deviates from Stage34 geometric baseline: ${f.id} Δ=${dev}`);
  }

  const ratio = cfg.grid.dy / g.cell_size_m;
  pass('grid_resolution_ratio', Math.abs(ratio - 10) <= 1e-12, `dy/cell ratio unexpected: ${ratio}`);

  const frameCfg = { ...cfg, time: { ...cfg.time, nsteps: 2 } };
  const xs0 = initialShoreline(frameCfg);
  pass('stage34_initial_baseline_defined', xs0.length === cfg.grid.n && xs0.every(finite), 'Stage34 initial shoreline baseline unavailable');

  return {
    ok: true,
    checks,
    metrics: {
      feature_points: mapping.features.length,
      required_types: required,
      third_type_available: required.length >= 3,
      origin_x27_ref_m: origin.x27_ref_m,
      origin_y27_ref_m: r6(origin.y27_ref_m),
      stage27_cell_size_m: g.cell_size_m,
      stage34_dy_m: cfg.grid.dy,
      grid_ratio: ratio,
      stage27_one_to_one_cell_correspondence: false,
      stage34_initial_xs_max_abs_m: r6(Math.max(...xs0.map(Math.abs))),
      max_baseline_deviation_m: r6(Math.max(...deviations.map(d => d.abs_deviation_m)))
    },
    deviations,
    target_cell_centers: target.cell_centers
  };
}

export function mappingEvidence(load, cfg, mapping, verification, negativeResults) {
  const origin = mappingOrigin(load.scene);
  const target = targetBaseline(load.scene, cfg);
  return {
    schema: 'stage34-v14-geometry-mapping-fix02',
    stage27: {
      source_path: STAGE27_REL_PATH,
      sha256: load.sha256,
      sha256_expected: STAGE27_SHA256_EXPECTED,
      interface_executed: 'require(water_system.js).generateCoastScene() + validateCoastScene()',
      validation: load.validation,
      grid: {
        width: load.scene.grid.width, height: load.scene.grid.height,
        cell_size_m: load.scene.grid.cell_size_m, crs: load.scene.grid.georef?.crs,
        horizontal_unit: load.scene.grid.georef?.horizontal_unit,
        vertical_unit: load.scene.grid.georef?.vertical_unit,
        extent_x_m: load.scene.coast.width_m, extent_y_m: load.scene.coast.height_m
      },
      coordinate_system: {
        x27: '沿岸方向（局部 teaching grid index × 10 m，向 +x 增大）',
        y27: '横岸方向（局部 teaching grid index × 10 m，向陆增大）',
        z27: '高程，m，teaching_water_datum',
        shoreline_segment_count: load.scene.coast.shoreline_segment_count,
        observed_coast_types: observedTypes(load.scene),
        third_type_note: observedTypes(load.scene).length >= 3 ? '存在第三类' : '实际数据仅 beach 与 rock_cliff 两类，第三类不存在，未伪造'
      }
    },
    stage34: {
      config_id: cfg.config_id,
      grid: { n: cfg.grid.n, y0_m: cfg.grid.y0, dy_m: cfg.grid.dy, extent_m: (cfg.grid.n - 1) * cfg.grid.dy },
      coordinate_system: {
        y34: '沿岸坐标 [m]，向 +y 增大',
        xs34: '岸线横岸位置 [m]，向海为正',
        truth_label: cfg.authenticity?.truth_label
      }
    },
    coordinate_mapping: {
      alongshore: mapping.formula_along,
      crossshore: mapping.formula_cross,
      origin_selection: origin.rule,
      origin: mapping.origin,
      unit_conversion: mapping.unit_conversion,
      axis_mapping: 'x27(沿岸) -> y34(沿岸)；y27(横岸向陆) -> -xs34(向海为正)',
      direction_conversion: 'y27 增大(向陆) 对应 xs34 减小；y27 减小(向海) 对应 xs34 增大',
      grid_scale: { stage27_cell_m: load.scene.grid.cell_size_m, stage34_dy_m: cfg.grid.dy, ratio: verification.metrics.grid_ratio, one_to_one_cells: false }
    },
    feature_points: mapping.features,
    feature_selection_rule: '按沿岸 x 升序后，每个 coast_type 取中位点；原点取全量岸线最小 x 与 y 均值，不按测试结果挑选',
    target_baseline: {
      description: target.description,
      stage34_cell_centers: target.cell_centers,
      note: '这是 Stage27 岸线折线映射后的几何基准，不是 Stage34 过程模型状态；Stage34 默认初始 xs=0 与之不重合'
    },
    feature_deviations: verification.deviations,
    positive_verification: { status: 'PASS', checks: verification.checks, metrics: verification.metrics },
    negative_verification: negativeResults,
    v14_final_status: 'PARTIAL',
    authenticity_boundary: {
      stage27_geometry_validation: 'PASS（Stage27 自身 validateCoastScene，仅几何）',
      stage27_to_stage34_mapping: 'PASS（特征点与几何基准一致；非 1:1 单元对应）',
      stage34_process_model: 'P2_EMPIRICAL_PROCESS（未标定，非 PHYSICS_VALIDATED / ENGINEERING_VALIDATED）',
      inheritance: 'Stage27 GEOMETRY_VALIDATED 不传递到 Stage34 过程模型'
    },
    open_gaps: [
      'Stage27 岸线仅 beach 与 rock_cliff 两类，无第三类 coast_type；未伪造第三类',
      'Stage27 网格 10 m / 470 m 沿岸范围与 Stage34 dy=100 m / 4000 m 岸段不存在科学上合理的一一单元对应，V14 跨模块一致性保留 PARTIAL',
      'Stage27 合成教学几何未经真实岸线数据标定，不用于 Stage34 过程模型真实性背书'
    ]
  };
}
