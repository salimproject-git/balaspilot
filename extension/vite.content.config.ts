import { defineConfig } from 'vite'

// Content script WAJIB berupa file classic script (IIFE): MV3 tidak mendukung ESM
// untuk content_scripts. Karena itu build-nya dipisah dari build utama.
export default defineConfig({
  build: {
    outDir: 'dist',
    emptyOutDir: false,
    lib: {
      entry: 'src/content/content.ts',
      formats: ['iife'],
      name: 'BalasPilotContent',
      fileName: () => 'content.js',
    },
  },
})
