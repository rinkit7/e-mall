<script setup>
import StoreNav from '@/components/StoreNav.vue'
</script>

<template>
  <StoreNav />
  <main class="app-main">
    <router-view :key="$route.path" />
  </main>
</template>

<style scoped>
.app-main {
  max-width: 1280px;
  margin: 0 auto;
  padding: 20px 28px 72px;
}

@media (max-width: 640px) {
  .app-main {
    padding: 14px 16px 56px;
  }
}
</style>
