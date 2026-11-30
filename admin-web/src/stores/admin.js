import { defineStore } from 'pinia'
import { ref } from 'vue'

const TOKEN_KEY = 'aw_token'

export const useAdminStore = defineStore('admin', () => {
  const token = ref(localStorage.getItem(TOKEN_KEY) || '')
  const admin = ref(null)

  function setAuth(newToken, newAdmin) {
    token.value = newToken
    admin.value = newAdmin || null
    localStorage.setItem(TOKEN_KEY, newToken)
  }

  function clearAuth() {
    token.value = ''
    admin.value = null
    localStorage.removeItem(TOKEN_KEY)
  }

  return { token, admin, setAuth, clearAuth }
})
