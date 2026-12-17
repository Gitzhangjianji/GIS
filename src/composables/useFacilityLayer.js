/**
 * 医疗机构资源分布：医院 / 疾控中心 / 急救应急 三类，样式函数按 raw.type 出不同图标。
 */
import Feature from 'ol/Feature'
import Point from 'ol/geom/Point'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import { getFacilities, getFacilityDetail } from '@/api/mapData'
import { wgsToMap } from '@/utils/geo'
import { facilityStyle } from '@/layers/styles'

export function useFacilityLayer(map, { manager, popup, isBlocked = () => false }) {
  const source = new VectorSource({ wrapX: false })
  const layer = new VectorLayer({
    source,
    style: facilityStyle,
    declutter: true,
    wrapX: false
  })
  manager.register({ id: 'facility', name: '医疗机构资源', layer })

  function loadData() {
    return getFacilities().then((list) => {
      source.addFeatures(
        list.map((d) => {
          const feature = new Feature({ geometry: new Point(wgsToMap(d.coord)), raw: d })
          feature.setId(`facility-${d.id}`)
          return feature
        })
      )
    })
  }

  function onSingleClick(e) {
    if (isBlocked()) return
    map.forEachFeatureAtPixel(
      e.pixel,
      (f, l) => {
        if (l !== layer) return
        const raw = f.get('raw')
        popup.open({
          id: raw.id,
          coordinate: e.coordinate,
          title: raw.name,
          fetcher: getFacilityDetail
        })
        return true
      },
      { layerFilter: (l) => l === layer }
    )
  }

  function onPointerMove(e) {
    if (isBlocked()) return
    const hit = map.hasFeatureAtPixel(e.pixel, { layerFilter: (l) => l === layer })
    if (hit) map.getViewport().style.cursor = 'pointer'
  }

  map.on('singleclick', onSingleClick)
  map.on('pointermove', onPointerMove)

  return { layer, source, loadData }
}
