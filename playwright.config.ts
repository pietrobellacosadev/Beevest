import { defineConfig, devices } from "@playwright/test";

// Roda sobre o site compilado, o mesmo que vai ao ar, no Chrome instalado na máquina.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? undefined : 8,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://localhost:4177", channel: "chrome", locale: "pt-BR", actionTimeout: 5_000, trace: "retain-on-failure" },
  projects: [
    { name: "computador", use: devices["Desktop Chrome"] },
    { name: "celular", use: devices["Pixel 7"] },
  ],
  webServer: { command: "npm run build && npm run preview", url: "http://localhost:4177", reuseExistingServer: false, timeout: 120_000 },
});
