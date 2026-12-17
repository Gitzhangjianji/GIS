<template>
  <div class="panel layer-panel">
    <div class="panel__title">图层管理</div>
    <div v-for="item in manager.layers" :key="item.id" class="layer-row">
      <div class="layer-row__head">
        <label class="layer-row__name">
          <input type="checkbox" :checked="item.visible" @change="manager.toggle(item.id, $event.target.checked)" />
          {{ item.name }}
        </label>
        <span class="layer-row__order">
          <button title="上移" @click="manager.move(item.id, -1)">↑</button>
          <button title="下移" @click="manager.move(item.id, 1)">↓</button>
        </span>
      </div>

      <!-- 透明度：热力/缓冲区等面状图层常用 -->
      <div class="layer-row__opacity">
        <span>透明度</span>
        <input
          type="range"
          min="0.1"
          max="1"
          step="0.05"
          :value="item.opacity"
          @input="manager.setOpacity(item.id, Number($event.target.value))"
        />
      </div>

      <!-- 热力图专属参数 -->
      <div v-if="item.id === 'heat' && item.visible" class="layer-row__heat">
        <label>半径 <input type="range" min="8" max="40" :value="heatRadius" @input="onRadius" /></label>
        <label>模糊 <input type="range" min="8" max="50" :value="heatBlur" @input="onBlur" /></label>
      </div>
    </div>
  </div>
</template>

<script setup>
import { ref } from 'vue'

const props = defineProps({
  manager: { type: Object, required: true },
  heat: { type: Object, default: null }
})

const heatRadius = ref(18)
const heatBlur = ref(22)

function onRadius(e) {
  heatRadius.value = Number(e.target.value)
  props.heat?.setRadius(heatRadius.value)
}
function onBlur(e) {
  heatBlur.value = Number(e.target.value)
  props.heat?.setBlur(heatBlur.value)
}
</script>

<style scoped>
.panel {
  background: rgba(255, 255, 255, 0.96);
  border-radius: 10px;
  box-shadow: 0 4px 18px rgba(0, 0, 0, 0.15);
  font-size: 13px;
}
.panel__title {
  font-weight: 700;
  padding: 10px 14px;
  border-bottom: 1px solid #eee;
  color: #1f3a5f;
}
.layer-row {
  padding: 8px 14px;
  border-bottom: 1px solid #f3f3f3;
}
.layer-row__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
}
.layer-row__name {
  display: flex;
  align-items: center;
  gap: 6px;
  cursor: pointer;
  color: #333;
}
.layer-row__order button {
  border: 1px solid #ddd;
  background: #fff;
  border-radius: 4px;
  cursor: pointer;
  padding: 0 6px;
  margin-left: 2px;
}
.layer-row__opacity {
  display: flex;
  align-items: center;
  gap: 8px;
  color: #888;
  margin-top: 6px;
}
.layer-row__opacity input {
  flex: 1;
}
.layer-row__heat {
  display: flex;
  gap: 10px;
  margin-top: 6px;
  color: #666;
}
.layer-row__heat input {
  width: 70px;
}
</style>
