<script setup>
import { computed, ref, watch } from 'vue'

/** 封面缩略图：cover_url 为 null 或加载失败时给占位块 */
const props = defineProps({
  url: { type: String, default: null },
  fluid: { type: Boolean, default: false },
  size: { type: Number, default: 56 },
  radius: { type: Number, default: 8 }
})

// 后端离线演示时，使用仓库内与种子路径同名的商品照片。
const photos = import.meta.glob('../../../backend/src/main/resources/static/images/products/*.jpg', {
  eager: true, query: '?url', import: 'default'
})
const failed = ref(false)
const fallbackFailed = ref(false)
const source = computed(() => {
  if (!failed.value) return props.url
  if (fallbackFailed.value || !props.url?.startsWith('/images/products/')) return null
  return photos['../../../backend/src/main/resources/static' + props.url]
})

function onError() {
  if (failed.value) fallbackFailed.value = true
  else failed.value = true
}
watch(
  () => props.url,
  () => {
    failed.value = false
    fallbackFailed.value = false
  }
)
</script>

<template>
  <div
    class="cover"
    :class="{ 'cover--fluid': fluid }"
    :style="fluid ? undefined : { width: `${size}px`, height: `${size}px`, borderRadius: `${radius}px` }"
  >
    <img v-if="source" :src="source" alt="" class="cover__img" @error="onError" />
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

.cover--fluid { width: 100%; height: 100%; }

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
