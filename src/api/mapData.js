/**
 * 地图业务数据接口层。
 * VITE_USE_MOCK=true 时走本地 Mock（模拟 200~600ms 随机延迟）；
 * 接后端时把 .env 中 VITE_USE_MOCK 置为 false，函数签名与返回结构保持不变。
 */
import http from './request'
import { fetchAmapDistricts } from './amapDistrict'
import districtGeo from '@/mock/districts.geo.json'
import {
  mockDiseasePoints,
  mockDiseaseDetail,
  mockFacilities,
  mockFacilityDetail,
  mockTrackRoute
} from '@/mock/points'

const USE_MOCK = import.meta.env.VITE_USE_MOCK !== 'false'

const delay = (data, signal) =>
  new Promise((resolve, reject) => {
    const ms = 200 + Math.random() * 400
    setTimeout(() => {
      if (signal?.aborted) reject(new Error('aborted'))
      else resolve(data)
    }, ms)
  })

/* ---------------- 传染病 ---------------- */

export function getDiseasePoints() {
  if (USE_MOCK) return delay(mockDiseasePoints())
  return http.get('/disease/points')
}

export function getDiseaseDetail(id, { signal } = {}) {
  if (USE_MOCK) return delay(mockDiseaseDetail(id), signal)
  return http.get(`/disease/detail/${id}`, { signal })
}

/* ---------------- 医疗机构 ---------------- */

export function getFacilities() {
  if (USE_MOCK) return delay(mockFacilities())
  return http.get('/facility/list')
}

export function getFacilityDetail(id, { signal } = {}) {
  if (USE_MOCK) return delay(mockFacilityDetail(id), signal)
  return http.get(`/facility/detail/${id}`, { signal })
}

/* ---------------- 行政区 ---------------- */

const DISTRICT_SOURCE = import.meta.env.VITE_DISTRICT_SOURCE || 'mock'

/**
 * 行政区边界，三种来源：
 * - mock：本地简化 GeoJSON（WGS84）
 * - amap：高德行政区域查询实时边界（GCJ02，适配层已标记 sourceCrs）
 * - 自有后端：约定返回 WGS84 GeoJSON
 */
export function getDistrictGeo() {
  if (DISTRICT_SOURCE === 'amap') return fetchAmapDistricts('350200') // 厦门市 adcode
  if (DISTRICT_SOURCE === 'mock' || USE_MOCK) {
    return delay({ ...districtGeo, sourceCrs: 'WGS84' })
  }
  return http.get('/district/geojson')
}

/**
 * 行政区业务统计（病例/机构/床位），与边界数据解耦：
 * 高德只提供边界，统计数字始终来自本接口（Mock 模式取本地示例值）。
 * 后端契约：GET /district/stats -> [{adcode, name, cases, hospitals, beds}]
 */
export function getDistrictStats() {
  if (USE_MOCK) {
    return delay(
      districtGeo.features.map((f) => {
        const { adcode, name, cases, hospitals, beds } = f.properties
        return { adcode, name, cases, hospitals, beds }
      })
    )
  }
  return http.get('/district/stats')
}

/* ---------------- 轨迹 ---------------- */

export function getTrackRoute() {
  if (USE_MOCK) return delay(mockTrackRoute())
  return http.get('/track/route')
}
