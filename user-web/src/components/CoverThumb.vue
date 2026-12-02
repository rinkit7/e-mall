<script setup>
import { ref, watch } from 'vue'

/** 封面缩略图：cover_url 为 null 或加载失败时给占位块 */
const props = defineProps({
  url: { type: String, default: null },
  size: { type: Number, default: 56 },
  radius: { type: Number, default: 8 }
})

const failed = ref(false)
watch(
  () => props.url,
  () => {
    failed.value = false
  }
)
</script>

<template>
  <div
    class="cover"
    :style="{ width: `${size}px`, height: `${size}px`, borderRadius: `${radius}px` }"
  >
    <img v-if="url && !failed" :src="url" alt="" class="cover__img" @error="failed = true" />
    <span v-else class="cover__empty">无图</span>
  </div>
</template>

<style scoped>
.cover {
  flex: none;
  display: flex;
  align-items: center;
  justify-content: center;
  overflow: hidden;
  background: #f2f3f5;
}

.cover__img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.cover__empty {
  font-size: 11px;
  color: #c8c9cc;
}
</style>
