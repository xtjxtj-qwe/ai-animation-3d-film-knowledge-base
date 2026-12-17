#!/usr/bin/env python3
"""Stage 29 成熟工具对照：Landlab 2.12.0（MIT）。
实际运行 Landlab PriorityFloodFlowRouter / FlowAccumulator，对比本阶段 Node 实现的：
1) 5x5 内部洼地填洼后的高程与填高体积；
2) 5x5 单调方网格 D8 汇流累积（内部单元）；
3) 4x4 非等距 dx=100 m / dy=200 m 的 D8 汇流累积（内部单元）。
运行示例（本机临时 venv）：
  %TEMP%\\tf04-tools-venv\\Scripts\\python.exe scripts/compare_landlab.py
"""
import json
import platform
import sys
from pathlib import Path

import numpy as np

try:
    import landlab
    from landlab import RasterModelGrid
    from landlab.components import FlowAccumulator, PriorityFloodFlowRouter
except Exception as e:  # pragma: no cover
    print(json.dumps({"ok": False, "error": "landlab_import_failed: " + repr(e)}))
    sys.exit(2)

EXP = Path(__file__).resolve().parents[1]
DATA = EXP / "data"
OUT = EXP / "validation" / "landlab_comparison.json"


def load(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def main():
    result = {
        "schema": "terrain-stage29-tool-comparison-v1",
        "tool": "Landlab",
        "license": "MIT",
        "official_url": "https://landlab.readthedocs.io/",
        "github_url": "https://github.com/landlab/landlab",
        "version": getattr(landlab, "__version__", "unknown"),
        "runtime": {
            "python": sys.version.split()[0],
            "platform": platform.platform(),
            "numpy": np.__version__,
        },
        "method": "实际调用 RasterModelGrid(xy_spacing=(dx,dy)) + PriorityFloodFlowRouter(depression_handler='fill', epsilon=False) / FlowAccumulator(flow_director='D8')；非仅文档引用。",
        "checks": [],
    }

    def add(cid, title, expected, actual, passed):
        result["checks"].append({
            "id": cid, "title": title, "expected": expected, "actual": actual, "pass": bool(passed)
        })

    # 1) 5x5 pit fill comparison
    pit = load("compare_square_5x5.json")
    z = np.array(pit["elevation_south_to_north"], dtype=float)
    g = RasterModelGrid((pit["height"], pit["width"]), xy_spacing=(float(pit["dx_m"]), float(pit["dy_m"])))
    g.add_field("topographic__elevation", z.copy(), at="node")
    pf = PriorityFloodFlowRouter(g, flow_metric="D8", depression_handler="fill", update_flow_depressions=True, epsilon=False)
    pf.run_one_step()
    filled_ll = np.asarray(g.at_node["depression_free_elevation"]).reshape(pit["height"], pit["width"]).reshape(-1)
    filled_our = np.array(pit["our_results"]["priority_flood_filled"], dtype=float)
    volume_ll = float(((filled_ll - z) * pit["cellArea_m2"]).sum())
    diff_cells = int((filled_ll != z).sum())
    eq = bool(np.allclose(filled_ll, filled_our, atol=1e-12, rtol=0))
    add("LL-01", "5x5 内部洼地 Priority-Flood 后高程与填高体积",
        {"filled": pit["our_results"]["priority_flood_filled"], "changed_cells": 1, "fill_volume_m3": 400.0},
        {"filled": filled_ll.tolist(), "changed_cells": diff_cells, "fill_volume_m3": volume_ll, "equal_to_our": eq},
        eq and diff_cells == 1 and abs(volume_ll - 400.0) < 1e-9)

    # 2) 5x5 square slope D8 inner accumulation
    sl = load("compare_slope_5x5.json")
    z2 = np.array(sl["elevation_south_to_north"], dtype=float)
    g2 = RasterModelGrid((sl["height"], sl["width"]), xy_spacing=(float(sl["dx_m"]), float(sl["dy_m"])))
    g2.add_field("topographic__elevation", z2.copy(), at="node")
    fa2 = FlowAccumulator(g2, flow_director="D8")
    fa2.run_one_step()
    da2 = np.asarray(g2.at_node["drainage_area"]).reshape(sl["height"], sl["width"]) / float(sl["cellArea_m2"])
    our2 = np.array(sl["our_results"]["accumulation_cells"], dtype=float).reshape(sl["height"], sl["width"])
    inner2_our = our2[1:-1, 1:-1]
    inner2_ll = da2[1:-1, 1:-1]
    eq2 = bool(np.allclose(inner2_our, inner2_ll, atol=1e-9, rtol=0))
    add("LL-02", "5x5 方网格 D8 汇流累积（内部 3x3 单元，单位=cell count）",
        {"interior_cells": inner2_our.tolist(), "cellArea_m2": sl["cellArea_m2"]},
        {"interior_cells": inner2_ll.tolist(), "drainage_area_interior_m2": (inner2_ll * sl["cellArea_m2"]).tolist(), "equal_to_our": eq2},
        eq2)

    # 3) 4x4 nonuniform dx/dy D8 inner accumulation
    nu = load("compare_nonuniform_4x4.json")
    z3 = np.array(nu["elevation_south_to_north"], dtype=float)
    g3 = RasterModelGrid((nu["height"], nu["width"]), xy_spacing=(float(nu["dx_m"]), float(nu["dy_m"])))
    g3.add_field("topographic__elevation", z3.copy(), at="node")
    fa3 = FlowAccumulator(g3, flow_director="D8")
    fa3.run_one_step()
    da3 = np.asarray(g3.at_node["drainage_area"]).reshape(nu["height"], nu["width"]) / float(nu["cellArea_m2"])
    our3 = np.array(nu["our_results"]["accumulation_cells"], dtype=float).reshape(nu["height"], nu["width"])
    inner3_our = our3[1:-1, 1:-1]
    inner3_ll = da3[1:-1, 1:-1]
    eq3 = bool(np.allclose(inner3_our, inner3_ll, atol=1e-9, rtol=0))
    add("LL-03", "4x4 非等距 dx=100 m / dy=200 m D8 汇流累积（内部 2x2 单元）",
        {"interior_cells": inner3_our.tolist(), "dx_m": 100.0, "dy_m": 200.0, "cellArea_m2": 20000.0},
        {"dx_m": float(g3.dx), "dy_m": float(g3.dy), "interior_cells": inner3_ll.tolist(),
         "drainage_area_interior_m2": (inner3_ll * nu["cellArea_m2"]).tolist(), "equal_to_our": eq3},
        eq3 and float(g3.dx) == 100.0 and float(g3.dy) == 200.0)

    # 4) TASK-06: grid_nodes 控制面积权重的手工解析算例 + Landlab 节点/面积语义核对。
    #    注意：Landlab RasterModelGrid 的 cell_area_at_node 只把完整单元面积给 core 节点，
    #    边界节点为 0；本阶段 grid_nodes 采用角 1/4、边 1/2、内 1 的 Voronoi 控制面积。
    #    二者不是同一定义，不得因“内部节点都是 dx*dy”就宣布整体一致。
    dx4, dy4 = 10.0, 20.0
    W4, H4 = 3, 3
    A4 = dx4 * dy4
    manual_weights = []
    for j in range(H4):
        for i in range(W4):
            x_edge = i in (0, W4 - 1)
            y_edge = j in (0, H4 - 1)
            manual_weights.append(A4 / 4 if (x_edge and y_edge) else (A4 / 2 if (x_edge or y_edge) else A4))
    g4 = RasterModelGrid((H4, W4), xy_spacing=(dx4, dy4))
    ll_area_at_node = np.asarray(g4.cell_area_at_node, dtype=float)
    ll_core_area = float(ll_area_at_node[H4 // 2 * W4 + W4 // 2])
    ll_boundary_area = float(ll_area_at_node[0])
    ll_total = float(ll_area_at_node.sum())
    manual_total = float(sum(manual_weights))
    analytic_ok = (
        manual_weights[0] == A4 / 4 and manual_weights[1] == A4 / 2 and manual_weights[4] == A4
        and abs(manual_total - (W4 - 1) * (H4 - 1) * A4) < 1e-12
        and abs(manual_total - W4 * H4 * A4) > 1e-6
    )
    # Landlab 语义核对：core 节点与本阶段内部节点权重同为完整 A；边界为 0（与本阶段 1/4、1/2 不同）。
    semantics_recorded = (
        abs(ll_core_area - A4) < 1e-12 and ll_boundary_area == 0.0
        and abs(ll_total - (W4 - 2) * (H4 - 2) * A4) < 1e-12
        and abs(ll_total - manual_total) > 1e-6
    )
    add("LL-04", "grid_nodes 控制面积手工解析算例 + Landlab cell_area_at_node 语义核对（差异显式记录）",
        {
            "manual_node_weights_m2": manual_weights,
            "manual_total_m2": manual_total,
            "physical_footprint_m2": (W4 - 1) * (H4 - 1) * A4,
            "equal_weight_envelope_m2": W4 * H4 * A4,
            "definition": "corner=A/4, edge=A/2, interior=A (node-control/Voronoi partition)"
        },
        {
            "landlab_cell_area_at_node_m2": ll_area_at_node.reshape(H4, W4).tolist(),
            "landlab_core_area_m2": ll_core_area,
            "landlab_boundary_area_m2": ll_boundary_area,
            "landlab_total_m2": ll_total,
            "landlab_number_of_cells": int(g4.number_of_cells),
            "difference": "Landlab RasterModelGrid 仅 core 节点获得完整单元面积，边界节点为 0；本阶段为含边界的节点控制面积分区，总和控制物理足迹 (W-1)*(H-1)*A，而 Landlab 为 (W-2)*(H-2)*A。两者内部节点相同但整体定义不同，不宣布一致。",
            "analytic_ok": analytic_ok
        },
        analytic_ok and semantics_recorded)

    result["summary"] = {
        "total": len(result["checks"]),
        "passed": sum(1 for c in result["checks"] if c["pass"]),
        "failed": sum(1 for c in result["checks"] if not c["pass"]),
    }
    result["ok"] = result["summary"]["failed"] == 0
    result["cannot_prove"] = "仅对照这些小算例的填洼/内部 D8 汇流与节点面积定义；边界/平坦区策略和 Landlab 默认边界处理不同，Landlab cell_area_at_node 与本阶段 grid_nodes 控制面积为不同定义，不外推到真实流域水文精度。"
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(result, ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(json.dumps({"tool": "Landlab", "version": result["version"], "summary": result["summary"], "ok": result["ok"]}, ensure_ascii=False))
    sys.exit(0 if result["ok"] else 1)


if __name__ == "__main__":
    main()