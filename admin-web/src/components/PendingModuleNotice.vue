<template>
  <el-alert
    type="info"
    :closable="false"
    show-icon
    class="pending-notice"
    :title="`${title}（待后端交付接口）`"
  >
    <template #default>
      <div class="pending-notice__body">
        <span>{{ description }}</span>
        <span v-if="contractHint" class="pending-notice__hint">参考契约：{{ contractHint }}</span>
      </div>
    </template>
  </el-alert>
</template>

<script setup>
defineProps({
  title: { type: String, required: true },
  description: { type: String, required: true },
  contractHint: { type: String, default: '' },
})
</script>

<style scoped>
.pending-notice {
  margin-bottom: 16px;
}
.pending-notice__body {
  display: flex;
  flex-direction: column;
  gap: 4px;
  line-height: 1.5;
}
.pending-notice__hint {
  font-size: 12px;
  color: #606266;
}
</style>
