/**
 * 坐标系转换工具：WGS84（GPS/业务原始坐标） <-> GCJ02（高德火星坐标）
 * 纯 JS 实现标准国测局偏移算法，无第三方依赖。
 *
 * 关键背景：
 * - 高德底图瓦片基于 GCJ02，OpenLayers 视图使用 EPSG:3857（Web Mercator）。
 * - 业务点位一般是 WGS84，必须先 WGS84 -> GCJ02，再 fromLonLat 投影到地图，
 *   否则会出现 100~600 米的系统性偏移。
 */

const PI = Math.PI
// Krasovsky 1940 椭球参数（国测局算法固定常量）
const A = 6378245.0
const EE = 0.00669342162296594323

/** 国境外不做偏移（高德本身在境外也无加密） */
function outOfChina(lng, lat) {
  return lng < 72.004 || lng > 137.8347 || lat < 0.8293 || lat > 55.8271
}

function transformLat(x, y) {
  let ret = -100.0 + 2.0 * x + 3.0 * y + 0.2 * y * y + 0.1 * x * y + 0.2 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(y * PI) + 40.0 * Math.sin((y / 3.0) * PI)) * 2.0) / 3.0
  ret += ((160.0 * Math.sin((y / 12.0) * PI) + 320 * Math.sin((y * PI) / 30.0)) * 2.0) / 3.0
  return ret
}

function transformLng(x, y) {
  let ret = 300.0 + x + 2.0 * y + 0.1 * x * x + 0.1 * x * y + 0.1 * Math.sqrt(Math.abs(x))
  ret += ((20.0 * Math.sin(6.0 * x * PI) + 20.0 * Math.sin(2.0 * x * PI)) * 2.0) / 3.0
  ret += ((20.0 * Math.sin(x * PI) + 40.0 * Math.sin((x / 3.0) * PI)) * 2.0) / 3.0
  ret += ((150.0 * Math.sin((x / 12.0) * PI) + 300.0 * Math.sin((x / 30.0) * PI)) * 2.0) / 3.0
  return ret
}

/** WGS84 经纬度 -> GCJ02 经纬度，返回 [lng, lat] */
export function wgs84ToGcj02(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat]
  let dLat = transformLat(lng - 105.0, lat - 35.0)
  let dLng = transformLng(lng - 105.0, lat - 35.0)
  const radLat = (lat / 180.0) * PI
  let magic = Math.sin(radLat)
  magic = 1 - EE * magic * magic
  const sqrtMagic = Math.sqrt(magic)
  dLat = (dLat * 180.0) / (((A * (1 - EE)) / (magic * sqrtMagic)) * PI)
  dLng = (dLng * 180.0) / ((A / sqrtMagic) * Math.cos(radLat) * PI)
  return [lng + dLng, lat + dLat]
}

/**
 * GCJ02 -> WGS84 近似反解。
 * 加密算法无解析逆运算，这里用一次差分反推（误差通常 < 1m），满足点击取点场景。
 */
export function gcj02ToWgs84(lng, lat) {
  if (outOfChina(lng, lat)) return [lng, lat]
  const [gLng, gLat] = wgs84ToGcj02(lng, lat)
  return [lng * 2 - gLng, lat * 2 - gLat]
}

/** 递归处理任意层级的坐标数组（Point / LineString / Polygon / Multi* 通用） */
function walk(coords, converter) {
  if (typeof coords[0] === 'number') {
    const [x, y] = converter(coords[0], coords[1])
    coords[0] = x
    coords[1] = y
  } else {
    coords.forEach((c) => walk(c, converter))
  }
}

/**
 * 原地转换一份 GeoJSON 的所有坐标。
 * @param {object} geoJSON 标准 GeoJSON 对象
 * @param {'wgs84-to-gcj02'|'gcj02-to-wgs84'} direction
 */
export function transformGeoJSON(geoJSON, direction = 'wgs84-to-gcj02') {
  const converter = direction === 'wgs84-to-gcj02' ? wgs84ToGcj02 : gcj02ToWgs84
  const visit = (obj) => {
    if (!obj || typeof obj !== 'object') return
    if (obj.type === 'Feature') {
      visit(obj.geometry)
    } else if (obj.type === 'FeatureCollection') {
      obj.features.forEach(visit)
    } else if (Array.isArray(obj.coordinates)) {
      walk(obj.coordinates, converter)
    }
  }
  visit(geoJSON)
  return geoJSON
}
