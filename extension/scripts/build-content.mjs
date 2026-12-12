// Build content script per platform sebagai IIFE terpisah.
// MV3 tidak mendukung ESM untuk content_scripts dan format IIFE hanya boleh
// satu entry per build, jadi setiap platform dibangun bergantian.

import { build } from 'vite'
import { resolve } from 'node:path'

const entries = {
  whatsapp: 'src/content/whatsapp.ts',
  threads: 'src/content/threads.ts',
  linkedin: 'src/content/linkedin.ts',
}

for (const [name, entry] of Object.entries(entries)) {
  await build({
    configFile: false,
    logLevel: 'warn',
    build: {
      outDir: 'dist',
      emptyOutDir: false,
      lib: {
        entry: resolve(process.cwd(), entry),
        formats: ['iife'],
        name: `BalasPilot_${name.replace(/\W/g, '_')}`,
        fileName: () => `${name}.js`,
      },
    },
  })
}
