import { ref } from 'vue'

/** 全局轻提示队列（组件 ToastHost 渲染） */
const toasts = ref([])
let seq = 0

function push(message, type, action) {
  const id = ++seq
  toasts.value.push({ id, message, type, action })
  setTimeout(() => {
    toasts.value = toasts.value.filter((t) => t.id !== id)
  }, action ? 5000 : 2600)
}

export function useToast() {
  return {
    toasts,
    show: (message) => push(message, 'info'),
    success: (message, action) => push(message, 'success', action),
    // 契约要求：失败时 message 直接用于 toast
    error: (message) => push(message, 'error')
  }
}
