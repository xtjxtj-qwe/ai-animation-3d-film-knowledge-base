// 单一信号真源：画面脉冲、灯光、核心亮度、控制台波形与音频共用。
import { clamp01 } from './ease.js';

export const TOTAL_FRAMES = 1800;
export const FPS = 24;

export function pulsePeriod(frame) {
  if (frame >= 1080 && frame < 1260) return 36; // 揭示段心跳加速
  return 48;
}

export function pulsePhase(frame) {
  const p = pulsePeriod(frame);
  return ((frame % p) + p) % p;
}

export function signalPulse(frame) {
  const phase = pulsePhase(frame);
  const width = pulsePeriod(frame) === 36 ? 5.5 : 7;
  const v = Math.exp(-Math.pow(phase / width, 2));
  // 渐黑段保留最后一次脉冲的余韵
  return clamp01(v);
}

export function signalPeriodFrames() {
  return { normal: 48, reveal: 36, revealRange: [1080, 1259] };
}
