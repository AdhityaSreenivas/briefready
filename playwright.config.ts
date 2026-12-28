import { defineConfig, devices } from "@playwright/test";

const executablePath = process.env.CHROMIUM_PATH || undefined;
export default defineConfig({
  testDir: "e2e",
  use: { baseURL: "http://localhost:3100", launchOptions: { executablePath }, permissions: ["clipboard-read", "clipboard-write"] },
  projects: [
    { name: "desktop", use: { ...devices["Desktop Chrome"], viewport: { width: 1360, height: 850 } } },
    { name: "phone", use: { ...devices["Pixel 7"] } },
  ],
  webServer: { command: "npm run build && npm start -- -p 3100", url: "http://localhost:3100", reuseExistingServer: true, timeout: 180_000 },
});
