<script setup>
import { useToast } from '@/composables/useToast'

const { toasts } = useToast()
</script>

<template>
  <div class="toast-host" aria-live="polite">
    <transition-group name="toast">
      <div
        v-for="toast in toasts"
        :key="toast.id"
        class="toast"
        :class="`toast--${toast.type}`"
      >
        {{ toast.message }}
        <RouterLink v-if="toast.action" class="toast-link" :to="toast.action.to">{{ toast.action.label }} →</RouterLink>
      </div>
    </transition-group>
  </div>
</template>

<style scoped>
.toast-host {
  position: fixed;
  top: 16px;
  left: 0;
  right: 0;
  z-index: 100;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  pointer-events: none;
}

.toast {
  max-width: 80vw;
  padding: 8px 14px;
  border-radius: 8px;
  background: rgba(50, 50, 51, 0.92);
  color: #fff;
  font-size: 13px;
  line-height: 1.4;
  word-break: break-all;
}

.toast-link { margin-left: 12px; pointer-events: auto; text-decoration: underline; }

.toast--success {
  background: var(--color-text);
}

.toast--error {
  background: rgba(238, 10, 36, 0.95);
}

.toast-enter-active,
.toast-leave-active {
  transition: all 0.18s ease;
}

.toast-enter-from,
.toast-leave-to {
  opacity: 0;
  transform: translateY(-6px);
}
</style>
