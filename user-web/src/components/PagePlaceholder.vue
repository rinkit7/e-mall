<script setup>
defineProps({
  title: { type: String, required: true },
  note: { type: String, default: '' },
  stage: { type: String, default: '' }
})
</script>

<template>
  <section class="placeholder">
    <h1 class="placeholder__title">{{ title }}</h1>
    <p v-if="stage" class="placeholder__stage">{{ stage }}</p>
    <p v-if="note" class="placeholder__note">{{ note }}</p>
  </section>
</template>

<style scoped>
.placeholder {
  padding: 24px 16px;
}

.placeholder__title {
  margin: 0 0 8px;
  font-size: 20px;
}

.placeholder__stage {
  display: inline-block;
  margin: 0 0 12px;
  padding: 2px 8px;
  border-radius: 10px;
  background: #fff1f0;
  color: #ee0a24;
  font-size: 12px;
}

.placeholder__note {
  margin: 0;
  color: #646566;
  font-size: 14px;
  line-height: 1.7;
}
</style>
