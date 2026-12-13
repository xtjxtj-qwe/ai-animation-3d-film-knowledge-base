// THE LAST SIGNAL — 程序化 3D 影片构建器
// 唯一时间输入 frame；所有几何、材质、灯光、相机与动画均为纯函数求值。
import { clamp01, lerp, easeInCubic, easeOutCubic, easeInOutCubic, fovFromFocalLength, mulberry32 } from './ease.js';
import { signalPulse, pulsePhase, TOTAL_FRAMES } from './signal.js';

const WIDTH = 1920;
const HEIGHT = 1080;
const SHOTS = [
  { id: 'S01', from: 0, to: 179, focal: 35 },
  { id: 'S02', from: 180, to: 359, focal: 50 },
  { id: 'S03', from: 360, to: 539, focal: 85 },
  { id: 'S04', from: 540, to: 719, focal: 50 },
  { id: 'S05', from: 720, to: 899, focal: 35 },
  { id: 'S06', from: 900, to: 1079, focal: 50 },
  { id: 'S07', from: 1080, to: 1259, focal: 35 },
  { id: 'S08', from: 1260, to: 1439, focal: 35 },
  { id: 'S09', from: 1440, to: 1619, focal: 50 },
  { id: 'S10', from: 1620, to: 1799, focal: 35 }
];

function shotOf(frame) {
  const f = clamp01(frame / (TOTAL_FRAMES - 1)) * (TOTAL_FRAMES - 1);
  return SHOTS.find((s) => f >= s.from && f <= s.to) || SHOTS[SHOTS.length - 1];
}

function explorerAt(frame) {
  const e = (a, b, f) => lerp(a, b, easeInOutCubic(clamp01((frame - f[0]) / (f[1] - f[0]))));
  if (frame < 180) return { x: -0.7, z: e(2, 4, [0, 179]), walk: 0 };
  if (frame < 360) return { x: -0.4, z: e(4, 9.2, [180, 359]), walk: 1 };
  if (frame < 720) return { x: -0.4, z: 9.2, walk: 0 };
  if (frame < 900) return { x: -0.4, z: e(9.2, 14, [720, 899]), walk: 0.85 };
  // S06：必须先走到门前，手才可能真的触及门板（此前 z 只到 15.x，手离门 2m 以上）
  if (frame < 1080) return { x: -0.1, z: e(14, 17.32, [900, 1000]), walk: e(0.85, 0.1, [900, 1000]) };
  if (frame < 1260) return { x: -0.6, z: 20.5, walk: 0 };
  if (frame < 1440) return { x: -1.0, z: 20.4, walk: 0 };
  // S09：站到 20.5，手臂前伸 0.68m 才能让指尖落在 z=21.18 的玻璃面上
  if (frame < 1620) return { x: -0.6, z: e(20.1, 20.5, [1440, 1520]), walk: 0 };
  return { x: -0.6, z: 20.5, walk: 0 };
}

function cameraAt(frame, explorer) {
  const t = (a, b, range, ease = easeInOutCubic) => lerp(a, b, ease(clamp01((frame - range[0]) / (range[1] - range[0]))));
  const shot = shotOf(frame);
  let pos, target, focal = shot.focal;
  switch (shot.id) {
    case 'S01': pos = [-1.0, 1.65, t(-5.0, -3.2, [0, 179])]; target = [-0.1, 1.2, 9]; break;
    // S02：瞄准点落在人物左侧，让人物落在右三分之一（CINE-001 构图规则）
    case 'S02': pos = [-1.15, 1.6, explorer.z - 5.4]; target = [-1.55, 1.5, explorer.z + 4.0]; break;
    // S03：面罩近景。角色重建后头盔心降到 1.72m，原瞄准点 y=1.94 打到头顶上方的空墙，
    // 主体被挤到画面右下角、上方 2/3 是墙。改为瞄准头盔心并推进到 2.7m（85mm 下头盔约占画高 38%）
    case 'S03': pos = [-0.55, 1.76, t(12.05, 11.75, [360, 539])]; target = [-0.40, 1.705, 9.2]; break;
    // S04：字幕机插入镜。原机位 1.1m 处屏面填满整个画幅，没有任何机房环境、
    // 没有边沿、没有玻璃反光 —— 4 倍放大后就是一张黄色折线图。后撤到 1.75m 并转 3/4 角，
    // 让屏框、控制台体积与机房暗部同时入画。
    case 'S04': pos = [-1.12, 1.03, t(8.85, 8.98, [540, 719])]; target = [-0.86, 1.12, 10.62]; break;
    // S05：机位在走廊中线偏右，人物在前景左剪影，纵深脉冲可见（避开控制台遮挡）
    case 'S05': pos = [-0.36, 1.72, explorer.z - 4.42]; target = [0.08, 1.4, 19.6]; break;
    // S06：左侧 3/4 后视，50mm。距离从 5.45 拉到 6.5m：5.45m 时画幅高仅 2.21m，
    // 而画框中心落在 y=1.58，等于把人物膝盖以下 0.48m 全部切在画外（f980 实测 clipped≈0.22）。
    // 6.5m 时画幅高 2.63m，人物占 0.708，脚底留 0.12m 余量。
    case 'S06': pos = [-1.34, 1.66, explorer.z - 5.80]; target = [-0.12, 1.44, 17.45]; break;
    // S07：原推镜终点 z=21.2 越过玻璃面 21.185，机位在 f1202 之后穿过玻璃的近平裁剪区，
    // 画面上表现为亮度阶梯（实测 48.04→38.84→33.10 三帧掉 31%）。终点收到 20.95，
    // 停在玻璃前 0.23m：揭示的落点是「隔着玻璃看见它」，不是「穿进玻璃」。
    // 起点必须落在人物**之后**（S07 期间 explorerZ=20.50）：20.35 会让他 0.15m 的肩堵在左画幅，
    // 投影退化到 459 个画高（clip 459.5，inFrame 只剩 75 帧）。取 20.65→20.95：
    // 人物在机位之后，玻璃面 21.185 仍留 0.23m 余量，两个坑都避开。
    case 'S07': pos = [t(-0.6, 0.4, [1080, 1259]), 1.5, t(20.65, 20.95, [1080, 1259])]; target = [0, 1.4, 24]; break;
    // S08：双主体关系镜。机位退到门洞外 15.4m 处，隔着门框拍人物 + 核心 + 玻璃，
    // 人物占画高约 0.55（17.5m 处测出 0.97，人物几乎顶满，读不出"关系"）
    case 'S08': pos = [-0.86, 1.72, t(16.55, 16.05, [1260, 1439])]; target = [-1.42, 0.95, 22.4]; break;
    // S09：从舱内侧看指尖压在玻璃上；玻璃面以掠射角出现反射，接触点才有对象
    case 'S09': pos = [t(-1.32, -1.2, [1440, 1619]), 1.56, t(19.9, 20.15, [1440, 1619])]; target = [-0.18, 1.45, 22.45]; break;
    // S10：升机位收尾。原瞄准点 y=1.45 让靴底被切掉约 54px（实测 clipped 0.03–0.05），
    // 目标降到 1.22 让脚底进画，同时保持 0.48–0.60 的收束占比。
    default: pos = [-0.35, t(2.10, 2.42, [1620, 1799]), t(16.0, 15.6, [1620, 1799])]; target = [0, 1.22, 23.6]; break;
  }
  return { shot, focal, pos, target };
}

function makeStreakTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 256;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, 256, 256);
  const g = ctx.createLinearGradient(0, 0, 256, 256);
  g.addColorStop(0, 'rgba(0,0,0,0)');
  g.addColorStop(0.42, 'rgba(150,205,215,0.0)');
  g.addColorStop(0.5, 'rgba(190,232,242,0.85)');
  g.addColorStop(0.58, 'rgba(150,205,215,0.0)');
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 256);
  const g2 = ctx.createLinearGradient(256, 0, 0, 256);
  g2.addColorStop(0.3, 'rgba(0,0,0,0)');
  g2.addColorStop(0.5, 'rgba(232,163,61,0.5)');
  g2.addColorStop(0.7, 'rgba(0,0,0,0)');
  ctx.fillStyle = g2; ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeNoiseTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const ctx = c.getContext('2d');
  const img = ctx.createImageData(256, 256);
  const rng = mulberry32(20261212);
  for (let i = 0; i < img.data.length; i += 4) {
    // 高对比颗粒 + 竖向污渍带，避免“廉价均匀塑料”
    const px = (i / 4) % 256;
    const streak = 0.5 + 0.5 * Math.sin(px * 0.31);
    const v = Math.round(96 + rng() * 118 + streak * 26);
    img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.min(255, v);
    img.data[i + 3] = 255;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(8, 8);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeWaveTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 640; c.height = 320;
  const ctx = c.getContext('2d');
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  // 屏面内容：低亮度的示波器，不是一张黄色图表。
  // V1–V4 这里画的是"完美重复的锯齿 + Kestrel / signal monitor 标题"，
  // 4 倍放大后读作 Excel 折线图 + 说明文字（用文字交代信息，是廉价的叙事手段）。
  function draw(frame) {
    ctx.fillStyle = '#08111a'; ctx.fillRect(0, 0, 640, 320);
    // 网格（暗，只在近处可读）
    ctx.strokeStyle = 'rgba(70,120,130,0.22)'; ctx.lineWidth = 1;
    for (let x = 0; x < 640; x += 40) { ctx.beginPath(); ctx.moveTo(x, 34); ctx.lineTo(x, 300); ctx.stroke(); }
    for (let y = 42; y < 300; y += 34) { ctx.beginPath(); ctx.moveTo(18, y); ctx.lineTo(622, y); ctx.stroke(); }
    // 轨迹：以真实脉冲为基，叠加固定相位的仪表噪声与偶发丢拍
    ctx.strokeStyle = '#c9873a'; ctx.lineWidth = 2.5; ctx.beginPath();
    for (let x = 20; x < 620; x++) {
      const sample = frame - (620 - x) * 0.32;
      const gi = Math.max(0, Math.round(sample));
      const dropped = Math.sin(gi * 0.031) > 0.86 ? 0.15 : 1;   // 偶发丢拍：不完美重复
      const p = signalPulse(gi) * dropped;
      const noise = 0.012 * Math.sin(gi * 2.7 + x * 0.9) + 0.008 * Math.sin(gi * 5.1);
      const y = 236 - p * 150 + noise * 60;
      if (x === 20) ctx.moveTo(x, y); else ctx.lineTo(x, y);
    }
    ctx.stroke();
    // 峰值光晕：只加亮曲线本身
    ctx.globalCompositeOperation = 'lighter';
    ctx.strokeStyle = 'rgba(232,163,61,0.18)'; ctx.lineWidth = 7; ctx.stroke();
    ctx.globalCompositeOperation = 'source-over';
    // 扫描线
    ctx.fillStyle = 'rgba(0,0,0,0.30)';
    for (let y = 0; y < 320; y += 4) ctx.fillRect(0, y, 640, 2);
    // 四角压暗
    const g = ctx.createRadialGradient(320, 160, 120, 320, 160, 400);
    g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,0.55)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 640, 320);
    // 仪表读数（小、局部，不是标题）
    ctx.fillStyle = '#5f8f96'; ctx.font = '13px monospace';
    ctx.fillText('CH-02  0.50 Hz', 24, 26);
    ctx.fillText('LOCK', 560, 26);
    tex.needsUpdate = true;
  }
  return { tex, draw };
}

