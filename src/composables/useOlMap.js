/**
 * 地图初始化：OpenLayers Map + 底图瓦片。
 *
 * 两种底图模式（.env 的 VITE_TILE_SOURCE 控制）：
 * - offline（默认，医院内网）：本地 XYZ 瓦片目录，由 nginx/后端静态托管，
 *   目录约定见 README「离线瓦片」章节；缺失瓦片回退占位图，开发期不出现红块报错。
 * - amap（外网环境可选）：高德公共瓦片 webrd/webst。
 *
 * 离线瓦片坑点：
 * 1. 同源部署不要设置 crossOrigin——独立瓦片服务器若未配 CORS 响应头，
 *    设了 anonymous 会直接加载失败；同源 canvas 本就不会被污染。
 * 2. 离线瓦片的坐标系必须与 VITE_TILE_CRS 一致（GCJ02 高德系 / WGS84 OSM 自建系），
 *    坐标转换行为由 crsConfig 统一控制。
 */
import { shallowRef, onBeforeUnmount } from 'vue'
import Map from 'ol/Map'
import View from 'ol/View'
import TileLayer from 'ol/layer/Tile'
import XYZ from 'ol/source/XYZ'
import { wgsToMap } from '@/utils/geo'

const TILE_MODE = import.meta.env.VITE_TILE_SOURCE || 'offline'
const TILE_BASE = import.meta.env.VITE_OFFLINE_TILE_BASE || '/tiles'

/* ---------------- 离线瓦片 ---------------- */

/**
 * 瓦片加载失败（内网未铺到该层级/区域）时回退占位图，
 * 避免 OL 持续 404 报错和地图红块；占位图由 scripts/gen-placeholder-tile.mjs 生成。
 */
function offlineTileLoad(tile, src) {
  const img = tile.getImage()
  const markLoaded = () => tile.load()
  img.addEventListener('load', markLoaded, { once: true })
  img.addEventListener(
    'error',
    () => {
      img.removeEventListener('load', markLoaded)
      img.src = `${TILE_BASE}/placeholder.png`
      img.addEventListener('load', markLoaded, { once: true })
    },
    { once: true }
  )
  img.src = src
}

/**
 * @param {string} subDir 瓦片子目录：road / satellite / annotation
 * @param {'png'|'jpg'} ext 下载工具输出格式，矢量/注记一般 png，影像一般 jpg
 */
function offlineSource(subDir, ext) {
  return new XYZ({
    url: `${TILE_BASE}/${subDir}/{z}/{x}/{y}.${ext}`,
    tileLoadFunction: offlineTileLoad,
    attributions: '内网离线瓦片'
  })
}

/* ---------------- 高德在线瓦片（外网模式保留） ---------------- */

function amapSource(url) {
  return new XYZ({
    url,
    crossOrigin: 'anonymous', // 在线模式需要 canvas 合成（热力/出图）不被跨域污染
    attributions: '© 高德地图'
  })
}

function buildSources() {
  if (TILE_MODE === 'amap') {
    return {
      road: amapSource(
        'https://webrd0{1-4}.is.autonavi.com/appmaptile?lang=zh_cn&size=1&scale=1&style=8&x={x}&y={y}&z={z}'
      ),
      satellite: amapSource('https://webst0{1-4}.is.autonavi.com/appmaptile?style=6&x={x}&y={y}&z={z}'),
      annotation: amapSource('https://webst0{1-4}.is.autonavi.com/appmaptile?style=8&x={x}&y={y}&z={z}')
    }
  }
  return {
    road: offlineSource('road', 'png'),
    satellite: offlineSource('satellite', 'jpg'),
    annotation: offlineSource('annotation', 'png')
  }
}

export function useOlMap(targetRef) {
  const map = shallowRef(null)
  const baseType = shallowRef('road')
  const sources = buildSources()

  // 矢量底图
  const roadLayer = new TileLayer({ zIndex: 0, source: sources.road })
  // 影像底图
  const satelliteLayer = new TileLayer({ zIndex: 0, visible: false, source: sources.satellite })
  // 影像注记层（透明背景路网+文字，叠在影像上；离线未铺设时自动回退占位图）
  const annotationLayer = new TileLayer({ zIndex: 1, visible: false, source: sources.annotation })

  function initMap() {
    const instance = new Map({
      target: targetRef.value,
      layers: [roadLayer, satelliteLayer, annotationLayer],
      view: new View({
        center: wgsToMap([118.0894, 24.4798]), // 厦门，业务中心点统一走坐标收口
        zoom: 11, // 兼顾厦门六区（含同安、翔安）全域视野
        minZoom: 4,
        maxZoom: 18
      }),
      controls: [] // 精简控件，业务面板自行实现；需要缩放按钮可引入 defaults
    })
    map.value = instance
  }

  /** 切换底图：road=矢量 satellite=影像（含注记） */
  function switchBase(type) {
    baseType.value = type
    roadLayer.setVisible(type === 'road')
    satelliteLayer.setVisible(type === 'satellite')
    annotationLayer.setVisible(type === 'satellite')
  }

  onBeforeUnmount(() => {
    map.value?.setTarget(undefined)
    map.value?.dispose()
    map.value = null
  })

  return { map, baseType, initMap, switchBase }
}
