import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'

// خروجی در پوشه docs ساخته می‌شود تا GitHub Pages مستقیم از همان‌جا بخواند
export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: { outDir: 'docs' },
})
