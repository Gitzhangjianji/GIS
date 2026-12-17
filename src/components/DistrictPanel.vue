<template>
  <div v-if="stats" class="panel district-panel">
    <div class="panel__title">
      {{ stats.name }} · 统计
      <button class="district-panel__close" @click="$emit('close')">×</button>
    </div>
    <table>
      <tbody>
        <tr><td>区划编码</td><td>{{ stats.adcode }}</td></tr>
        <tr><td>累计病例</td><td class="num warn">{{ stats.cases }}</td></tr>
        <tr><td>医疗机构</td><td class="num">{{ stats.hospitals }} 家</td></tr>
        <tr><td>开放床位</td><td class="num">{{ stats.beds }} 张</td></tr>
      </tbody>
    </table>
  </div>
</template>

<script setup>
defineProps({
  stats: { type: Object, default: null }
})
defineEmits(['close'])
</script>

<style scoped>
.district-panel {
  width: 220px;
  padding-bottom: 8px;
}
.district-panel__close {
  float: right;
  border: 0;
  background: transparent;
  font-size: 16px;
  cursor: pointer;
  color: #fff;
}
table {
  width: 100%;
  border-collapse: collapse;
  font-size: 13px;
}
td {
  padding: 6px 14px;
  border-bottom: 1px solid #f3f3f3;
}
td.num {
  text-align: right;
  font-weight: 600;
}
td.warn {
  color: #c0392b;
}
</style>
