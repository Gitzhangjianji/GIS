/**
 * 高德「行政区域查询」REST 适配层
 * 文档：https://lbs.amap.com/api/webservice/guide/api/district
 *
 * 关键坐标坑点：
 * 高德 polyline / center 返回的就是 GCJ02（火星坐标）经纬度。
 * 本适配层只负责「响应格式 -> 标准 GeoJSON」，绝不做 WGS84->GCJ02 二次偏移，
 * 并在返回值标记 sourceCrs:'GCJ02'，由 useDistrict 识别后跳过坐标转换。
 */
import axios from 'axios'

const DEFAULT_BASE = 'https://restapi.amap.com'

/** "lng,lat;lng,lat|lng,lat;..." -> Polygon / MultiPolygon 坐标结构（导出便于单测） */
export function parsePolylineToCoords(polyline) {
  const polygons = polyline
    .split('|') // 多个多边形（厦门含鼓浪屿等离岛，以 | 分隔）
    .map((ringStr) =>
      ringStr
        .split(';')
        .filter(Boolean)
        .map((point) => {
          const [lng, lat] = point.split(',').map(Number)
          return [lng, lat]
        })
    )
    .filter((ring) => ring.length >= 3)

  // 高德边界环不保证首尾闭合，而 OL Polygon 要求闭合环，统一补首点
  polygons.forEach((ring) => {
    const first = ring[0]
    const last = ring[ring.length - 1]
    if (first[0] !== last[0] || first[1] !== last[1]) ring.push([...first])
  })

  return polygons.length > 1
    ? { type: 'MultiPolygon', coordinates: polygons.map((ring) => [ring]) }
    : { type: 'Polygon', coordinates: polygons }
}

function parseCenter(center) {
  if (!center) return null
  const [lng, lat] = center.split(',').map(Number)
  return [lng, lat]
}

/**
 * 拉取城市下辖区县边界并转为 GeoJSON。
 * @param {string} keywords 城市 adcode，厦门=350200；subdistrict=1 取六区
 * @returns {Promise<{type:string, sourceCrs:'GCJ02', features:object[]}>}
 */
export async function fetchAmapDistricts(keywords = '350200') {
  const key = import.meta.env.VITE_AMAP_KEY
  if (!key) throw new Error('缺少 VITE_AMAP_KEY，请在 .env 配置高德 Web 服务 Key')

  // 默认直连；浏览器遇到 CORS 限制时配 VITE_AMAP_BASE=/amap 走 Vite/网关代理
  const base = import.meta.env.VITE_AMAP_BASE || DEFAULT_BASE

  const { data } = await axios.get(`${base}/v3/config/district`, {
    params: {
      key,
      keywords,
      subdistrict: 1, // 下辖区县
      extensions: 'all', // all 才返回 polyline 边界
      output: 'JSON'
    },
    timeout: 10000
  })

  if (String(data.status) !== '1') {
    throw new Error(`高德行政区查询失败：${data.info || '未知错误'}`)
  }

  const city = data.districts?.[0]
  const children = city?.districts ?? []
  if (!children.length) throw new Error('高德未返回下辖区县，请检查 keywords（厦门 adcode=350200）')

  return {
    type: 'FeatureCollection',
    sourceCrs: 'GCJ02', // 下游据此跳过 WGS84->GCJ02
    features: children
      .filter((d) => d.polyline) // 防御：个别区县可能无边界数据
      .map((d) => ({
        type: 'Feature',
        properties: {
          adcode: d.adcode,
          name: d.name,
          level: d.level,
          center: parseCenter(d.center)
        },
        geometry: parsePolylineToCoords(d.polyline)
      }))
  }
}
