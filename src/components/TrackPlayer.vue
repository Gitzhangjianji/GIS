<template>
  <div class="panel track-player">
    <div class="panel__title">轨迹监控 / 回放</div>
    <div class="track-player__controls">
      <button @click="track.play()" :disabled="!track.state.hasRoute">▶ 播放</button>
      <button @click="track.pause()" :disabled="!track.state.playing">⏸ 暂停</button>
      <button @click="track.stop()">⏹ 复位</button>
      <button @click="realtimeToggle" :class="{ active: track.state.realtime }">
        {{ track.state.realtime ? '停止实时' : '实时追踪' }}
      </button>
      <select :value="track.state.speed" @change="track.state.speed = Number($event.target.value)">
        <option :value="0.5">0.5x</option>
        <option :value="1">1x</option>
        <option :value="2">2x</option>
        <option :value="4">4x</option>
      </select>
      <button class="danger" @click="track.clear()">清除</button>
    </div>
    <input
      class="track-player__progress"
      type="range"
      min="0"
      max="1"
      step="0.001"
      :value="track.state.progress"
      @input="track.seek(Number($event.target.value))"
    />
  </div>
</template>

<script setup>
const props = defineProps({
  track: { type: Object, required: true }
})

function realtimeToggle() {
  props.track.state.realtime ? props.track.stopRealtime() : props.track.startRealtime()
}
</script>

<style scoped>
.track-player {
  width: 560px;
  padding-bottom: 12px;
}
.track-player__controls {
  display: flex;
  gap: 8px;
  padding: 10px 14px 4px;
}
.track-player__controls button,
.track-player__controls select {
  padding: 5px 10px;
  border: 1px solid #d0d7de;
  border-radius: 6px;
  background: #fff;
  cursor: pointer;
  font-size: 13px;
}
.track-player__controls button:disabled {
  opacity: 0.45;
  cursor: not-allowed;
}
.track-player__controls button.active {
  background: #27ae60;
  color: #fff;
  border-color: #27ae60;
}
.track-player__controls button.danger {
  color: #c0392b;
}
.track-player__progress {
  width: calc(100% - 28px);
  margin: 6px 14px 0;
}
</style>
