import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  // Looks for new packages at every start. Otherwise the first use of one, such as
  // opening the editor after an update, reloads the page and closes what was open.
  optimizeDeps: { force: true },
  test: {
    environment: 'jsdom',
    setupFiles: './src/test/setup.js',
  },
  server: {
    proxy: {
      '/api': 'http://localhost:3000',  // Proxy API calls to backend
    },
  },
})
