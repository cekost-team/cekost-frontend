import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  server: {
    // Bisa diakses dari HP di WiFi yang sama lewat alamat Network
    host: true,
    proxy: {
      // /api diteruskan ke backend lokal, jadi HP tidak perlu CORS khusus
      '/api': 'http://localhost:5000',
    },
  },
})
