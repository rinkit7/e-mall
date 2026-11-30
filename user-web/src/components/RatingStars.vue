<script setup>
/**
 * 星级：只读展示与录入共用。
 * 契约 4.1：rating 为 1-5 的整数。
 */
const props = defineProps({
  modelValue: { type: Number, default: 0 },
  readonly: { type: Boolean, default: false },
  size: { type: Number, default: 16 }
})

const emit = defineEmits(['update:modelValue'])

function pick(value) {
  if (props.readonly) return
  emit('update:modelValue', value)
}
</script>

<template>
  <span class="rating" :class="{ 'is-readonly': readonly }" :style="{ fontSize: `${size}px` }">
    <button
      v-for="n in 5"
      :key="n"
      class="rating__item"
      :class="{ 'is-on': n <= modelValue }"
      type="button"
      :disabled="readonly"
      :aria-label="`${n} 分`"
      @click="pick(n)"
    >
      ★
    </button>
  </span>
</template>

<style scoped>
.rating {
  display: inline-flex;
  gap: 2px;
  line-height: 1;
}

.rating__item {
  padding: 0;
  border: 0;
  background: transparent;
  color: #dcdee0;
  cursor: pointer;
  transition: color 0.1s;
}

.rating__item.is-on {
  color: #ff976a;
}

.rating.is-readonly .rating__item {
  cursor: default;
}
</style>
