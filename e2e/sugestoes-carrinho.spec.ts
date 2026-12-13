import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("um pedido com comida, café e suco continua recebendo três ofertas", async ({ page }) => {
  await page.goto("/bh/produto/20");
  await page.getByRole("checkbox", { name: /Frango/ }).check();
  await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
  await expect(page.getByRole("link", { name: /Ver o pedido · 1 item ·/ })).toBeVisible();
  for (const [indice, produto] of [10, 40].entries()) {
    await page.goto(`/bh/produto/${produto}`);
    await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
    await expect(page.getByRole("link", { name: new RegExp(`Ver o pedido · ${indice + 2} itens ·`) })).toBeVisible();
  }
  await page.goto("/bh/carrinho");
  const ofertas = page.getByRole("region", { name: "Adicionar mais alguma coisa?" });
  await expect(ofertas.getByRole("article")).toHaveCount(3);
  await expect(ofertas.getByRole("link", { name: "Espresso", exact: true })).toHaveCount(0);
  await expect(ofertas.getByRole("link", { name: "Suco de laranja", exact: true })).toHaveCount(0);
  await expect(page.getByTestId("subtotal")).toContainText("56,50");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
});

test("sugere complementos, inclui explicitamente, persiste e permite remover", async ({ page }, informacoesTeste) => {
  // O SSR já usa a API falsa; estas leituras novas saem do navegador.
  await page.route("http://127.0.0.1:8000/api/unidades/bh/**", async (rota) => {
    const caminho = new URL(rota.request().url()).pathname;
    const resposta = await rota.fetch({ url: `http://127.0.0.1:${process.env.PORTA_API_FALSA ?? "8100"}${caminho}` });
    await rota.fulfill({ response: resposta });
  });
  await page.goto("/bh/produto/20");
  await page.getByRole("checkbox", { name: /Frango/ }).check();
  await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
  await page.goto("/bh/carrinho");
  const sugestoes = page.getByRole("region", { name: "Adicionar mais alguma coisa?" });
  await expect(sugestoes.getByRole("article")).toHaveCount(3);
  await expect(page.getByTestId("subtotal")).toContainText("32,00");
  expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: informacoesTeste.outputPath("sugestoes.png"), fullPage: true });
  await sugestoes.getByRole("button", { name: "Adicionar Suco de laranja" }).click();
  await expect(sugestoes.getByRole("status")).toContainText("Adicionado ao pedido: Suco de laranja.");
  await expect(sugestoes.getByRole("status")).toBeFocused();
  await expect(page.getByTestId("subtotal")).toContainText("48,00");
  await expect(sugestoes.getByRole("button", { name: "Adicionar Suco de laranja" })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Suco de laranja", exact: true })).toBeVisible();
  await expect(page.getByTestId("subtotal")).toContainText("48,00");
  await page.getByRole("button", { name: "Remover Suco de laranja", exact: true }).click();
  await expect(page.getByTestId("subtotal")).toContainText("32,00");
  await expect(sugestoes.getByRole("button", { name: "Adicionar Suco de laranja" })).toBeVisible();
  await page.getByRole("button", { name: "Remover Bowl", exact: true }).click();
  await expect(page.getByText("Seu carrinho está vazio.")).toBeVisible();
  await expect(sugestoes).toHaveCount(0);
});
