import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROTAS_PUBLICAS = ["/", "/bh", "/bh/produto/20", "/bh/carrinho"];

test.describe("compra pública até o carrinho", () => {
  test("percorre entrada, cardápio, produto e carrinho", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Belô Café");

    await expect(
      page.getByRole("article", { name: /Savassi/ }),
    ).toContainText("Aberta agora");
    await page.getByRole("article", { name: /Savassi/ }).getByRole("link").click();
    await expect(page).toHaveURL(/\/bh$/);
    await expect(page.getByRole("heading", { name: "Cafés" })).toBeVisible();

    await page.getByRole("article", { name: "Bowl" }).getByRole("link").click();
    await expect(page.getByRole("group", { name: /proteína/ })).toBeVisible();

    const adicionar = page.getByRole("button", { name: /adicionar ao pedido/i });
    await expect(adicionar).toBeDisabled();

    await page.getByRole("checkbox", { name: /Frango/ }).check();
    await expect(adicionar).toBeEnabled();
    await adicionar.click();

    await page.goto("/bh/carrinho");
    await expect(page.getByRole("heading", { name: "Bowl" })).toBeVisible();
    await expect(page.getByTestId("subtotal")).toContainText("32,00");
  });

  test("preserva o carrinho depois de recarregar", async ({ page }) => {
    await page.goto("/bh/produto/10");
    await page.getByRole("button", { name: /adicionar ao pedido/i }).click();

    await page.goto("/bh/carrinho");
    await page.reload();

    await expect(page.getByRole("heading", { name: "Espresso" })).toBeVisible();
  });

  test("não oferece nenhum caminho de finalização", async ({ page }) => {
    await page.goto("/bh/produto/10");
    await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
    await page.goto("/bh/carrinho");

    await expect(page.getByRole("button", { name: /finalizar/i })).toHaveCount(0);
    await expect(page.getByRole("link", { name: /pagamento|checkout/i })).toHaveCount(0);
  });

  test("responde 404 para unidade desconhecida", async ({ page }) => {
    const resposta = await page.goto("/unidade-inexistente");

    expect(resposta?.status()).toBe(404);
  });

  for (const rota of ROTAS_PUBLICAS) {
    test(`não acusa violação de acessibilidade em ${rota}`, async ({ page }) => {
      await page.goto(rota);

      const resultado = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      expect(resultado.violations, `violações em ${rota}`).toEqual([]);
    });
  }
});
