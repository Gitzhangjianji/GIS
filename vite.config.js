import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  server: {
    port: 5173,
    host: '0.0.0.0',
    // 后端联调时把 /api 代理到真实服务，Mock 模式下不会命中
    proxy: {
      '/api': {
        target: 'http://your-cdc-backend',
        changeOrigin: true
      },
      // 高德 REST 代理：配 VITE_AMAP_BASE=/amap 后规避浏览器跨域并隐藏直连结构
      '/amap': {
        target: 'https://restapi.amap.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/amap/, '')
      }
    }
  }
})
