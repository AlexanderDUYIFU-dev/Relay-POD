import { defineConfig } from '@playwright/test'
export default defineConfig({
  testDir: 'tests',
  testMatch: '**/*.spec.ts',
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:4174',
    channel: process.platform === 'win32' ? 'msedge' : undefined,
  },
  webServer: {
    command: 'node --import tsx src/main.ts',
    env: { PORT: '4174' },
    url: 'http://127.0.0.1:4174/health',
  },
})