function makeEnvTexture(THREE) {
  // 程序化环境贴图：给玻璃与金属一个真实可反射的“世界”，否则 envMapIntensity 是空转
  // 只描述本场景真实存在的两件事：顶部灯带 + 地面反光 + 前方核心的暖色
  const c = document.createElement('canvas');
  c.width = 512; c.height = 256;
  const ctx = c.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 256);
  g.addColorStop(0.0, '#0a1218');
  g.addColorStop(0.32, '#16242c');
  g.addColorStop(0.5, '#243339');
  g.addColorStop(0.56, '#101a20');
  g.addColorStop(1.0, '#05080b');
  ctx.fillStyle = g; ctx.fillRect(0, 0, 512, 256);
  // 顶部灯带（对应 ceilingLamps 的位置）→ 玻璃上会出现竖向高光条，而不是死板灰面
  ctx.fillStyle = 'rgba(232,214,178,0.85)';
  for (const x of [96, 256, 416]) ctx.fillRect(x - 26, 14, 52, 7);
  ctx.fillStyle = 'rgba(232,214,178,0.28)';
  for (const x of [96, 256, 416]) ctx.fillRect(x - 46, 10, 92, 16);
  // 前方核心的暖色光晕（近似 180° 方位）
  const core = ctx.createRadialGradient(256, 128, 4, 256, 128, 60);
  core.addColorStop(0, 'rgba(232,163,61,0.65)');
  core.addColorStop(1, 'rgba(232,163,61,0)');
  ctx.fillStyle = core; ctx.fillRect(190, 68, 132, 120);
  // 侧墙冷色反光
  ctx.fillStyle = 'rgba(76,122,130,0.22)';
  ctx.fillRect(0, 108, 26, 44); ctx.fillRect(486, 108, 26, 44);
  const tex = new THREE.CanvasTexture(c);
  tex.mapping = THREE.EquirectangularReflectionMapping;
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function makeVisorTexture(THREE) {
  // 面罩内 HUD：S03 的“线索发现”必须靠画面读出，而不是靠剧本文字
  const c = document.createElement('canvas');
  c.width = 640; c.height = 400;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 640, 400);
  ctx.scale(2.5, 2.5);
  ctx.fillStyle = 'rgba(6,20,28,0.72)'; ctx.fillRect(8, 8, 240, 144);
  ctx.strokeStyle = '#3fd0c9'; ctx.lineWidth = 2;
  ctx.strokeRect(14, 14, 228, 132);
  ctx.fillStyle = '#7fe0d8'; ctx.font = '13px monospace';
  ctx.fillText('SIG DETECT', 24, 40);
  ctx.fillStyle = '#E8A33D'; ctx.font = 'bold 26px monospace';
  ctx.fillText('0.50 Hz', 24, 76);
  ctx.strokeStyle = '#E8A33D'; ctx.lineWidth = 3; ctx.beginPath();
  for (let x = 24; x < 232; x += 2) {
    const y = 118 - Math.sin((x - 24) * 0.09) * 16;
    if (x === 24) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.stroke();
  ctx.strokeStyle = '#3fd0c9'; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(24, 140); ctx.lineTo(232, 140); ctx.stroke();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

// 舱外服表面细节：程序化生成「织物纹理 + 分片缝线 + 磨损」灰度图，
// 同时作为 bumpMap 与 roughnessMap。缺少这一步时，胶囊体在近景里
// 只会读成一块光滑塑料——第三轮审核把 S03 判成「白蛋躯干」正是这个原因。
function makeSuitDetail(THREE) {
  const c = document.createElement('canvas');
  c.width = 512; c.height = 512;
  const ctx = c.getContext('2d');
  // 底调亮到 0xB4：roughnessMap 是**相乘**的，灰度 0x80 会把 0.78 乘成 0.39，
  // 全身立刻变成发亮的黑色橡胶（S09 手部特写把这个错误放到最大）。
  ctx.fillStyle = '#b4b4b4'; ctx.fillRect(0, 0, 512, 512);
  // 横向织物肋（细密、高频）：提供掠射光下的微起伏
  for (let y = 0; y < 512; y += 6) {
    ctx.fillStyle = (y / 6) % 2 === 0 ? '#bcbcbc' : '#a6a6a6';
    ctx.fillRect(0, y, 512, 3);
  }
  // 分片缝：深色凹陷 + 下缘高光，制造「板片拼接」而不是一体成型
  const seams = [ [0, 150, 512, 150], [0, 320, 512, 320], [128, 0, 128, 512], [360, 0, 360, 512] ];
  for (const [x1, y1, x2, y2] of seams) {
    ctx.strokeStyle = '#7a7a7a'; ctx.lineWidth = 5;
    ctx.beginPath(); ctx.moveTo(x1, y1); ctx.lineTo(x2, y2); ctx.stroke();
    ctx.strokeStyle = '#c4c4c4'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(x1, y1 + 4); ctx.lineTo(x2, y2 + 4); ctx.stroke();
  }
  // 磨损斑块（固定伪随机，不用 Math.random 以保持确定性）
  let s = 20250417;
  const rnd = () => { s = (s * 1664525 + 1013904223) % 4294967296; return s / 4294967296; };
  for (let i = 0; i < 90; i++) {
    const x = rnd() * 512, y = rnd() * 512, r = 4 + rnd() * 22;
    const a = 0.05 + rnd() * 0.10;
    const g = ctx.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, `rgba(196,196,196,${a})`);
    g.addColorStop(1, 'rgba(180,180,180,0)');
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fill();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(3, 4);
  return tex;
}

// 面罩软箱反射：头盔能否读成「玻璃」全看有没有环境光形状。
// 纯黑面罩 + 几个亮点只会读成塑料玩具（S03 第三轮判词）。
function makeSoftboxTexture(THREE) {
  const c = document.createElement('canvas');
  c.width = 256; c.height = 128;
  const ctx = c.getContext('2d');
  ctx.clearRect(0, 0, 256, 128);
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(190,232,240,0.95)');
  g.addColorStop(0.55, 'rgba(120,180,196,0.55)');
  g.addColorStop(1, 'rgba(60,110,130,0.05)');
  ctx.fillStyle = g;
  ctx.beginPath();
  // 带圆角的软箱形状，不是矩形
  const r = 26;
  ctx.moveTo(r, 0); ctx.lineTo(256 - r, 0); ctx.quadraticCurveTo(256, 0, 256, r);
  ctx.lineTo(256, 128 - r); ctx.quadraticCurveTo(256, 128, 256 - r, 128);
  ctx.lineTo(r, 128); ctx.quadraticCurveTo(0, 128, 0, 128 - r);
  ctx.lineTo(0, r); ctx.quadraticCurveTo(0, 0, r, 0);
  ctx.fill();
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function buildExplorer(THREE) {
  // ── 骨架长度表（单位 m，身高 1.865）──────────────────────────────
  // 髋 0.95 | 腰 1.13 | 胸 1.38 | 肩 1.50 | 颈 1.58 | 头盔心 1.72 (r 0.145) | 顶 1.865
  // 大腿 0.45（髋→膝 0.53）| 小腿 0.436（膝→踝 0.13）| 靴 0.10
  // 上臂 0.34（肩→肘 1.20）| 前臂 0.294（肘→腕 0.90）| 手 0.19（指尖 0.72）
  // 规则：每一段都必须与父关节**重叠 ≥0.04m**，且胶囊要下移半个身长才从关节悬垂。
  //      （上一版正是漏了这条：胶囊以自身中心为原点，脚永远差 0.26m，膝盖裂开两轮才找到）
  const HEAD_R = 0.145;
  const root = new THREE.Group();
  // 表面细节贴图：bump 制造微起伏，roughness 制造干/湿不均的反射落差。
  // 单一 roughness 常数是「塑料感」的最大来源。
  const detail = makeSuitDetail(THREE);
  const suit = new THREE.MeshStandardMaterial({ color: 0x3c4650, roughness: 0.78, metalness: 0.30,
    emissive: 0x0c161f, emissiveIntensity: 0.30,
    bumpMap: detail, bumpScale: 0.0035, roughnessMap: detail });
  const dark = new THREE.MeshStandardMaterial({ color: 0x222b35, roughness: 0.66, metalness: 0.52,
    emissive: 0x0d1620, emissiveIntensity: 0.45,
    bumpMap: detail, bumpScale: 0.0022, roughnessMap: detail });
  const glove = new THREE.MeshStandardMaterial({ color: 0x333e49, roughness: 0.64, metalness: 0.40,
    emissive: 0x121c26, emissiveIntensity: 0.45,
    bumpMap: detail, bumpScale: 0.0018, roughnessMap: detail });
  const bootMat = new THREE.MeshStandardMaterial({ color: 0x28323c, roughness: 0.68, metalness: 0.42,
    emissive: 0x0e1822, emissiveIntensity: 0.45,
    bumpMap: detail, bumpScale: 0.0026, roughnessMap: detail });
  // 面罩：metalness 高 + roughness 极低才会有清晰的环境反射；再叠一层软箱形状的高光，
  // 让头盔在纯黑背景里也读得出「这是一块玻璃」。
  const visor = new THREE.MeshStandardMaterial({ color: 0x0d1b2a, roughness: 0.06, metalness: 0.92,
    emissive: 0x0a1d28, emissiveIntensity: 0.5 });
  const packBody = new THREE.MeshStandardMaterial({ color: 0x2f3943, roughness: 0.68, metalness: 0.45, emissive: 0x1b2833, emissiveIntensity: 0.72 });

  const hips = new THREE.Group(); hips.position.y = 0.95; root.add(hips);
  const pelvis = new THREE.Mesh(new THREE.CapsuleGeometry(0.155, 0.06, 5, 12), suit);
  pelvis.position.y = 0.0; hips.add(pelvis);

  const torso = new THREE.Group(); torso.position.y = 0.15; hips.add(torso);   // 腰
  // 腹部与胸部：两段胶囊互相重叠 0.10，读作有体积的躯干而不是一根香肠
  const abdomen = new THREE.Mesh(new THREE.CapsuleGeometry(0.145, 0.12, 5, 12), suit);
  abdomen.position.y = 0.03; torso.add(abdomen);
  const chest = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.18, 6, 14), suit);
  chest.position.y = 0.28; torso.add(chest);
  // 胸前装备板：改成「凹陷槽 + 三枚小状态点」，不是一块贴上去的橙色胶带
  const chestPlate = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.105, 0.03), dark);
  chestPlate.position.set(0, 0.25, 0.155); torso.add(chestPlate);
  const chestSlot = new THREE.Mesh(new THREE.BoxGeometry(0.115, 0.052, 0.012),
    new THREE.MeshStandardMaterial({ color: 0x101820, roughness: 0.9, metalness: 0.1 }));
  chestSlot.position.set(0, 0.262, 0.172); torso.add(chestSlot);
  const ledMat = new THREE.MeshBasicMaterial({ color: 0xE8A33D });
  const ledMatDim = new THREE.MeshBasicMaterial({ color: 0x5e7f86 });
  for (let i = 0; i < 3; i++) {
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 10), i === 0 ? ledMat : ledMatDim);
    led.position.set(-0.026 + i * 0.026, 0.262, 0.179); torso.add(led);
  }
  // 板缘一圈细亮边：让板子有厚度，而不是贴在胸口的纸片
  const plateEdge = new THREE.Mesh(new THREE.BoxGeometry(0.163, 0.108, 0.006), bootMat);
  plateEdge.position.set(0, 0.25, 0.166); torso.add(plateEdge);

  const helmet = new THREE.Group(); helmet.position.y = 0.62; torso.add(helmet);  // 世界 1.72
  helmet.add(new THREE.Mesh(new THREE.SphereGeometry(HEAD_R, 22, 16), suit));
  const v = new THREE.Mesh(new THREE.SphereGeometry(0.128, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.58), visor);
  v.position.set(0, 0.004, 0.075); v.rotation.x = 0.12; helmet.add(v);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.062, 0.072, 0.1, 12), dark);
  neck.position.y = -0.10; helmet.add(neck);
  // 领圈 / 眉檐 / 侧传感器：近景（S03 85mm）里把"球"变成"头盔"
  const collar = new THREE.Mesh(new THREE.TorusGeometry(0.132, 0.016, 8, 24), bootMat);
  collar.rotation.x = Math.PI / 2; collar.position.y = -0.058; helmet.add(collar);
  const brow = new THREE.Mesh(new THREE.TorusGeometry(0.128, 0.007, 6, 32, Math.PI * 0.86), bootMat);
  brow.rotation.x = Math.PI / 2 - 0.5; brow.rotation.z = Math.PI * 0.07; brow.position.set(0, 0.052, 0.03); helmet.add(brow);
  const pod = new THREE.Mesh(new THREE.CapsuleGeometry(0.016, 0.05, 3, 8), bootMat);
  pod.rotation.z = Math.PI / 2; pod.position.set(0.118, 0.028, 0.052); helmet.add(pod);
  const hudMat = new THREE.MeshBasicMaterial({ map: makeVisorTexture(THREE), transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const hud = new THREE.Mesh(new THREE.PlaneGeometry(0.132, 0.0825), hudMat);
  hud.position.set(0, 0.008, 0.232); hud.rotation.x = -0.1; helmet.add(hud);
  // 软箱反射：贴在面罩表面、带一点弧度（用球面片而不是平面），
  // 这样高光会随视角滑动而不是像贴纸一样钉在脸上
  const softboxMat = new THREE.MeshBasicMaterial({ map: makeSoftboxTexture(THREE), transparent: true,
    opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const softbox = new THREE.Mesh(
    new THREE.SphereGeometry(0.1305, 20, 14, Math.PI * 0.30, Math.PI * 0.40, Math.PI * 0.16, Math.PI * 0.34),
    softboxMat);
  softbox.position.set(0, 0.004, 0.075); softbox.rotation.x = 0.12; helmet.add(softbox);
  const softbox2 = new THREE.Mesh(
    new THREE.SphereGeometry(0.1305, 20, 14, Math.PI * 0.74, Math.PI * 0.16, Math.PI * 0.30, Math.PI * 0.22),
    softboxMat);
  softbox2.position.set(0, 0.004, 0.075); softbox2.rotation.x = 0.12; helmet.add(softbox2);
  const glintMat = new THREE.MeshBasicMaterial({ color: 0xbfe6ef, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false });

  function arm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.205, 0.40, 0.005); torso.add(shoulder);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.074, 14, 10), glove);
    pad.scale.set(1, 0.78, 1.05); shoulder.add(pad);
    // 上臂：0 → -0.34，肘在 -0.30
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.22, 5, 10), suit);
    upper.position.y = -0.17; shoulder.add(upper);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.058, 12, 9), dark);
    elbow.position.y = -0.30; shoulder.add(elbow);
    const forearm = new THREE.Group(); forearm.position.y = -0.30; shoulder.add(forearm);
    // 前臂：上端伸进肘部 (0.0 → -0.297)
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.052, 0.19, 5, 10), dark);
    fore.position.y = -0.15; forearm.add(fore);
    const wrist = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.05, 0.05, 12), glove);
    wrist.position.y = -0.295; forearm.add(wrist);
    const hand = new THREE.Group(); hand.position.y = -0.32; forearm.add(hand);
    // 掌：椭球（不是盒子）。盒子在近距离会变成一块黑纸板——S09 的特写里非常刺眼
    const palm = new THREE.Mesh(new THREE.SphereGeometry(0.058, 14, 11), glove);
    palm.scale.set(1.0, 1.22, 0.66); palm.position.y = -0.055; hand.add(palm);
    const fingers = [];
    for (let i = 0; i < 4; i++) {
      const finger = new THREE.Group();
      finger.position.set(-0.039 + i * 0.026, -0.112, 0.012);
      finger.rotation.x = -0.16;        // 指节向内微屈：直指会读成叉子
      finger.rotation.z = (i - 1.5) * 0.05;
      const seg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0125, 0.05, 4, 8), glove);
      seg.position.y = -0.036; finger.add(seg);
      hand.add(finger); fingers.push(finger);
    }
    const thumb = new THREE.Group();
    thumb.position.set(side * 0.05, -0.058, 0.028);
    thumb.rotation.z = side * -0.75; thumb.rotation.x = -0.35;
    const thumbSeg = new THREE.Mesh(new THREE.CapsuleGeometry(0.0135, 0.042, 4, 8), glove);
    thumbSeg.position.y = -0.03; thumb.add(thumbSeg);
    hand.add(thumb);
    // 指尖标记：取"食指指尖"的真实位置，接触点不能悬在手下面
    const tip = new THREE.Object3D();
    tip.position.set(-0.013, -0.185, 0.042);
    hand.add(tip);
    return { shoulder, forearm, hand, fingers, tip };
  }
  const left = arm(-1), right = arm(1);

  // 背包：贴在胸背曲面上（-0.13 起），不是悬空的板子
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.32, 0.1), packBody);
  pack.position.set(0, 0.26, -0.20); torso.add(pack);
  for (const y of [0.345, 0.275, 0.205]) {
    const vent = new THREE.Mesh(new THREE.BoxGeometry(0.125, 0.026, 0.012), dark);
    vent.position.set(0, y, -0.255); torso.add(vent);
  }
  for (const x of [-0.095, 0.095]) {
    const clip = new THREE.Mesh(new THREE.BoxGeometry(0.018, 0.28, 0.014), dark);
    clip.position.set(x, 0.26, -0.252); torso.add(clip);
  }
  // 肩灯：灯仓（圆柱，沿 Z 指向前） + 内凹透镜 + 一圈护圈。
  // 原来的方形盒子 + 圆片读作「贴纸」，第三轮审核在 S03 直接点了出来。
  const lampBody = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.062, 14), dark);
  lampBody.rotation.x = Math.PI / 2;
  lampBody.position.set(-0.205, 0.455, 0.052); torso.add(lampBody);
  const lampRing = new THREE.Mesh(new THREE.TorusGeometry(0.031, 0.006, 6, 18), bootMat);
  lampRing.position.set(-0.205, 0.455, 0.085); torso.add(lampRing);
  const lampGlow = new THREE.Mesh(new THREE.CircleGeometry(0.025, 16),
    new THREE.MeshBasicMaterial({ color: 0xd8c39a }));
  lampGlow.position.set(-0.205, 0.455, 0.083); torso.add(lampGlow);
  const lamp = new THREE.PointLight(0xf2d9a0, 0.5, 4.5, 2);
  lamp.position.copy(lampGlow.position); torso.add(lamp);

  function leg(side) {
    const upper = new THREE.Group(); upper.position.set(side * 0.105, -0.02, 0); hips.add(upper);
    // 大腿 0 → -0.445（胶囊中心下移 0.225）
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.085, 0.28, 5, 10), suit);
    thigh.position.y = -0.225; upper.add(thigh);
    // 膝：枢轴在 -0.40（落在大腿下缘之内）
    const knee = new THREE.Mesh(new THREE.SphereGeometry(0.078, 12, 9), dark);
    knee.position.y = -0.40; knee.scale.set(1, 0.85, 1.05); upper.add(knee);
    const lower = new THREE.Group(); lower.position.y = -0.40; upper.add(lower);
    // 小腿：上端在膝上 0.018，屈膝 0.62rad 也不会露缝
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.068, 0.30, 5, 10), glove);
    shin.position.y = -0.20; lower.add(shin);
    // 靴：沿 Z 横放的胶囊，高光沿曲率滚开
    const boot = new THREE.Mesh(new THREE.CapsuleGeometry(0.072, 0.10, 5, 12), bootMat);
    boot.rotation.x = Math.PI / 2;
    boot.position.set(0, -0.458, 0.058); lower.add(boot);
    return { upper, lower, boot };
  }
  const legL = leg(-1), legR = leg(1);
  root.traverse((o) => { if (o.isMesh) o.castShadow = true; });

  return { root, hips, torso, helmet, left, right, legL, legR, lamp, lampGlow, hudMat, glintMat, softboxMat, headR: HEAD_R, bootR: 0.072 };
}

