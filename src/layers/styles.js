/**
 * OpenLayers 样式集中管理。
 * 注意：Style 对象创建成本不低，样式函数会在每帧调用，
 * 这里全部按 key 缓存，禁止在 style function 内 new Style。
 */
import { Style, Fill, Stroke, Circle as CircleStyle, Text, Icon } from 'ol/style'

const cache = new Map()
const cached = (key, factory) => {
  if (!cache.has(key)) cache.set(key, factory())
  return cache.get(key)
}

/* ---------------- 传染病点位 / 聚合 ---------------- */

/** 单点：红色病例圆点 */
export function diseasePointStyle() {
  return cached('disease-point', () =>
    new Style({
      image: new CircleStyle({
        radius: 6,
        fill: new Fill({ color: 'rgba(231,76,60,0.9)' }),
        stroke: new Stroke({ color: '#fff', width: 1.5 })
      })
    })
  )
}

/** 聚合簇：按数量分档配色 + 数字标注 */
export function clusterStyle(feature) {
  const children = feature.get('features')
  if (!children || children.length === 1) {
    return diseasePointStyle()
  }
  const size = children.length
  const color = size > 50 ? '#c0392b' : size > 20 ? '#e67e22' : '#2980b9'
  const radius = 11 + Math.min(size / 6, 9)
  return cached(`cluster-${size}-${color}`, () =>
    new Style({
      image: new CircleStyle({
        radius,
        fill: new Fill({ color: color + 'cc' }),
        stroke: new Stroke({ color: '#fff', width: 2 })
      }),
      text: new Text({
        text: String(size),
        fill: new Fill({ color: '#fff' }),
        font: 'bold 12px sans-serif',
        offsetY: 1
      })
    })
  )
}

/* ---------------- 医疗机构分类图标（内联 SVG，无需静态资源） ---------------- */

function markerSvg(color, label) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="30" height="38" viewBox="0 0 30 38">
    <path d="M15 0C6.7 0 0 6.7 0 15c0 10.5 15 23 15 23s15-12.5 15-23C30 6.7 23.3 0 15 0z" fill="${color}"/>
    <circle cx="15" cy="14" r="10" fill="rgba(255,255,255,0.25)"/>
    <text x="15" y="19" text-anchor="middle" font-size="12" font-family="sans-serif" font-weight="bold" fill="#fff">${label}</text>
  </svg>`
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg)
}

const FACILITY_ICON = {
  hospital: { color: '#e74c3c', label: '医' }, // 医院
  cdc: { color: '#16a085', label: '疫' }, // 疾控中心
  emergency: { color: '#f39c12', label: '急' } // 急救/应急资源
}

export function facilityStyle(feature) {
  const type = feature.get('raw')?.type || 'hospital'
  const conf = FACILITY_ICON[type] || FACILITY_ICON.hospital
  return cached(`facility-${type}`, () =>
    new Style({
      image: new Icon({
        src: markerSvg(conf.color, conf.label),
        anchor: [0.5, 1],
        scale: 0.9
      })
    })
  )
}

export const FACILITY_LEGEND = Object.entries(FACILITY_ICON).map(([type, v]) => ({
  type,
  color: v.color,
  label: type === 'hospital' ? '医院' : type === 'cdc' ? '疾控中心' : '急救/应急'
}))

/* ---------------- 行政区 choropleth ---------------- */

/**
 * @param {(feature)=>number} getValue 取统计值
 * @param {number[]} breaks 分级断点
 * @param {string[]} colors 色带
 * @param {import('vue').Ref<string|null>} selectedIdRef 当前选中行政区 id
 */
export function districtStyleFactory(getValue, breaks, colors, selectedIdRef) {
  return (feature) => {
    const selected = feature.getId() === selectedIdRef.value
    const fill = selected
      ? 'rgba(241,196,15,0.55)'
      : colors[Math.max(0, Math.min(colors.length - 1, (() => {
          // 内联分级，避免与 color.js 形成循环依赖风格不统一
          for (let i = 0; i < breaks.length - 1; i++) {
            if (getValue(feature) <= breaks[i + 1]) return i
          }
          return breaks.length - 2
        })()))]
    return cached(`district-${fill}-${selected}`, () =>
      new Style({
        fill: new Fill({ color: selected ? fill : fill + 'bb' }),
        stroke: new Stroke({
          color: selected ? '#d35400' : '#ffffff',
          width: selected ? 3 : 1.2
        })
      })
    )
  }
}

/* ---------------- 缓冲区 ---------------- */

export function bufferStyle() {
  return cached('buffer', () =>
    new Style({
      fill: new Fill({ color: 'rgba(142,68,173,0.25)' }),
      stroke: new Stroke({ color: '#8e44ad', width: 2, lineDash: [6, 4] })
    })
  )
}

/* ---------------- 轨迹 ---------------- */

export function trackLineStyle() {
  return cached('track-line', () =>
    new Style({
      stroke: new Stroke({ color: 'rgba(39,174,96,0.9)', width: 4, lineCap: 'round' })
    })
  )
}

/** 当前位置标记：绿色圆点 */
export function trackMarkerStyle() {
  return cached('track-marker', () =>
    new Style({
      image: new CircleStyle({
        radius: 9,
        fill: new Fill({ color: '#27ae60' }),
        stroke: new Stroke({ color: '#fff', width: 2.5 })
      })
    })
  )
}
