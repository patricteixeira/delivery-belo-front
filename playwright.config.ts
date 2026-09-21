import { defineConfig, devices } from "@playwright/test";

const porta = Number(process.env.PORTA_E2E ?? "3100");
const origemLocal = `http://127.0.0.1:${porta}`;
const origemApiTestes = "http://127.0.0.1:8000";
const usarBuildProducao = process.env.E2E_PRODUCAO === "1";

// As rotas públicas são renderizadas no servidor do Next; `page.route` não alcança
// essas requisições. Por isso os componentes de servidor apontam para uma API falsa
// determinística, enquanto o painel continua usando a origem de sempre no navegador.
const portaApiFalsa = Number(process.env.PORTA_API_FALSA ?? "8100");
const origemApiFalsa = `http://127.0.0.1:${portaApiFalsa}`;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: process.env.CI ? 1 : 0,
  workers: 1,
  reporter: process.env.CI
    ? [["line"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: origemLocal,
    trace: "retain-on-failure",
    screenshot: "only-on-failure",
    video: process.env.CI ? "retain-on-failure" : "off",
  },
  projects: [
    {
      name: "chromium-desktop",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1440, height: 900 },
      },
    },
    {
      name: "chromium-celular",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 390, height: 844 },
        isMobile: true,
      },
    },
    {
      name: "chromium-tablet-retrato",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 768, height: 1024 },
      },
    },
    {
      name: "chromium-tablet-paisagem",
      use: {
        ...devices["Desktop Chrome"],
        viewport: { width: 1024, height: 768 },
      },
    },
  ],
  webServer: [
    {
      command: "node e2e/servidor-api-falso.mjs",
      url: `${origemApiFalsa}/api/unidades/bh/informacoes/`,
      env: {
        PORTA_API_FALSA: String(portaApiFalsa),
        // `CASA_ABERTA=0` sobe o mesmo servidor com as casas fechadas, para o
        // cenário de e2e correspondente.
        CASA_ABERTA: process.env.CASA_ABERTA ?? "1",
      },
      reuseExistingServer: !process.env.CI,
      timeout: 30_000,
    },
    {
      command: `npm run ${usarBuildProducao ? "start" : "dev"} -- --hostname 127.0.0.1 --port ${porta}`,
      url: origemLocal,
      env: {
        NEXT_PUBLIC_ORIGEM_API: origemApiTestes,
        ORIGEM_API_SERVIDOR: origemApiFalsa,
      },
      reuseExistingServer: !process.env.CI,
      timeout: 120_000,
    },
  ],
});
