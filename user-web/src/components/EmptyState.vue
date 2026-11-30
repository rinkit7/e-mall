<script setup>
defineProps({
  text: { type: String, default: '暂无数据' },
  hint: { type: String, default: '' }
})
</script>

<template>
  <div class="empty">
    <div class="empty__text">{{ text }}</div>
    <div v-if="hint" class="empty__hint">{{ hint }}</div>
    <slot />
  </div>
</template>

<style scoped>
.empty {
  padding: 40px 16px;
  text-align: center;
}

.empty__text {
  color: #969799;
  font-size: 14px;
}

.empty__hint {
  margin-top: 6px;
  color: #c8c9cc;
  font-size: 12px;
}
</style>
