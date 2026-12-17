/**
 * 图层管理器：统一注册业务图层，提供显隐、透明度、层级顺序控制。
 * 业务图层 zIndex 从 10 起按注册顺序分配，底图固定 0~1，互不干扰。
 */
import { reactive, markRaw } from 'vue'

const BASE_Z = 10

export function useLayerManager(map) {
  /** @type {{id:string,name:string,layer:import('ol/layer/Base').default,visible:boolean,opacity:number,zIndex:number}[]} */
  const layers = reactive([])

  function register({ id, name, layer, visible = true, opacity = 1 }) {
    if (layers.some((l) => l.id === id)) return
    // OL 图层是复杂类实例，禁止 Vue 深度代理，避免性能损耗与内部状态干扰
    layer = markRaw(layer)
    layer.setVisible(visible)
    layer.setOpacity(opacity)
    map.addLayer(layer)
    layers.push({ id, name, layer, visible, opacity, zIndex: BASE_Z + layers.length })
    refreshZIndex()
  }

  function refreshZIndex() {
    layers.forEach((l, i) => l.layer.setZIndex(BASE_Z + i))
  }

  function toggle(id, visible) {
    const item = layers.find((l) => l.id === id)
    if (!item) return
    item.visible = visible
    item.layer.setVisible(visible) // OL 对不可见图层跳过渲染，天然节省性能
  }

  function setOpacity(id, opacity) {
    const item = layers.find((l) => l.id === id)
    if (!item) return
    item.opacity = opacity
    item.layer.setOpacity(opacity)
  }

  /** 上移/下移一层，通过重排 zIndex 实现 */
  function move(id, dir) {
    const idx = layers.findIndex((l) => l.id === id)
    const target = idx + dir
    if (idx < 0 || target < 0 || target >= layers.length) return
    const [item] = layers.splice(idx, 1)
    layers.splice(target, 0, item)
    refreshZIndex()
  }

  function remove(id) {
    const idx = layers.findIndex((l) => l.id === id)
    if (idx < 0) return
    map.removeLayer(layers[idx].layer)
    layers.splice(idx, 1)
    refreshZIndex()
  }

  function get(id) {
    return layers.find((l) => l.id === id)
  }

  return { layers, register, toggle, setOpacity, move, remove, get }
}
