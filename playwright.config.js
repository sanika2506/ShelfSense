import { defineConfig } from '@playwright/test';

const live = process.env.SHELFSENSE_E2E_URL;
const local = 'http://127.0.0.1:4180';
const executablePath = process.env.PLAYWRIGHT_EXECUTABLE_PATH;

export default defineConfig({
  testDir: './e2e',
  use: { baseURL: live || local, launchOptions: executablePath ? { executablePath } : {} },
  webServer: live ? undefined : {
    command: 'npm run dev -- --host 127.0.0.1 --port 4180 --strictPort',
    url: local,
    env: {
      VITE_SUPABASE_URL: 'https://shelfsense-test.supabase.co',
      VITE_SUPABASE_PUBLISHABLE_KEY: 'sb_publishable_shelfsense_e2e_fixture',
    },
  },
});
