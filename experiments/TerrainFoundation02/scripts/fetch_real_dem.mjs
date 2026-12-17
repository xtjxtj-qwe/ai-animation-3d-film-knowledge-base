// 获取真实 Copernicus DEM GLO-90 小区域采样（通过 Open-Meteo Elevation API，curl.exe 调用以兼容本机网络栈）。
// 输出 data/real_dem_mount_rainier.json + data/real_dem_mount_rainier.asc + src/scenes/dem_data.js
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
const __dirname = path.dirname(fileURLToPath(import.meta.url));
const EXP = path.resolve(__dirname, '..');
const spec = { lat_min: 46.83, lat_max: 46.87, lon_min: -121.78, lon_max: -121.74, nx: 17, ny: 17 };
const dLat = (spec.lat_max - spec.lat_min) / (spec.ny - 1);
const dLon = (spec.lon_max - spec.lon_min) / (spec.nx - 1);
const points = [];
for (let j = 0; j < spec.ny; j++) for (let i = 0; i < spec.nx; i++) points.push({ i, j, lat: +(spec.lat_min + j * dLat).toFixed(6), lon: +(spec.lon_min + i * dLon).toFixed(6) });
const batchSize = 50;
const urls = [], elevations = [];
for (let s = 0; s < points.length; s += batchSize) {
  const chunk = points.slice(s, s + batchSize);
  const url = 'https://api.open-meteo.com/v1/elevation?latitude=' + chunk.map(p => p.lat).join(',') + '&longitude=' + chunk.map(p => p.lon).join(',');
  urls.push(url);
  const out = execFileSync('curl.exe', ['-sS', '--max-time', '40', url], { encoding: 'utf8', maxBuffer: 4 * 1024 * 1024 });
  const arr = JSON.parse(out).elevation;
  if (!Array.isArray(arr) || arr.length !== chunk.length) throw new Error('unexpected elevation response batch ' + s + ': ' + out.slice(0, 120));
  elevations.push(...arr.map(v => Number.isFinite(Number(v)) ? Math.round(Number(v) * 100) / 100 : null));
}
if (elevations.some(v => v === null)) {
  // 允许 null 但不伪造；若出现则明确写入数据并在验证中拒绝缺失样例
  console.warn('warning: response contains non-finite null values');
}
const checksum = crypto.createHash('sha256').update(JSON.stringify(elevations)).digest('hex');
const dataset = {
  schema: 'terrain-dem-dataset-v1',
  id: 'DEM-MT-RAINIER-GLO90-17x17',
  name: 'Mount Rainier 小区域 Copernicus DEM GLO-90 采样（17×17）',
  data_kind: 'real_dem_sampled_dsm',
  teaching_assumption: false,
  truthfulness_level: 'GEOMETRY_VALIDATED',
  validation_scope: 'real_dem_sampling_pipeline_and_visualization_only_not_survey_or_engineering',
  source: {
    provider: 'Open-Meteo Elevation API',
    provider_url: 'https://open-meteo.com/en/docs/elevation-api',
    underlying_dem: 'Copernicus DEM GLO-90 (COP-DEM GLO-90)',
    official_dataset_url: 'https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM',
    access_method: 'HTTPS GET 示例点查询（Open-Meteo Elevation API 按坐标返回 Copernicus DEM GLO-90 高程采样；非原始 GeoTIFF/DTED 瓦片阵列）',
    license: 'Copernicus DEM GLO-90: Free & Open licence (European Union / ESA / Eurogeographics 条款；Open-Meteo API 服务条款同时适用)',
    resolution_arcsec: 3,
    approx_resolution_m: 90,
    crs: 'EPSG:4326 (WGS84)',
    vertical_datum: 'EGM2008',
    product_type: 'DSM（数字表面模型，包含植被/建筑等表面；不等同于裸地 DTM）'
  },
  region: {
    name: 'Mount Rainier area, Washington, USA (sample window)',
    lat_min: spec.lat_min, lat_max: spec.lat_max, lon_min: spec.lon_min, lon_max: spec.lon_max,
    nx: spec.nx, ny: spec.ny, spacing_lat_deg: +dLat.toFixed(8), spacing_lon_deg: +dLon.toFixed(8),
    approx_spacing_x_m_at_center: Math.round(dLon * 111320 * Math.cos((spec.lat_min + spec.lat_max) / 2 * Math.PI / 180) * 10) / 10,
    approx_spacing_y_m_at_center: Math.round(dLat * 110540 * 10) / 10,
    // DEM-XY-01：approx_cell_size_m 仅为历史数据集元数据（X/Y 平均参考值），不得用于三维网格格距；
    // 网格必须分别使用 dem_adapter.gridSpacingMeters() 计算的 dx_m / dy_m 非等距 X/Y 间距。
    approx_cell_size_m: Math.round((dLon * 111320 * Math.cos((spec.lat_min + spec.lat_max) / 2 * Math.PI / 180) + dLat * 110540) / 2 * 10) / 10
  },
  retrieved_at: new Date().toISOString(),
  retrieval: { request_count: urls.length, request_urls: urls, note: '直接坐标采样；未申请/使用 Copernicus 账号，未下载原始瓦片；采样值仅用于教学数据管线验证' },
  row_order: 'south_to_north',
  elevation_unit: 'm',
  checksum_algorithm: 'sha256',
  checksum_scope: 'JSON.stringify(elevations)',
  checksum,
  elevations
};
const dataDir = path.join(EXP, 'data');
fs.mkdirSync(dataDir, { recursive: true });
fs.writeFileSync(path.join(dataDir, 'real_dem_mount_rainier.json'), JSON.stringify(dataset, null, 2) + '\n');
// ESRI ASCII Grid 导出（north 行在前）
function fmt(v) { return String(v).padStart(8); }
let asc = `ncols ${spec.nx}\nnrows ${spec.ny}\nxllcorner ${spec.lon_min}\nyllcorner ${spec.lat_min}\ncellsize ${+dLon.toFixed(8)}\nNODATA_value -9999\n`;
for (let j = spec.ny - 1; j >= 0; j--) {
  const row = [];
  for (let i = 0; i < spec.nx; i++) row.push(fmt(elevations[j * spec.nx + i]));
  asc += row.join(' ') + '\n';
}
fs.writeFileSync(path.join(dataDir, 'real_dem_mount_rainier.asc'), asc);
// 浏览器内嵌数据脚本
fs.writeFileSync(path.join(EXP, 'src', 'scenes', 'dem_data.js'), '/* 自动生成：真实 DEM 采样数据（数据源与校验见 data/real_dem_mount_rainier.json） */\nwindow.TF27_REAL_DEM = ' + JSON.stringify(dataset) + ';\n');
const vals = elevations.filter(Number.isFinite);
console.log('DEM sample points', elevations.length, 'min', Math.min(...vals), 'max', Math.max(...vals), 'checksum', checksum.slice(0, 16));