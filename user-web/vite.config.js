import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const proxyTarget = process.env.VITE_PROXY_TARGET || 'http://localhost:8080'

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
      // 将 /api 与 /images 请求原样转发至本地后端服务
      '/api': {
        target: proxyTarget,
        changeOrigin: true
      },
      '/images': {
        target: proxyTarget,
        changeOrigin: true
      }
    }
  }
})
