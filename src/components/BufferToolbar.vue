<template>
  <div class="panel buffer-toolbar">
    <div class="panel__title">缓冲区分析</div>
    <div class="buffer-toolbar__row">
      <label>半径(米)</label>
      <select :value="buffer.state.radius" @change="buffer.state.radius = Number($event.target.value)">
        <option v-for="r in [500, 1000, 2000, 3000, 5000]" :key="r" :value="r">{{ r }}</option>
      </select>
    </div>
    <div class="buffer-toolbar__row">
      <button :class="{ active: buffer.state.drawMode }" @click="buffer.toggleDrawMode()">
        {{ buffer.state.drawMode ? '退出绘制' : '点击地图绘制' }}
      </button>
      <button @click="buffer.clear()">清除缓冲</button>
    </div>
    <div class="buffer-toolbar__tip">已生成 {{ buffer.state.count }} 个缓冲区</div>
  </div>
</template>

<script setup>
defineProps({
  buffer: { type: Object, required: true }
})
</script>

<style scoped>
.buffer-toolbar {
  width: 230px;
  padding-bottom: 10px;
}
.buffer-toolbar__row {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 8px 14px;
}
.buffer-toolbar__row label {
  color: #666;
}
.buffer-toolbar__row select,
.buffer-toolbar__row button {
  flex: 1;
  padding: 5px 8px;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}
.buffer-toolbar__row button.active {
  background: #8e44ad;
  color: #fff;
  border-color: #8e44ad;
}
.buffer-toolbar__tip {
  padding: 0 14px;
  color: #999;
  font-size: 12px;
}
</style>
