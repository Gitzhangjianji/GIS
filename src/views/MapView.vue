<template>
  <div class="map-view">
    <OlMap ref="olMapRef" @ready="onReady" />

    <!-- 顶栏：标题 + 底图切换 -->
    <header class="map-header">
      <span class="map-header__title">厦门市疾控中心业务地图</span>
      <div class="map-header__switch">
        <button :class="{ active: olMapRef?.baseType === 'road' }" @click="olMapRef?.switchBase('road')">
          矢量底图
        </button>
        <button :class="{ active: olMapRef?.baseType === 'satellite' }" @click="olMapRef?.switchBase('satellite')">
          影像底图
        </button>
      </div>
    </header>

    <template v-if="ready">
      <!-- 左侧：图层管理 + 缓冲区工具 -->
      <div class="panel-left">
        <LayerPanel :manager="manager" :heat="heat" />
        <BufferToolbar :buffer="buffer" />
      </div>

      <!-- 右侧：行政区统计面板 -->
      <DistrictPanel
        class="panel-right"
        :stats="district.selectedStats.value"
        @close="district.clearSelection()"
      />

      <!-- 底部：轨迹回放 -->
      <TrackPlayer class="panel-bottom" :track="track" />
    </template>
  </div>
</template>

<script setup>
import { ref, shallowRef } from 'vue'
import OlMap from '@/components/OlMap.vue'
import LayerPanel from '@/components/LayerPanel.vue'
import BufferToolbar from '@/components/BufferToolbar.vue'
import DistrictPanel from '@/components/DistrictPanel.vue'
import TrackPlayer from '@/components/TrackPlayer.vue'
import { useLayerManager } from '@/composables/useLayerManager'
import { useDistrict } from '@/composables/useDistrict'
import { useBuffer } from '@/composables/useBuffer'
import { useDiseaseLayer } from '@/composables/useDiseaseLayer'
import { useHeatLayer } from '@/composables/useHeatLayer'
import { useFacilityLayer } from '@/composables/useFacilityLayer'
import { useTrack } from '@/composables/useTrack'

const olMapRef = ref(null)
const ready = ref(false)

// 业务模块实例（地图 ready 后创建，故用 shallowRef 承载）
const manager = shallowRef(null)
const district = shallowRef(null)
const buffer = shallowRef(null)
const disease = shallowRef(null)
const heat = shallowRef(null)
const facility = shallowRef(null)
const track = shallowRef(null)

async function onReady(map) {
  // 弹窗组件实例（OlMap 通过 defineExpose 暴露，内部已含竞态控制）
  const popup = olMapRef.value.popupRef

  manager.value = useLayerManager(map)

  // 独占交互状态：缓冲区绘制模式下，暂停其他图层点击响应，避免事件打架
  const guardLayers = []
  const isBlocked = () => buffer.value?.state.drawMode

  // 注册顺序即默认图层顺序（面在下、点在上），可在图层面板调整
  district.value = useDistrict(map, { manager: manager.value, guardLayers, isBlocked })
  buffer.value = useBuffer(map, { manager: manager.value })
  disease.value = useDiseaseLayer(map, { manager: manager.value, popup, isBlocked })
  heat.value = useHeatLayer(map, { manager: manager.value, rawSource: disease.value.rawSource })
  facility.value = useFacilityLayer(map, { manager: manager.value, popup, isBlocked })
  track.value = useTrack(map, { manager: manager.value })

  // 点/机构图层优先级高于行政区面，面选中前先让渡事件
  guardLayers.push(disease.value.layer, facility.value.layer)

  ready.value = true

  // 各业务数据独立容错：单个数据源（如高德 Key 未配）失败不影响其他图层
  const results = await Promise.allSettled([
    district.value.loadData(),
    disease.value.loadData(),
    facility.value.loadData(),
    track.value.loadRoute()
  ])
  const labels = ['行政区', '传染病点', '医疗机构', '轨迹']
  results.forEach((r, i) => {
    if (r.status === 'rejected') console.error(`[GIS] ${labels[i]}数据加载失败：`, r.reason)
  })
}
</script>

<style scoped>
.map-view {
  position: absolute;
  inset: 0;
  overflow: hidden;
}
.map-header {
  position: absolute;
  top: 14px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
  display: flex;
  align-items: center;
  gap: 18px;
  padding: 8px 18px;
  background: rgba(255, 255, 255, 0.96);
  border-radius: 10px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.15);
}
.map-header__title {
  font-weight: 700;
  color: #1f3a5f;
  font-size: 15px;
}
.map-header__switch button {
  border: 1px solid #d0d7de;
  background: #fff;
  padding: 4px 12px;
  cursor: pointer;
  font-size: 13px;
}
.map-header__switch button:first-child {
  border-radius: 6px 0 0 6px;
}
.map-header__switch button:last-child {
  border-radius: 0 6px 6px 0;
}
.map-header__switch button.active {
  background: #1f6feb;
  color: #fff;
  border-color: #1f6feb;
}
.panel-left {
  position: absolute;
  top: 80px;
  left: 14px;
  z-index: 10;
  display: flex;
  flex-direction: column;
  gap: 12px;
  max-height: calc(100% - 180px);
  overflow: auto;
}
.panel-right {
  position: absolute;
  top: 80px;
  right: 14px;
  z-index: 10;
}
.panel-bottom {
  position: absolute;
  bottom: 18px;
  left: 50%;
  transform: translateX(-50%);
  z-index: 10;
}
</style>
