import { defineStore } from 'pinia'
import { computed, ref } from 'vue'

const TOKEN_KEY = 'aw_token'
const ADMIN_KEY = 'aw_admin'

function readStoredAdmin() {
  const raw = localStorage.getItem(ADMIN_KEY)
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    localStorage.removeItem(ADMIN_KEY)
    return null
  }
}

export const useAdminStore = defineStore('admin', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const admin = ref(readStoredAdmin())

  const displayName = computed(() => admin.value?.nickname || admin.value?.username || '管理员')

  function setAuth(newToken, newAdmin = null) {
    token.value = newToken || ''
    admin.value = newAdmin || null
    if (token.value) {
      localStorage.setItem(TOKEN_KEY, token.value)
    } else {
      localStorage.removeItem(TOKEN_KEY)
    }
    if (admin.value) {
      localStorage.setItem(ADMIN_KEY, JSON.stringify(admin.value))
    } else {
      localStorage.removeItem(ADMIN_KEY)
    }
  }

  function clearAuth() {
    token.value = ''
    admin.value = null
    localStorage.removeItem(TOKEN_KEY)
    localStorage.removeItem(ADMIN_KEY)
  }

  return { token, admin, displayName, setAuth, clearAuth }
})
