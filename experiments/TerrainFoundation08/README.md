# Stage 33 · ERO-05 冰川运动与冰川侵蚀

> 分支：`learning/terrain-foundation-08`（基线：Stage32 归档分支 `learning/terrain-foundation-07` HEAD `b4a9de7d637454105a6c7318a226e4d0f45a3625`）
> 阶段状态：**研究/模型设计完成（第一阶段），未写核心求解器，未做数值验证，等待独立审核；不归档、不启动 Stage34**
> 真实性等级：**R0_RESEARCH**（文献、公式归属、数据契约与验证方案）；推荐模型路线为 **P2 教学近似**设计，尚未实现、未标定、未验证。
> 本阶段性质：科学基线 + 路线比较 + 数据契约 + 验证方案设计；**不是**冰川外观 Demo、**不是**高阶冰流模型、**不是**工程/海平面预测。

## 1. 本轮交付范围

| 项目 | 本轮状态 |
|---|---|
| 科学研究（质量平衡/Glen/SIA/滑动/侵蚀/冰碛/地形响应/时间尺度） | 完成，见 `STAGE33_THEORY.md` |
| 模型路线 A/B/C 对比与推荐 | 完成，见 `STAGE33_ALGORITHMS.md`、`STAGE33_MODEL_DESIGN.md` |
| 工具与许可证核查（iSOSIA/GOSPL/Glimmer/Blender/Three.js 等） | 文档级核查完成；未安装、未运行、未集成，见 `STAGE33_TOOLS.md` |
| 数据契约（字段/单位/来源/边界/质量账本） | 设计完成，见 `STAGE33_DATA_CONTRACT.md` |
| 验证方案（13 项：V1、V2a、V2b、V3–V12） | 设计完成，**全部 PLANNED**，无 PASS 数据，见 `STAGE33_VALIDATION_PLAN.md` |
| 视觉方案（含"真实输出 vs 纯视觉表达"分离） | 设计完成，见 `STAGE33_MODEL_DESIGN.md` §7 |
| 核心求解器 / 渲染器 / 技术资产 | **本轮不创建**；无 `src/`、无 `tests/`、无 `renders/`、无 `validation/` 报告 |

## 2. 必读与顺序

1. `STAGE33_THEORY.md`：科学基线与适用边界。
2. `STAGE33_ALGORITHMS.md`：公式、单位、三条路线对比与推荐结论。
3. `STAGE33_MODEL_DESIGN.md`：推荐最小教学基准与四类过程的账本分离。
4. `STAGE33_DATA_CONTRACT.md`：字段、单位、参数台账、时间/边界、质量账本。
5. `STAGE33_VALIDATION_PLAN.md`：验证设计与 PLANNED 清单。
6. `STAGE33_TOOLS.md` / `STAGE33_REFERENCES.md` / `STAGE33_GAP.md`：工具、文献、缺口。

上游依据（只读，未修改）：`experiments/TerrainFoundation03/STAGE28_CURRICULUM.md` ERO-05、`STAGE28_ROADMAP.md` Stage 33、`STAGE28_ALGORITHMS.md` §7、`STAGE28_REFERENCES.md` R-14/R-15。

## 3. 推荐结论（摘要）

- **推荐路线 C**：SIA 冰流 + 简化底部滑动 + 独立经验侵蚀/沉积参数化；但必须分阶段实现与验证，先验证 SIA+Glen 核心（路线 A 的可解析部分），再叠加滑动，最后叠加侵蚀与冰碛账本。
- **路线 B（功率律侵蚀 + 独立冰体运动学）** 仅可作为视觉/对照原型，**不得**作为物理主方案：独立运动学无法建立冰体积账本，也无法区分冰面下降与基岩侵蚀。
- 四条必须分离的量：①冰体运动与冰厚演化；②基岩侵蚀（床面下切）；③碎屑搬运；④冰碛/冰缘沉积。**冰体表面下降 ≠ 基岩侵蚀**。
- 不宣称 SIA 是高阶冰流模型；不宣称经验侵蚀参数是普适物理定律；不把 U 形谷模板称为冰川侵蚀模拟；不宣称 `PHYSICS_VALIDATED` / `ENGINEERING_VALIDATED`。

## 4. 保护核对（本轮）

- `main` HEAD `2e090561c0c7f1ea4c1f14cd3b0c60319aaa615f`：未修改、未提交。
- Stage26～32 归档目录：未修改（本轮新增文件仅位于 `experiments/TerrainFoundation08/`）。
- Stage28 课程/研究文档：只读引用，未修改。
- 所有历史 GAP（含 GAP-196/197/198/199/214）：保持 OPEN，未关闭/合并/重编号。
- 未复制 iSOSIA、GOSPL 或其他项目的源码；工具核查仅为文档级事实核对。

## 5. 目录

```text
experiments/TerrainFoundation08/
├─ README.md
├─ STAGE33_THEORY.md
├─ STAGE33_ALGORITHMS.md
├─ STAGE33_TOOLS.md
├─ STAGE33_REFERENCES.md
├─ STAGE33_MODEL_DESIGN.md
├─ STAGE33_DATA_CONTRACT.md
├─ STAGE33_VALIDATION_PLAN.md
└─ STAGE33_GAP.md
```

## 6. 停止条件

提交并推送后**立即停止，等待独立审核**。本轮完成 ≠ Stage33 技术验收通过，≠冰川物理模型已实现，≠获得启动 Stage34 的授权。
