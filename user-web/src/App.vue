<script setup>
import { computed } from 'vue'
import ToastHost from '@/components/ToastHost.vue'
import { mockReason, usingMock } from '@/api/adapter'
import { MOCK_FALLBACK } from '@/config/app'

// 演示数据提示：接口降级到 Mock 后显示，避免把演示效果误当成已联调
const showMockTip = computed(() => MOCK_FALLBACK && usingMock.value)
</script>

<template>
  <div v-if="showMockTip" class="mock-tip">
    演示数据 · {{ mockReason }}
  </div>
  <router-view />
  <ToastHost />
</template>

<style scoped>
.mock-tip {
  position: sticky;
  top: 0;
  z-index: 20;
  padding: 3px 10px;
  background: #fffbe8;
  border-bottom: 1px solid #ffe58f;
  color: #ad8b00;
  font-size: 11px;
  line-height: 1.6;
  text-align: center;
}
</style>
