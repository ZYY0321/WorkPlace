import { existsSync } from 'node:fs';
import { chromium, defineConfig } from '@playwright/test';

/** 优先使用 Playwright 自带 Chromium；未下载时退回本机 Chrome。也可用 PW_CHANNEL=msedge 指定。 */
const channel = process.env.PW_CHANNEL ?? (existsSync(chromium.executablePath()) ? undefined : 'chrome');

export default defineConfig({
  testDir: './e2e',
  fullyParallel: true,
  workers: 4,
  timeout: 20_000,
  expect: { timeout: 5_000 },
  forbidOnly: !!process.env.CI,
  reporter: [['list']],
  use: { actionTimeout: 5_000, baseURL: 'http://127.0.0.1:4173', channel, viewport: { width: 360, height: 800 }, contextOptions: { reducedMotion: 'reduce' }, locale: 'zh-CN', timezoneId: 'Asia/Shanghai', trace: 'retain-on-failure' },
  webServer: { command: 'npm run build && npm run preview -- --host 127.0.0.1 --strictPort', url: 'http://127.0.0.1:4173', reuseExistingServer: false, timeout: 60_000 },
});
