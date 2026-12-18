# THREEJS_VALIDATION — 阶段 D Three.js 0.160.0 GLTFLoader 真实解析

## 执行证据

| 项 | 值 |
|---|---|
| three 版本 | **0.160.0**（SCULTA 隔离环境 `.sculta-env/node_modules/three`，实测 package.json）|
| 命令 | `node scripts/parse_threejs.mjs` |
| 解析调用 | `GLTFLoader.parse(arrayBuffer)`（Node 环境，无浏览器/canvas）|
| 结构化结果 | `evidence/threejs/parse_result.json` |
| 运行日志 | `evidence/threejs/run.log` |

## 结果

| 项 | 值 |
|---|---|
| parse_success | true |
| mesh_count | 1（`flange`，material `steel`）|
| vertex_count | 2304 |
| triangle_count | 2328 |
| animations | 0 |
| warnings | []（空）|

## 判定

**PASS** — Three.js 0.160.0 GLTFLoader 真实解析本次 GLB 成功，网格/顶点/三角面数与 Blender、Sculta 三方一致。

**边界说明**：解析成功 ≠ WebGL 渲染成功。本次未启动浏览器、未创建 WebGL 上下文、未截图，**WebGL 渲染 = NOT_TESTED**。
