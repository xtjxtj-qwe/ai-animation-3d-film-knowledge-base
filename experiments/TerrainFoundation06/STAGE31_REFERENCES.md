# STAGE 31 参考与工具状态

## 1. 沿用 Stage 28 引用（未重新核验全文）

- R-02 Musgrave et al. 1989：图形学 Hydraulic/Thermal Relaxation 历史用法；对应 Stage28 `STAGE28_ALGORITHMS.md` §2。
- R-03 Roering et al. 1999：坡面扩散/非线性输运；对应 §2.3。
- R-04 Jones et al. 2013：地貌学 thermal erosion / thermokarst 定义；本阶段明确不实现。
- R-05 Baum, Savage & Godt 2008；R-06 Baum, Godt & Savage 2010：无限斜坡 FS / TRIGRS 参考；对应 §6。

来源类型：Stage28 已核验条目的沿用；本阶段未新增外部论文、未安装外部工具。

## 2. 本地权威依据

- `experiments/TerrainFoundation03/STAGE28_ALGORITHMS.md` §2.1～§2.10、§6.1～§6.7：公式、术语边界与真实性说明。
- `experiments/TerrainFoundation04/STAGE29_DATA_CONTRACT.md`：非等距网格、节点控制面积、质量账本口径。只读复用 `src/grid_contract.js`。
- `experiments/TerrainFoundation05/`（Stage30 归档）：R0_RESEARCH 边界；不把研究当作物理验证。

## 3. 工具状态（如实记录）

| 工具 | 状态 | 版本/环境 | 结论 |
|---|---|---|---|
| Node.js | **实际运行** | v22.23.4 | 全部算法/测试由 Node 内置模块运行，零第三方包 |
| Landlab | 未安装/未运行 | – | 仅 Stage28/30 已有调研；本阶段不声称对照完成（GAP-199） |
| Badlands | 未安装/未运行 | – | 同上 |
| TRIGRS | 未安装/未运行 | – | 仅作为 FS 成熟模型参考，未实际对照 |
| Blender | 未安装 | `command -v blender` 不可用 | 未执行渲染；只提供同源 payload 与检查脚本 |
| Three.js | 未执行浏览器渲染 | 仓库其他实验存在 `three.min.js`，本阶段未安装/未引入 | 仅完成静态数据一致性检查（E-01～E-12） |

如后续需要实际安装/运行，须另行获得批准并记录版本、许可证、环境与失败原因；不得把未运行工具写成已完成对照。
