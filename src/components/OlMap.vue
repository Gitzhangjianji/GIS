<template>
  <div class="ol-map-wrap">
    <div ref="mapEl" class="ol-map-el"></div>
    <!-- 弹窗作为独立子组件挂载，Overlay 元素由 useMapPopup 接管 -->
    <MapPopup ref="popupRef" :map="map" />
  </div>
</template>

<script setup>
import { ref, onMounted, nextTick } from 'vue'
import { useOlMap } from '@/composables/useOlMap'
import MapPopup from './MapPopup.vue'

const emit = defineEmits(['ready'])
const mapEl = ref(null)
const popupRef = ref(null)
const { map, baseType, initMap, switchBase } = useOlMap(mapEl)

onMounted(async () => {
  initMap()
  await nextTick() // 确保 MapPopup 根元素已渲染，Overlay 可拿到 DOM
  emit('ready', map.value)
})

defineExpose({ map, popupRef, switchBase, baseType })
</script>

<style scoped>
.ol-map-wrap,
.ol-map-el {
  position: absolute;
  inset: 0;
  width: 100%;
  height: 100%;
}
</style>
