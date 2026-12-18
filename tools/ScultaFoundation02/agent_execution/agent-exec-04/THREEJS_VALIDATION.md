# THREEJS_VALIDATION — Three.js GLTFLoader 解析（环节A：模板，待阶段B GLB 后执行）

## 当前状态：NOT_TESTED（阶段C 确认，无 GLB 可解析）

真实 Agent 未生成 GLB（Sculta CLI 被工具权限拒绝，见 `permission_blocker.txt` 与 SCULTA-GAP-050），因此未运行 Three.js GLTFLoader 解析。不虚报解析成功，更不宣称 WebGL 渲染通过。待 GLB 产出后按下方方式执行。

## 阶段C 执行方式（Three.js 0.160.0）

以 ESM 方式加载 `tools/ScultaFoundation01/.sculta-env/node_modules/three` 的 `GLTFLoader`，解析 `evidence/agent/flange_model.glb`，输出 `evidence/threejs/parse_result.json`。

Node headless 解析需提供 `file://` 或 ArrayBuffer 输入；不使用 WebGL 渲染。

## 检查项

- GLTFLoader 是否成功解析（parse_success）。
- Mesh 数量（mesh_count）。
- 包围盒尺寸（bbox，应为 100 × 100 × 12 mm 量级）。
- 解析警告与错误（原样记录）。

## 证据格式（`evidence/threejs/parse_result.json`）

```
parse_success: true
mesh_count: <int>
bbox: { min:[x,y,z], max:[x,y,z], size:[x,y,z] }
warnings: [...]
glb_path: "evidence/agent/flange_model.glb"
three_version: "0.160.0"
```

验证脚本（FIX-03 item 12）要求 `three_version === '0.160.0'`、`glb_path` 指向本次 GLB、`parse_success === true`、`mesh_count` 为数字、`bbox` 存在、`warnings` 为数组，才判 PASS。不得仅凭手工填写的布尔值判定通过。

## 明确边界

**GLTFLoader 解析成功 ≠ WebGL 渲染通过。** 本次不要求、也不得虚报 WebGL 光栅渲染结果。
