import { expect, type BrowserContext } from "@playwright/test";

export async function entrarNoPainel(contexto: BrowserContext, identificador: string, senha: string) {
  for (let tentativa = 0; tentativa < 2; tentativa++) {
    const csrf = (await contexto.cookies()).find(cookie => cookie.name === "csrftoken")!.value;
    const resposta = await contexto.request.post("/api/autenticacao/entrar/", {
      headers: { "X-CSRFToken": csrf, Origin: process.env.ORIGEM_HOMOLOGACAO! },
      data: { identificador, senha },
    });
    if (resposta.status() !== 429 || tentativa === 1) {
      expect(resposta.status()).toBe(200);
      return;
    }
    const segundos = Number(resposta.headers()["retry-after"]);
    expect(segundos).toBeGreaterThan(0);
    expect(segundos).toBeLessThanOrEqual(60);
    console.log("Limite de login respeitado; aguardando Retry-After antes de repetir.");
    await new Promise(resolve => setTimeout(resolve, (Math.ceil(segundos) + 1) * 1000));
  }
}
