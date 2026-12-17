/**
 * 应急救援缓冲区分析。
 * - 半径可配置（米），开启“绘制模式”后点击地图即生成缓冲区；
 * - 球面圆在 WGS84 上计算（Polyon.circular），再转 GCJ02，保证半径真实；
 * - 支持单个要素缓冲、清空全部缓冲。
 */
import { reactive } from 'vue'
import Feature from 'ol/Feature'
import Polygon from 'ol/geom/Polygon'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import { unByKey } from 'ol/Observable'
import { bufferRingsWgs, mapToWgs } from '@/utils/geo'
import { bufferStyle } from '@/layers/styles'

export function useBuffer(map, { manager }) {
  const source = new VectorSource({ wrapX: false })
  const layer = new VectorLayer({ source, style: bufferStyle, wrapX: false })
  manager.register({ id: 'buffer', name: '救援缓冲区', layer })

  const state = reactive({ radius: 1000, drawMode: false, count: 0 })
  let clickKey = null

  /** 在指定 WGS84 坐标处生成缓冲区（也可由业务点位直接调用） */
  function addBuffer(wgsCoord, radius = state.radius) {
    const rings = bufferRingsWgs(wgsCoord, radius)
    const geometry = new Polygon(rings).transform('EPSG:4326', 'EPSG:3857')
    const feature = new Feature({ geometry, radius, center: wgsCoord })
    feature.setId(`buffer-${Date.now()}-${Math.floor(Math.random() * 1e4)}`)
    source.addFeature(feature)
    state.count = source.getFeatures().length
    return feature
  }

  /** 对已有业务点要素（如医院）生成缓冲区 */
  function addBufferForFeature(feature, radius = state.radius) {
    const wgs = mapToWgs(feature.getGeometry().getCoordinates())
    return addBuffer(wgs, radius)
  }

  function enterDrawMode() {
    if (state.drawMode) return
    state.drawMode = true
    map.getViewport().style.cursor = 'crosshair'
    clickKey = map.on('click', (e) => {
      addBuffer(mapToWgs(e.coordinate))
    })
  }

  function exitDrawMode() {
    state.drawMode = false
    map.getViewport().style.cursor = ''
    if (clickKey) {
      unByKey(clickKey) // map.on 返回 EventsKey，必须用 unByKey 解绑
      clickKey = null
    }
  }

  function toggleDrawMode() {
    state.drawMode ? exitDrawMode() : enterDrawMode()
  }

  function clear() {
    source.clear()
    state.count = 0
  }

  return { state, layer, source, addBuffer, addBufferForFeature, toggleDrawMode, exitDrawMode, clear }
}
