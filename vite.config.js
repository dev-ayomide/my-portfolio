import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import seoPages from './vite-seo-pages.js'

// https://vite.dev/config/
export default defineConfig(({ mode }) => ({
  plugins: [react(), seoPages(loadEnv(mode, import.meta.dirname, 'VITE_'))],
}))
