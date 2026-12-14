# 事件时刻表（由 SceneController 逐帧运行后记录，勿手改）

周期 2.5 s / 24 fps；帧号 = round(t·fps)+1；周期内相位 = (t mod 2.5) / 2.5

| 事件 | t (s) | 帧 | 周期 | 周期内相位 |
|---|---|---|---|---|
| `transfer_done` | 1.375 | 34 | 0 | 0.550 |
| `clamp_close_begin` | 1.417 | 35 | 0 | 0.567 |
| `clamp_close_done` | 1.583 | 39 | 0 | 0.633 |
| `clamp_open_begin` | 1.750 | 43 | 0 | 0.700 |
| `clamp_open_done` | 1.917 | 47 | 0 | 0.767 |
| `release_begin` | 1.917 | 47 | 0 | 0.767 |
| `release_done` | 2.125 | 52 | 0 | 0.850 |
| `transfer_begin` | 2.542 | 62 | 1 | 0.017 |
| `cycle_start` | 2.542 | 62 | 1 | 0.017 |
| `transfer_done` | 3.917 | 95 | 1 | 0.567 |
| `clamp_close_begin` | 3.917 | 95 | 1 | 0.567 |
| `clamp_close_done` | 4.083 | 99 | 1 | 0.633 |
| `clamp_open_begin` | 4.292 | 104 | 1 | 0.717 |
| `clamp_open_done` | 4.417 | 107 | 1 | 0.767 |
| `release_begin` | 4.417 | 107 | 1 | 0.767 |
| `release_done` | 4.625 | 112 | 1 | 0.850 |
| `transfer_begin` | 5.000 | 121 | 2 | 0.000 |
| `cycle_start` | 5.000 | 121 | 2 | 0.000 |
| `transfer_done` | 6.375 | 154 | 2 | 0.550 |
| `clamp_close_begin` | 6.417 | 155 | 2 | 0.567 |
| `clamp_close_done` | 6.583 | 159 | 2 | 0.633 |
| `clamp_open_begin` | 6.750 | 163 | 2 | 0.700 |
| `clamp_open_done` | 6.917 | 167 | 2 | 0.767 |
| `release_begin` | 6.917 | 167 | 2 | 0.767 |
| `release_done` | 7.125 | 172 | 2 | 0.850 |
| `transfer_begin` | 7.500 | 181 | 3 | 0.000 |
| `cycle_start` | 7.500 | 181 | 3 | 0.000 |
| `transfer_done` | 8.875 | 214 | 3 | 0.550 |
| `clamp_close_begin` | 8.917 | 215 | 3 | 0.567 |

共 29 个事件；事件只由 phase_plan 的窗口边界产生，不是手工打的关键帧。
