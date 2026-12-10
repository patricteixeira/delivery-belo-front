import { expect, test } from "@playwright/test";

test("aplica um nonce novo por documento público e mantém o carrinho funcionando", async ({ page, request }) => {
  const rotaProduto = "/bh/produto/10";
  const resposta = await page.goto(rotaProduto);
  expect(resposta?.status()).toBe(200);
  const politica = resposta?.headers()["content-security-policy"] ?? "";
  const scripts = politica.split(";").find((diretiva) => diretiva.trimStart().startsWith("script-src "));
  const nonce = scripts?.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  expect(scripts).toContain("'strict-dynamic'");
  expect(scripts).not.toContain("'unsafe-inline'");
  if (process.env.E2E_PRODUCAO === "1") expect(scripts).not.toContain("'unsafe-eval'");
  expect(politica).toContain("object-src 'none'");
  expect(politica).toContain("frame-ancestors 'none'");
  expect(resposta?.headers()["cache-control"]).toContain("no-store");

  const scriptsInline = await page.locator('script:not([src]):not([type])').evaluateAll(
    (elementos) => elementos
      .filter((elemento) => elemento.textContent?.trim())
      .map((elemento) => (elemento as HTMLScriptElement).nonce),
  );
  expect(scriptsInline.length).toBeGreaterThan(0);
  expect(scriptsInline.every((valor) => valor === nonce)).toBe(true);

  const seguinte = await request.get(rotaProduto);
  const outroNonce = seguinte.headers()["content-security-policy"]?.match(/'nonce-([^']+)'/)?.[1];
  expect(outroNonce).toBeTruthy();
  expect(outroNonce).not.toBe(nonce);

  await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
  await page.goto("/bh/carrinho");
  await expect(page.getByRole("heading", { name: "Espresso" })).toBeVisible();
});

test("protege os scripts da página de entrada do painel", async ({ page }) => {
  const resposta = await page.goto("/administracao/entrar");
  expect(resposta?.status()).toBe(200);
  const politica = resposta?.headers()["content-security-policy"] ?? "";
  const nonce = politica.match(/'nonce-([^']+)'/)?.[1];
  expect(nonce).toBeTruthy();
  await expect(page.locator('script:not([src]):not([type])').first()).toHaveJSProperty("nonce", nonce);
});
