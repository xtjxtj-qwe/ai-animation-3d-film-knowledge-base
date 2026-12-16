/* TERR-01 地理坐标、投影坐标与单位转换（WGS84 / Web Mercator / UTM / 局部 EN 切平面）。
 * 说明：本模块为教学级实现，用于验证坐标转换/单位一致性；不包含基准重定位、七参数转换、格网改正或投影变形分级。
 */
(function (global) {
  'use strict';
  const isNode = typeof module !== 'undefined' && module.exports;
  const WGS84_A = 6378137.0;
  const WGS84_F = 1 / 298.257223563;
  const WGS84_E2 = WGS84_F * (2 - WGS84_F);
  const DEG = Math.PI / 180;

  function assertFiniteNumber(v, name) {
    if (typeof v !== 'number' || !Number.isFinite(v)) throw new Error(name + ' must be a finite number');
  }
  function lonLatToWebMercator(lon, lat) {
    assertFiniteNumber(lon, 'lon'); assertFiniteNumber(lat, 'lat');
    if (lon < -180 || lon > 180) throw new Error('lon out of range [-180,180]');
    if (lat <= -85.05112878 || lat >= 85.05112878) throw new Error('lat out of Web Mercator range');
    const x = WGS84_A * lon * DEG;
    const y = WGS84_A * Math.log(Math.tan(Math.PI / 4 + lat * DEG / 2));
    return { x, y };
  }
  function webMercatorToLonLat(x, y) {
    assertFiniteNumber(x, 'x'); assertFiniteNumber(y, 'y');
    const lon = (x / WGS84_A) / DEG;
    const lat = (2 * Math.atan(Math.exp(y / WGS84_A)) - Math.PI / 2) / DEG;
    return { lon, lat };
  }
  function utmZoneForLon(lon) { return Math.floor((lon + 180) / 6) + 1; }
  function lonLatToUTM(lon, lat) {
    assertFiniteNumber(lon, 'lon'); assertFiniteNumber(lat, 'lat');
    if (lon < -180 || lon > 180) throw new Error('lon out of range');
    if (lat < -80 || lat > 84) throw new Error('lat out of UTM range [-80,84]');
    const zone = utmZoneForLon(lon);
    const lon0 = ((zone - 1) * 6 - 180 + 3) * DEG;
    const phi = lat * DEG, lam = lon * DEG;
    const sinPhi = Math.sin(phi), cosPhi = Math.cos(phi), tanPhi = Math.tan(phi);
    const N = WGS84_A / Math.sqrt(1 - WGS84_E2 * sinPhi * sinPhi);
    const T = tanPhi * tanPhi;
    const C = WGS84_E2 / (1 - WGS84_E2) * cosPhi * cosPhi;
    const A = cosPhi * (lam - lon0);
    const e4 = WGS84_E2 * WGS84_E2, e6 = e4 * WGS84_E2;
    const M = WGS84_A * ((1 - WGS84_E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256) * phi
      - (3 * WGS84_E2 / 8 + 3 * e4 / 32 + 45 * e6 / 1024) * Math.sin(2 * phi)
      + (15 * e4 / 256 + 45 * e6 / 1024) * Math.sin(4 * phi)
      - (35 * e6 / 3072) * Math.sin(6 * phi));
    const k0 = 0.9996;
    const x = k0 * N * (A + (1 - T + C) * Math.pow(A, 3) / 6 + (5 - 18 * T + T * T + 72 * C - 58 * WGS84_E2) * Math.pow(A, 5) / 120) + 500000;
    let y = k0 * (M + N * tanPhi * (A * A / 2 + (5 - T + 9 * C + 4 * C * C) * Math.pow(A, 4) / 24 + (61 - 58 * T + T * T + 600 * C - 330 * WGS84_E2) * Math.pow(A, 6) / 720));
    const hemisphere = lat < 0 ? 'S' : 'N';
    if (lat < 0) y += 10000000;
    return { zone, hemisphere, x, y };
  }
  function utmToLonLat(zone, hemisphere, x, y) {
    assertFiniteNumber(zone, 'zone'); assertFiniteNumber(x, 'x'); assertFiniteNumber(y, 'y');
    if (zone < 1 || zone > 60) throw new Error('zone out of range');
    const k0 = 0.9996;
    const xv = x - 500000;
    const yv = hemisphere === 'S' ? y - 10000000 : y;
    const e4 = WGS84_E2 * WGS84_E2, e6 = e4 * WGS84_E2;
    const M = yv / k0;
    const mu = M / (WGS84_A * (1 - WGS84_E2 / 4 - 3 * e4 / 64 - 5 * e6 / 256));
    const e1 = (1 - Math.sqrt(1 - WGS84_E2)) / (1 + Math.sqrt(1 - WGS84_E2));
    const phi1 = mu + (3 * e1 / 2 - 27 * Math.pow(e1, 3) / 32) * Math.sin(2 * mu)
      + (21 * e1 * e1 / 16 - 55 * Math.pow(e1, 4) / 32) * Math.sin(4 * mu)
      + (151 * Math.pow(e1, 3) / 96) * Math.sin(6 * mu)
      + (1097 * Math.pow(e1, 4) / 512) * Math.sin(8 * mu);
    const sin1 = Math.sin(phi1), cos1 = Math.cos(phi1), tan1 = Math.tan(phi1);
    const ep2 = WGS84_E2 / (1 - WGS84_E2);
    const C1 = ep2 * cos1 * cos1;
    const T1 = tan1 * tan1;
    const N1 = WGS84_A / Math.sqrt(1 - WGS84_E2 * sin1 * sin1);
    const R1 = WGS84_A * (1 - WGS84_E2) / Math.pow(1 - WGS84_E2 * sin1 * sin1, 1.5);
    const D = xv / (N1 * k0);
    const lat = phi1 - (N1 * tan1 / R1) * (D * D / 2 - (5 + 3 * T1 + 10 * C1 - 4 * C1 * C1 - 9 * ep2) * Math.pow(D, 4) / 24 + (61 + 90 * T1 + 298 * C1 + 45 * T1 * T1 - 252 * ep2 - 3 * C1 * C1) * Math.pow(D, 6) / 720);
    const lon0 = ((zone - 1) * 6 - 180 + 3) * DEG;
    const lon = lon0 + (D - (1 + 2 * T1 + C1) * Math.pow(D, 3) / 6 + (5 - 2 * C1 + 28 * T1 - 3 * C1 * C1 + 8 * ep2 + 24 * T1 * T1) * Math.pow(D, 5) / 120) / cos1;
    return { lon: lon / DEG, lat: lat / DEG, zone, hemisphere };
  }
  function meridionalRadius(latDeg) { const s = Math.sin(latDeg * DEG); return WGS84_A * (1 - WGS84_E2) / Math.pow(1 - WGS84_E2 * s * s, 1.5); }
  function primeVerticalRadius(latDeg) { const s = Math.sin(latDeg * DEG); return WGS84_A / Math.sqrt(1 - WGS84_E2 * s * s); }
  /* 局部切平面近似（适用于教学范围 ≤ 数 km）：以 origin 的经/纬度为切点，x 东、y 北（m）。 */
  function lonLatToLocalEN(lon, lat, origin) {
    assertFiniteNumber(lon, 'lon'); assertFiniteNumber(lat, 'lat');
    const dLon = (lon - origin.lon) * DEG, dLat = (lat - origin.lat) * DEG;
    const lat0 = origin.lat;
    return { x: dLon * Math.cos(lat0 * DEG) * primeVerticalRadius(lat0), y: dLat * meridionalRadius(lat0) };
  }
  function localENToLonLat(x, y, origin) {
    assertFiniteNumber(x, 'x'); assertFiniteNumber(y, 'y');
    const lat0 = origin.lat;
    return { lon: origin.lon + (x / (primeVerticalRadius(lat0) * Math.cos(lat0 * DEG))) / DEG, lat: lat0 + (y / meridionalRadius(lat0)) / DEG };
  }
  function haversineDistanceM(lon1, lat1, lon2, lat2) {
    const R = 6371008.8;
    const dLat = (lat2 - lat1) * DEG, dLon = (lon2 - lon1) * DEG;
    const a = Math.sin(dLat / 2) ** 2 + Math.cos(lat1 * DEG) * Math.cos(lat2 * DEG) * Math.sin(dLon / 2) ** 2;
    return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
  }
  function dmsToDecimal(deg, min, sec, hemi) {
    const sign = (hemi === 'S' || hemi === 'W' || deg < 0 || min < 0 || sec < 0) ? -1 : 1;
    return sign * (Math.abs(deg) + Math.abs(min) / 60 + Math.abs(sec) / 3600);
  }
  function decimalToDMS(value) {
    const sign = value < 0 ? -1 : 1; const a = Math.abs(value);
    const d = Math.floor(a); const mf = (a - d) * 60; const m = Math.floor(mf); const s = (mf - m) * 60;
    return { deg: sign * d, min: m, sec: s };
  }
  function metersToFeet(m) { assertFiniteNumber(m, 'm'); return m / 0.3048; }
  function feetToMeters(ft) { assertFiniteNumber(ft, 'ft'); return ft * 0.3048; }
  function validateGeoref(ref) {
    const errors = [];
    if (!ref) return { ok: false, errors: ['missing_georef'] };
    if (ref.crs !== 'EPSG:4326') errors.push('unsupported_crs:' + ref.crs);
    if (!(Number.isFinite(ref.origin_lon_deg) && ref.origin_lon_deg >= -180 && ref.origin_lon_deg <= 180)) errors.push('origin_lon_invalid');
    if (!(Number.isFinite(ref.origin_lat_deg) && ref.origin_lat_deg >= -80 && ref.origin_lat_deg <= 84)) errors.push('origin_lat_invalid');
    if (!(Number.isFinite(ref.cell_size_m) && ref.cell_size_m > 0)) errors.push('cell_size_invalid');
    if (!ref.vertical_datum) errors.push('vertical_datum_missing');
    return { ok: errors.length === 0, errors };
  }
  const api = { WGS84_A, WGS84_F, WGS84_E2, lonLatToWebMercator, webMercatorToLonLat, utmZoneForLon, lonLatToUTM, utmToLonLat, lonLatToLocalEN, localENToLonLat, haversineDistanceM, dmsToDecimal, decimalToDMS, metersToFeet, feetToMeters, validateGeoref };
  global.TF26 = global.TF26 || {}; global.TF26.geo = api;
  if (isNode) module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : this);