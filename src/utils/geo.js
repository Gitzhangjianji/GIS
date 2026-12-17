/**
 * 地图几何工具：统一收口“业务 WGS84 坐标 <-> OpenLayers 地图坐标”的转换，
 * 业务代码只允许调用本文件，不允许直接 fromLonLat，避免漏转/错转坐标系。
 *
 * 离线部署：是否做 GCJ02 偏移由 crsConfig.TILE_CRS 决定（见该文件说明）。
 */
import { fromLonLat, toLonLat } from 'ol/proj'
import Polygon from 'ol/geom/Polygon'
import { wgs84ToGcj02, gcj02ToWgs84 } from './coordTransform'
import { TILE_CRS } from './crsConfig'

export { TILE_CRS }

/** WGS84 [lng, lat] -> 底图经纬度（按底图 CRS 决定是否火星偏移） */
export function toTileCrs(lng, lat) {
  return TILE_CRS === 'GCJ02' ? wgs84ToGcj02(lng, lat) : [lng, lat]
}

/** 底图经纬度 -> WGS84 [lng, lat]（点击取点、反查后端时使用） */
export function fromTileCrs(lng, lat) {
  return TILE_CRS === 'GCJ02' ? gcj02ToWgs84(lng, lat) : [lng, lat]
}

/** WGS84 [lng, lat] -> 地图 EPSG:3857 坐标 */
export function wgsToMap([lng, lat]) {
  return fromLonLat(toTileCrs(lng, lat))
}

/** 地图坐标 -> WGS84 [lng, lat] */
export function mapToWgs(coord) {
  const [lng, lat] = toLonLat(coord)
  return fromTileCrs(lng, lat)
}

/**
 * 以 WGS84 点位为中心生成球面缓冲区环，输出与底图 CRS 一致的经纬度环。
 *
 * 坑点：半径（米）必须在真实 WGS84 经纬度上用 Polygon.circular 按球面计算，
 * 然后再按底图 CRS 转换环坐标；若先转中心点再 circular，半径会带入偏移误差。
 *
 * @param {[number,number]} wgsCenter WGS84 [lng, lat]
 * @param {number} radiusMeters 缓冲半径（米）
 * @param {number} sides 圆周分段数
 * @returns {number[][][]} Polygon rings（底图 CRS 经纬度）
 */
export function bufferRingsWgs(wgsCenter, radiusMeters, sides = 64) {
  const rings = Polygon.circular(wgsCenter, radiusMeters, sides)
  if (TILE_CRS === 'GCJ02') {
    rings.forEach((ring) =>
      ring.forEach((p) => {
        const [x, y] = wgs84ToGcj02(p[0], p[1])
        p[0] = x
        p[1] = y
      })
    )
  }
  return rings
}

/** 计算要素集合的总包围盒（聚合点展开定位用） */
export function featuresExtent(features) {
  const extent = features[0].getGeometry().getExtent().slice()
  features.slice(1).forEach((f) => {
    const e = f.getGeometry().getExtent()
    extent[0] = Math.min(extent[0], e[0])
    extent[1] = Math.min(extent[1], e[1])
    extent[2] = Math.max(extent[2], e[2])
    extent[3] = Math.max(extent[3], e[3])
  })
  return extent
}
