import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [react()],
  resolve: {
    tsconfigPaths: true,
  },
  test: {
    // A estação é compartilhada com o trabalho do responsável. A suíte completa
    // roda no CI; verificações locais não devem ocupar todos os núcleos/RAM.
    maxWorkers: process.env.CI ? 2 : 1,
    fileParallelism: Boolean(process.env.CI),
    environment: "jsdom",
    setupFiles: ["./src/testes/preparacao.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: true,
  },
});
