import { defineConfig, devices } from '@playwright/test';

export default defineConfig({
  testDir: './tests',
  workers: 1,
  fullyParallel: false,
  retries: 0,
  use: {
    baseURL: 'http://127.0.0.1:5173',
    headless: true,
    trace: 'on',
    screenshot: 'on',
    video: 'on',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command:
        'python -m pip install -r requirements.txt && DEMO_EMAIL=xyz@gmail.com DEMO_PASSWORD=xyz PREVIEW_ORIGIN=http://127.0.0.1:5173 python -m uvicorn api.main:app --host 127.0.0.1 --port 8000',
      cwd: '../backend',
      url: 'http://127.0.0.1:8000/api/health',
      reuseExistingServer: false,
      timeout: 180000,
    },
    {
      command:
        'if [ ! -d node_modules ]; then npm install; fi && VITE_API_PROXY_TARGET=http://127.0.0.1:8000 npm run dev -- --port 5173',
      cwd: '../frontend',
      url: 'http://127.0.0.1:5173/login',
      reuseExistingServer: false,
      timeout: 180000,
    },
  ],
});
