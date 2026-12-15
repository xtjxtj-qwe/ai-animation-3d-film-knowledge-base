# MechanicalPhysicsInteraction01

> 第十四阶段：机械动画物理交互与混合动力学系统研究。
> 分支 `learning/mechanical-physics-interaction-01`，基线 commit `e94814b1f5f705003b057b47ffe9b129ac42e3e4`。
> 状态总览：引擎选型 **TESTED**；适配层/固定步长/随机访问/混合场景 **TESTED**（同进程确定性）；跨平台位级确定性、接触力事件、官方 HyperFrames Render **未验证（见 GAPS）**。

本目录所有代码、实验、测试、报告、渲染与知识文档均为 Stage14 新增；**未修改 Stage13 归档源码、运动学公式、配置参数与帧数据**，对 Stage13 仅做只读 `require` / `<script>` 引用。

## 一句话结论

在既有确定性机械运动学之外，引入 **Rapier（`@dimforge/rapier3d-compat@0.21.0`，WASM）** 作为动态刚体/接触/关节求解器，通过 `src/physics/` 适配层把“主时间轴 → 机构运动学 → kinematic 物理体 → 物理积分 → 动态体状态 → Three.js”串成单向链路；24fps 主帧、120Hz 物理、每帧 5 子步，支持 reset / 全新重放 / 快照恢复，同机构建顺序下 144 帧顺序、30 帧随机、15 帧×3 重复、11 目标独立重放与帧 50 快照续跑全部哈希一致（`maxAbsDiff=0`）。

## 目录

```
MechanicalPhysicsInteraction01/
├── README.md                     # 本文件
├── STAGE14_REPORT.md             # 阶段总报告（按任务书第八/十五节）
├── package.json                  # rapier / cannon-es / jolt-physics
├── knowledge/                    # 10 份可检索知识（原理+模块+场景经验）
├── src/
│   ├── physics/                  # 适配层：world/registry/driver/events/snapshot/contact_geometry/constants
│   ├── adapters/                 # Three 单向同步 + Stage13 送料 kinematic 桥
│   ├── util/                     # 只读加载 Stage11/13 数据与 UMD 模块
│   ├── experiments/              # 基准、D1/D2/D3、确定性场景
│   └── scenes/                   # E 综合场景 Geneva+Feeder+Dynamic Workpiece
├── tests/                        # Node 88 项 + 浏览器 20 项 + headless 运行器/CDP 截图
├── validation/                   # 全部机器可读结果 JSON + 确定性运行脚本
├── logs/                         # 运行日志（node/browser/各实验/ffmpeg）
├── reports/                      # 基准/物理验证/确定性/视觉 4 份报告
└── renders/                      # MP4、联系表、6 张关键帧（中间帧不入库）
```

## 复现命令

```powershell
cd experiments/MechanicalPhysicsInteraction01
npm install                       # 安装三引擎（node_modules 不入库）

# 一键质量闸门（确定性 + D2b + Node 94 项 + 浏览器 20 项）
npm run test:all

# 分项
npm test                          # = node tests/run_node_tests.js（94 项）
npm run test:browser              # = python tests/run_browser_qa.py（20 项）
npm run test:determinism          # = node validation/run_determinism.js
npm run test:d2b                  # = node src/experiments/exp_d2b_obstacle_collision.js

# 引擎基准与 D1/D2/D3
node src/experiments/engine_benchmark.js
node src/experiments/exp_d1_feeder_push.js
node src/experiments/exp_d2_friction.js
node src/experiments/exp_d3_joints.js

# E 场景取证截图 / 逐帧（独立辅助渲染，非官方 HyperFrames）
node tests/capture_scene.mjs --mode=keyframes
node tests/capture_scene.mjs --mode=video
ffmpeg -y -framerate 24 -i renders/frames/frame_%04d.png -c:v libx264 -pix_fmt yuv420p renders/physics_interaction_6s.mp4
```

> 退出码语义：各 runner 在存在失败时返回非零（`run_node_tests.js` 末尾 `process.exit(failed ? 1 : 0)`），
> 可直接用于 CI。`F8_d2b_obstacle_collision` 读取 `validation/d2b_obstacle_collision.json`，缺失即判失败。

## 关键边界（不得误读）

- 物理参数（密度、摩擦、恢复系数、关节限位、斜面角度）均为**教学演示参数**，未经材料/载荷标定，不能用于真实机械设计、节拍或强度结论。
- Rapier 0.21 在本机构建上：原始碰撞 START/STOP 是 broadphase 配对生命周期事件（存在预测提前/延迟），`drainContactForceEvents` 在阈值 0 下仍为 0 条；因此 D1 以**每子步几何 signed-gap + 速度响应**作为接触主证据，原始事件单列，**不宣称测到接触力**。详见 `knowledge/CONTACT_AND_COLLISION.md` 与根 `GAPS.md`。
- 确定性仅声明**同进程、同构建、同刚体创建顺序、固定步长**下的可重放；未验证跨 OS/浏览器/架构的位级一致，未启用 Rapier 官方 deterministic 特性做跨平台比对。
- 样片为 headless Chrome 逐帧截图 + ffmpeg 合成的**独立辅助渲染**；Stage14 未接入官方 HyperFrames 工程，官方 Render 状态为 **NOT_ATTEMPTED/BLOCKED**，未冒充。
