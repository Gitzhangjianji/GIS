<template>
  <!-- OL Overlay 只负责定位，内容与状态全部由 Vue 驱动 -->
  <div ref="elRef" v-show="visible" class="map-popup">
    <div class="map-popup__header">
      <span>{{ state.title || '详情' }}</span>
      <button class="map-popup__close" @click="close">×</button>
    </div>

    <div class="map-popup__body">
      <div v-if="state.loading" class="map-popup__loading">加载中…</div>
      <div v-else-if="state.error" class="map-popup__error">{{ state.error }}</div>
      <table v-else-if="state.data" class="map-popup__table">
        <tbody>
          <tr v-for="(value, key) in state.data" :key="key">
            <td class="k">{{ key }}</td>
            <td class="v">{{ value }}</td>
          </tr>
        </tbody>
      </table>
    </div>
  </div>
</template>

<script setup>
import { computed, ref } from 'vue'
import { useMapPopup } from '@/composables/useMapPopup'

const props = defineProps({
  map: { type: Object, default: null }
})

const elRef = ref(null)
const mapRef = computed(() => props.map)
const { state, open, close } = useMapPopup(mapRef, elRef)

const visible = computed(() => state.loading || state.data !== null || !!state.error)

// 关闭即清理：useMapPopup.close 内部会作废序列号、中断请求、清空数据
defineExpose({ open, close, state })
</script>

<style scoped>
.map-popup {
  min-width: 220px;
  max-width: 300px;
  background: #fff;
  border-radius: 8px;
  box-shadow: 0 6px 24px rgba(0, 0, 0, 0.18);
  font-size: 13px;
  overflow: hidden;
}
.map-popup__header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 8px 12px;
  background: #1f6feb;
  color: #fff;
  font-weight: 600;
}
.map-popup__close {
  border: 0;
  background: transparent;
  color: #fff;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}
.map-popup__body {
  padding: 10px 12px;
  max-height: 260px;
  overflow: auto;
}
.map-popup__loading,
.map-popup__error {
  color: #666;
  padding: 8px 0;
}
.map-popup__error {
  color: #c0392b;
}
.map-popup__table {
  width: 100%;
  border-collapse: collapse;
}
.map-popup__table td {
  padding: 4px 0;
  vertical-align: top;
  border-bottom: 1px solid #f0f0f0;
}
.map-popup__table td.k {
  color: #888;
  width: 84px;
  white-space: nowrap;
}
.map-popup__table td.v {
  color: #222;
}
</style>
