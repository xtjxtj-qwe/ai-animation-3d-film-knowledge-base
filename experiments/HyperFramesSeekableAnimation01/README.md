# HyperFramesSeekableAnimation01 · Stage 10

**本目录未安装、未使用官方 HyperFrames。** 用户决定不安装第三方依赖；这里实现的是本地自研、接口形态兼容的 frame adapter，用于验证"帧号 → 机械状态"的确定性。

## 目录

| 路径 | 内容 |
|---|---|
| `scripts/generate_frames.py` | 从已验证 Python 帧接口生成 `frames.json` / `frames_data.js` |
| `src/scene.html` | 1280×720 场景 + 测试模式输出 |
| `src/adapter.js` | `window.__frameAdapter`：`id / getDurationFrames / seekFrame / destroy` |
| `scripts/run_seekable_validation.py` | Chrome 逐帧测试、144 PNG 截图、MP4、关键帧与联系表 |
| `validation/frames.json` | 144 帧机械 + 摄像机状态（Python 计算） |
| `validation/seekable_frame_tests.json` | 浏览器级测试结果 |
| `renders/seekable_geneva_6s.mp4` | 6 s / 1280×720 / 24 fps 技术验证片 |
| `renders/contact_sheet.png` | 8 帧关键帧联系表 |

## 运行

```bash
# 1) 重新生成帧数据（可选）
python experiments/HyperFramesSeekableAnimation01/scripts/generate_frames.py

# 2) 逐帧验证 + 渲染（需要本机 Chrome 与 FFmpeg）
python experiments/HyperFramesSeekableAnimation01/scripts/run_seekable_validation.py

# 自定义 Chrome 路径
CHROME_PATH="/path/to/chrome.exe" python experiments/HyperFramesSeekableAnimation01/scripts/run_seekable_validation.py
```

## 接口

```js
window.__frameAdapter.getDurationFrames();      // 144
window.__frameAdapter.seekFrame(96);            // 绝对定位，无需先访问第 0 帧
window.__frameAdapter.stateSignature();         // 部件位置/旋转/参数/摄像机
window.__frameAdapter.signatureHash();          // 32-bit FNV-1a
window.__frameAdapter.destroy();
```

URL：`scene.html?frame=96` 返回该帧状态 JSON；`scene.html?mode=test` 返回完整确定性测试 JSON。

## 实测结果

`validation/seekable_frame_tests.json`：22/22 PASS。

- 144 帧顺序 seek：144 个唯一状态
- 20 帧随机顺序 seek：与重复 seek 及顺序基线一致
- 10 帧 ×3 重复（含干扰帧）：全部相同
- 10 个独立 Chrome 进程重开：哈希一致
- 5 帧摄像机开/关：机械哈希与部件状态不变，摄像机 transform 改变
- 输出槽轮在 144 帧内真实转动；index / dwell 两阶段都存在

## 明确不是什么

- 不是 HyperFrames 官方 runtime，未验证官方虚拟时钟、lint、check、snapshot、Puppeteer 引擎或 `FrameAdapter` 接口兼容性。
- 不是物理仿真：机构运动学来自 Python 已验证模块，DOM 只是状态呈现。
- 不是成片质量证明：必须人工查看联系表与视频。

官方能力研究见 `references/HyperFrames/`；路线对比见 `experiments/MechanicalAnimationTimeline01/REMOTION_VS_HYPERFRAMES.md`。
