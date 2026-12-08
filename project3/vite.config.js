import { svelte } from '@sveltejs/vite-plugin-svelte'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [svelte()],
  // relative paths so the build works from finkenkn.github.io/<project>/dist/
  base: './',
  // two pages: the story (index.html) and the real-photo version it links to (real/index.html)
  build: { rollupOptions: { input: { main: 'index.html', real: 'real/index.html' } } },
})
