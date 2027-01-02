import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { resolve } from 'path'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src')
    }
  },
  server: {
    host: true,
    port: 80,
    open: true,
    proxy: {
      '/api': {
        target: 'http://localhost:49152',
        changeOrigin: true
      }
    }
  }
})
