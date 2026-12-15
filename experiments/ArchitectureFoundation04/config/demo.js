/* ArchitectureFoundation04 / Stage 19 demo parameters.
 *
 * 覆盖 ARCH-13~16 的统一教学场景参数。单位 mm，+Z up，右手系。
 * 所有数值为教学假设（GAP-109 延续）；不得据此声称规划/消防/日照合规。
 *
 * 复用：units/geometry 来自 ArchitectureFoundation01；检查范式与渲染链来自 ArchitectureFoundation03。
 * 场地基准 datum_level_mm 显式声明（CROSS_DOMAIN_3D_FOUNDATION §4）。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});

  const demo = {
    meta: {
      name: 'STAGE19-SITE-CONSTRUCTION-URBAN-PROCEDURAL',
      revision: 'A1-R0',
      units: 'mm',
      purpose: 'Stage 19: ARCH-13 场地 / ARCH-14 施工 / ARCH-15 街区 / ARCH-16 程序化与镜头',
      datum_level_mm: 0,
      base_modules: ['ArchitectureFoundation01 (units/geometry)', 'ArchitectureFoundation03 (checks/render范式)']
    },

    /* ---------------- ARCH-13：场地与建筑群 ---------------- */
    site: {
      /* 用地红线（教学假设，非真实地块） */
      boundary: { x0: 0, x1: 180000, y0: 0, y1: 140000 },
      /* 建筑控制线：红线内缩，退界距离 */
      control_inset: 12000,
      setbacks: { north: 12000, south: 12000, east: 12000, west: 12000 },
      datum_level_mm: 0,
      /* 场地竖向：南低北高两台地，分界 y=70000；无障碍坡道连接 */
      terraces: [
        { id: 'T-SOUTH', y0: 0, y1: 70000, z: 0 },
        { id: 'T-NORTH', y0: 70000, y1: 140000, z: 600 }
      ],
      /* FIX-04：坡道改为显式三维坡面。坡向 +Y，起点接南台地(z=0)，终点接北台地(z=600)。
       * 顶点由 start/end + width 推导；不再用水平 AABB 盒体冒充坡面。
       * 1:12 仍为教学假设，不得据此宣称满足实际无障碍规范。 */
      ramp: { id: 'SITE-RAMP', x0: 150000, x1: 153000, y0: 65200, y1: 72400, rise: 600,
        start: [151500, 65200, 0], end: [151500, 72400, 600],
        width_mm: 3000, direction: '+Y',
        note: '1:12 无障碍坡道教学表达（坡长 7200 / 高差 600），非规范符合性声明' },
      /* 道路：环路（宽 6000）+ 主入口（南）+ 次入口（东） */
      roads: [
        { id: 'RD-RING-S', x0: 6000, x1: 174000, y0: 6000, y1: 12000, role: 'ring' },
        { id: 'RD-RING-N', x0: 6000, x1: 174000, y0: 128000, y1: 134000, role: 'ring' },
        { id: 'RD-RING-W', x0: 6000, x1: 12000, y0: 12000, y1: 128000, role: 'ring' },
        { id: 'RD-RING-E', x0: 168000, x1: 174000, y0: 12000, y1: 128000, role: 'ring' },
        { id: 'RD-CROSS-NS', x0: 87000, x1: 93000, y0: 12000, y1: 128000, role: 'internal' },
        { id: 'RD-CROSS-EW', x0: 12000, x1: 168000, y0: 67000, y1: 73000, role: 'internal' }
      ],
      gates: [
        { id: 'GATE-MAIN', side: 'S', x0: 84000, x1: 96000, role: 'primary',
          note: '主出入口，接 RD-RING-S 与 RD-CROSS-NS' },
        { id: 'GATE-SUB', side: 'E', y0: 86000, y1: 94000, role: 'secondary',
          note: '次出入口，接 RD-RING-E' }
      ],
      plazas: [
        { id: 'PLAZA-ENTRY', x0: 70000, x1: 110000, y0: 12000, y1: 30000, role: 'entry' },
        { id: 'PLAZA-CENTRAL', x0: 95000, x1: 115000, y0: 74500, y1: 85000, role: 'central' }
      ],
      greens: [
        { id: 'GREEN-W', x0: 16000, x1: 60000, y0: 20000, y1: 60000 },
        { id: 'GREEN-E', x0: 120000, x1: 160000, y0: 80000, y1: 120000 }
      ],
      /* 建筑群布局变体：主楼 + 配楼 + 裙房的 x/y 位置与朝向（0/90） */
      layouts: {
        A: {
          label: '集中式（主楼居北，配楼东西）',
          buildings: {
            'BLD-MAIN': { x0: 52000, y0: 82000, rot: 0 },
            'BLD-EAST': { x0: 108000, y0: 86000, rot: 0 },
            'BLD-PODIUM': { x0: 48000, y0: 36000, rot: 0 }
          }
        },
        B: {
          label: '轴线式（三栋沿南北轴序列）',
          buildings: {
            'BLD-MAIN': { x0: 58000, y0: 96000, rot: 0 },
            'BLD-EAST': { x0: 58000, y0: 51000, rot: 0 },
            'BLD-PODIUM': { x0: 42000, y0: 30000, rot: 0 }
          }
        },
        C: {
          label: '围合式（主楼北、配楼东转 90°、裙房南）',
          buildings: {
            'BLD-MAIN': { x0: 46000, y0: 90000, rot: 0 },
            'BLD-EAST': { x0: 136000, y0: 48000, rot: 90 },
            'BLD-PODIUM': { x0: 42000, y0: 34000, rot: 0 }
          }
        }
      },
      default_layout: 'A',
      /* 建筑间距检查：主楼与配楼之间最小净距（教学假设） */
      min_building_separation: 6000,
      /* 朝向：主楼南向（长边沿 x） */
      preferred_orientation_deg: 0
    },

    /* ---------------- ARCH-16：参数化建筑构件库 ---------------- */
    buildings: {
      /* 主楼：轴网 + 楼层驱动，框架体系（复用 Stage16 构件族规则） */
      'BLD-MAIN': {
        kind: 'main', storeys: 4, storey_mm: 3600, slab_mm: 180,
        x_spans: [0, 7200, 14400, 21600, 28800],
        y_spans: [0, 6000, 12000],
        col: { w: 500, d: 500 }, beam_main: { w: 300, h: 600 }, beam_second: { w: 250, h: 500 },
        envelope: { thickness: 250 }
      },
      /* 配楼：小体量，3 层 */
      'BLD-EAST': {
        kind: 'secondary', storeys: 3, storey_mm: 3600, slab_mm: 180,
        x_spans: [0, 6000, 12000, 18000],
        y_spans: [0, 6000, 12000],
        col: { w: 450, d: 450 }, beam_main: { w: 280, h: 550 }, beam_second: { w: 240, h: 450 },
        envelope: { thickness: 200 }
      },
      /* 裙房：大体量扁宽，2 层 */
      'BLD-PODIUM': {
        kind: 'podium', storeys: 2, storey_mm: 4200, slab_mm: 180,
        x_spans: [0, 9000, 18000, 27000, 36000],
        y_spans: [0, 7500, 15000],
        col: { w: 550, d: 550 }, beam_main: { w: 320, h: 650 }, beam_second: { w: 260, h: 500 },
        envelope: { thickness: 250 }
      }
    },

    /* ---------------- ARCH-15：街区尺度 ---------------- */
    urban: {
      /* 街区地块（由道路划分）：4 个 block，每块内小建筑按高度分布生成 */
      blocks: [
        { id: 'BLK-NW', x0: 12000, x1: 87000, y0: 74000, y1: 128000 },
        { id: 'BLK-NE', x0: 93000, x1: 168000, y0: 74000, y1: 128000 },
        { id: 'BLK-SW', x0: 12000, x1: 87000, y0: 12000, y1: 67000 },
        { id: 'BLK-SE', x0: 93000, x1: 168000, y0: 12000, y1: 67000 }
      ],
      /* 每街区小建筑：位置用归一化 (u,v) + 尺寸 + 层数，避免"一栋复制几十次" */
      modules: [
        { id: 'U-SMALL', w: 9000, d: 7500, storeys: 2, role: 'small' },
        { id: 'U-MID', w: 14000, d: 10000, storeys: 4, role: 'mid' },
        { id: 'U-LARGE', w: 20000, d: 13000, storeys: 7, role: 'large' }
      ],
      distributions: {
        A: [['U-LARGE', 0.02, 0.02], ['U-MID', 0.02, 0.45], ['U-SMALL', 0.05, 0.82]],
        B: [['U-MID', 0.02, 0.05], ['U-LARGE', 0.48, 0.30], ['U-SMALL', 0.78, 0.05]],
        C: [['U-SMALL', 0.02, 0.08], ['U-LARGE', 0.40, 0.72], ['U-MID', 0.68, 0.05]]
      },
      default_distribution: 'A',
      street_setback: 3000,
      /* 建筑高度分布量级（教学假设） */
      height_bands: { small: [6000, 9000], mid: [12000, 18000], large: [21000, 28000] },
      lod: { near_mm: 60000, mid_mm: 140000, far: 'box_only' }
    },

    /* ---------------- ARCH-14：施工阶段状态机 ---------------- */
    construction: {
      phases: [
        { id: 0, name: '场地准备', label: 'P0 场地准备（围挡 + 空场）' },
        { id: 1, name: '平整与基坑', label: 'P1 场地平整与基坑' },
        { id: 2, name: '基础施工', label: 'P2 基础施工' },
        { id: 3, name: '主体结构', label: 'P3 主体结构逐层' },
        { id: 4, name: '外围护', label: 'P4 外围护与门窗幕墙' },
        { id: 5, name: '屋面装修', label: 'P5 屋面、隔墙、吊顶与装修' }
      ],
      /* 构件施工顺序与依赖：phase 与 depends_on（依赖缺失即失败） */
      sequence: [
        { type: 'site_clearing', phase: 0, depends_on: [] },
        { type: 'fence', phase: 0, depends_on: [] },
        { type: 'excavation', phase: 1, depends_on: ['site_clearing'] },
        { type: 'foundation', phase: 2, depends_on: ['excavation'] },
        { type: 'column', phase: 3, depends_on: ['foundation'] },
        { type: 'beam', phase: 3, depends_on: ['column'] },
        { type: 'slab', phase: 3, depends_on: ['beam'] },
        { type: 'envelope', phase: 4, depends_on: ['slab'] },
        { type: 'window', phase: 4, depends_on: ['envelope'] },
        { type: 'door', phase: 4, depends_on: ['envelope'] },
        { type: 'roof', phase: 5, depends_on: ['slab'] },
        { type: 'partition', phase: 5, depends_on: ['roof'] },
        { type: 'ceiling', phase: 5, depends_on: ['roof'] },
        { type: 'finishes', phase: 5, depends_on: ['partition'] }
      ],
      /* 临时设施（非永久构件，不参与最终装配关系） */
      temp_facilities: [
        { id: 'CRANE-1', kind: 'tower_crane', x: 42000, y: 60000, mast_h: 28000, jib: 24000,
          active_phases: [2, 3, 4], note: '塔吊：起吊路径在吊装动画中明确' },
        { id: 'HOIST-1', kind: 'construction_hoist', x: 90000, y: 92000, h: 16000,
          active_phases: [3, 4, 5] },
        { id: 'SCAFF-1', kind: 'scaffold', x0: 60000, x1: 89000, y0: 80000, y1: 83000, h: 12000,
          active_phases: [3, 4] }
      ],
      /* FIX-02：吊装数据结构化。坐标语义统一为“构件 bbox 中心位置”（运动驱动 mesh.position）。
       * installation_target / bbox 由 model.js 从实际构件 bbox 计算并回写，禁止手填旧范围。
       * from/via/to 保留为渲染插值别名（= source_position / lift_path / installation_target）。 */
      lifts: [
        { id: 'LIFT-COL-1', object_id: 'BLD-MAIN-F1-COL-1A',
          source_position: [38000, 70000, 400], lift_via: [45000, 76000, 6000],
          installation_tolerance_mm: 50, start_frame: 86, end_frame: 104,
          note: '教学假设：柱从场地堆场平放起吊至 F1 轴 1A 就位；目标中心由实际 bbox 推导' },
        { id: 'LIFT-BEAM-1', object_id: 'BLD-MAIN-F1-BM-1A-2A',
          source_position: [40000, 68000, 300], lift_via: [50000, 76000, 5200],
          installation_tolerance_mm: 50, start_frame: 112, end_frame: 132,
          note: '教学假设：主梁起吊至 F1 轴 1A-2A 就位；目标中心由实际 bbox 推导' }
      ],
      /* 阶段切换时间轴（240 帧 / 8s） */
      phase_frames: [[0, 30], [30, 56], [56, 84], [84, 170], [170, 205], [205, 240]]
    },

    /* ---------------- 动画与镜头 ---------------- */
    timeline: {
      fps: 30, frames: 240, seconds: 8,
      layout_switch: { A: [0, 200], B: [200, 220], C: [220, 240] },
      /* 物体运动与相机运动分别控制，禁止用相机运动冒充物体运动 */
      object_motion: true,
      camera_motion: true
    },
    cameras: {
      presets: {
        site_plan: { type: 'ortho', dir: [0, 0, 1], label: '场地总平面' },
        axon: { type: 'ortho', dir: [1, -1, 1], label: '建筑轴测' },
        section: { type: 'ortho', dir: [0, -1, 0], label: '剖轴测/剖面' },
        bird: { type: 'persp', dir: [0.4, -0.6, 0.8], label: '鸟瞰' },
        street: { type: 'persp', dir: [0.1, -1, 0.15], label: '街道视角' }
      },
      /* 相机路径关键帧（世界坐标 m）：真实镜头位移。
       * FIX-06：f160 原仅有 dir 描述，被相机插值过滤器忽略；现补齐 pos/target。 */
      path: [
        { f: 0, pos: [0, 175, 185], target: [0, 0, 0], role: '全景起点' },
        { f: 80, pos: [-105, 140, 150], target: [0, 0, 0], role: '西向推进' },
        { f: 160, pos: [-40, 118, 158], target: [0, 3, 0], role: '鸟瞰推进（原缺失关键帧）' },
        { f: 240, pos: [35, 95, 125], target: [0, 5, 0], role: '终点俯瞰' }
      ]
    },

    /* 真实性等级：由检查推导，不由声明提升；本阶段目标上限 STRUCTURE_VALIDATED / KINEMATICS_VALIDATED（施工与程序化运动） */
    grading_ceiling: 'STRUCTURE_VALIDATED'
  };

  ARCHKB.demoParams04 = demo;
  if (typeof module !== 'undefined' && module.exports) module.exports = demo;
})(typeof globalThis !== 'undefined' ? globalThis : this);
