import { resolve } from 'node:path'
import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

export default defineConfig({
  // Relative base so the build works on GitHub Pages under any repo name
  base: './',
  plugins: [
    react(),
    tailwindcss(),
  ],
  build: {
    rollupOptions: {
      input: {
        // Full app with the module menu (all modules)
        main: resolve(__dirname, 'index.html'),
        // Standalone pages – only one module each, no way back to the menu
        'de-with-rcm': resolve(__dirname, 'de-with-rcm.html'),
        'de-without-rcm': resolve(__dirname, 'de-without-rcm.html'),
      },
    },
  },
})
