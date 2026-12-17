/**
 * 行政区 choropleth 分级着色工具：等间距分级 + 色带插值。
 */

/** 疾控专题常用蓝色分级色带（低值浅、高值深） */
export const CHOROPLETH_COLORS = ['#eff3ff', '#c6dbef', '#9ecae1', '#6baed6', '#3182bd', '#08519c']

function hexToRgb(hex) {
  const n = parseInt(hex.slice(1), 16)
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
}

/** 在两个 hex 颜色间线性插值，t ∈ [0,1] */
export function lerpColor(hexA, hexB, t) {
  const [r1, g1, b1] = hexToRgb(hexA)
  const [r2, g2, b2] = hexToRgb(hexB)
  const r = Math.round(r1 + (r2 - r1) * t)
  const g = Math.round(g1 + (g2 - g1) * t)
  const b = Math.round(b1 + (b2 - b1) * t)
  return `rgb(${r},${g},${b})`
}

/**
 * 等间距生成分级断点。
 * @returns {number[]} 长度 classes+1 的断点数组
 */
export function makeBreaks(values, classes = 5) {
  const min = Math.min(...values)
  const max = Math.max(...values)
  if (min === max) return [min, max + 1]
  const step = (max - min) / classes
  return Array.from({ length: classes + 1 }, (_, i) => min + step * i)
}

/** 返回 value 所属分级下标 [0, colors.length-1] */
export function classifyIndex(value, breaks) {
  for (let i = 0; i < breaks.length - 1; i++) {
    if (value <= breaks[i + 1]) return i
  }
  return breaks.length - 2
}

/** 直接取分级颜色 */
export function classifyColor(value, breaks, colors = CHOROPLETH_COLORS) {
  return colors[classifyIndex(value, breaks)]
}
