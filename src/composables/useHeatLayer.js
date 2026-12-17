/**
 * 传染病热力图：ol/layer/Heatmap，复用传染病原始点源。
 *
 * 坑点：
 * 1. Heatmap 的 source 必须是“原始点 VectorSource”，
 *    若传入 Cluster 源，权重和位置都会错乱（聚合后只剩簇心一个点）。
 * 2. weight 取值 [0,1]，这里读业务字段 raw.weight；radius/blur 单位为 px。
 * 3. 图层不可见时 OL 自动跳过渲染，开关零成本。
 */
import HeatmapLayer from 'ol/layer/Heatmap'

export function useHeatLayer(map, { manager, rawSource }) {
  const layer = new HeatmapLayer({
    source: rawSource,
    weight: (feature) => feature.get('raw')?.weight ?? 0.5,
    radius: 18,
    blur: 22,
    opacity: 0.75,
    visible: false, // 默认关闭，由图层管理器开关
    gradient: ['#00f', '#0ff', '#0f0', '#ff0', '#f00'],
    wrapX: false
  })

  manager.register({ id: 'heat', name: '传染病热力图', layer, visible: false })

  function setRadius(radius) {
    layer.setRadius(radius)
  }
  function setBlur(blur) {
    layer.setBlur(blur)
  }

  return { layer, setRadius, setBlur }
}
