import { defineConfig, devices } from "@playwright/test";

// Roda sobre o site compilado, o mesmo que vai ao ar, no Chrome instalado na máquina.
export default defineConfig({
  testDir: "e2e",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? undefined : 3,
  reporter: [["list"], ["html", { open: "never" }]],
  use: { baseURL: "http://localhost:4177", channel: "chrome", locale: "pt-BR", actionTimeout: 5_000, trace: "retain-on-failure" },
  projects: [
    { name: "computador", use: devices["Desktop Chrome"] },
    { name: "celular", use: devices["Pixel 7"] },
  ],
  webServer: [
    { command: "node e2e/fora-falso.ts", url: "http://localhost:4179", reuseExistingServer: false },
    // CLOUDFLARE_ENV escolhe o banco e as credenciais dos testes: os de verdade não entram aqui.
    { command: "npm run banco -- --env e2e && npx wrangler d1 execute DB --local --env e2e --file e2e/mercado.sql && npx wrangler d1 execute DB --local --env e2e --file coleta/variacoes.sql && node coleta/index.ts --so=radar --env e2e && npm run build && npm run preview", env: { CLOUDFLARE_ENV: "e2e", CI: "1" }, url: "http://localhost:4177", reuseExistingServer: false, timeout: 120_000 },
  ],
});
