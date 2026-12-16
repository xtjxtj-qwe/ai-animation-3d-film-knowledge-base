/* ARCH-18 控制面板：纯原生 JS DOM，无 React / 无构建步骤。
 * 只调用 window.ARCH18 公开 API，不直接触碰模型或 Three.js。 */
(function () {
  'use strict';

  var SCENARIOS = [
    ['FULL', '完整综合 FULL'], ['SECTION', '剖切 SECTION'],
    ['WP_A', '卷材外防水 WP_A'], ['WP_B', '涂料+自防水 WP_B'],
    ['NODE_WALL_SLAB', '墙底交接节点'], ['NODE_JOINT', '施工缝/后浇带节点'],
    ['NODE_PIPE', '穿墙套管节点'],
    ['BACKFILL_BEFORE', '回填前'], ['BACKFILL_DURING', '回填中'], ['BACKFILL_AFTER', '回填后']
  ];
  var STAGE_FALLBACK = [
    '基坑开挖', '坑底处理', '垫层', '底板防水', '底板结构',
    '外墙', '顶板', '外墙防水及保护层', '分层回填', '地面恢复'
  ];
  var LAYERS = [
    ['structure', '结构'], ['waterproof', '防水'], ['node', '节点'], ['soil', '土层'],
    ['water', '地下水位'], ['backfill', '回填'], ['superstructure', '地上主体']
  ];
  var CAMERAS = [
    ['overview', '全景'], ['section', '剖轴测'], ['slab_node', '底板节点'],
    ['joint_node', '后浇带节点'], ['pipe_node', '穿墙管节点'], ['backfill', '回填分层'], ['plan', '俯视']
  ];

  function stageLabels() {
    try {
      var P = (window.ARCHKB || {}).basementParams || {};
      var arr = P.stages || [];
      if (arr.length) {
        return STAGE_FALLBACK.map(function (fb, i) {
          var s = arr[i];
          return s && (s.label || s.name || s.title) ? s.label || s.name || s.title : fb;
        });
      }
    } catch (e) { /* 用后备标签 */ }
    return STAGE_FALLBACK.slice();
  }

  function bootPanel() {
    var A = window.ARCH18;
    if (!A || !A.ready) return false;
    var host = document.getElementById('panel');
    if (!host) return true;

    var labels = stageLabels();
    var scenOpts = SCENARIOS.map(function (s) {
      return '<option value="' + s[0] + '">' + s[1] + '</option>';
    }).join('');
    var stageOpts = labels.map(function (l, i) {
      return '<option value="S' + String(i).padStart(2, '0') + '">S' + String(i).padStart(2, '0') + ' · ' + l + '</option>';
    }).join('');
    var chkOpts = LAYERS.map(function (l) {
      return '<label class="chk"><input type="checkbox" data-layer="' + l[0] + '" checked>' + l[1] + '</label>';
    }).join('');
    var camOpts = CAMERAS.map(function (c) {
      return '<button type="button" data-cam="' + c[0] + '">' + c[1] + '</button>';
    }).join('');

    host.innerHTML =
      '<h3>ARCH-18 控制面板</h3>' +
      '<div class="grp"><label class="blk">场景</label><select id="p-scenario">' + scenOpts + '</select></div>' +
      '<div class="grp"><label class="blk">施工阶段</label><select id="p-stage">' + stageOpts + '</select></div>' +
      '<div class="grp"><label class="blk">图层显隐</label>' + chkOpts + '</div>' +
      '<div class="grp"><label class="blk">剖切（世界坐标 m）</label>' +
      '<label class="chk"><input type="checkbox" id="p-cutx-on">X 向切面</label>' +
      '<input type="range" id="p-cutx" min="-20" max="20" step="0.5" value="0">' +
      '<label class="chk"><input type="checkbox" id="p-cuty-on">水平下扫</label>' +
      '<input type="range" id="p-cuty" min="-22" max="3" step="0.5" value="0">' +
      '<button type="button" id="p-cut-reset" style="margin-top:5px">关闭剖切</button></div>' +
      '<div class="grp"><label class="blk">相机预设</label><div class="btnrow">' + camOpts + '</div></div>';

    var $ = function (id) { return document.getElementById(id); };

    $('p-scenario').addEventListener('change', function (e) { A.setScenario(e.target.value); sync(); });
    $('p-stage').addEventListener('change', function (e) { A.setStage(e.target.value); sync(); });

    var chks = host.querySelectorAll('input[data-layer]');
    for (var i = 0; i < chks.length; i++) {
      chks[i].addEventListener('change', function (e) {
        A.setLayer(e.target.getAttribute('data-layer'), e.target.checked);
      });
    }

    var cxOn = $('p-cutx-on'), cx = $('p-cutx');
    var cyOn = $('p-cuty-on'), cy = $('p-cuty');
    cxOn.addEventListener('change', function () { A.setCut('x', cxOn.checked ? Number(cx.value) : null); });
    cx.addEventListener('input', function () {
      if (!cxOn.checked) { cxOn.checked = true; }
      A.setCut('x', Number(cx.value));
    });
    cyOn.addEventListener('change', function () { A.setCut('y', cyOn.checked ? Number(cy.value) : null); });
    cy.addEventListener('input', function () {
      if (!cyOn.checked) { cyOn.checked = true; }
      A.setCut('y', Number(cy.value));
    });
    $('p-cut-reset').addEventListener('click', function () {
      A.setCut('none'); cxOn.checked = false; cyOn.checked = false; sync();
    });

    var cams = host.querySelectorAll('button[data-cam]');
    for (var j = 0; j < cams.length; j++) {
      cams[j].addEventListener('click', function (e) {
        var name = e.target.getAttribute('data-cam');
        A.setCamera(name);
        sync();
      });
    }

    function sync() {
      var info = A.getInfo();
      $('p-scenario').value = info.scenario;
      $('p-stage').value = info.stage;
      var allChks = host.querySelectorAll('input[data-layer]');
      for (var i = 0; i < allChks.length; i++) {
        allChks[i].checked = !!info.layers[allChks[i].getAttribute('data-layer')];
      }
      cxOn.checked = info.cut.x != null;
      cyOn.checked = info.cut.y != null;
      if (info.cut.x != null) cx.value = info.cut.x;
      if (info.cut.y != null) cy.value = info.cut.y;
      var allCams = host.querySelectorAll('button[data-cam]');
      for (var k = 0; k < allCams.length; k++) {
        allCams[k].classList.toggle('on', allCams[k].getAttribute('data-cam') === info.view);
      }
    }
    sync();
    return true;
  }

  var tries = 0;
  var timer = setInterval(function () {
    tries++;
    if (bootPanel() || tries > 300) clearInterval(timer);
  }, 100);
  window.addEventListener('DOMContentLoaded', function () {
    if (!bootPanel()) {
      var t2 = setInterval(function () { if (bootPanel()) clearInterval(t2); }, 100);
    }
  });
})();
