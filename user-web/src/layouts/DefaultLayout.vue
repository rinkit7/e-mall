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
.app-main { max-width: 1240px; margin: auto; padding: 20px 32px 64px; }
</style>
