import { defineConfig } from 'cf/config'

export default defineConfig({
  worker: {
    name: 'ring-rush',
    compatibilityDate: '2026-12-25',
    domains: ['ring-rush.christianrotzoll.com'],
    workersDev: false,
    previewUrls: false,
  },
})
