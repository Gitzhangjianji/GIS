/**
 * 地图弹窗逻辑（与 MapPopup.vue 视图组件配合）。
 *
 * 竞态处理核心（重点）：
 * - 维护单调递增的请求序列号 seq，每次 open() 自增并捕获本次 mySeq；
 * - 异步详情返回后比对 mySeq !== seq 直接丢弃，旧响应永远无法覆盖新弹窗；
 * - 同时用 AbortController 主动中断在途请求，省带宽且避免无意义回调；
 * - close() 也会推进 seq，保证关闭后迟到的响应不会复活弹窗。
 */
import { reactive, shallowRef } from 'vue'
import Overlay from 'ol/Overlay'

export function useMapPopup(mapRef, elementRef) {
  const overlay = shallowRef(null)
  const state = reactive({
    loading: false,
    title: '',
    data: null, // null=无内容；对象=详情数据
    error: ''
  })
  let seq = 0
  let controller = null

  function ensureOverlay() {
    if (overlay.value || !mapRef.value || !elementRef.value) return
    overlay.value = new Overlay({
      element: elementRef.value,
      autoPan: { animation: { duration: 200 } },
      positioning: 'bottom-center',
      offset: [0, -18],
      stopEvent: true
    })
    mapRef.value.addOverlay(overlay.value)
  }

  /**
   * 打开弹窗并拉取详情。
   * @param {{id:string|number, coordinate:number[], title:string, fetcher:Function}} opts
   *        fetcher(id, {signal}) => Promise<object>
   */
  async function open({ id, coordinate, title, fetcher }) {
    ensureOverlay()
    const mySeq = ++seq
    controller?.abort()
    controller = new AbortController()

    overlay.value.setPosition(coordinate)
    state.title = title
    state.loading = true
    state.data = null
    state.error = ''

    try {
      const data = await fetcher(id, { signal: controller.signal })
      if (mySeq !== seq) return // 已被更新的点击或 close 作废，严禁写入
      state.data = data
      state.loading = false
    } catch (err) {
      if (mySeq !== seq || err.message === 'aborted') return // 旧请求/主动取消，静默
      state.loading = false
      state.error = '详情加载失败，请重试'
    }
  }

  function close() {
    seq++ // 使所有在途回调失效
    controller?.abort()
    controller = null
    overlay.value?.setPosition(undefined)
    state.loading = false
    state.data = null
    state.error = ''
    state.title = ''
  }

  return { state, open, close }
}
