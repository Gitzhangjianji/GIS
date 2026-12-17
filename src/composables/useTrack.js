/**
 * 轨迹监控与回放。
 * - 历史轨迹：LineString + 当前位置 Point 标记，requestAnimationFrame 按时间增量回放；
 * - 实时轨迹：定时器持续追加点位，标记自动跟随末端；
 * - getCoordinateAt(fraction) 是 OL 内置的沿线插值，无需自己算里程。
 */
import { reactive, onBeforeUnmount } from 'vue'
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import LineString from 'ol/geom/LineString'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import { getTrackRoute } from '@/api/mapData'
import { wgsToMap, mapToWgs } from '@/utils/geo'
import { trackLineStyle, trackMarkerStyle } from '@/layers/styles'
import { nextRealtimePoint } from '@/mock/points'

const BASE_SPEED = 0.06 // 1x 速度下每秒推进的线路比例

export function useTrack(map, { manager }) {
  const source = new VectorSource({ wrapX: false })
  // 按几何类型分发样式：线要素走轨迹线，点要素走当前位置标记
  const layer = new VectorLayer({
    source,
    style: (feature) => (feature.getGeometry() instanceof Point ? trackMarkerStyle() : trackLineStyle()),
    wrapX: false
  })
  manager.register({ id: 'track', name: '人员/设备轨迹', layer })

  const state = reactive({
    hasRoute: false,
    playing: false,
    progress: 0,
    speed: 1,
    realtime: false
  })

  let lineFeature = null
  let markerFeature = null
  let rafId = 0
  let lastTs = 0
  let realtimeTimer = null
  let pointIndex = 0

  function ensureFeatures(coords) {
    lineFeature = new Feature({ geometry: new LineString(coords) })
    markerFeature = new Feature({ geometry: new Point(coords[0]) })
    source.addFeatures([lineFeature, markerFeature])
    state.hasRoute = true
  }

  async function loadRoute() {
    clear()
    const wgsList = await getTrackRoute()
    ensureFeatures(wgsList.map(wgsToMap))
  }

  function syncMarker() {
    const line = lineFeature?.getGeometry()
    if (!line || !markerFeature) return
    markerFeature.getGeometry().setCoordinate(line.getCoordinateAt(state.progress))
  }

  function tick(ts) {
    if (!lastTs) lastTs = ts
    const dt = (ts - lastTs) / 1000
    lastTs = ts
    state.progress += dt * BASE_SPEED * state.speed
    if (state.progress >= 1) {
      state.progress = 1
      pause()
      return
    }
    syncMarker()
    rafId = requestAnimationFrame(tick)
  }

  function play() {
    if (!state.hasRoute || state.playing) return
    if (state.progress >= 1) state.progress = 0
    state.playing = true
    lastTs = 0
    rafId = requestAnimationFrame(tick)
  }

  function pause() {
    state.playing = false
    cancelAnimationFrame(rafId)
  }

  function stop() {
    pause()
    state.progress = 0
    syncMarker()
  }

  /** 进度条拖动定位 */
  function seek(progress) {
    state.progress = Math.min(1, Math.max(0, progress))
    syncMarker()
  }

  /** 实时轨迹：每秒追加一个点，标记跟随末端并平移视图 */
  function startRealtime() {
    if (state.realtime) return
    state.realtime = true
    // 从海沧方向起算，向东往厦门本岛移动
    if (!state.hasRoute) ensureFeatures([wgsToMap([117.97, 24.47])])
    realtimeTimer = setInterval(() => {
      const line = lineFeature.getGeometry()
      const coords = line.getCoordinates()
      const lastWgs = coords.length ? mapToWgs(coords[coords.length - 1]) : [117.97, 24.47]
      const next = nextRealtimePoint(lastWgs, pointIndex++)
      coords.push(wgsToMap(next))
      line.setCoordinates(coords)
      markerFeature.getGeometry().setCoordinate(coords[coords.length - 1])
      state.progress = 1
      map.getView().setCenter(coords[coords.length - 1])
    }, 1000)
  }

  function stopRealtime() {
    state.realtime = false
    clearInterval(realtimeTimer)
    realtimeTimer = null
  }

  function clear() {
    pause()
    stopRealtime()
    source.clear()
    lineFeature = null
    markerFeature = null
    state.hasRoute = false
    state.progress = 0
    pointIndex = 0
  }

  onBeforeUnmount(() => {
    pause()
    stopRealtime()
  })

  return { state, layer, source, loadRoute, play, pause, stop, seek, startRealtime, stopRealtime, clear }
}
