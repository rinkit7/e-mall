import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5173,
    proxy: {
      // 朱口径：/api → http://localhost:8080，不做 rewrite
      '/api': {
        target: 'http://localhost:8080',
        changeOrigin: true
      }
    }
  }
})
