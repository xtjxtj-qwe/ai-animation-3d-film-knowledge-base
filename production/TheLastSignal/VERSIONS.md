# 版本记录（TECH_BASELINE 要求）

| 工具 | 本项目使用版本 | 基线锚点 | 说明 |
|---|---|---|---|
| Node.js | 22.23.4 | 22.23.4 | TC-001 已验证 |
| ffmpeg | 9.1-full_build (gyan.dev) | 9.1 | TC-001 已验证 |
| Three.js | 0.160.1 | 0.160.1 | TC-001 已验证；未升级到 0.187.0 |
| puppeteer-core | 23.10.4 | 23.10.4 | TC-001 已验证 |
| sharp | 0.33.5 | 0.33.5 | TC-001 已验证 |
| pngjs | 7.0.0 | 7.0.0 | 已安装，备用 |
| Chrome | 本地已安装（由 `CHROME_PATH` 提供） | 未锁定 | 不在仓库写入绝对路径 |
| Blender | 未使用 | 4.x 基线 | 本机未安装；本项目无制作价值 |
| Remotion | 未使用 | 4.x 基线 | 本机未安装；无验证锚点，未安装新依赖 |
| React / TypeScript | 未使用 | — | 无交互界面需求 |
| GSAP | 未使用 | 3.x 基线 | 缓动用自写确定性函数 |

- 核验日期：2026-12-12
- 未触发版本升级闭环；未安装任何新 npm 包或系统软件。
- 依赖复用方式：通过仓库内 `artifacts/TC-001/node_modules` 解析，项目自身不携带 node_modules，也未修改 package.json / package-lock.json。

## 成片版本

| 版本 | 状态 | 变更 | 审核 |
|---|---|---|---|
| V1 | 已被替代 | 首次全片渲染；S09 接触关系、S05/S06 因果、角色重量、场景密度不足 | `04_QC/independent_review.md` 4.6/10，未通过 |
| V2 | 已被替代 | 第二轮返工：手部结构+指尖接触收敛、玻璃可见性、S05 纵深脉冲、S06 触门因果、场景密度、实测构图、音效补 door_engage/glass_contact | `04_QC/independent_review_v2.md` 4.1/10，未通过（角色与表演 2/10） |
| V3 | 当前成片 | 第三轮返工（按审核点名的帧号）：角色按骨架长度表重建（1.865m）、接地反解 `footContact=0`、构图真实包围盒 + 出画置 null、PMREM 环境贴图 + 掠射高光（修复玻璃不可见）、片名字卡、声像层级反转、背包/靴子材质 | `04_QC/independent_review_v3.md` |
