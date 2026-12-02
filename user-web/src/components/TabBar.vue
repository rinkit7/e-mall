<script setup>
import { useRouter } from 'vue-router'

defineProps({
  active: { type: String, default: '' }
})

const router = useRouter()

const items = [
  { key: 'home', label: '首页', path: '/' },
  { key: 'category', label: '分类', path: '/category' },
  { key: 'cart', label: '购物车', path: '/cart' },
  { key: 'messages', label: '消息', path: '/messages' },
  { key: 'profile', label: '我的', path: '/profile' }
]

function go(item) {
  if (item.path !== router.currentRoute.value.path) {
    router.push(item.path)
  }
}
</script>

<template>
  <nav class="tabbar">
    <button
      v-for="item in items"
      :key="item.key"
      class="tabbar__item"
      :class="{ 'is-active': active === item.key }"
      type="button"
      @click="go(item)"
    >
      {{ item.label }}
    </button>
  </nav>
</template>

<style scoped>
.tabbar {
  position: fixed;
  left: 0;
  right: 0;
  bottom: 0;
  z-index: 100;
  display: flex;
  height: 56px;
  padding-bottom: env(safe-area-inset-bottom);
  background: #fff;
  border-top: 1px solid #ebedf0;
}

.tabbar__item {
  flex: 1;
  border: 0;
  background: transparent;
  font-size: 13px;
  color: #646566;
  cursor: pointer;
}

.tabbar__item.is-active {
  color: #ee0a24;
  font-weight: 600;
}
</style>
