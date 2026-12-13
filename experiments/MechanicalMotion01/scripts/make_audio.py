import numpy as np
import wave
import os
import math

BASE = r"G:\mywork\AI\Project\AI代码动画与3D影视制作知识库\experiments\MechanicalMotion01"
OUT = os.path.join(BASE, "docs", "mechanical_motion_audio.wav")
SR = 48000
DUR = 10.0
N = int(SR * DUR)
t = np.arange(N) / SR
rng = np.random.default_rng(7)

mix = np.zeros(N, dtype=np.float64)

def add(sig, start_s, gain=1.0):
    i = int(round(start_s * SR))
    if i >= N:
        return
    n = min(len(sig), N - i)
    mix[i:i+n] += sig[:n] * gain

def fade_env(n, attack=0.01, release=0.05):
    a = max(1, int(attack * SR))
    r = max(1, int(release * SR))
    e = np.ones(n)
    e[:min(a, n)] = np.linspace(0, 1, min(a, n))
    e[-min(r, n):] *= np.linspace(1, 0, min(r, n))
    return e

def beep(freq, dur, gain=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    sig = np.sin(2 * np.pi * freq * tt) + 0.3 * np.sin(2 * np.pi * freq * 2 * tt)
    return sig * fade_env(n, 0.008, 0.03) * gain

def thud(freq=55, dur=0.35, gain=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    env = np.exp(-tt / 0.09) * fade_env(n, 0.003, 0.04)
    return (np.sin(2 * np.pi * freq * tt) + 0.5 * np.sin(2 * np.pi * freq * 2.1 * tt)) * env * gain

def metallic_clank(dur=0.18, gain=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    env = np.exp(-tt / 0.035) * fade_env(n, 0.002, 0.02)
    return (np.sin(2 * np.pi * 420 * tt) + 0.7 * np.sin(2 * np.pi * 860 * tt) + 0.4 * np.sin(2 * np.pi * 1350 * tt)) * env * gain

def servo(dur, f0=40, f1=85, gain=1.0):
    n = int(dur * SR)
    tt = np.arange(n) / SR
    freq = np.linspace(f0, f1, n)
    phase = np.cumsum(2 * np.pi * freq / SR)
    sig = 0.7 * np.sin(phase) + 0.2 * np.sin(phase * 2) + 0.08 * np.sin(phase * 3)
    # motor texture: amplitude-modulated noise
    noise = rng.normal(0, 1, n)
    kernel = np.ones(24) / 24
    noise = np.convolve(noise, kernel, mode='same')
    sig += 0.18 * noise
    env = np.minimum(1.0, tt / 0.10) * np.minimum(1.0, (dur - tt) / 0.18)
    return sig * env * gain

# ambient hum
add(0.018 * np.sin(2 * np.pi * 55 * t), 0.0)
add(0.009 * np.sin(2 * np.pi * 110 * t + 0.5), 0.0)
add(0.004 * rng.normal(0, 1, N), 0.0)

# warning beeps at the red flash frames (24, 32, 40)
for s in [23.0 / 24.0, 31.0 / 24.0, 39.0 / 24.0]:
    add(beep(880, 0.10, 0.45), s)

# locking pins retract / clunk (frame 64, 70, 76, 82)
for i, s in enumerate([63.0 / 24.0, 69.0 / 24.0, 75.0 / 24.0, 81.0 / 24.0]):
    add(thud(62 + i * 4, 0.18, 0.35), s)
    add(metallic_clank(0.10, 0.18), s + 0.02)

# hub / spoke servo (frame 48 to 120)
add(servo(3.1, 38, 72, 0.30), 47.0 / 24.0)
for s in [91.0 / 24.0, 99.0 / 24.0, 107.0 / 24.0, 115.0 / 24.0]:
    add(metallic_clank(0.12, 0.12), s)

# door servo and rumble (frame 122 to 196)
add(servo(3.15, 34, 58, 0.42), 121.0 / 24.0)
add(servo(2.0, 28, 42, 0.22), 150.0 / 24.0)

# door hits stop at frame 196
add(thud(46, 0.55, 0.75), 195.0 / 24.0)
add(metallic_clank(0.20, 0.35), 195.0 / 24.0 + 0.02)

# status green confirm at frame 210
add(beep(660, 0.08, 0.25), 209.0 / 24.0)
add(beep(880, 0.10, 0.22), 210.0 / 24.0)

# gentle fade in/out
mix *= np.minimum(1.0, t / 0.15) * np.minimum(1.0, (DUR - t) / 0.20)

# normalize to a controlled peak, then write 16-bit PCM
peak = np.max(np.abs(mix))
target_peak = 0.55
if peak > 0:
    mix = mix / peak * target_peak
# simple DC removal
mix = mix - np.mean(mix)
data = np.clip(mix, -1.0, 1.0)
pcm = (data * 32767).astype(np.int16)

with wave.open(OUT, "wb") as w:
    w.setnchannels(1)
    w.setsampwidth(2)
    w.setframerate(SR)
    w.writeframes(pcm.tobytes())

print("AUDIO_WRITTEN", OUT, len(pcm), "samples", pcm.size / SR, "s")
print("PEAK", float(np.max(np.abs(data))), "RMS", float(np.sqrt(np.mean(data**2))))
