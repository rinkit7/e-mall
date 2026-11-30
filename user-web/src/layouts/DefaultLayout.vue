<script setup>
import { computed } from 'vue'
import { useRoute } from 'vue-router'
import TabBar from '@/components/TabBar.vue'

const route = useRoute()
const showTabBar = computed(() => Boolean(route.meta.tab))
</script>

<template>
  <div class="app-shell">
    <main class="app-main" :class="{ 'has-tabbar': showTabBar }">
      <router-view />
    </main>
    <TabBar v-if="showTabBar" :active="route.meta.tab" />
  </div>
</template>

<style scoped>
.app-shell {
  min-height: 100vh;
  display: flex;
  flex-direction: column;
}

.app-main {
  flex: 1;
}

.app-main.has-tabbar {
  padding-bottom: calc(56px + env(safe-area-inset-bottom));
}
</style>
