/**
 * 行政区统计与 choropleth 分级着色。
 * 流程：拉取 WGS84 GeoJSON -> 深转换为 GCJ02 -> readFeatures 投影到 3857
 *      -> 按病例数等间距分级着色 -> 点击高亮并回调统计面板。
 */
import { ref } from 'vue'
import Feature from 'ol/Feature'
import VectorLayer from 'ol/layer/Vector'
import VectorSource from 'ol/source/Vector'
import GeoJSON from 'ol/format/GeoJSON'
import { getDistrictGeo, getDistrictStats } from '@/api/mapData'
import { transformGeoJSON } from '@/utils/coordTransform'
import { TILE_CRS } from '@/utils/geo'
import { makeBreaks, CHOROPLETH_COLORS } from '@/utils/color'
import { districtStyleFactory } from '@/layers/styles'

export function useDistrict(map, { manager, guardLayers = [], isBlocked = () => false }) {
  const source = new VectorSource({ wrapX: false })
  const selectedId = ref(null)
  const selectedStats = ref(null)

  const layer = new VectorLayer({
    source,
    // 样式工厂闭包引用 selectedId，选中变化后调 layer.changed() 即可重绘
    style: districtStyleFactory(
      (f) => f.get('raw')?.cases ?? 0,
      [0, 1],
      CHOROPLETH_COLORS,
      selectedId
    ),
    wrapX: false
  })
  manager.register({ id: 'district', name: '行政区统计', layer })

  let breaks = [0, 1]

  async function loadData() {
    // 边界与业务统计解耦并行加载：高德只给边界，病例/资源数走业务接口
    const [geo, statsList] = await Promise.all([getDistrictGeo(), getDistrictStats()])
    const statsMap = new Map(statsList.map((s) => [String(s.adcode), s]))

    // 坐标处理分水岭：仅当数据源 CRS 与底图 CRS 不一致时才转换。
    // - 高德 REST 源是 GCJ02；Mock/自有后端约定 WGS84（未标记时按 WGS84 处理）；
    // - 深拷贝后再转，避免污染 import 的缓存对象；
    // - 典型内网组合：高德系离线瓦片(GCJ02)+WGS84 业务边界 -> wgs84-to-gcj02；
    //   OSM 自建瓦片(WGS84)+高德源边界 -> gcj02-to-wgs84。
    const sourceCrs = geo.sourceCrs || 'WGS84'
    const normalized =
      sourceCrs === TILE_CRS
        ? geo
        : transformGeoJSON(
            structuredClone(geo),
            sourceCrs === 'WGS84' ? 'wgs84-to-gcj02' : 'gcj02-to-wgs84'
          )

    const features = new GeoJSON().readFeatures(normalized, {
      dataProjection: 'EPSG:4326',
      featureProjection: 'EPSG:3857'
    })
    features.forEach((f) => {
      const props = f.getProperties()
      // 边界属性 + 业务统计按 adcode 合并，缺失统计时给零值兜底
      const stats = statsMap.get(String(props.adcode)) || { cases: 0, hospitals: 0, beds: 0 }
      f.set('raw', { ...props, ...stats })
      f.setId(`district-${props.adcode}`)
    })
    source.addFeatures(features)

    // 依据病例数生成分级断点，并重建样式函数
    const values = features.map((f) => f.get('raw').cases)
    breaks = makeBreaks(values, Math.min(5, values.length))
    layer.setStyle(districtStyleFactory((f) => f.get('raw')?.cases ?? 0, breaks, CHOROPLETH_COLORS, selectedId))
    return { features, breaks, colors: CHOROPLETH_COLORS }
  }

  function select(feature) {
    selectedId.value = feature.getId()
    selectedStats.value = feature.get('raw')
    layer.changed() // 触发样式函数重新求值，实现高亮反馈
  }

  function clearSelection() {
    selectedId.value = null
    selectedStats.value = null
    layer.changed()
  }

  function onSingleClick(e) {
    if (isBlocked()) return
    // 上方业务点图层已命中时不抢事件（点弹窗优先于面选中）
    const hitUpper = map.hasFeatureAtPixel(e.pixel, {
      layerFilter: (l) => guardLayers.includes(l)
    })
    if (hitUpper) return
    map.forEachFeatureAtPixel(
      e.pixel,
      (f, l) => {
        if (l !== layer) return
        select(f)
        return true
      },
      { layerFilter: (l) => l === layer }
    )
  }

  map.on('singleclick', onSingleClick)

  return { layer, source, selectedStats, breaks, loadData, select, clearSelection }
}
