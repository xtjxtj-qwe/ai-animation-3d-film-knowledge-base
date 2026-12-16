/* ARCH-19 楼盖模型检查（纯函数，无写入、无随机）。
 * 状态：PASS / FAIL / NOT_APPLICABLE；NOT_APPLICABLE 永不计入 PASS；必需构件缺失直接 FAIL。
 */
(function (global) {
  'use strict';
  const ARCHKB = (global.ARCHKB = global.ARCHKB || {});
  const isNode = typeof module !== 'undefined' && module.exports;
  const P = isNode ? require('../../config/floor_system.js') : ARCHKB.floorParams;
  const C = isNode ? require('../core/classifier.js') : ARCHKB.classifier19;
  const TOL = 0.5;
  const close = (a, b, tol = TOL) => Math.abs(a - b) <= tol;
  const overlap1D = (a0, a1, b0, b1) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  const overlapArea = (a, b) => overlap1D(a.bbox.min[0], a.bbox.max[0], b.bbox.min[0], b.bbox.max[0]) * overlap1D(a.bbox.min[1], a.bbox.max[1], b.bbox.min[1], b.bbox.max[1]);

  function run(model) {
    const comps = model.components || [], rels = model.relations || [], openings = model.openings || [];
    const byId = new Map(comps.map(c => [c.id, c]));
    const has = id => byId.has(id);
    const byType = t => comps.filter(c => c.type === t);
    const byZone = z => comps.filter(c => c.zone === z);
    const relExists = (kind, from, to) => rels.some(r => r.kind === kind && (from == null || r.from === from) && (to == null || r.to === to));
    const supTo = id => rels.filter(r => r.kind === 'support' && r.from === id).map(r => r.to);
    const supportsFrom = id => rels.filter(r => r.kind === 'support' && r.to === id).map(r => r.from);
    const need = (ids, label) => {
      const miss = ids.filter(id => !has(id));
      return miss.length ? { err: `${label} 必需构件缺失: ${miss.join(',')}` } : null;
    };
    const scene = model.sceneId, ps = model.params;
    const checks = [];
    const add = (id, name, fn, applies) => checks.push({ id, name, fn, applies: applies || (() => true) });

    /* ===== 通用 ===== */
    add('OV01', '数据层 schema/单位/等级/坐标系正确',
      m => m.meta.schema === 'arch19-floor-v1' && m.meta.units === 'mm' && m.meta.grading_ceiling === 'STRUCTURE_VALIDATED' && m.meta.coordinate_system === 'right-handed-z-up' ? '' : 'schema/单位/等级/坐标系不符');
    add('OV02', '构件 ID 唯一且关系引用均存在', m => {
      const ids = m.components.map(c => c.id);
      if (new Set(ids).size !== ids.length) return '构件 ID 重复';
      const badRel = m.relations.filter(r => !m.components.some(c => c.id === r.from) && !m.openings.some(o => o.id === r.from)).concat(
        m.relations.filter(r => !m.components.some(c => c.id === r.to) && !m.openings.some(o => o.id === r.to)));
      return badRel.length ? '关系引用缺失: ' + badRel.slice(0, 3).map(r => r.id).join(',') : '';
    });
    add('OV03', '所有构件 bbox 与尺寸有效（非退化、单位量级合理）', m => {
      const bad = m.components.filter(c => !c.bbox || c.bbox.min.some((v, i) => !Number.isFinite(v) || !(v < c.bbox.max[i])) || c.size.some(s => !(s > 0) || s > 50000) ||
        c.size.some((s, i) => !close(s, c.bbox.max[i] - c.bbox.min[i])));
      return bad.length ? '无效 bbox: ' + bad.slice(0, 3).map(c => c.id).join(',') : '';
    });
    add('OV04', '真实性/教学假设标签完整', m => {
      const bad = m.components.filter(c => !(c.attrs && (c.attrs.teaching_assumption === true || c.attrs.visual_only === true)));
      return bad.length ? '缺教学假设/visual 标签: ' + bad.slice(0, 3).map(c => c.id).join(',') : '';
    });
    add('OV05', '结构/非结构构件分类正确，非结构不得充当支承构件', m => {
      const allowed = new Set(['structural', 'non_structural']);
      const bad = m.components.filter(c => !allowed.has(c.category) || (c.category === 'structural') !== (c.attrs.structural === true));
      if (bad.length) return '分类标签不一致: ' + bad.slice(0, 3).map(c => c.id).join(',');
      const nonSup = m.relations.filter(r => r.kind === 'support' && byId.has(r.from) && byId.get(r.from).category === 'non_structural');
      return nonSup.length ? '非结构构件作为支承源: ' + nonSup.slice(0, 3).map(r => r.from).join(',') : '';
    });
    add('OV06', '参数化模型含确定性哈希且无越级等级', m => {
      if (!/^[0-9a-f]{8}$/.test(m.hash || '') || !/^[0-9a-f]{8}$/.test(m.hash_full || '')) return '缺确定性哈希';
      return /PHYSICS_VALIDATED|ENGINEERING_VALIDATED/.test(JSON.stringify(m.meta)) ? '等级越级' : '';
    });

    /* ===== A 梁板式 ===== */
    const sceneIs = s => m => m.sceneId === s;
    add('A01', 'A 主梁/次梁/边梁/柱/板必需构件齐全', m => {
      const miss = need(['A_SLAB', 'A_SCREED'], 'A 板/面层') || (byType('column').length !== (ps.nBayX + 1) * (ps.nBayY + 1) ? { err: 'A 柱数量与柱网不符' } : null)
        || (byType('main_beam').length !== ps.nBayY + 1 ? { err: 'A 主梁数量不符' } : null)
        || (byType('edge_beam').length !== 2 ? { err: 'A 边梁应为 2 根' } : null)
        || (byType('secondary_beam').length < 1 ? { err: 'A 至少应有 1 根次梁' } : null);
      return miss ? miss.err : '';
    }, sceneIs('A'));
    add('A02', 'A 梁顶与板顶齐平、板底高于梁底（梁板高度关系）', m => {
      const slab = byId.get('A_SLAB'); const beams = byType('main_beam').concat(byType('secondary_beam'), byType('edge_beam'));
      const bad = beams.filter(b => !close(b.bbox.max[2], slab.bbox.max[2]) || !(slab.bbox.min[2] > b.bbox.min[2] + 1));
      return bad.length ? '梁板标高关系错误: ' + bad.slice(0, 3).map(b => b.id).join(',') : '';
    }, sceneIs('A'));
    add('A03', 'A 传力关系完整：板→梁、次梁→主梁、主梁/边梁→柱', m => {
      const slabSup = supTo('A_SLAB');
      const needBeams = byType('main_beam').concat(byType('secondary_beam'), byType('edge_beam')).map(b => b.id);
      if (needBeams.some(id => !slabSup.includes(id))) return '板未与全部梁建立支承关系';
      for (const s of byType('secondary_beam')) for (const mb of byType('main_beam')) if (!relExists('support', s.id, mb.id)) return `次梁 ${s.id} 未支承于主梁 ${mb.id}`;
      for (const mb of byType('main_beam')) if (!rels.some(r => r.kind === 'support' && r.from === mb.id && byId.get(r.to) && byId.get(r.to).type === 'column')) return `${mb.id} 未支承于柱`;
      for (const eb of byType('edge_beam')) if (!rels.some(r => r.kind === 'support' && r.from === eb.id && byId.get(r.to) && byId.get(r.to).type === 'column')) return `${eb.id} 未支承于柱`;
      return '';
    }, sceneIs('A'));
    add('A04', 'A 梁柱几何对位：柱位于主梁/边梁下方且柱顶接触梁底', m => {
      const cols = byType('column'); const beams = byType('main_beam').concat(byType('edge_beam'));
      for (const c of cols) {
        const supportBeams = rels.filter(r => r.kind === 'support' && r.to === c.id && byId.get(r.from) && byId.get(r.from).type.includes('beam')).map(r => byId.get(r.from));
        if (!supportBeams.length) return `柱 ${c.id} 上方无梁`;
        for (const b of supportBeams) {
          const within = c.center[0] >= b.bbox.min[0] - TOL && c.center[0] <= b.bbox.max[0] + TOL && c.center[1] >= b.bbox.min[1] - TOL && c.center[1] <= b.bbox.max[1] + TOL;
          if (!within || !close(c.bbox.max[2], b.bbox.min[2])) return `柱 ${c.id} 与梁 ${b.id} 对位/标高错误`;
        }
      }
      return '';
    }, sceneIs('A'));
    add('A05', 'A 楼板洞口位于板内、避让梁柱且面积占比合理', m => {
      const slab = byId.get('A_SLAB'); const beams = byType('main_beam').concat(byType('secondary_beam'), byType('edge_beam')); const cols = byType('column');
      if (!m.openings.length) return '缺楼板洞口样本';
      let area = 0;
      for (const o of m.openings) {
        if (o.host !== 'A_SLAB') return `洞口 ${o.id} 未挂接到楼板`;
        const inside = o.min[0] >= slab.bbox.min[0] && o.max[0] <= slab.bbox.max[0] && o.min[1] >= slab.bbox.min[1] && o.max[1] <= slab.bbox.max[1];
        if (!inside) return `洞口 ${o.id} 超出楼板边界`;
        const fake = { bbox: { min: o.min, max: o.max } };
        for (const b of beams.concat(cols)) if (overlapArea(fake, b) > 0) return `洞口 ${o.id} 与 ${b.id} 冲突`;
        area += (o.max[0] - o.min[0]) * (o.max[1] - o.min[1]);
      }
      const ratio = area / ((slab.bbox.max[0] - slab.bbox.min[0]) * (slab.bbox.max[1] - slab.bbox.min[1]));
      return ratio > 0.25 ? `洞口总面积占比过大 ${ratio.toFixed(3)}` : '';
    }, sceneIs('A'));
    add('A06', 'A 板厚/柱网/梁截面来自唯一参数源', m => {
      const slab = byId.get('A_SLAB');
      if (!close(slab.size[2], ps.slabT)) return '板厚与配置不符';
      const mb = byType('main_beam')[0];
      if (!mb || !close(mb.size[2], ps.mainH) || !close(mb.size[0], ps.bayX * ps.nBayX)) return '主梁高度/跨度与配置不符';
      if (!byType('screed').every(c => c.category === 'non_structural' && close(c.bbox.min[2], slab.bbox.max[2]))) return '非结构面层错位或分类错误';
      return '';
    }, sceneIs('A'));

    /* ===== B 单/双向板 ===== */
    add('B01', 'B 全部对比板与角柱构件齐全', m => {
      if (m.zones.length !== ps.panels.length) return '板对比区数量与配置不符';
      for (const z of m.zones) {
        if (!has(`B_${z.panel_id}_SLAB`)) return `缺板 ${z.panel_id}`;
        const cols = byZone(z.id).filter(c => c.type === 'column');
        if (cols.length < 2) return `${z.id} 角柱数量不足`;
      }
      return '';
    }, sceneIs('B'));
    add('B02', 'B 每块板的每条支承边均有对应方向边梁且建立支承关系', m => {
      for (const panel of ps.panels) {
        const zid = `B_${panel.id}`;
        for (const e of panel.support_edges) {
          const id = `B_${panel.id}_BEAM_${e}`;
          if (!has(id)) return `面板 ${panel.id} 缺 ${e} 支承边梁`;
          const b = byId.get(id);
          const expectAxis = (e === 'N' || e === 'S') ? 'X' : 'Y';
          if (b.attrs.axis !== expectAxis) return `${id} 方向错误`;
          if (!relExists('support', `B_${panel.id}_SLAB`, id)) return `板 ${panel.id} 未与 ${id} 建立支承关系`;
          const bm = rels.filter(r => r.kind === 'support' && r.from === id && byId.get(r.to) && byId.get(r.to).type === 'column');
          if (bm.length < 2) return `${id} 支承柱不足`;
        }
        const beamEdges = byZone(zid).filter(c => c.type === 'edge_beam').length;
        if (beamEdges !== panel.support_edges.length) return `${zid} 边梁数量与支承边不一致`;
      }
      return '';
    }, sceneIs('B'));
    add('B03', 'B 板厚、长宽尺寸与参数变体一致且梁顶与板顶齐平', m => {
      for (const panel of ps.panels) {
        const slab = byId.get(`B_${panel.id}_SLAB`);
        const dx = slab.bbox.max[0] - slab.bbox.min[0], dy = slab.bbox.max[1] - slab.bbox.min[1], dz = slab.bbox.max[2] - slab.bbox.min[2];
        if (!close(dx, panel.lx) || !close(dy, panel.ly) || !close(dz, ps.slabT)) return `${panel.id} 尺寸/板厚与参数不符`;
        const beams = byZone(`B_${panel.id}`).filter(c => c.type === 'edge_beam');
        if (beams.some(b => !close(b.bbox.max[2], slab.bbox.max[2]))) return `${panel.id} 边梁与板顶未齐平`;
      }
      return '';
    }, sceneIs('B'));
    add('B04', 'B 板型判别器联合支承条件/连续性/长短跨比判定正确', m => {
      for (const panel of ps.panels) {
        const slab = byId.get(`B_${panel.id}_SLAB`);
        const res = C.classifyPanel({ lx: panel.lx, ly: panel.ly, support_edges: panel.support_edges, continuity: panel.continuity });
        if (res.type !== panel.expected) return `${panel.id} 判别=${res.type} 期望=${panel.expected}`;
        if (slab.attrs.expected_class !== res.type) return `${panel.id} 模型标签与判别器不一致`;
        if (!res.thresholdAuxiliary) return `${panel.id} 阈值未标注为教学辅助`;
        if (!Array.isArray(panel.continuity) || panel.continuity.length === 0 && panel.support_edges.length === 4 && res.type === 'two_way' && panel.id !== 'TW_1_1_FOUR_EDGE') return `${panel.id} 连续性信息丢失`;
      }
      return '';
    }, sceneIs('B'));

    /* ===== C 肋梁/井字/密肋 ===== */
    const ribZones = () => [['ONE_WAY', ps.oneWay, 'one_way_rib'], ['WAFFLE', ps.waffle, 'waffle'], ['DENSE', ps.dense, 'dense_rib']];
    add('C01', 'C 三个肋梁区（单向肋/井字/密肋）构件齐全', m => {
      for (const [key, , kind] of ribZones()) {
        const z = `C_${key}`;
        if (!m.zones.some(x => x.id === z && x.kind === kind)) return `缺 ${z} 区`;
        for (const id of [`C_${key}_PANEL`, `C_${key}_BORDER_S`, `C_${key}_BORDER_N`, `C_${key}_BORDER_W`, `C_${key}_BORDER_E`]) if (!has(id)) return `缺 ${id}`;
        if (byType('rib').filter(r => r.zone === z).length < 2) return `${z} 肋梁数量不足`;
        if (byZone(z).filter(c => c.type === 'column').length !== 4) return `${z} 角柱数量错误`;
      }
      return '';
    }, sceneIs('C'));
    add('C02', 'C 肋间距/肋高/肋宽与参数变体一致且数量正确', m => {
      for (const [key, cfg] of ribZones()) {
        const z = `C_${key}`;
        const ribs = byType('rib').filter(r => r.zone === z);
        const alongY = ribs.filter(r => r.attrs.axis === 'Y');
        const alongX = ribs.filter(r => r.attrs.axis === 'X');
        const along = cfg.ribsAlong || 'both';
        const expY = (along === 'Y' || along === 'both') ? Math.floor(cfg.spanX / cfg.ribSpacing) - 1 : 0;
        const expX = (along === 'X' || along === 'both') ? Math.floor(cfg.spanY / cfg.ribSpacing) - 1 : 0;
        if (alongY.length !== expY || alongX.length !== expX) return `${z} 肋梁数量不符 Y=${alongY.length}/${expY} X=${alongX.length}/${expX}`;
        for (const r of ribs) {
          const spacingDim = r.attrs.axis === 'Y' ? r.size[0] : r.size[1];
          const depth = r.bbox.max[2] - r.bbox.min[2];
          if (!close(spacingDim, cfg.ribB)) return `${r.id} 肋宽与配置不符`;
          if (!close(depth, cfg.ribH - ps.slabT)) return `${r.id} 肋高与配置不符`;
        }
      }
      return '';
    }, sceneIs('C'));
    add('C03', 'C 肋梁与面板几何关系：肋顶贴面板底、肋在边界内、面板厚度正确', m => {
      for (const [key, cfg] of ribZones()) {
        const z = `C_${key}`; const panel = byId.get(`C_${key}_PANEL`);
        if (!close(panel.size[2], ps.slabT)) return `${z} 面板厚度与配置不符`;
        const x0 = panel.bbox.min[0], x1 = panel.bbox.max[0], y0 = panel.bbox.min[1], y1 = panel.bbox.max[1];
        for (const r of byType('rib').filter(x => x.zone === z)) {
          if (!close(r.bbox.max[2], panel.bbox.min[2])) return `${r.id} 肋顶未贴面板底`;
          if (r.bbox.min[0] < x0 - TOL || r.bbox.max[0] > x1 + TOL || r.bbox.min[1] < y0 - TOL || r.bbox.max[1] > y1 + TOL) return `${r.id} 超出面板边界`;
          if (!close((r.bbox.max[2] - r.bbox.min[2]) + panel.size[2], cfg.ribH)) return `${r.id} 总肋高关系不成立`;
        }
      }
      return '';
    }, sceneIs('C'));
    add('C04', 'C 肋梁—面板—边界梁—角柱支承与连接关系完整', m => {
      for (const [key] of ribZones()) {
        const z = `C_${key}`; const panelId = `C_${key}_PANEL`;
        const ribs = byType('rib').filter(r => r.zone === z);
        for (const r of ribs) {
          if (!relExists('assembly', r.id, panelId) && !relExists('support', panelId, r.id)) return `${r.id} 与面板缺连接关系`;
          const expects = r.attrs.axis === 'Y' ? [`C_${key}_BORDER_S`, `C_${key}_BORDER_N`] : [`C_${key}_BORDER_W`, `C_${key}_BORDER_E`];
          if (!expects.every(b => relExists('support', r.id, b))) return `${r.id} 端部未支承于边界梁`;
        }
        for (const b of ['BORDER_S', 'BORDER_N', 'BORDER_W', 'BORDER_E']) {
          if (!relExists('support', panelId, `C_${key}_${b}`)) return `${panelId} 缺边界梁 ${b} 支承`;
        }
        const borderIds = ['BORDER_S', 'BORDER_N', 'BORDER_W', 'BORDER_E'].map(x => `C_${key}_${x}`);
        const colCounts = byZone(z).filter(c => c.type === 'column').map(c => rels.filter(r => r.kind === 'support' && r.from && borderIds.includes(r.from) && r.to === c.id).length);
        if (colCounts.some(n => n < 1)) return `${z} 存在未支承边界梁的角柱`;
      }
      return '';
    }, sceneIs('C'));

    /* ===== D 无梁楼盖 ===== */
    const flatZones = () => [['PLATE', 'flat_plate'], ['CAPITAL', 'flat_slab_capital'], ['DROP', 'flat_slab_drop']];
    add('D01', 'D 三个无梁区（Flat Plate/柱帽/局部加厚板）齐全且全场景无梁构件', m => {
      for (const [key, kind] of flatZones()) {
        if (!m.zones.some(z => z.id === `D_${key}` && z.kind === kind)) return `缺 ${kind} 区`;
        if (!has(`D_${key}_SLAB`)) return `缺 D_${key}_SLAB`;
      }
      if (m.components.some(c => /beam/i.test(c.type))) return '无梁楼盖中出现了梁构件';
      return '';
    }, sceneIs('D'));
    add('D02', 'D 柱板直接连接与柱帽/柱托板传力关系完整', m => {
      for (const [key, kind] of flatZones()) {
        const cols = byZone(`D_${key}`).filter(c => c.type === 'column');
        if (cols.length !== (ps.nBayX + 1) * (ps.nBayY + 1)) return `D_${key} 柱数错误`;
        const caps = byZone(`D_${key}`).filter(c => c.type === 'column_capital');
        const drops = byZone(`D_${key}`).filter(c => c.type === 'drop_panel');
        if (kind === 'flat_plate' && (caps.length || drops.length)) return 'Flat Plate 不应有柱帽/局部加厚板';
        if (kind === 'flat_slab_capital' && caps.length < 5) return '柱帽区柱帽数量不足';
        if (kind === 'flat_slab_drop' && drops.length < 1) return '局部加厚板区数量不足';
        for (const c of cols) {
          const sup = supTo(c.id);
          if (!sup.length) return `柱 ${c.id} 未直接或经柱帽/托板支承楼板`;
          if (kind === 'flat_slab_capital') {
            const cap = sup.map(id => byId.get(id)).find(x => x && x.type === 'column_capital');
            if (cap) { if (!relExists('support', cap.id, `D_${key}_SLAB`)) return `${cap.id} 未与楼板连接`; }
            else if (!sup.includes(`D_${key}_SLAB`)) return `柱 ${c.id} 缺柱帽且无直接支承`;
          }
          if (kind === 'flat_slab_drop') {
            const drop = sup.map(id => byId.get(id)).find(x => x && x.type === 'drop_panel');
            if (drop && !relExists('support', drop.id, `D_${key}_SLAB`)) return `${drop.id} 未与楼板连接`;
            if (!drop && !sup.includes(`D_${key}_SLAB`)) return `柱 ${c.id} 无有效支承对象`;
          }
          if (kind === 'flat_plate' && !sup.includes(`D_${key}_SLAB`)) return `柱 ${c.id} 未直接支承平板`;
        }
      }
      return '';
    }, sceneIs('D'));
    add('D03', 'D 柱帽/局部加厚板几何关系与参数正确（仅构造概念，非冲切验算）', m => {
      for (const [key, kind] of flatZones()) {
        const slab = byId.get(`D_${key}_SLAB`);
        if (!close(slab.size[2], ps.slabT)) return `D_${key} 板厚与配置不符`;
        if (kind === 'flat_slab_capital') {
          for (const cap of byZone(`D_${key}`).filter(c => c.type === 'column_capital')) {
            if (!close(cap.bbox.max[2], slab.bbox.min[2])) return `${cap.id} 柱帽顶未贴板底`;
            if (!close(cap.size[0], ps.capitalW) || !close(cap.size[1], ps.capitalW) || !close(cap.size[2], ps.capitalH)) return `${cap.id} 柱帽尺寸与参数不符`;
            const col = byId.get(cap.attrs.column);
            if (!col || !close(col.bbox.max[2], cap.bbox.min[2])) return `${cap.id} 柱顶未接触柱帽底`;
            if (!(ps.capitalW > ps.colW)) return '柱帽宽度应大于柱宽';
          }
        }
        if (kind === 'flat_slab_drop') {
          const drops = byZone(`D_${key}`).filter(c => c.type === 'drop_panel');
          if (drops.length !== 1) return '2×2 柱网教学模型应仅中央内柱设置 1 块局部加厚板';
          for (const d of drops) {
            if (!close(d.bbox.max[2], slab.bbox.max[2])) return `${d.id} 局部加厚板顶未与板顶齐平`;
            if (!close(d.size[2], ps.slabT + ps.dropT)) return `${d.id} 加厚总厚与参数不符`;
            if (!close(d.size[0], ps.dropSize) || !close(d.size[1], ps.dropSize)) return `${d.id} 加厚板平面尺寸与参数不符`;
            const col = byId.get(d.attrs.column);
            if (!col || !close(col.bbox.max[2], d.bbox.min[2])) return `${d.id} 柱顶未接触局部加厚板底`;
            if (!(col.center[0] > d.bbox.min[0] && col.center[0] < d.bbox.max[0] && col.center[1] > d.bbox.min[1] && col.center[1] < d.bbox.max[1])) return `${d.id} 未包围柱截面`;
          }
        }
      }
      return '';
    }, sceneIs('D'));

    /* ===== E 组合楼板 ===== */
    add('E01', 'E 钢梁/钢柱/压型钢板/肋/混凝土叠合层/栓钉齐全且数量正确', m => {
      const req = ['E_STEEL_COL_1', 'E_BEAM_S', 'E_BEAM_N', 'E_BEAM_W', 'E_BEAM_E', 'E_BEAM_MID', 'E_DECK_BASE', 'E_CONCRETE'];
      const miss = need(req, 'E 组合楼板'); if (miss) return miss.err;
      if (byType('steel_column').length !== 4) return '钢柱数量错误';
      const expRibs = Math.floor(ps.bayX * ps.nBayX / ps.deckRibSpacing);
      if (byType('deck_rib').length !== expRibs) return `压型钢板肋数 ${byType('deck_rib').length}/${expRibs}`;
      if (byType('shear_stud').length !== ps.studsPerBeam * 3) return `栓钉数量 ${byType('shear_stud').length}`;
      return '';
    }, sceneIs('E'));
    add('E02', 'E 钢柱—钢梁—压型钢板支承关系与标高正确', m => {
      const deck = byId.get('E_DECK_BASE');
      for (const bid of ['E_BEAM_S', 'E_BEAM_N', 'E_BEAM_W', 'E_BEAM_E', 'E_BEAM_MID']) {
        const b = byId.get(bid);
        if (!close(b.bbox.max[2], deck.bbox.min[2])) return `${bid} 顶面未承托压型钢板`;
        if (!relExists('support', 'E_DECK_BASE', bid)) return `压型钢板未与 ${bid} 建立支承关系`;
      }
      for (const c of byType('steel_column')) {
        const beams = rels.filter(r => r.kind === 'support' && r.to === c.id && byId.get(r.from) && byId.get(r.from).type === 'steel_beam').map(r => byId.get(r.from));
        if (beams.length < 2) return `${c.id} 支承钢梁不足`;
        if (beams.some(b => !close(c.bbox.max[2], b.bbox.min[2]))) return `${c.id} 柱顶与钢梁底标高不符`;
      }
      if (!relExists('support', 'E_BEAM_MID', 'E_BEAM_W') || !relExists('support', 'E_BEAM_MID', 'E_BEAM_E')) return '中间钢梁未支承于边梁';
      return '';
    }, sceneIs('E'));
    add('E03', 'E 压型钢板肋方向/分布/叠合层层次与厚度正确', m => {
      const deck = byId.get('E_DECK_BASE'), conc = byId.get('E_CONCRETE');
      const ribs = byType('deck_rib');
      const totalX = ps.bayX * ps.nBayX, totalY = ps.bayY * ps.nBayY;
      if (ribs.some(r => r.attrs.direction !== 'Y' || !(r.bbox.min[0] >= deck.bbox.min[0] && r.bbox.max[0] <= deck.bbox.max[0]))) return '压型钢板肋方向或范围错误';
      if (ribs.some(r => !close(r.bbox.min[2], deck.bbox.max[2]) || !close(r.size[2], ps.deckRibH))) return '压型钢板肋高度/起点错误';
      if (!close(conc.bbox.min[2], Math.max(...ribs.map(r => r.bbox.max[2]))) || !close(conc.size[2], ps.concreteT)) return '混凝土叠合层厚度或标高错误';
      if (!close(conc.size[0], totalX) || !close(conc.size[1], totalY)) return '叠合层未覆盖楼板平面';
      if (!relExists('assembly', 'E_CONCRETE', 'E_DECK_BASE')) return '缺混凝土—压型钢板组合关系';
      return '';
    }, sceneIs('E'));
    add('E04', 'E 栓钉锚固关系：焊于钢梁顶、伸入叠合层、连接关系完整', m => {
      const conc = byId.get('E_CONCRETE');
      const beamsWithStuds = new Set();
      for (const s of byType('shear_stud')) {
        if (!close(s.bbox.min[2], 0)) return `${s.id} 未焊于钢梁顶`;
        if (!(s.bbox.max[2] > conc.bbox.min[2] + TOL && s.bbox.max[2] <= conc.bbox.max[2] + TOL)) return `${s.id} 未伸入混凝土叠合层`;
        if (!relExists('support', s.id, s.attrs.beam)) return `${s.id} 缺钢梁锚固关系`;
        if (!relExists('embedded_in', s.id, 'E_CONCRETE')) return `${s.id} 缺 embedded_in 关系`;
        beamsWithStuds.add(s.attrs.beam);
      }
      for (const b of ['E_BEAM_S', 'E_BEAM_MID', 'E_BEAM_N']) if (!beamsWithStuds.has(b)) return `${b} 无栓钉`;
      return '';
    }, sceneIs('E'));

    /* ===== F 预制楼盖 ===== */
    add('F01', 'F 空心板/叠合板/支承梁/板缝/叠合层/密封件齐全且数量正确', m => {
      if (byType('precast_hollow_slab').length !== ps.hollowCount) return '空心板数量错误';
      if (byType('precast_composite_panel').length !== ps.compositePanels) return '叠合板预制底板数量错误';
      if (byType('joint_fill').length !== ps.jointCount) return `叠合板板缝数量错误`;
      for (const id of ['F_HOLLOW_BEAM_W', 'F_HOLLOW_BEAM_E', 'F_COMP_BEAM_W', 'F_COMP_BEAM_E', 'F_COMP_TOPPING']) if (!has(id)) return `缺 ${id}`;
      if (byType('joint_sealant').length !== ps.hollowCount - 1) return '空心板板缝密封数量错误';
      if (!byType('joint_sealant').every(c => c.category === 'non_structural')) return '板缝密封分类应为 non_structural';
      return '';
    }, sceneIs('F'));
    add('F02', 'F 空心板两端支承、支承长度与支承梁标高/关系正确', m => {
      const beams = ['F_HOLLOW_BEAM_W', 'F_HOLLOW_BEAM_E'].map(id => byId.get(id));
      for (const s of byType('precast_hollow_slab')) {
        if (!close(s.bbox.min[2], beams[0].bbox.max[2])) return `${s.id} 板底未落在支承梁顶`;
        for (const b of beams) {
          const ov = overlap1D(s.bbox.min[0], s.bbox.max[0], b.bbox.min[0], b.bbox.max[0]);
          const ovY = overlap1D(s.bbox.min[1], s.bbox.max[1], b.bbox.min[1], b.bbox.max[1]);
          if (ov + 1 < ps.hollowSupportLen || ovY + 1 < s.size[1] * 0.9) return `${s.id} 对 ${b.id} 支承长度不足 (${ov})`;
          if (!relExists('support', s.id, b.id)) return `${s.id} 缺对 ${b.id} 支承关系`;
        }
      }
      for (const b of ['F_HOLLOW_BEAM_W', 'F_HOLLOW_BEAM_E']) if (!rels.some(r => r.kind === 'support' && r.from === b && byId.get(r.to) && byId.get(r.to).type === 'column')) return `${b} 未支承于柱`;
      return '';
    }, sceneIs('F'));
    add('F03', 'F 空心板孔洞（void）数量、位置、覆盖层与边界正确', m => {
      const voids = m.openings.filter(o => o.type === 'void');
      if (voids.length !== ps.hollowCount * ps.hollowVoids) return `孔洞数量 ${voids.length}/${ps.hollowCount * ps.hollowVoids}`;
      for (const s of byType('precast_hollow_slab')) {
        const owned = voids.filter(v => v.host === s.id);
        if (owned.length !== ps.hollowVoids) return `${s.id} 孔洞数不符`;
        for (const v of owned) {
          if (v.shape !== 'cylinder' || !(v.radius > 0)) return `${v.id} 形状/半径无效`;
          const ry = v.radius, rz = v.radius;
          if (v.center[1] - ry < s.bbox.min[1] + 10 || v.center[1] + ry > s.bbox.max[1] - 10) return `${v.id} 水平保护层不足/越界`;
          if (v.center[2] - rz < s.bbox.min[2] + 10 || v.center[2] + rz > s.bbox.max[2] - 10) return `${v.id} 竖向保护层不足/越界`;
          if (v.length >= s.size[0]) return `${v.id} 贯穿长度异常`;
        }
      }
      return '';
    }, sceneIs('F'));
    add('F04', 'F 空心板板缝与叠合板板缝几何宽度正确、相邻关系完整', m => {
      const slabs = byType('precast_hollow_slab').sort((a, b) => a.bbox.min[1] - b.bbox.min[1]);
      for (let i = 1; i < slabs.length; i++) {
        const gap = slabs[i].bbox.min[1] - slabs[i - 1].bbox.max[1];
        if (!close(gap, ps.gap, 0.6)) return `空心板板缝 ${gap} 与配置 ${ps.gap} 不符`;
        if (gap <= 0) return '空心板发生碰撞重叠';
        if (!relExists('adjacent', slabs[i - 1].id, slabs[i].id)) return `空心板 ${i} 缺相邻关系`;
      }
      const panels = byType('precast_composite_panel').sort((a, b) => a.bbox.min[1] - b.bbox.min[1]);
      for (let i = 1; i < panels.length; i++) {
        const gap = panels[i].bbox.min[1] - panels[i - 1].bbox.max[1];
        if (!close(gap, ps.jointWidth, 0.6)) return `叠合板板缝 ${gap} 与配置 ${ps.jointWidth} 不符`;
      }
      for (const j of byType('joint_fill')) if (!close(j.size[1], ps.jointWidth)) return `${j.id} 板缝宽度与配置不符`;
      return '';
    }, sceneIs('F'));
    add('F05', 'F 叠合板预制底板支承、叠合层标高/覆盖及装配关系正确', m => {
      const topping = byId.get('F_COMP_TOPPING');
      const panels = byType('precast_composite_panel');
      if (!close(topping.bbox.min[2], ps.precastT) || !close(topping.size[2], ps.toppingT)) return '叠合层标高或厚度错误';
      for (const p of panels) {
        if (!close(p.size[2], ps.precastT)) return `${p.id} 预制底板厚度错误`;
        if (!close(p.bbox.max[2], topping.bbox.min[2])) return `${p.id} 顶面与叠合层底不接触`;
        for (const bid of ['F_COMP_BEAM_W', 'F_COMP_BEAM_E']) {
          const b = byId.get(bid);
          const ov = overlap1D(p.bbox.min[0], p.bbox.max[0], b.bbox.min[0], b.bbox.max[0]);
          if (ov + 1 < ps.hollowSupportLen) return `${p.id} 对 ${bid} 支承长度不足`;
          if (!close(p.bbox.min[2], b.bbox.max[2])) return `${p.id} 未落于 ${bid} 顶面`;
          if (!relExists('support', p.id, bid)) return `${p.id} 缺对 ${bid} 支承关系`;
        }
        if (!relExists('assembly', 'F_COMP_TOPPING', p.id)) return `${p.id} 缺叠合装配关系`;
      }
      for (const j of byType('joint_fill')) {
        if (!close(j.bbox.max[2], topping.bbox.min[2])) return `${j.id} 顶面与叠合层底不接触`;
        if (!relExists('assembly', 'F_COMP_TOPPING', j.id)) return `${j.id} 缺叠合装配关系`;
      }
      if (topping.bbox.min[0] > Math.min(...panels.map(p => p.bbox.min[0])) + TOL || topping.bbox.max[0] < Math.max(...panels.map(p => p.bbox.max[0])) - TOL) return '叠合层未覆盖底板平面';
      return '';
    }, sceneIs('F'));
    add('F06', 'F 叠合板区支承梁由柱支承且几何对位', m => {
      for (const bid of ['F_COMP_BEAM_W', 'F_COMP_BEAM_E']) {
        const b = byId.get(bid);
        const cols = rels.filter(r => r.kind === 'support' && r.from === bid && byId.get(r.to) && byId.get(r.to).type === 'column').map(r => byId.get(r.to));
        if (cols.length < 2) return `${bid} 支承柱不足`;
        if (cols.some(c => !close(c.bbox.max[2], b.bbox.min[2]))) return `${bid} 与柱标高不符`;
      }
      return '';
    }, sceneIs('F'));

    const results = [];
    let passed = 0, failed = 0, na = 0;
    for (const c of checks) {
      const applicable = !!c.applies(model);
      if (!applicable) {
        na++;
        results.push({ id: c.id, name: c.name, status: 'NOT_APPLICABLE', ok: null, error: '' });
        continue;
      }
      let error = '';
      try { error = c.fn(model) || ''; } catch (e) { error = 'EXCEPTION: ' + (e && e.message || e); }
      const ok = error === '';
      if (ok) passed++; else failed++;
      results.push({ id: c.id, name: c.name, status: ok ? 'PASS' : 'FAIL', ok, error });
    }
    return { ok: failed === 0 && passed > 0, total: results.length, applicable: passed + failed, passed, failed, failedCount: failed, not_applicable: na, results };
  }

  const api = { run };
  ARCHKB.checks19 = api;
  if (isNode) module.exports = api;
})(typeof window !== 'undefined' ? window : globalThis);