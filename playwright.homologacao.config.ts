import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: "./e2e-homologacao",
  workers: 1, retries: 0, timeout: 90_000, reporter: "line",
  use: {
    baseURL: process.env.ORIGEM_HOMOLOGACAO,
    httpCredentials: {
      username: "testes", password: process.env.SENHA_ACESSO_HOMOLOGACAO ?? "",
      origin: process.env.ORIGEM_HOMOLOGACAO, send: "always",
    },
    trace: "off", screenshot: "off", video: "off",
  },
  projects: [{ name: "celular-online", use: { ...devices["Desktop Chrome"], viewport: { width: 390, height: 844 }, isMobile: true } }],
});
