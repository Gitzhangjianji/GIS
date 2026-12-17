/**
 * 传染病点位分布：VectorSource + Cluster 聚合。
 * - 原始点源 rawSource 同时供热力图复用（热力图不能吃聚合源）。
 * - 聚合簇点击 -> fit 到子要素范围；单点点击 -> 弹窗拉详情（竞态在 popup 内处理）。
 */
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import Cluster from 'ol/source/Cluster'
import { getDiseasePoints, getDiseaseDetail } from '@/api/mapData'
import { wgsToMap } from '@/utils/geo'
import { featuresExtent } from '@/utils/geo'
import { clusterStyle, diseasePointStyle } from '@/layers/styles'

export function useDiseaseLayer(map, { manager, popup, isBlocked = () => false }) {
  // 原始点源（未聚合），热力图层直接复用
  const rawSource = new VectorSource({ wrapX: false })

  const clusterSource = new Cluster({
    distance: 45, // 聚合距离(px)，点位越密可调越大
    minDistance: 18,
    source: rawSource
  })

  const layer = new VectorLayer({
    source: clusterSource,
    style: clusterStyle,
    declutter: true, // 重叠标注自动避让
    wrapX: false
  })

  manager.register({ id: 'disease', name: '传染病点位', layer })

  function loadData() {
    return getDiseasePoints().then((list) => {
      const features = list.map((d) => {
        const feature = new Feature({ geometry: new Point(wgsToMap(d.coord)), raw: d })
        feature.setId(`disease-${d.id}`)
        return feature
      })
      rawSource.addFeatures(features)
    })
  }

  function openDetail(feature, coordinate) {
    const raw = feature.get('raw')
    popup.open({
      id: raw.id,
      coordinate,
      title: `${raw.diseaseType} · ${raw.id}`,
      fetcher: getDiseaseDetail
    })
  }

  function onSingleClick(e) {
    if (isBlocked()) return // 缓冲区绘制等独占交互期间不响应
    map.forEachFeatureAtPixel(
      e.pixel,
      (f, l) => {
        if (l !== layer) return
        const children = f.get('features')
        if (!children) return true
        if (children.length === 1) {
          openDetail(children[0], e.coordinate)
        } else {
          // 聚合簇：放大到子要素范围，逐级解开聚合
          map.getView().fit(featuresExtent(children), {
            duration: 350,
            padding: [80, 80, 80, 80],
            maxZoom: 17
          })
        }
        return true
      },
      { layerFilter: (l) => l === layer }
    )
  }

  function onPointerMove(e) {
    if (isBlocked()) return // 缓冲区绘制模式下保留 crosshair，不抢光标样式
    const hit = map.hasFeatureAtPixel(e.pixel, { layerFilter: (l) => l === layer })
    map.getViewport().style.cursor = hit ? 'pointer' : ''
  }

  map.on('singleclick', onSingleClick)
  map.on('pointermove', onPointerMove)

  function setClusterDistance(distance) {
    clusterSource.setDistance(distance)
  }

  function clear() {
    rawSource.clear()
  }

  return { layer, rawSource, loadData, clear, setClusterDistance, diseasePointStyle }
}
