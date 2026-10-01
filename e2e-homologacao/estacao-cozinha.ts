import type { BrowserContext } from "@playwright/test";

export async function abrirEstacaoHomologacao(contexto: BrowserContext) {
  const cozinha = await contexto.newPage();
  await cozinha.addInitScript(() => {
    // Cenários sequenciais usam a mesma estação para respeitar a reserva por unidade.
    sessionStorage.setItem("belo-estacao-cozinha-bh", "00000000-0000-4000-8000-000000000001");
    // Disparo simulado pelo navegador; não comprova papel na Epson física.
    window.print = () => window.dispatchEvent(new Event("afterprint"));
  });
  await cozinha.goto("/administracao/bh/cozinha");
  return cozinha;
}