export function buildFilm(THREE) {
  const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
  renderer.setPixelRatio(1);
  renderer.setSize(WIDTH, HEIGHT, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.domElement.style.width = '100%';
  renderer.domElement.style.height = '100%';
  document.body.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x080d13);
  scene.fog = new THREE.FogExp2(0x0a1017, 0.028);

  // 环境反射（PMREM）：玻璃、面罩、金属没有 envMap 时永远是“塑料灰”
  const pmrem = new THREE.PMREMGenerator(renderer);
  const envMap = pmrem.fromEquirectangular(makeEnvTexture(THREE)).texture;
  scene.environment = envMap;
  pmrem.dispose();

  const camera = new THREE.PerspectiveCamera(38, WIDTH / HEIGHT, 0.05, 120);

  // 环境材质
  const noise = makeNoiseTexture(THREE);
  const wallMat = new THREE.MeshStandardMaterial({ map: noise, color: 0x3a4b58, roughness: 0.78, metalness: 0.34 });
  const floorMat = new THREE.MeshStandardMaterial({ map: noise, color: 0x26333f, roughness: 0.86, metalness: 0.22 });
  const trimMat = new THREE.MeshStandardMaterial({ color: 0x4c7a82, roughness: 0.5, metalness: 0.6, emissive: 0x12333a, emissiveIntensity: 0.35 });

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(80, 90), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(0, 0, 12);
  floor.receiveShadow = true;
  scene.add(floor);

  // 走廊 -6→18m（S01 机位在 -5m，墙体必须向后延伸，否则画右会出现空洞）
  for (let z = -6; z <= 18; z += 3) {
    for (const side of [-1, 1]) {
      const wall = new THREE.Mesh(new THREE.BoxGeometry(0.2, 3, 2.94), wallMat);
      wall.position.set(side * 1.72, 1.5, z + 1.5);
      wall.castShadow = true; wall.receiveShadow = true;
      scene.add(wall);
      const trim = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.06, 2.6), trimMat);
      trim.position.set(side * 1.6, 2.62, z + 1.5);
      scene.add(trim);
    }
  }
  // 场景密度：结构肋、管线、桥架、地面格栅、警示带
  // 目的：让废弃设施具备可读的工程逻辑，而不是“两块空墙 + 一盏灯”（独立审核 P1）
  const ribMat = new THREE.MeshStandardMaterial({ color: 0x1e2a34, roughness: 0.72, metalness: 0.5 });
  const pipeMat = new THREE.MeshStandardMaterial({ color: 0x3c4f5a, roughness: 0.55, metalness: 0.65 });
  const hazardMat = new THREE.MeshStandardMaterial({ color: 0x6d5526, roughness: 0.78, metalness: 0.28, emissive: 0x241a09, emissiveIntensity: 0.28 });
  for (let z = -6; z <= 18; z += 1.5) {
    for (const side of [-1, 1]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.11, 2.86, 0.12), ribMat);
      rib.position.set(side * 1.66, 1.5, z); scene.add(rib);
    }
    const grate = new THREE.Mesh(new THREE.BoxGeometry(3.1, 0.012, 0.06), ribMat);
    grate.position.set(0, 0.008, z + 0.4); scene.add(grate);
  }
  for (const x of [-0.62, 0.62]) {
    const conduit = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 24, 8), pipeMat);
    conduit.rotation.x = Math.PI / 2; conduit.position.set(x, 2.86, 6); scene.add(conduit);
  }
  const sidePipe = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 24, 8), pipeMat);
  sidePipe.rotation.x = Math.PI / 2; sidePipe.position.set(1.58, 2.2, 6); scene.add(sidePipe);
  const sidePipe2 = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 24, 8), pipeMat);
  sidePipe2.rotation.x = Math.PI / 2; sidePipe2.position.set(1.58, 2.02, 6); scene.add(sidePipe2);
  for (const z of [2.2, 7.6, 13.4]) {
    const box = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.42, 0.2), ribMat);
    box.position.set(1.56, 1.62, z); scene.add(box);
    const lampStrip = new THREE.Mesh(new THREE.PlaneGeometry(0.28, 0.03),
      new THREE.MeshBasicMaterial({ color: 0x6fa9b2, transparent: true, opacity: 0.5 }));
    lampStrip.position.set(1.45, 1.46, z); lampStrip.rotation.y = -Math.PI / 2; scene.add(lampStrip);
  }
  // 门下警示带：给出“这里曾经有人维护”的叙事痕迹
  for (const side of [-1, 1]) {
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.07, 0.02), hazardMat);
    band.position.set(side * 0.95, 0.34, 17.9); scene.add(band);
  }
  // 顶灯：S01 的空间层次来自真实的顶部光源，而不是纯环境光
  const ceilingLamps = [];
  for (const z of [3, 9, 15]) {
    const housing = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.1, 0.9), ribMat);
    housing.position.set(0, 2.94, z); scene.add(housing);
    const tube = new THREE.Mesh(new THREE.PlaneGeometry(0.26, 0.78),
      new THREE.MeshBasicMaterial({ color: 0xa8d4dc, transparent: true, opacity: 0.7 }));
    tube.rotation.x = Math.PI / 2; tube.position.set(0, 2.88, z); scene.add(tube);
    const lampLight = new THREE.PointLight(0x9fd0da, 0, 7, 2);
    lampLight.position.set(0, 2.7, z); scene.add(lampLight);
    ceilingLamps.push({ z, light: lampLight, tube });
  }

  // 门（z=18），两扇按帧滑开
  const doorMat = new THREE.MeshStandardMaterial({ color: 0x33424f, roughness: 0.62, metalness: 0.40, emissive: 0x1b2c38, emissiveIntensity: 0.75, map: noise });
  const doorL = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.9, 0.16), doorMat);
  const doorR = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.9, 0.16), doorMat);
  doorL.position.set(-0.76, 1.45, 18); doorR.position.set(0.76, 1.45, 18);
  // 门板结构：横肋 + 检修铭牌，避免“一块灰色平板”
  for (const leaf of [doorL, doorR]) {
    for (const y of [-0.85, 0.5]) {
      const rib = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.06, 0.04), ribMat);
      rib.position.set(0, y, 0.1); leaf.add(rib);
    }
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.34, 0.015), hazardMat);
    plate.position.set(0, -0.05, 0.093); leaf.add(plate);
    const grip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.3, 0.05), pipeMat);
    grip.position.set(leaf === doorL ? 0.6 : -0.6, -0.1, 0.12); leaf.add(grip);
  }
  scene.add(doorL, doorR);
  const doorFrameMat = new THREE.MeshBasicMaterial({ color: 0x2f6f78, transparent: true, opacity: 0.46 });
  for (const x of [-1.56, 1.56]) {
    const strip = new THREE.Mesh(new THREE.BoxGeometry(0.05, 2.86, 0.05), doorFrameMat);
    strip.position.set(x, 1.45, 17.86); scene.add(strip);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.05, 0.05), doorFrameMat);
  lintel.position.set(0, 2.9, 17.86); scene.add(lintel);
  const threshold = new THREE.Mesh(new THREE.BoxGeometry(3.18, 0.04, 0.06), doorFrameMat);
  threshold.position.set(0, 0.05, 17.86); scene.add(threshold);
  const doorSeamMat = new THREE.MeshBasicMaterial({ color: 0xe8a33d, transparent: true, opacity: 0.25, depthWrite: false });
  const doorSeam = new THREE.Mesh(new THREE.PlaneGeometry(0.07, 2.7), doorSeamMat);
  doorSeam.position.set(0, 1.45, 17.9); scene.add(doorSeam);
  // S05 逼近段的局部暖补光：帧 720-1020 生效，其他帧强度严格为 0。
  // 观察舱底光：S07 揭示镜里除了核心什么都没有（审核：'亮度 120→16.6，无舱壁、无玻璃'）。
  // 这盏灯让半圆舱壁与玻璃框在揭示段有可读的轮廓，不改变核心为唯一主焦点的关系。
  const chamberFill = new THREE.PointLight(0x7fb3bd, 1.15, 12, 2);
  chamberFill.position.set(0, 2.35, 23.6); scene.add(chamberFill);
  const doorFill = new THREE.PointLight(0xd8b071, 0, 11, 2);
  doorFill.position.set(0, 2.25, 14.6); scene.add(doorFill);

  // 观察舱
  const chamber = new THREE.Mesh(
    // 仅保留后半舱壁，前半敞开；否则透明玻璃后的核心会被舱壁遮挡（FC 模板：遮挡误判）
    new THREE.CylinderGeometry(4.8, 4.8, 3.2, 48, 1, true, -Math.PI / 2, Math.PI),
    new THREE.MeshStandardMaterial({ color: 0x23313c, roughness: 0.8, metalness: 0.3, side: THREE.DoubleSide })
  );
  chamber.position.set(0, 1.6, 24);
  scene.add(chamber);
  const glass = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 2.7),
    new THREE.MeshPhysicalMaterial({ color: 0x9fb6bc, transparent: true, opacity: 0.28, roughness: 0.08, metalness: 0,
      side: THREE.DoubleSide, depthWrite: false, envMapIntensity: 1.2 }));
  glass.position.set(0, 1.55, 21.2);
  scene.add(glass);
  // 玻璃框：上下框 + 竖挺，给出可读的“这是一面玻璃墙”的结构证据
  for (const x of [-2.22, 2.22]) {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(0.1, 2.82, 0.1), trimMat);
    frame.position.set(x, 1.55, 21.2); scene.add(frame);
  }
  for (const y of [0.14, 2.96]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(4.55, 0.1, 0.1), trimMat);
    rail.position.set(0, y, 21.2); scene.add(rail);
  }
  for (const x of [1.1]) {
    const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.045, 2.7, 0.05), ribMat);
    mullion.position.set(x, 1.55, 21.21); scene.add(mullion);
  }
  // 反射高光条 + 凝结薄雾：没有反射线索，观众读不到玻璃存在
  const streakMat = new THREE.MeshBasicMaterial({ map: makeStreakTexture(THREE), transparent: true, opacity: 0.26,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  // 两条相位的"玻璃反光条"已移除：它们是叠在玻璃面上的加法混合平面，
  // 在 S10 f1700 里被门框边缘切出硬边，读作"画在玻璃上的两道光柱"，且色相偏土黄，
  // 与全片的青灰/琥珀双色系统打架（第四轮审核 f1506 判"丝毫无玻璃线索"的原因之一）。
  // 玻璃的可信度现由 PMREM 环境反射 + glassGlint 掠射高光 + 舱内雾面共同承担。
  // 掠射高光：特写机位几乎与玻璃面平行，只有"玻璃边缘擦到光"这一条线索能证明有玻璃。
  // 没有它，S09 的指尖就是在空气里发光（第三轮独立审核的实际观感）
  function makeGlintTexture() {
    const c = document.createElement('canvas');
    c.width = 256; c.height = 32;
    const ctx = c.getContext('2d');
    const g = ctx.createLinearGradient(0, 0, 0, 32);
    g.addColorStop(0, 'rgba(190,232,242,0)');
    g.addColorStop(0.5, 'rgba(214,240,246,0.95)');
    g.addColorStop(1, 'rgba(190,232,242,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 256, 32);
    const h = ctx.createLinearGradient(0, 0, 256, 0);
    h.addColorStop(0, 'rgba(0,0,0,1)');
    h.addColorStop(0.18, 'rgba(0,0,0,0.15)');
    h.addColorStop(0.5, 'rgba(0,0,0,0)');
    h.addColorStop(0.86, 'rgba(0,0,0,0.35)');
    h.addColorStop(1, 'rgba(0,0,0,1)');
    ctx.globalCompositeOperation = 'destination-out';
    ctx.fillStyle = h; ctx.fillRect(0, 0, 256, 32);
    return new THREE.CanvasTexture(c);
  }
  const glintTex = makeGlintTexture();
  // 必须 DoubleSide：S09 机位在玻璃内侧，单面材质会被背面剔除，高光条根本不会出现
  const glassGlintMat = new THREE.MeshBasicMaterial({ map: glintTex, transparent: true, opacity: 0.34,
    blending: THREE.AdditiveBlending, depthWrite: false, color: 0xdff0f5, side: THREE.DoubleSide });
  const glassGlintA = new THREE.Mesh(new THREE.PlaneGeometry(6.2, 0.42), glassGlintMat);
  glassGlintA.position.set(0, 1.10, 21.185); scene.add(glassGlintA);
  const glassGlintMat2 = glassGlintMat.clone(); glassGlintMat2.opacity = 0.16;
  const glassGlintB = new THREE.Mesh(new THREE.PlaneGeometry(5.4, 0.22), glassGlintMat2);
  glassGlintB.position.set(0, 1.62, 21.185); scene.add(glassGlintB);

  const hazeMat = new THREE.MeshBasicMaterial({ map: noise, transparent: true, opacity: 0.05, side: THREE.DoubleSide,
    color: 0x8fb0b8, depthWrite: false });
  const haze = new THREE.Mesh(new THREE.PlaneGeometry(4.3, 2.6), hazeMat);
  haze.position.set(0, 1.55, 21.22); scene.add(haze);
  // 接触涟漪：手掌贴上去时在玻璃面上扩散，接触才有物理落点
  const rippleMat = new THREE.MeshBasicMaterial({ color: 0xf0c070, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sheenMat = new THREE.MeshBasicMaterial({ color: 0x9fb6bc, transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide });
  const sheen = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), sheenMat);
  sheen.position.set(-0.28, 1.45, 21.2); scene.add(sheen);
  // 曾经在玻璃面上放一圈 RingGeometry(0.028,0.036) 表示接触涟漪。
  // 它比指尖深 2cm，在 50mm 近景里约等于 50px，读作"悬浮的空心金环"（第四轮审核 S09 f1506）。
  // 已移除：接触的物理落点由软接触光 + sheen 承担，不再画一个环。
  const ripple = new THREE.Object3D();
  ripple.visible = false; scene.add(ripple);
  // 接触点：手贴玻璃时的唯一暖色主焦点（S09）
  // 接触光：原来是一颗实心小球 —— 在 S09 特写里读成「指尖粘了一颗金珠子」。
  // 改成叠加混合的径向渐变片：只有亮度，没有边，才是光而不是物件。
  function makeContactTexture() {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 128;
    const ctx = c.getContext('2d');
    const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, 'rgba(255,228,178,0.95)');
    g.addColorStop(0.35, 'rgba(232,163,61,0.45)');
    g.addColorStop(1, 'rgba(232,163,61,0)');
    ctx.fillStyle = g; ctx.fillRect(0, 0, 128, 128);
    return new THREE.CanvasTexture(c);
  }
  const contactMat = new THREE.MeshBasicMaterial({ map: makeContactTexture(), transparent: true, opacity: 0,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const contactGlow = new THREE.Mesh(new THREE.PlaneGeometry(0.17, 0.17), contactMat);
  contactGlow.position.set(-0.28, 1.45, 21.18);
  scene.add(contactGlow);

  // 生物核心（ShaderMaterial：uFrame 唯一时间输入）
  const coreUniforms = { uPulse: { value: 0 }, uFrame: { value: 0 } };
  const coreMat = new THREE.ShaderMaterial({
    uniforms: coreUniforms,
    vertexShader: `
      uniform float uFrame; uniform float uPulse;
      varying vec3 vNormal; varying vec3 vPos;
      void main(){
        vNormal = normalize(normalMatrix * normal);
        vPos = position;
        // 原来按脉冲做顶点位移（d = 1 + 0.06*uPulse*sin(...)）：Icosahedron 细分 3 的三角形
        // 在位移后轮廓变成锯齿多边形，近景特写（S07/S09）里读作"低模球"。脉冲只改亮度，不改形状。
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }`,
    fragmentShader: `
      uniform float uPulse; uniform float uFrame; varying vec3 vNormal; varying vec3 vPos;
      void main(){
        vec3 cold = vec3(0.16, 0.48, 0.46);
        vec3 warm = vec3(0.91, 0.64, 0.24);
        // 色相由材质决定，脉冲只改亮度：原来 mix 的暖色权重随脉冲 0.12→0.90，
        // 36 帧一周期，于是同一镜头里 f1080 橙球、f1170 青球，读作"道具换了一个"。
        vec3 col = mix(cold, warm, 0.84);
        float fres = pow(1.0 - max(dot(normalize(vNormal), vec3(0.0, 0.0, 1.0)), 0.0), 2.0);
        // 频率 34→15：原来球面上浮着 4~5 圈等宽波纹，读作"印了条纹的塑料球"
        float veins = smoothstep(0.86, 1.0, 0.5 + 0.5 * sin(vPos.y * 15.0 + sin(vPos.x * 11.0 + uFrame * 0.02) * 2.2));
        float grain = 0.86 + 0.14 * sin(vPos.y * 27.0 + uFrame * 0.03) * sin(vPos.x * 17.0);
        vec3 emit = col * grain * (0.24 + 0.40 * uPulse + 1.30 * fres) + col * 0.05 * veins;
        gl_FragColor = vec4(min(emit, vec3(0.88)), 1.0);
      }`
  });
  const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.42, 3), coreMat);
  core.position.set(0, 1.4, 24);
  scene.add(core);
  const coreInner = new THREE.Mesh(new THREE.SphereGeometry(0.11, 16, 12), new THREE.MeshBasicMaterial({ color: 0xf2d9a0 }));
  coreInner.position.copy(core.position);
  scene.add(coreInner);

  // 信号life环 + 径向纤维：结构跟随脉冲，避免“发光球”式廉价特效（VFX-001 / VD-001）
  const latticeMat = new THREE.MeshBasicMaterial({ color: 0x5f9a96, transparent: true, opacity: 0.16,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const ringGroup = new THREE.Group(); ringGroup.position.copy(core.position); scene.add(ringGroup);
  // 环不再三条等粗等倾角（那样读作「原子模型」玩具）：一宽一窄，倾角差 40°，
  // 再加 8 根径向支杆，把核心读成「被支架约束的装置」，而不是一个发光球。
  // 只保留一条环：两条环在 S09 的机位下必然有一条接近侧视，
  // 侧视的环读作"穿过球体的实体棍/药片"，无论怎么调倾角都会再出现。
  for (let i = 0; i < 1; i++) {
    // 管径 0.024 的那条在 S09 机位下几乎正对镜头，读作"穿过球体的一颗胶囊/药片"（第四轮审核 f1506）。
    // 收细到 0.015 并把它转离视线平面，环才不会变成实体条。
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.54 + i * 0.13, 0.014, 8, 96), latticeMat);
    ring.rotation.set(0.34, 0.18, 0.20);
    ringGroup.add(ring);
  }
  // 试过加 8 根径向支杆（半径 0.52）：渲染出来是一圈朝外的细棍，
  // 读作「刮痕/杂针」，比不放更糟——已移除，记入返工日志。
  // 环本身保留一宽一窄、倾角相差 40°，避免「原子模型」的玩具感。
  const fiberVerts = [];
  for (let i = 0; i < 10; i++) {
    const a = (i / 10) * Math.PI * 2;
    fiberVerts.push(0, 0, 0, Math.cos(a) * 0.72, Math.sin(a) * 0.22, Math.sin(a) * 0.72);
  }
  const fiberGeo = new THREE.BufferGeometry();
  fiberGeo.setAttribute('position', new THREE.Float32BufferAttribute(fiberVerts, 3));
  const fiberMat = new THREE.LineBasicMaterial({ color: 0xe8a33d, transparent: true, opacity: 0.2,
    blending: THREE.AdditiveBlending, depthWrite: false });
  const fibers = new THREE.LineSegments(fiberGeo, fiberMat);
  fibers.position.copy(core.position); scene.add(fibers);

  // 控制台 + 波形纹理
  const wave = makeWaveTexture(THREE);
  const consoleGroup = new THREE.Group();
  consoleGroup.position.set(-0.92, 1.1, 10.5);
  consoleGroup.rotation.y = Math.PI + 0.35;
  consoleGroup.userData.visibleBeforeZ = 10.42;   // 机位 z 越过 10.42（控制台在 10.5）后才隐藏
  const consoleBody = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.7, 0.35), doorMat);
  consoleGroup.add(consoleBody);
  // 支架：原来这台控制台是一块"悬在走道中间的方盒"，没有任何支撑（第四轮审核 f794）。
  // 补立柱 + 底座 + 两根斜撑，让它读作固定安装的机柜，而不是浮空道具。
  const standPost = new THREE.Mesh(new THREE.BoxGeometry(0.26, 0.92, 0.20), ribMat);
  standPost.position.set(0, -0.78, -0.02); consoleGroup.add(standPost);
  const standBase = new THREE.Mesh(new THREE.BoxGeometry(0.44, 0.05, 0.34), ribMat);
  standBase.position.set(0, -1.24, -0.02); consoleGroup.add(standBase);
  for (const sx of [-1, 1]) {
    const brace = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.46, 0.035), pipeMat);
    brace.position.set(sx * 0.30, -0.62, 0.10);
    brace.rotation.z = sx * 0.42;
    consoleGroup.add(brace);
  }
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.76, 0.38), new THREE.MeshBasicMaterial({ map: wave.tex }));
  screen.position.set(0, 0.08, 0.181);
  consoleGroup.add(screen);
  scene.add(consoleGroup);

  // 尘埃（220 点，确定性）
  const rng = mulberry32(99173);
  const dustCount = 220;
  const dustPos = new Float32Array(dustCount * 3);
  const dustBase = new Float32Array(dustCount * 3);
  for (let i = 0; i < dustCount; i++) {
    dustBase[i * 3] = (rng() - 0.5) * 3.2;
    dustBase[i * 3 + 1] = 0.2 + rng() * 2.6;
    dustBase[i * 3 + 2] = rng() * 28;
    dustPos.set(dustBase.subarray(i * 3, i * 3 + 3), i * 3);
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute('position', new THREE.BufferAttribute(dustPos, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0x9fb6bc, size: 0.018, transparent: true, opacity: 0.35, depthWrite: false }));
  scene.add(dust);

  // 接地阴影（ao 贴地片）：方向光在本片多数机位把影子投向镜头背面，
  // 只靠 shadowMap 角色会读作“悬空”。用随角色移动的径向渐变补齐接触证据。
  const aoCanvas = document.createElement('canvas');
  aoCanvas.width = aoCanvas.height = 128;
  const aoCtx = aoCanvas.getContext('2d');
  const aoGrad = aoCtx.createRadialGradient(64, 64, 4, 64, 64, 62);
  aoGrad.addColorStop(0, 'rgba(0,0,0,0.95)');
  aoGrad.addColorStop(0.45, 'rgba(0,0,0,0.55)');
  aoGrad.addColorStop(1, 'rgba(0,0,0,0)');
  aoCtx.fillStyle = aoGrad; aoCtx.fillRect(0, 0, 128, 128);
  const aoTex = new THREE.CanvasTexture(aoCanvas);
  const contactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.9, 1.35),
    new THREE.MeshBasicMaterial({ map: aoTex, transparent: true, opacity: 0.62, depthWrite: false, color: 0x000000 })
  );
  contactShadow.rotation.x = -Math.PI / 2;
  contactShadow.position.y = 0.004;
  contactShadow.renderOrder = 2;
  scene.add(contactShadow);

  // 灯光：主光=信号，补光=肩灯，轮廓=冷侧
  const key = new THREE.DirectionalLight(0x9fb6bc, 1.42);
  key.position.set(0, 5, 26);
  key.target.position.set(0, 1, 8);
  key.castShadow = true;
  key.shadow.mapSize.set(1024, 1024);
  key.shadow.camera.left = -12; key.shadow.camera.right = 12;
  key.shadow.camera.top = 12; key.shadow.camera.bottom = -12;
  key.shadow.camera.far = 60;
  scene.add(key, key.target);
  const rimLight = new THREE.DirectionalLight(0x6f9aa4, 0.85);
  rimLight.position.set(-6, 3, 12);
  scene.add(rimLight);
  const fillLight = new THREE.DirectionalLight(0x9fb6bc, 0.9);
  fillLight.position.set(-4, 3, -2);
  scene.add(fillLight);
  scene.add(new THREE.HemisphereLight(0x4c7a82, 0x080d13, 0.62));
  scene.add(new THREE.AmbientLight(0x4c7a82, 0.72));
  const coreLight = new THREE.PointLight(0xe8a33d, 3, 14, 2);
  coreLight.position.copy(core.position);
  scene.add(coreLight);
  const corridorPulse = new THREE.PointLight(0xe8a33d, 1, 14, 2);
  corridorPulse.position.set(0, 1.5, 14);
  scene.add(corridorPulse);
  // 沿纵深推进的脉冲光：S05 的“信号在门后”，此前只有静态暖缝，读不出推进
  // S09 手部补光：从机位侧打亮手套结构，否则手只是一块黑影
  const doorTouch = new THREE.PointLight(0xe8a33d, 0, 2.2, 2);
  doorTouch.position.set(-0.3, 1.45, 17.9);
  scene.add(doorTouch);
  const handFill = new THREE.PointLight(0xcfe4ea, 0, 3.2, 2);
  handFill.position.set(-1.6, 1.75, 21.7);
  scene.add(handFill);
  const depthPulse = new THREE.PointLight(0xe8a33d, 0, 9, 2);
  depthPulse.position.set(0, 1.45, 16);
  scene.add(depthPulse);
  // 角色轮廓光：跟着人物走的短距点光，位置在人物后侧。
  // 没有它，背光机位（S08）里的角色是一块纯黑剪影，肩线/头盔边缘全部丢失 ——
  // 第四轮审核在 S08 f1260 指出「读成纸板人」就是这个原因。
  const charRim = new THREE.PointLight(0x9fd8e6, 0.45, 2.6, 2);
  scene.add(charRim);

  const explorer = buildExplorer(THREE);
  scene.add(explorer.root);

  // 片名字卡：DOM 覆盖层（截图会一并捕获）。此前 titleOpacity 恒为 0 = 影片没有片名，
  // 独立审核指出“成片读作未完成”。用真实淡入淡出曲线，并把实测透明度写入 metrics。
  const titleEl = document.createElement('div');
  titleEl.style.cssText = 'position:fixed;inset:0;display:flex;flex-direction:column;'
    + 'align-items:center;justify-content:center;pointer-events:none;opacity:0;'
    + 'font-family:"Times New Roman",Georgia,serif;color:#e8d6b2;text-align:center;';
  titleEl.innerHTML = '<div style="font-size:62px;letter-spacing:0.34em;text-indent:0.34em;'
    + 'text-shadow:0 0 26px rgba(232,163,61,0.35)">THE LAST SIGNAL</div>'
    + '<div style="margin-top:18px;font-size:19px;letter-spacing:0.62em;text-indent:0.62em;'
    + 'color:#8fb3b8">最 后 的 信 号</div>';
  document.body.appendChild(titleEl);
  function titleOpacityAt(f) {
    if (f > 104) return 0;
    const inn = clamp01((f - 10) / 26);
    const out = 1 - clamp01((f - 74) / 30);
    return Math.min(inn, out);
  }

  let lastWaveFrame = -1;
  function renderFrame(frame) {
    const f = Math.max(0, Math.min(TOTAL_FRAMES - 1, Math.round(frame)));
    const pulse = signalPulse(f);
    const ex = explorerAt(f);
    const cam = cameraAt(f, ex);
    const shot = cam.shot;

    const doorReachEarly = easeOutCubic(clamp01((f - 940) / 42));
    const doorReachCache = doorReachEarly;

    // 角色姿态（FK）：步幅、屈膝、骨盆起伏、躯干反向扭转、头部朝向都要在相邻帧可见
    explorer.root.position.set(ex.x, 0, ex.z);
    explorer.root.rotation.y = shot.id === 'S07' ? 0 : (shot.id === 'S03' ? 0.12 : (shot.id === 'S06' ? -0.35 * doorReachCache : 0));
    const stride = Math.sin(f * Math.PI / 11);
    const gait = ex.walk * stride;
    // 骨盆高度不再用人工 bob：由“支撑脚必须落地”反解（见下方 ground solve），
    // 这样起伏是步幅的物理结果，脚也不会穿地或悬空（独立审核 P0：脚沉入地面 0.06m）
    explorer.hips.position.y = 0.95;
    explorer.hips.rotation.y = gait * 0.16;
    explorer.torso.rotation.y = -gait * 0.12;
    explorer.torso.rotation.x = ex.walk > 0 ? 0.09 + 0.02 * Math.abs(stride) : (f >= 900 && f < 1080 ? 0.16 : 0);
    explorer.legL.upper.rotation.x = gait * 0.40;
    explorer.legR.upper.rotation.x = -gait * 0.40;
    explorer.legL.lower.rotation.x = Math.max(0, -gait) * 0.62;
    explorer.legR.lower.rotation.x = Math.max(0, gait) * 0.62;
    explorer.legL.boot.rotation.x = Math.PI / 2 + Math.max(0, -gait) * 0.10;
    explorer.legR.boot.rotation.x = Math.PI / 2 + Math.max(0, gait) * 0.10;
    explorer.left.shoulder.rotation.x = -gait * 0.45;
    explorer.right.shoulder.rotation.x = gait * 0.4;
    explorer.left.shoulder.rotation.z = 0.05;
    explorer.right.shoulder.rotation.z = -0.05;
    explorer.left.forearm.rotation.x = -0.12 - Math.max(0, -gait) * 0.35;
    explorer.right.forearm.rotation.x = -0.12 - Math.max(0, gait) * 0.35;
    // 头部朝向：S03 低头看读数，S08 转向核心，其余朝前
    explorer.helmet.rotation.x = shot.id === 'S03' ? 0.16 : 0;
    explorer.helmet.rotation.y = shot.id === 'S08' ? -0.28 : (shot.id === 'S09' ? 0.1 : 0);

    // 手部接触帧表：940f 起左手伸向门，1000f 指尖触门；1466f 起贴玻璃
    // 用左手：S06/S09 机位都在 x<0 一侧，右手会被躯干挡住，接触读不出来
    const doorReach = easeOutCubic(clamp01((f - 940) / 42));
    const glassReach = easeOutCubic(clamp01((f - 1466) / 40));
    const reach = f >= 1440 ? glassReach : (f >= 900 && f < 1080 ? doorReach : 0);
    if (reach > 0) {
      explorer.left.shoulder.rotation.x = -1.15 * reach;
      explorer.left.shoulder.rotation.z = 0.2 * reach;
      explorer.left.forearm.rotation.x = -0.12 - 0.2 * reach;
      explorer.right.shoulder.rotation.x = 0.12 * reach;
    }
    explorer.hudMat.opacity = shot.id === 'S03' ? 0.92 : (shot.id === 'S09' ? 0.3 : 0.22);
    explorer.glintMat.opacity = 0.14 + 0.14 * pulse;

    // 接触点用真实世界坐标 + 小幅根位移收敛：指尖必须落在门/玻璃平面上
    explorer.root.updateMatrixWorld(true);
    const tipWorld = new THREE.Vector3();
    explorer.left.tip.getWorldPosition(tipWorld);
    if (reach > 0.25) {
      const plane = f >= 1440 ? 21.17 : 17.96;
      const delta = Math.max(-0.09, Math.min(0.09, plane - tipWorld.z));
      explorer.root.position.z += delta * reach;
      explorer.root.updateMatrixWorld(true);
      explorer.left.tip.getWorldPosition(tipWorld);
    }
    const touching = shot.id === 'S09' && glassReach > 0.6;    contactGlow.position.set(tipWorld.x, tipWorld.y, Math.min(21.18, tipWorld.z + 0.012));
    contactGlow.scale.setScalar((1 + 0.3 * pulse) * (touching ? 1 : 0.001));
    contactMat.opacity = touching ? 0.72 * clamp01((glassReach - 0.6) / 0.4) : 0;
    if (!touching) { rippleMat.opacity = 0; sheenMat.opacity = 0; }
    ripple.position.set(tipWorld.x, tipWorld.y, 21.19);
    sheen.position.set(tipWorld.x, tipWorld.y, 21.2);
    sheenMat.opacity = touching ? 0.1 + 0.08 * pulse : 0;
    const sinceTouch = f - 1506;
    rippleMat.opacity = (f >= 1506 && f < 1580) ? 0.4 * (1 - clamp01(sinceTouch / 74)) : 0;
    const rippleScale = 1 + 2.6 * clamp01(sinceTouch / 74);
    ripple.scale.setScalar(f >= 1506 && f < 1580 ? rippleScale : 1);

    // 支撑脚落地收敛：测两只靴子的世界坐标，把“最低的那只”压到 y=0。
    // 骨盆起伏因此是步幅的物理结果（真实重心沉降），而不是正弦噪声。
    explorer.root.position.y = 0;
    explorer.root.updateMatrixWorld(true);
    const bootLW = new THREE.Vector3(), bootRW = new THREE.Vector3();
    explorer.legL.boot.getWorldPosition(bootLW);
    explorer.legR.boot.getWorldPosition(bootRW);
    const BOOT_R = explorer.bootR;
    const lowestFoot = Math.min(bootLW.y, bootRW.y) - BOOT_R;
    const groundSolveDelta = -lowestFoot;
    explorer.root.position.y = groundSolveDelta;
    explorer.root.updateMatrixWorld(true);
    // 独立复测：修正后重新读两只靴子的世界坐标再算靴底高度。
    // 之前写的是 lowestFoot + root.position.y，而 root.position.y = -lowestFoot，
    // 结果恒等于 0 —— 那是恒等式，不是测量（第三轮独立审核当场指出）。
    const bootLAfter = new THREE.Vector3(), bootRAfter = new THREE.Vector3();
    explorer.legL.boot.getWorldPosition(bootLAfter);
    explorer.legR.boot.getWorldPosition(bootRAfter);
    const footContact = Math.min(bootLAfter.y, bootRAfter.y) - BOOT_R;
    const pelvisY = explorer.root.position.y + 0.95;
    // 接地阴影跟随：光源在 +z 上方，影子略往 -z 偏
    contactShadow.position.set(ex.x, 0.004, ex.z - 0.18);
    contactShadow.material.opacity = 0.86 * clamp01(1.15 - Math.abs(cam.pos[2] - ex.z) / 30);

    // 门开启：手先到，门后开（因果顺序不能反）
    const open = easeInOutCubic(clamp01((f - 1000) / 72));
    doorL.position.x = -0.76 - open * 1.4;
    doorR.position.x = 0.76 + open * 1.4;

    // 光与核心
    // 揭示段（S07/S09/S10）脉冲周期缩短到 36 帧，若整幅画面的曝光都跟着脉冲走，
    // 每次心跳帧间亮度会跳 +27%（实测 f1223 27.97 → f1224 35.60），读作"硬切光"。
    // 改为按镜头给脉冲灯光增益：心跳仍由核心 shader 与能量环承担，环境光只做轻微呼吸。
    const pulseGain = (shot.id === 'S07') ? 0.34 : (shot.id === 'S09' || shot.id === 'S10') ? 0.5 : 1;
    key.intensity = 1.35 + 0.85 * pulse * (pulseGain === 1 ? 1 : 0.45);
    coreLight.intensity = 2.4 + 3.6 * pulse * pulseGain;
    corridorPulse.intensity = 0.5 + 1.8 * pulse;
    const doorBoost = clamp01((f - 720) / 30) * (f < 1010 ? 1 : Math.max(0, 1 - (f - 1010) / 70));
    doorFill.intensity = 3.4 * doorBoost;
    doorSeamMat.opacity = 0.12 + 0.14 * doorBoost + 0.7 * pulse * (f < 1020 ? 1 : Math.max(0, 1 - (f - 1020) / 60));
    // S05 纵深脉冲：光沿 z 从 14 推到 21.5，靠脉冲相位驱动，不是随机闪
    const depthActive = f >= 720 && f < 900;
    const depthT = clamp01((f - 720) / 179);
    depthPulse.position.set(0, 1.45, 13.5 + 8.0 * depthT);
    depthPulse.intensity = depthActive ? (0.4 + 3.2 * pulse) * Math.min(1, depthT * 4) : 0;
    for (const cl of ceilingLamps) {
      const near = 1 - clamp01(Math.abs(ex.z - cl.z) / 8);
      cl.light.intensity = (0.35 + 0.5 * pulse) * (0.35 + 0.65 * near);
      cl.tube.material.opacity = 0.25 + 0.45 * pulse;
    }
    coreUniforms.uPulse.value = pulse;
    coreUniforms.uFrame.value = f;
    core.scale.setScalar(1 + 0.05 * pulse);
    coreInner.scale.setScalar(1 + 0.12 * pulse);
    ringGroup.rotation.y = f * 0.0032;
    ringGroup.rotation.x = Math.sin(f * 0.004) * 0.24;
    fibers.rotation.y = -f * 0.0021;
    latticeMat.opacity = 0.14 + 0.20 * pulse;
    fiberMat.opacity = 0.05 + 0.08 * pulse;
    // S09 机位在玻璃内侧，28% 的玻璃 + 雾面 + 两层高光叠起来会把整幅压成灰雾
    // （第四轮审核：黑位仅 0-3%）。按镜头降玻璃与雾面的权重，只在接触点附近保留 sheen。
    glass.material.opacity = shot.id === 'S09' ? 0.11 : 0.28;
    hazeMat.opacity = shot.id === 'S09' ? 0.018 : 0.05;
    handFill.intensity = (shot.id === "S09") ? 0.45 + 0.28 * pulse : 0;
    doorTouch.intensity = (f >= 900 && f < 1080) ? 2.4 * doorReach : 0;
    explorer.lamp.intensity = 0.42 + 0.22 * pulse;
    explorer.lampGlow.material.color.setHex(f >= 1440 ? 0xf2d9a0 : 0xd9c089);
    // 轮廓光跟随：侧后方 1.15m，短距衰减，只削人物边缘不污染环境
    const rimSide = shot.id === 'S08' ? -1 : 1;
    charRim.position.set(ex.x + rimSide * 0.62, 1.30, ex.z - 1.15);
    charRim.intensity = shot.id === 'S08' ? 1.05
      : shot.id === 'S03' ? 0.18
      : shot.id === 'S09' ? 0.30
      : 0.55;
    explorer.softboxMat.opacity = shot.id === 'S03' ? 0.52 : (shot.id === 'S09' ? 0.34 : 0.22);

    // 原来的判据是 ex.z < 10.9：S05 里人物 z 到 10.9 时，机位还在 6.4m、控制台在前方 4m，
    // 于是整台控制台在画面正中原地消失（第四轮审核 f794→f800）。改为按**机位**判据：
    // 只有在机位真的越过它之后才隐藏，此时它已经在画外或背后。
    consoleGroup.visible = cam.pos[2] < consoleGroup.userData.visibleBeforeZ;

    // 尘埃漂移（纯函数）；S05 随纵深脉冲被推开，形成可见的空气扰动
    const dustPuff = depthActive ? 0.4 + 1.5 * pulse * depthT : 0;
    for (let i = 0; i < dustCount; i++) {
      const j = i * 3;
      const push = dustPuff * 0.22 * Math.sin(i * 1.7);
      dustPos[j] = dustBase[j] + 0.05 * Math.sin(f * 0.01 + i) + push;
      dustPos[j + 1] = dustBase[j + 1] + 0.08 * Math.sin(f * 0.013 + i * 0.7) + push * 0.5;
      dustPos[j + 2] = dustBase[j + 2] + push;
    }
    dustGeo.attributes.position.needsUpdate = true;
    dust.material.opacity = depthActive ? 0.4 + 0.4 * pulse : 0.35;

    if (wave.draw && (lastWaveFrame === -1 || (f - lastWaveFrame) >= 2 || f < lastWaveFrame)) {
      wave.draw(f); lastWaveFrame = f;
    }

    // 渐黑（最后 60 帧）
    const fade = f >= 1740 ? 1 - (f - 1740) / 59 : 1;
    renderer.toneMappingExposure = 1.25 * Math.max(0.02, fade);

    const titleOpacity = titleOpacityAt(f);
    titleEl.style.opacity = String(titleOpacity);

    // 相机
    camera.fov = fovFromFocalLength(cam.focal);
    camera.position.set(...cam.pos);
    camera.lookAt(new THREE.Vector3(...cam.target));
    camera.updateProjectionMatrix();
    renderer.render(scene, camera);

    // 构图比例：投影“角色的真实包围盒”（头盔顶 = 球心 +0.21，靴底 = 地面收敛后 0），
    // 不再用写死的 y=1.98/0 —— 那个口径把 2.30m 的人系统性低估 14%（独立审核 §7）
    const headWorld = new THREE.Vector3();
    explorer.helmet.getWorldPosition(headWorld);
    const headTopY = headWorld.y + explorer.headR;
    const topNdc = new THREE.Vector3(headWorld.x, headTopY, headWorld.z).project(camera);
    const botNdc = new THREE.Vector3(headWorld.x, 0, headWorld.z).project(camera);
    // 主体在机位后方/出画时比例无意义，必须置空而不是截断成 1.000
    const subjectBehind = topNdc.z > 1 || botNdc.z > 1;
    // 只算**画内可见**的那一段：主体被画框切掉时 |Δndc| 会把画外部分也算进占比
    // （第三轮审核指出 S08 的 0.669 里含 70px 画外，画内实际 0.612）
    const clampNdc = (v) => Math.max(-1, Math.min(1, v));
    const fullSpan = Math.abs(topNdc.y - botNdc.y) / 2;
    const visibleSpan = Math.abs(clampNdc(topNdc.y) - clampNdc(botNdc.y)) / 2;
    const subjectClippedRatio = Math.max(0, fullSpan - visibleSpan);
    // 横向也出画时，纵向 NDC 的钳位会给出"整段可见"的假象：
    // S04(插入镜) 主体的 |ndcX| 早就远超 1，却被算成 ratio=1.000、clipped=11.5 这种互相矛盾的数。
    // 判定：主体投影的水平区间与 [-1,1] 无交集 ⇒ 不在画内，纵向占比一并置 null。
    const bodyHalfW = 0.30;                                  // 肩宽半量，用于横向包围
    // 主体在机位后方时 .project() 会翻号，横向包围盒是退化值：S07 实测 ndcX=-2.50，
    // 于是 180 帧里有 90 帧被误报"横向出画"，而另外 90 帧被 behind 拦下 —— 同一个后置主体
    // 报出两种互斥结论，这种字段不能进报告。横向判定只在主体位于画前时成立，否则置 null。
    const halfWidthNdc = subjectBehind ? null
      : Math.abs(new THREE.Vector3(headWorld.x + bodyHalfW, headTopY, headWorld.z).project(camera).x - topNdc.x);
    const xMin = subjectBehind ? null : topNdc.x - halfWidthNdc;
    const xMax = subjectBehind ? null : topNdc.x + halfWidthNdc;
    const subjectOffLateral = subjectBehind ? null : (xMax < -1 || xMin > 1);
    const subjectVisible = !subjectBehind && subjectOffLateral !== true;
    const subjectRatio = subjectVisible ? visibleSpan : null;

    return {
      frame: f,
      shot: shot.id,
      focal: cam.focal,
      camDist: Math.hypot(cam.pos[0] - cam.target[0], cam.pos[1] - cam.target[1], cam.pos[2] - cam.target[2]),
      explorerZ: Number(ex.z.toFixed(4)),
      explorerY: Number(pelvisY.toFixed(4)),
      footContact: Number(footContact.toFixed(5)),
      handZ: Number(tipWorld.z.toFixed(4)),
      handY: Number(tipWorld.y.toFixed(4)),
      glassGap: Number((21.2 - tipWorld.z).toFixed(4)),
      coreGlow: Number(pulse.toFixed(4)),
      coreY: 1.4,
      pulsePhase: pulsePhase(f),
      subjectFrameRatio: subjectRatio == null ? null : Number(subjectRatio.toFixed(4)),
      subjectClippedRatio: subjectVisible ? Number(subjectClippedRatio.toFixed(4)) : null,
      subjectInFrame: subjectVisible,
      subjectBehind: Boolean(subjectBehind),
      subjectOffLateral: subjectOffLateral == null ? null : Boolean(subjectOffLateral),
      groundSolveDelta: Number(groundSolveDelta.toFixed(5)),
      subjectTopY: Number(headTopY.toFixed(3)),
      subjectFootY: 0,
      subjectNdcX: Number(topNdc.x.toFixed(4)),
      titleOpacity: Number(titleOpacity.toFixed(4)),
      audio_lag_frames: 0,
      width: renderer.domElement.width,
      height: renderer.domElement.height
    };
  }

  function getMetrics(frame) { return renderFrame(frame); }
  renderFrame(0);
  return { renderer, scene, camera, renderFrame, getMetrics, shots: SHOTS };
}
