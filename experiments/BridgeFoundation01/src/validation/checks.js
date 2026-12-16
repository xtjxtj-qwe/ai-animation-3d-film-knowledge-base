/* BRIDGE-FOUNDATION-01 / Stage 23 模型结构与几何检查（纯函数，无写入、无随机）。
 * 每个检查返回 PASS / FAIL / NOT_APPLICABLE；NOT_APPLICABLE 永不计入 PASS。
 * 本文件只验证几何、构件组成与空间/支承关系，不做承载力或规范验算。
 */
(function (global) {
  'use strict';
  const BRIDGE = (global.BRIDGEPARAMS = global.BRIDGEPARAMS || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const U = isNode ? require('../../../ArchitectureFoundation01/src/core/units.js') : global.ARCHKB.units;
  const P = isNode ? require('../../config/bridge_params.js') : BRIDGE;
  const Layout = isNode ? require('../core/layout.js') : BRIDGE.layout;
  const Classifier = isNode ? require('../core/classifier.js') : BRIDGE.classifier;
  const TOL = U.TOL_MM;
  const close = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
  const overlap1D = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));

  function run(model) {
    const comps = model.components || [], rels = model.relations || [], openings = model.openings || [];
    const byId = new Map(comps.map(c => [c.id, c]));
    const byType = t => comps.filter(c => c.type === t);
    const structural = c => c && c.category === 'structural' && c.attrs && c.attrs.structural === true;
    const relsFrom = (type, from) => rels.filter(r => r.type === type && r.from === from);
    const relsTo = (type, to) => rels.filter(r => r.type === type && r.to === to);
    const scene = model.sceneId, meta = model.meta, params = model.params, layout = params.layout;
    const checks = [];
    const add = (id, name, fn, applies) => checks.push({ id, name, fn, applies: applies || (() => true) });
    const sceneIs = s => m => m.sceneId === s;
    const bridgeIs = t => m => m.meta && m.meta.bridge_type === t;

    /* ===== 通用/协议 ===== */
    add('OV01', '数据层 schema/单位/坐标系/状态/真实性上限正确', m =>
      m.meta.schema === 'bridge-foundation-v1' && m.meta.units === 'mm' && m.meta.scene_units === 'm' && m.meta.coordinate_system === 'right-handed-z-up' &&
      m.meta.status === '开发完成 / 待独立审核' && m.meta.truthfulness_level === 'STRUCTURE_VALIDATED' && m.meta.grading_ceiling === 'STRUCTURE_VALIDATED' &&
      m.meta.deck_level_mm === m.params.deck_level_mm && m.meta.teaching_assumption === true
        ? '' : 'meta/协议字段不符合桥梁统一协议');
    add('OV02', '构件 ID 唯一且符合大写连字符命名；关系引用完整', m => {
      const ids = m.components.map(c => c.id);
      if (new Set(ids).size !== ids.length) return '构件 ID 重复';
      const badName = ids.filter(id => !/^[A-Z0-9]+(?:-[A-Z0-9]+)+$/.test(id));
      if (badName.length) return '命名不符合 <TYPE>-<LEVEL>-<POSITION>: ' + badName.slice(0, 3).join(',');
      if (new Set(m.relations.map(r => r.id)).size !== m.relations.length) return '关系 ID 重复';
      const validRef = id => ids.includes(id) || m.openings.some(o => o.id === id);
      const bad = m.relations.filter(r => !validRef(r.from) || !validRef(r.to));
      return bad.length ? '关系引用缺失: ' + bad.slice(0, 3).map(r => r.id).join(',') : '';
    });
    add('OV03', '所有构件 bbox/尺寸有效、中心一致（含旋转拱段）', m => {
      const bad = m.components.filter(c => {
        if (!c.bbox || !c.size) return true;
        if (c.bbox.min.some((v, i) => !Number.isFinite(v) || !Number.isFinite(c.bbox.max[i]) || !(v < c.bbox.max[i]))) return true;
        if (c.size.some(s => !(s > 0) || s > 80000)) return true;
        if (c.geometry_kind === 'arch_segment' || c.geometry_kind === 'ramp_slab') {
          if (!Array.isArray(c.rotation_rad) || c.rotation_rad.length !== 3 || !c.rotation_rad.every(Number.isFinite)) return true;
        } else if (c.size.some((s, i) => !close(s, c.bbox.max[i] - c.bbox.min[i]))) return true;
        return c.center.some((v, i) => !close(v, (c.bbox.min[i] + c.bbox.max[i]) / 2, 1.0));
      });
      return bad.length ? '无效 bbox: ' + bad.slice(0, 3).map(c => c.id).join(',') : '';
    });
    add('OV04', '结构/非结构分类与四分法 group 标签一致', m => {
      const bad = [];
      for (const c of m.components) {
        if (!['structural', 'non_structural'].includes(c.category)) bad.push(c.id + ':category');
        else if ((c.category === 'structural') !== (c.attrs && c.attrs.structural === true)) bad.push(c.id + ':attr');
        if (!(c.attrs && c.attrs.teaching_assumption === true)) bad.push(c.id + ':assumption');
        if (c.group !== Classifier.classifyComponent(c.type)) bad.push(c.id + ':group');
      }
      return bad.length ? bad.slice(0, 4).join(',') : '';
    });
    add('OV05', '确定性哈希有效且无越级真实性声明', m => {
      if (!/^[0-9a-f]{8}$/.test(m.hash || '') || !/^[0-9a-f]{8}$/.test(m.hash_full || '')) return '缺确定性哈希';
      if (/PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(JSON.stringify(m.meta))) return '出现越级真实性标签';
      return '';
    });
    add('OV06', '构件 type 均在桥梁构件字典内', m => {
      const unknown = [...new Set(m.components.map(c => c.type))].filter(t => Classifier.classifyComponent(t) === 'unknown');
      return unknown.length ? '未知构件类型: ' + unknown.join(',') : '';
    });
    add('OV07', '关系 type/contact/tolerance 字段有效', m => {
      const allowed = new Set(['support', 'connect', 'opening_in', 'attach']);
      const contacts = new Set(['bearing', 'seat', 'surface', 'fixed', 'springing', 'joint', 'void', 'surface_contact']);
      const bad = m.relations.filter(r => !allowed.has(r.type) || !contacts.has(r.contact) || !(r.tolerance_mm > 0) || r.from === r.to);
      return bad.length ? '无效关系: ' + bad.slice(0, 3).map(r => r.id).join(',') : '';
    });
    add('OV08', '桥梁 meta.pier_stations 与 layout 跨径/站点一致', m => {
      const a = JSON.stringify(m.meta.pier_stations || []), b = JSON.stringify((m.params.layout && m.params.layout.pier_stations_mm) || []);
      return a === b ? '' : `pier_stations 不一致 meta=${a} layout=${b}`;
    });

    /* ===== BRDG-02 总体布置 ===== */
    add('LAYOUT01', '总体布置 layout 校验通过（桥长=跨径和+桥台、标高顺序、坡度）', m => {
      const v = Layout.validateLayout(m.params.layout);
      return v.ok ? '' : v.errors.join('; ');
    });
    add('LAYOUT02', '桥面横断面分带总宽等于桥宽且车道净宽满足教学下限', m => {
      const l = m.params.layout;
      const sum = l.cross_section_segments.reduce((a, s) => a + s.width, 0);
      if (!close(sum, l.deck_width_mm)) return `分带和 ${sum} != 桥宽 ${l.deck_width_mm}`;
      if (l.lanes.some(x => x.width < 1800)) return '存在过窄车道';
      return '';
    });
    add('LAYOUT03', '桥面标高/梁底标高/河床标高空间顺序正确且桥面板定位匹配', m => {
      const l = m.params.layout, deck = byType('deck_slab')[0];
      if (!deck) return '缺少桥面板';
      const surfT = m.params.surface_thickness_mm;
      if (!close(deck.bbox.max[2], l.deck_level_mm - surfT)) return '桥面板结构顶面与桥面标高/铺装层关系不符';
      if (!close(deck.bbox.min[2], l.deck_soffit_level_mm)) return '桥面板底面与 deck_soffit_level_mm 不符';
      if (!(l.deck_level_mm > l.deck_soffit_level_mm && l.deck_soffit_level_mm > l.riverbed_level_mm)) return '标高顺序错误';
      return '';
    });
    add('LAYOUT04', '两端桥头引道存在、连接端与桥面连续、坡面几何与配置一致并连接桥台', m => {
      const l = m.params.layout;
      const roads = byType('approach_road');
      if (roads.length !== 2) return '引道数量应为 2';
      for (const a of l.approach_roads) {
        const r = byId.get(a.id);
        if (!r) return '缺少引道 ' + a.id;
        const near = a.connection_top_level_mm !== undefined ? a.connection_top_level_mm : a.top_level_mm;
        if (!close(near, l.deck_level_mm)) return a.id + ' 连接端与桥面标高不连续';
        if (a.far_top_level_mm !== undefined && Math.abs(a.far_top_level_mm - near) > 1e-9) {
          if (r.geometry_kind !== 'ramp_slab') return a.id + ' 非零坡度未生成坡面几何';
          if (!r.rotation_rad || !(Math.abs(r.rotation_rad[1]) > 1e-9)) return a.id + ' 坡面缺少旋转角';
          const expectDz = a.side === 'left' ? (near - a.far_top_level_mm) : (a.far_top_level_mm - near);
          const expectRy = -Math.atan2(expectDz, a.x_max - a.x_min);
          if (!close(r.rotation_rad[1], expectRy, 1e-6)) return a.id + ' 坡面旋转方向与配置坡度方向不一致';
          if (Array.isArray(r.attrs.top_surface_ends_mm)) {
            const ends = r.attrs.top_surface_ends_mm;
            if (ends.length !== 2 || !close(ends[0].z, a.top_surface_ends_mm[0].z, 0.5) || !close(ends[1].z, a.top_surface_ends_mm[1].z, 0.5)) return a.id + ' 坡面顶面端点与总布置不一致';
          }
          const expectMaxZ = Math.max(near, a.far_top_level_mm);
          if (!close(r.bbox.max[2], expectMaxZ)) return a.id + ' 坡面顶标高与配置不一致';
          const expectSlopeLen = Math.hypot(a.x_max - a.x_min, a.far_top_level_mm - near);
          if (!close(r.size[0], expectSlopeLen, 1.0)) return a.id + ' 坡面长度与纵坡几何不一致';
          if (r.attrs.grade_pct !== a.grade_pct) return a.id + ' 坡面属性坡度与总布置不一致';
        } else {
          if (r.geometry_kind !== 'box') return a.id + ' 零坡度引道应保持平坡盒体';
          if (!close(r.bbox.max[2], l.deck_level_mm)) return a.id + ' 顶标高与桥面不连续';
        }
        const con = rels.filter(x => x.type === 'connect' && x.from === a.id && byId.get(x.to) && byId.get(x.to).type === 'abutment');
        if (!con.length) return a.id + ' 未与桥台衔接';
      }
      return '';
    });
    add('LAYOUT05', '横断面含车道/人行道/中央分隔带/护栏，均为非结构且不充当支承', m => {
      const l = m.params.layout;
      const need = [['lane', l.lane_count], ['barrier', 2], ['sidewalk', 2], ['median', 1]];
      for (const [t, n] of need) if (byType(t).length !== n) return `${t} 数量 ${byType(t).length} != ${n}`;
      const nonstructural = m.components.filter(c => c.category === 'non_structural').map(c => c.id);
      const bad = m.relations.filter(r => r.type === 'support' && (nonstructural.includes(r.from) || nonstructural.includes(r.to)));
      if (bad.length) return '非结构构件参与支承: ' + bad.slice(0, 3).map(r => r.id).join(',');
      return '';
    });
    add('LAYOUT06', '桥墩站点与桥墩构件匹配：多跨有墩、单跨无墩', m => {
      const stations = m.params.layout.pier_stations_mm;
      const piers = byType('pier');
      if (stations.length === 0 && (piers.length || byType('pier_cap').length)) return '单跨桥不应有桥墩';
      if (stations.length > 0) {
        if (piers.length !== stations.length) return '桥墩数量与 pier_stations 不一致';
        for (const s of stations) {
          const hit = piers.some(p => p.bbox.min[0] - TOL <= s && p.bbox.max[0] + TOL >= s);
          if (!hit) return '桥墩未对齐站点 ' + s;
        }
      }
      if (byType('abutment').length !== 2) return '桥台数量应为 2';
      return '';
    });

    /* ===== 梁桥通用 ===== */
    add('BEAM01', '梁桥桥面板为单块并覆盖全桥长/全桥宽', m => {
      const l = m.params.layout, decks = byType('deck_slab');
      if (decks.length !== 1) return '桥面板应唯一';
      const d = decks[0];
      if (!close(d.bbox.min[0], 0) || !close(d.bbox.max[0], l.total_bridge_length_mm)) return '桥面板未覆盖全桥长';
      if (!close(d.bbox.max[1] - d.bbox.min[1], l.deck_width_mm)) return '桥面板宽度与桥宽不符';
      return '';
    }, bridgeIs('beam'));
    add('BEAM02', '全部支座与上部梁体/下部桥台或盖梁真实接触并建立 seat 支承关系', m => {
      const bearings = byType('bearing');
      if (!bearings.length) return '缺少支座';
      for (const b of bearings) {
        const supFrom = rels.filter(r => r.type === 'support' && r.to === b.id && r.contact === 'bearing');
        if (!supFrom.length) return b.id + ' 未被上部构件支承';
        const up = byId.get(supFrom[0].from);
        if (!structural(up) || !close(up.bbox.min[2], b.bbox.max[2])) return b.id + ' 与上部梁底标高不接触';
        const supTo = rels.filter(r => r.type === 'support' && r.from === b.id && r.contact === 'seat');
        if (!supTo.length) return b.id + ' 未安放在下部支承上';
        const down = byId.get(supTo[0].to);
        if (!structural(down) || !['abutment', 'pier_cap'].includes(down.type)) return b.id + ' 下部支承类型错误';
        if (!close(b.bbox.min[2], down.bbox.max[2])) return b.id + ' 与下部支承顶面标高不接触';
        const ox = overlap1D(b.bbox.min[0], b.bbox.max[0], down.bbox.min[0], down.bbox.max[0]);
        const oy = overlap1D(b.bbox.min[1], b.bbox.max[1], down.bbox.min[1], down.bbox.max[1]);
        if (!(ox > 0 && oy > 0)) return b.id + ' 与下部支承平面无重叠';
      }
      return '';
    }, bridgeIs('beam'));
    add('BEAM03', '桥面板由结构构件支承且至少有两个有效支承', m => {
      const decks = byType('deck_slab'); if (decks.length !== 1) return '桥面板数量错误';
      const sups = relsFrom('support', decks[0].id);
      if (sups.length < 2) return '桥面板支承关系少于 2';
      const bad = sups.filter(r => !structural(byId.get(r.to)));
      return bad.length ? '桥面板由非结构/缺失构件支承: ' + bad.slice(0, 3).map(r => r.to).join(',') : '';
    });
    add('BEAM04', '梁桥截面族独立存在：T/箱/空心板对应构件类型完整', m => {
      const st = m.meta.subtype;
      if (st === 'simple_support_t_beam') {
        if (byType('girder_web').length !== m.params.girder_count || byType('girder_flange').length !== m.params.girder_count) return 'T 梁腹板/翼缘数量不符';
      } else if (st === 'continuous_box_girder') {
        if (byType('box_top').length !== 1 || byType('box_bottom').length !== 1 || byType('box_web').length !== m.params.web_lines || byType('diaphragm').length < 1) return '箱梁顶/底/腹板/横隔板不完整';
      } else if (st === 'precast_hollow_slab') {
        if (byType('hollow_slab').length !== m.params.hollow_slab_units || byType('wet_joint').length !== m.params.hollow_slab_units - 1) return '空心板单元/湿接缝数量不符';
      } else return '未知梁桥子类型: ' + st;
      return '';
    }, bridgeIs('beam'));
    add('BEAM05', '所有 support 关系的源与目标均为结构构件', m => {
      const bad = m.relations.filter(r => r.type === 'support' && (!structural(byId.get(r.from)) || !structural(byId.get(r.to))));
      return bad.length ? 'support 涉及非结构/缺失构件: ' + bad.slice(0, 3).map(r => r.id).join(',') : '';
    });

    /* ===== S 简支 T 梁 ===== */
    add('S01', 'S 简支T梁：N 片 T 梁（腹板+翼缘成对）与桥宽匹配', m => {
      const n = m.params.girder_count;
      if (byType('girder_web').length !== n || byType('girder_flange').length !== n) return 'T 梁腹板/翼缘数量不符';
      const webs = byType('girder_web');
      if (new Set(webs.map(w => Math.round(w.center[1]))).size !== n) return 'T 梁横向位置重复';
      return '';
    }, sceneIs('S'));
    add('S02', 'S 简支T梁：每片梁两端各 1 个支座，共 2N 个，且均由桥台支承', m => {
      const webs = byType('girder_web'), bearings = byType('bearing');
      if (bearings.length !== webs.length * 2) return `支座数 ${bearings.length} != ${webs.length * 2}`;
      for (const w of webs) {
        const bs = rels.filter(r => r.type === 'support' && r.from === w.id && r.contact === 'bearing').map(r => byId.get(r.to)).filter(Boolean);
        if (bs.length !== 2) return w.id + ' 支座数不是 2';
        if (bs.some(b => !b.id.includes('ABUT'))) return w.id + ' 存在非桥台支座';
      }
      return '';
    }, sceneIs('S'));
    add('S03', 'S 简支T梁：无桥墩、结构体系为简支、梁段长度等于单跨', m => {
      if (m.meta.structural_system !== 'simply_supported') return 'structural_system 非 simply_supported';
      if (byType('pier').length || byType('pier_cap').length) return '简支梁不应含桥墩';
      const span = m.params.layout.spans_mm[0], abutT = m.params.layout.abutment_thickness_mm;
      const bad = byType('girder_web').filter(w => !close(w.bbox.max[0] - w.bbox.min[0], span) || !close(w.bbox.min[0], abutT));
      return bad.length ? '梁段长度/起点错误: ' + bad.slice(0, 2).map(x => x.id).join(',') : '';
    }, sceneIs('S'));
    add('S04', 'S 简支T梁：T 截面竖向关系（腹板→翼缘→桥面板）与支承关系正确', m => {
      const webs = byType('girder_web'), flanges = byType('girder_flange');
      const decks = byType('deck_slab'); if (decks.length !== 1) return '桥面板数量错误';
      const deckBottom = decks[0].bbox.min[2];
      for (const f of flanges) {
        if (!close(f.bbox.max[2], deckBottom)) return f.id + ' 翼缘顶未贴桥面板底';
        if (!(f.bbox.max[1] - f.bbox.min[1] > m.params.web_width_mm)) return f.id + ' 翼缘宽度不大于腹板';
        const sup = relsFrom('support', f.id).map(r => r.to);
        const webId = f.id.replace('GIRDER-T-FLANGE', 'GIRDER-T-WEB');
        if (!sup.includes(webId)) return f.id + ' 未与对应腹板建立支承';
        const w = byId.get(webId);
        if (!w || !close(w.bbox.max[2], f.bbox.min[2])) return f.id + ' 腹板顶与翼缘底不接触';
        if (!rels.filter(r => r.type === 'support' && r.from === decks[0].id && r.to === f.id).length) return f.id + ' 未支承桥面板';
      }
      if (webs.length !== flanges.length) return '腹板/翼缘数量不一致';
      return '';
    }, sceneIs('S'));

    /* ===== C 连续箱梁 ===== */
    add('C01', 'C 连续箱梁：箱梁顶板/底板/腹板/横隔板构件完整', m => {
      if (byType('box_top').length !== 1 || byType('box_bottom').length !== 1) return '箱梁顶/底板数量错误';
      if (byType('box_web').length !== m.params.web_lines) return '箱梁腹板数量不符';
      if (byType('diaphragm').length < 3) return '横隔板应至少 3 道（两端+中墩）';
      return '';
    }, sceneIs('C'));
    add('C02', 'C 连续箱梁：底板为连续单构件并跨过中墩支座', m => {
      const b = byType('box_bottom')[0], l = m.params.layout, station = l.pier_stations_mm[0];
      if (!b) return '缺少箱梁底板';
      if (m.meta.structural_system !== 'continuous') return 'structural_system 非 continuous';
      if (!(b.bbox.min[0] < station && b.bbox.max[0] > station)) return '底板未连续跨过中墩';
      if (!close(b.bbox.min[0], l.abutment_thickness_mm) || !close(b.bbox.max[0], l.total_bridge_length_mm - l.abutment_thickness_mm)) return '底板范围与两桥台间总跨不符';
      if (b.attrs.continuous_over_pier !== true) return '连续跨墩标记缺失';
      return '';
    }, sceneIs('C'));
    add('C03', 'C 连续箱梁：桥墩/盖梁/基础对齐中墩站点，支座共 2×(跨数+1) 且均支承底板', m => {
      const l = m.params.layout, station = l.pier_stations_mm[0], cap = byType('pier_cap')[0], col = byType('pier')[0], found = byType('foundation').find(f => f.id.includes('CENTER'));
      if (!cap || !col || !found) return '缺少中墩盖梁/墩身/基础';
      if (!(cap.bbox.min[0] <= station && cap.bbox.max[0] >= station)) return '盖梁未覆盖中墩站点';
      if (!close(col.center[0], station)) return '墩身未对齐中墩站点';
      const expect = 2 * (l.spans_mm.length + 1), bs = byType('bearing');
      if (bs.length !== expect) return `支座数 ${bs.length} != ${expect}`;
      const bottom = byType('box_bottom')[0];
      for (const b of bs) if (!rels.some(r => r.type === 'support' && r.from === bottom.id && r.to === b.id && r.contact === 'bearing')) return b.id + ' 未支承连续底板';
      return '';
    }, sceneIs('C'));
    add('C04', 'C 连续箱梁：箱形截面竖向层次（底板→腹板→顶板→桥面板）正确', m => {
      const bot = byType('box_bottom')[0], top = byType('box_top')[0], webs = byType('box_web'), deck = byType('deck_slab')[0];
      if (!bot || !top || !deck) return '缺少箱梁或桥面板';
      if (!(bot.bbox.max[2] <= top.bbox.min[2] + TOL)) return '箱梁底板顶高于顶板底';
      if (!close(top.bbox.max[2], deck.bbox.min[2])) return '箱梁顶板未贴桥面板底';
      for (const w of webs) {
        if (!close(w.bbox.min[2], bot.bbox.max[2]) || !close(w.bbox.max[2], top.bbox.min[2])) return w.id + ' 与顶/底板接触错误';
        if (!(w.bbox.min[1] >= bot.bbox.min[1] && w.bbox.max[1] <= bot.bbox.max[1])) return w.id + ' 超出箱室宽度';
      }
      for (const d of byType('diaphragm')) {
        if (!(d.bbox.min[2] >= bot.bbox.max[2] - TOL && d.bbox.max[2] <= top.bbox.min[2] + TOL)) return d.id + ' 横隔板未位于箱室内';
      }
      return '';
    }, sceneIs('C'));
    add('C05', 'C 连续箱梁与 S 简支梁结构差异：C 含中墩且底板连续，S 无墩且梁段分跨', m => {
      const hasPier = byType('pier').length === 1, bottom = byType('box_bottom')[0];
      if (!hasPier || !bottom || !bottom.attrs.continuous_over_pier) return '连续梁特征不成立';
      if (m.params.layout.spans_mm.length < 2) return '连续梁应至少两跨';
      return '';
    }, sceneIs('C'));

    /* ===== H 空心板 ===== */
    add('H01', 'H 空心板：N 块独立板梁 + (N-1) 道湿接缝，横向连续覆盖车道区', m => {
      const n = m.params.hollow_slab_units, slabs = byType('hollow_slab').sort((a, b) => a.bbox.min[1] - b.bbox.min[1]), joints = byType('wet_joint');
      if (slabs.length !== n) return `空心板单元数 ${slabs.length} != ${n}`;
      if (joints.length !== n - 1) return `湿接缝数 ${joints.length} != ${n - 1}`;
      const lanes = m.params.layout.lanes, laneMin = lanes[0].minY, laneMax = lanes[lanes.length - 1].maxY;
      if (!close(slabs[0].bbox.min[1], laneMin) || !close(slabs[n - 1].bbox.max[1], laneMax)) return '空心板横向范围未覆盖车道区';
      for (let i = 0; i < n - 1; i++) {
        const gap = slabs[i + 1].bbox.min[1] - slabs[i].bbox.max[1];
        if (!close(gap, m.params.wet_joint_width_mm)) return `第 ${i + 1}/${i + 2} 块间湿接缝宽度不符`;
        const j = joints.find(x => close(x.bbox.min[1], slabs[i].bbox.max[1]));
        if (!j) return `缺少第 ${i + 1} 道湿接缝`;
      }
      return '';
    }, sceneIs('H'));
    add('H02', 'H 空心板：每个单元包含位于自身 bbox 内的纵向 void 孔洞记录', m => {
      const slabs = byType('hollow_slab'), voids = m.openings.filter(o => o.type === 'void');
      if (voids.length < slabs.length) return 'void 数量少于空心板单元数';
      for (const s of slabs) {
        const vs = voids.filter(o => o.host === s.id);
        if (!vs.length) return s.id + ' 缺少 void';
        for (const o of vs) {
          if (!o.through) return o.id + ' 未标记 through';
          if (!(o.min[0] >= s.bbox.min[0] - TOL && o.max[0] <= s.bbox.max[0] + TOL && o.min[1] >= s.bbox.min[1] - TOL && o.max[1] <= s.bbox.max[1] + TOL && o.min[2] > s.bbox.min[2] && o.max[2] < s.bbox.max[2])) return o.id + ' 超出单元 bbox 或未留壁厚';
        }
        if (!rels.some(r => r.type === 'opening_in' && r.from === vs[0].id && r.to === s.id)) return s.id + ' void 缺少 opening_in 关系';
      }
      return '';
    }, sceneIs('H'));
    add('H03', 'H 空心板：每块板两端各 1 个支座并由桥台支承，共 2N 个', m => {
      const slabs = byType('hollow_slab'), bs = byType('bearing');
      if (bs.length !== slabs.length * 2) return `支座数 ${bs.length} != ${slabs.length * 2}`;
      for (const s of slabs) {
        const sup = rels.filter(r => r.type === 'support' && r.from === s.id && r.contact === 'bearing');
        if (sup.length !== 2) return s.id + ' 支座数不是 2';
        if (sup.some(r => !byId.get(r.to).id.includes('ABUT'))) return s.id + ' 存在非桥台支座';
      }
      return '';
    }, sceneIs('H'));
    add('H04', 'H 空心板：单跨无墩、截面族为 hollow、板深与参数一致', m => {
      if (m.params.layout.spans_mm.length !== 1) return 'H 场景应为单跨';
      if (byType('pier').length) return 'H 场景不应含桥墩';
      if (m.meta.structural_system !== 'simply_supported') return 'structural_system 非 simply_supported';
      const bad = byType('hollow_slab').filter(s => s.attrs.section_family !== 'hollow' || !close(s.bbox.max[2] - s.bbox.min[2], m.params.hollow_slab_depth_mm));
      return bad.length ? '空心板截面族/深度错误: ' + bad.slice(0, 2).map(x => x.id).join(',') : '';
    }, sceneIs('H'));

    /* ===== 拱桥通用 ===== */
    add('ARCH01', '拱轴线样本满足声明的 circle/parabola/catenary 方程（误差 ≤ 1 mm）', m => {
      const ag = m.params.arch_geometry;
      if (!ag) return '缺少 arch_geometry';
      const pts = ag.sample_points_rel, span = ag.span_mm, rise = ag.rise_mm, half = span / 2;
      if (!pts || pts.length !== ag.segments + 1) return '轴线样本数错误';
      if (!close(pts[0][0], -half) || !close(pts[0][1], 0, 1) || !close(pts[pts.length - 1][0], half) || !close(pts[pts.length - 1][1], 0, 1)) return '起拱点/端点坐标错误';
      const crown = pts.reduce((a, b) => b[1] > a[1] ? b : a, pts[0]);
      if (!close(crown[0], 0, 1) || !close(crown[1], rise, 1)) return '拱顶未达矢高';
      if (ag.axis_type === 'circle') {
        const R = (span * span / 4 + rise * rise) / (2 * rise), cZ = rise - R;
        for (const [x, z] of pts) if (!close(Math.hypot(x, z - cZ), R, 1.0)) return '圆弧拱轴线偏离圆弧方程';
      } else if (ag.axis_type === 'parabola') {
        for (const [x, z] of pts) { const ez = rise * (1 - x * x / (half * half)); if (!close(z, ez, 1.0)) return '抛物线拱轴线偏离抛物线方程'; }
      } else if (ag.axis_type === 'catenary') {
        let lo = 1e-3, hi = half * 1000;
        for (let i = 0; i < 100; i++) { const mid = (lo + hi) / 2; if (mid * (Math.cosh(half / mid) - 1) - rise > 0) lo = mid; else hi = mid; }
        const a = (lo + hi) / 2;
        for (const [x, z] of pts) { const ez = rise - a * (Math.cosh(x / a) - 1); if (!close(z, ez, 1.0)) return '悬链线拱轴线偏离悬链线方程'; }
      } else return '未知 arch_axis 类型';
      return '';
    }, bridgeIs('arch'));
    add('ARCH02', '矢高/矢跨比与桥梁跨度配置一致', m => {
      const ag = m.params.arch_geometry, span = m.params.layout.spans_mm[0];
      if (!close(ag.span_mm, span)) return 'arch_geometry.span 与跨径不符';
      if (!close(ag.rise_mm, span * m.params.rise_ratio, 1)) return '矢高不等于 跨径×矢跨比';
      if (!close(ag.rise_span_ratio, m.params.rise_ratio, 1e-6)) return '矢跨比记录不一致';
      return '';
    }, bridgeIs('arch'));
    add('ARCH03', '两片拱肋共 2N 个旋转拱段，位置沿拱轴线且尺寸层厚一致', m => {
      const ag = m.params.arch_geometry, N = m.params.arch_segments, ribCount = m.params.rib_count || 2;
      const segs = byType('arch_rib_segment');
      if (segs.length !== ribCount * N) return `拱段数 ${segs.length} != ${ribCount * N}`;
      const ribYs = [...new Set(segs.map(s => Math.round(s.center[1])))].sort((a, b) => a - b);
      if (ribYs.length !== ribCount) return '拱肋片数/横向位置错误';
      for (const s of segs) {
        if (s.geometry_kind !== 'arch_segment' || !Array.isArray(s.rotation_rad)) return s.id + ' 不是旋转拱段';
        if (!close(s.size[2], m.params.arch_ring_thickness_mm) || !close(s.size[1], m.params.arch_ring_width_mm)) return s.id + ' 拱圈截面尺寸不符';
        if (!ribYs.some(y => close(s.center[1], y))) return s.id + ' 横向未落在拱肋平面';
        const t = Math.max(0, Math.min(1, (s.center[0] - m.params.layout.abutment_thickness_mm) / ag.span_mm));
        const interval = ag.sample_points_rel;
        const idx = Math.min(N - 1, Math.floor(t * N));
        const f = (s.center[0] - (m.params.layout.abutment_thickness_mm + ag.span_mm / 2 + interval[idx][0])) / Math.max(1e-6, interval[idx + 1][0] - interval[idx][0]);
        const ez = ag.springing_center_z_mm + interval[idx][1] + (interval[idx + 1][1] - interval[idx][1]) * f;
        if (!close(s.center[2], ez, 8)) return s.id + ' 中心未沿拱轴线';
      }
      return '';
    }, bridgeIs('arch'));
    add('ARCH04', '每片拱肋首尾拱段均以 springing 接触支承于左右桥台', m => {
      for (let r = 1; r <= (m.params.rib_count || 2); r++) {
        const ids = ['ARCH-RIB-' + r + '-SEG-01', 'ARCH-RIB-' + r + '-SEG-' + String(m.params.arch_segments).padStart(2, '0')];
        const relL = rels.find(x => x.type === 'support' && x.from === ids[0] && x.contact === 'springing' && x.to.includes('LEFT'));
        const relR = rels.find(x => x.type === 'support' && x.from === ids[1] && x.contact === 'springing' && x.to.includes('RIGHT'));
        if (!relL || !relR) return '拱肋 ' + r + ' 起拱点支承关系缺失';
        if (!structural(byId.get(relL.to)) || !structural(byId.get(relR.to))) return '拱脚未支承于结构桥台';
      }
      return '';
    }, bridgeIs('arch'));
    add('ARCH05', '每片拱肋相邻拱段均有 connect joint 拼接关系（N-1 条/片）', m => {
      const N = m.params.arch_segments, ribCount = m.params.rib_count || 2;
      for (let r = 1; r <= ribCount; r++) {
        for (let i = 2; i <= N; i++) {
          const cur = 'ARCH-RIB-' + r + '-SEG-' + String(i).padStart(2, '0'), prev = 'ARCH-RIB-' + r + '-SEG-' + String(i - 1).padStart(2, '0');
          if (!rels.some(x => x.type === 'connect' && x.from === cur && x.to === prev && x.contact === 'joint')) return cur + ' 与前段缺少 joint 拼接';
        }
      }
      return '';
    }, bridgeIs('arch'));
    add('ARCH06', '拱桥桥面板覆盖全桥、两端由桥台支承，桥台置于扩大基础上', m => {
      const l = m.params.layout, decks = byType('deck_slab');
      if (decks.length !== 1) return '桥面板数量错误';
      const d = decks[0];
      if (!close(d.bbox.min[0], 0) || !close(d.bbox.max[0], l.total_bridge_length_mm)) return '桥面板未覆盖全桥长';
      const abutments = byType('abutment');
      if (abutments.length !== 2) return '桥台数量错误';
      for (const a of abutments) {
        if (!rels.some(r => r.type === 'support' && r.from === d.id && r.to === a.id)) return d.id + ' 未支承于 ' + a.id;
        if (!rels.some(r => r.type === 'support' && r.from === a.id && byId.get(r.to) && byId.get(r.to).type === 'foundation')) return a.id + ' 未支承于基础';
      }
      return '';
    }, bridgeIs('arch'));
    add('ARCH07', '拱上构件不与桥面板重叠且都位于桥面以下（结构几何层次）', m => {
      const deck = byType('deck_slab')[0];
      const bad = m.components.filter(c => c.type === 'arch_rib_segment' || c.type === 'spandrel_column' || c.type === 'spandrel_arch_segment')
        .filter(c => c.bbox.max[2] > deck.bbox.min[2] + 12);
      return bad.length ? '拱上构件穿入桥面板: ' + bad.slice(0, 3).map(c => c.id).join(',') : '';
    }, bridgeIs('arch'));

    /* ===== A 实腹式拱桥 ===== */
    add('AS01', 'A 实腹式拱：存在填充墙 slices，无拱上立柱', m => {
      if (m.params.layout && m.params.subtype !== 'solid_spandrel_arch') return '子类型不符';
      if (byType('spandrel_fill').length < 4) return '实腹填充 slices 少于 4';
      if (byType('spandrel_column').length) return '实腹式不应含拱上立柱';
      if (m.zones[0] && m.zones[0].style !== 'solid_spandrel') return 'zone style 非 solid_spandrel';
      return '';
    }, sceneIs('A'));
    add('AS02', 'A 实腹式拱：填充块位于拱圈上方/桥面下方，并由拱圈支承、支承桥面板', m => {
      const fills = byType('spandrel_fill'), deck = byType('deck_slab')[0], springZ = m.params.arch_geometry.springing_center_z_mm;
      if (!deck) return '缺少桥面板';
      for (const f of fills) {
        if (!(f.bbox.min[2] > springZ)) return f.id + ' 底部低于起拱点，几何异常';
        if (!close(f.bbox.max[2], deck.bbox.min[2])) return f.id + ' 顶面未贴桥面板底';
        const sup = rels.filter(r => r.type === 'support' && r.from === f.id && byId.get(r.to) && byId.get(r.to).type === 'arch_rib_segment');
        if (sup.length < 2) return f.id + ' 未由两片拱圈支承';
        if (!rels.some(r => r.type === 'support' && r.from === deck.id && r.to === f.id)) return f.id + ' 未支承桥面板';
      }
      return '';
    }, sceneIs('A'));
    add('AS03', 'A 实腹式拱：填充 slices 沿跨径有序覆盖', m => {
      const fills = byType('spandrel_fill').slice().sort((a, b) => a.bbox.min[0] - b.bbox.min[0]);
      for (let i = 1; i < fills.length; i++) {
        if (!(fills[i].bbox.min[0] >= fills[i - 1].bbox.max[0] - TOL)) return '填充 slices 重叠或顺序错误';
      }
      if (!close(fills[0].bbox.min[0], m.params.layout.abutment_thickness_mm)) return '填充未从起拱侧开始';
      return '';
    }, sceneIs('A'));

    /* ===== P 空腹式拱桥 ===== */
    add('P01', 'P 空腹式拱：无实腹填充，拱上立柱成对存在，支承于拱圈并支承桥面板', m => {
      if (byType('spandrel_fill').length) return '空腹式不应含实腹填充';
      const cols = byType('spandrel_column'), deck = byType('deck_slab')[0];
      if (cols.length < 12) return `拱上立柱数量不足: ${cols.length}`;
      for (const c of cols) {
        const sup = rels.find(r => r.type === 'support' && r.from === c.id && byId.get(r.to) && byId.get(r.to).type === 'arch_rib_segment');
        if (!sup) return c.id + ' 未由主拱圈支承';
        if (!rels.some(r => r.type === 'support' && r.from === deck.id && r.to === c.id)) return c.id + ' 未支承桥面板';
        if (!(c.bbox.max[2] - c.bbox.min[2] > 200)) return c.id + ' 立柱高度异常';
      }
      if (m.zones[0] && m.zones[0].style !== 'open_spandrel') return 'zone style 非 open_spandrel';
      return '';
    }, sceneIs('P'));
    add('P02', 'P 空腹式拱：每对立柱处有横向联系并连接左右立柱', m => {
      const braces = byType('transverse_brace'), cols = byType('spandrel_column');
      if (!braces.length || braces.length * 2 !== cols.length) return '横向联系与立柱对数不匹配';
      for (const b of braces) {
        const con = rels.filter(r => r.type === 'connect' && r.from === b.id && byId.get(r.to) && byId.get(r.to).type === 'spandrel_column');
        if (con.length !== 2) return b.id + ' 未连接两片立柱';
      }
      return '';
    }, sceneIs('P'));
    add('P03', 'P 空腹式拱：腹拱分段连续且两端 springing 支承于拱上立柱', m => {
      const segs = byType('spandrel_arch_segment');
      if (segs.length < 8) return `腹拱分段不足: ${segs.length}`;
      const sides = [...new Set(segs.map(s => s.attrs.side))];
      if (sides.length !== 2) return '应存在左右两组腹拱';
      for (const side of sides) {
        for (let r = 1; r <= 2; r++) {
          const group = segs.filter(s => s.attrs.side === side && s.attrs.rib === r).sort((a, b) => a.attrs.segment - b.attrs.segment);
          if (group.length < 2) return `腹拱 ${side}/R${r} 分段不足`;
          const first = group[0], last = group[group.length - 1];
          if (!rels.some(x => x.type === 'support' && x.from === first.id && x.contact === 'springing' && byId.get(x.to) && byId.get(x.to).type === 'spandrel_column')) return first.id + ' 左脚支承缺失';
          if (!rels.some(x => x.type === 'support' && x.from === last.id && x.contact === 'springing' && byId.get(x.to) && byId.get(x.to).type === 'spandrel_column')) return last.id + ' 右脚支承缺失';
          for (let i = 1; i < group.length; i++) if (!rels.some(x => x.type === 'connect' && x.from === group[i].id && x.to === group[i - 1].id && x.contact === 'joint')) return group[i].id + ' 腹拱拼接缺失';
        }
      }
      return '';
    }, sceneIs('P'));
    add('P04', 'P 空腹式拱：立柱位于拱圈与桥面之间，横向联系位于桥面以下', m => {
      const deck = byType('deck_slab')[0], ag = m.params.arch_geometry;
      const bad = byType('spandrel_column').filter(c => !close(c.bbox.max[2], deck.bbox.min[2]) || !(c.bbox.min[2] > ag.springing_center_z_mm));
      if (bad.length) return '立柱标高异常: ' + bad.slice(0, 2).map(c => c.id).join(',');
      const badBrace = byType('transverse_brace').filter(b => b.bbox.max[2] > deck.bbox.min[2] + TOL);
      return badBrace.length ? '横向联系穿入桥面' : '';
    }, sceneIs('P'));

    /* ===== 通用桥面板支承 ===== */
    add('D01', '桥面板结构顶/底标高与铺装层关系正确（全场景）', m => {
      const l = m.params.layout, deck = byType('deck_slab')[0];
      if (!deck) return '缺少桥面板';
      if (!close(deck.bbox.max[2], l.deck_level_mm - m.params.surface_thickness_mm)) return '结构板顶与桥面标高关系不符';
      if (!close(deck.bbox.min[2], l.deck_soffit_level_mm)) return '结构板底与梁底标高不符';
      return '';
    });
    add('D02', '桥面系附属构件位于桥面板范围内且不参与支承（全场景）', m => {
      const l = m.params.layout, deck = byType('deck_slab')[0];
      const acc = m.components.filter(c => ['barrier', 'sidewalk', 'median', 'lane'].includes(c.type));
      if (!acc.length) return '缺少桥面系构件';
      for (const a of acc) {
        if (a.category !== 'non_structural') return a.id + ' 应为非结构';
        if (a.bbox.min[0] < deck.bbox.min[0] - TOL || a.bbox.max[0] > deck.bbox.max[0] + TOL) return a.id + ' 超出桥面纵向范围';
      }
      return '';
    });

    const results = [];
    for (const c of checks) {
      if (!c.applies(model)) {
        results.push({ id: c.id, name: c.name, status: 'NOT_APPLICABLE', error: '' });
        continue;
      }
      let err = '';
      try { err = c.fn(model) || ''; } catch (e) { err = 'check exception: ' + (e && e.message || e); }
      results.push({ id: c.id, name: c.name, status: err ? 'FAIL' : 'PASS', error: err });
    }
    const passed = results.filter(r => r.status === 'PASS').length;
    const failed = results.filter(r => r.status === 'FAIL').length;
    const na = results.filter(r => r.status === 'NOT_APPLICABLE').length;
    return { scene: model.sceneId, total: results.length, applicable: passed + failed, passed, failed, not_applicable: na, ok: failed === 0, results };
  }

  const api = { run };
  if (global.BRIDGEPARAMS) global.BRIDGEPARAMS.checks = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);

