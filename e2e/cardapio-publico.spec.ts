import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const ROTAS_PUBLICAS = ["/", "/bh", "/bh/produto/20", "/bh/carrinho"];

test.describe("compra pública até o carrinho", () => {
  test("edita montagem no carrinho, mantém acessibilidade e persiste após recarregar", async ({ page }) => {
    // Leituras do navegador usam a mesma API de teste que já atende o SSR.
    await page.route("http://127.0.0.1:8000/api/unidades/bh/**", async (rota) => {
      const url = new URL(rota.request().url());
      const resposta = await rota.fetch({ url: `http://127.0.0.1:${process.env.PORTA_API_FALSA ?? "8100"}${url.pathname}${url.search}` });
      await rota.fulfill({ response: resposta });
    });
    await page.goto("/bh/produto/20");
    await page.getByRole("checkbox", { name: /Frango/ }).check();
    await page.getByRole("button", { name: /adicionar ao pedido/i }).click();
    await page.goto("/bh/carrinho");
    await page.getByRole("button", { name: "Editar Bowl" }).click();
    await expect(page.getByRole("checkbox", { name: /Frango/ })).toBeChecked();
    await page.getByRole("checkbox", { name: /Frango/ }).uncheck();
    await page.getByRole("checkbox", { name: /Tofu/ }).check();
    await page.getByRole("spinbutton", { name: "Quantidade" }).fill("2");
    await page.getByRole("textbox", { name: "Observação" }).fill("sem sal");
    const resultado = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"]).analyze();
    expect(resultado.violations).toEqual([]);
    await page.getByRole("button", { name: /Salvar alterações/ }).click();
    await expect(page.getByText("Item atualizado no carrinho.")).toBeFocused();
    await expect(page.getByTestId("subtotal")).toContainText("62,00");
    await page.reload();
    await expect(page.getByText("sem sal", { exact: true })).toBeVisible();
    await expect(page.getByTestId("subtotal")).toContainText("62,00");
    await page.getByRole("button", { name: "Editar Bowl" }).click();
    await page.getByRole("textbox", { name: "Observação" }).fill("descartar");
    await page.getByRole("button", { name: "Cancelar edição" }).click();
    await expect(page.getByRole("button", { name: "Editar Bowl" })).toBeFocused();
    await expect(page.getByText("sem sal", { exact: true })).toBeVisible();
  });
  test("abre a montagem em página inteira e leva o item ao carrinho", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Belô Café");

    await expect(
      page.getByRole("article", { name: /Savassi/ }),
    ).toContainText("Aberta agora");
    await page.getByRole("article", { name: /Savassi/ }).getByRole("link").click();
    await expect(page).toHaveURL(/\/bh$/);
    await expect(page.getByRole("heading", { name: "Cafés" })).toBeVisible();

    await page.getByRole("article", { name: "Bowl" }).getByRole("link").click();
    await expect(page).toHaveURL(/\/bh\/produto\/20$/);
    await expect(page.getByRole("dialog", { name: "Detalhe do produto" })).toHaveCount(0);
    await expect(page.getByRole("main")).toHaveCount(1);
    await expect(page.getByRole("heading", { name: "Bowl", level: 1 })).toBeVisible();
    await expect(page.getByRole("navigation", { name: "Site da Belô" })).toBeVisible();
    await expect(page.getByRole("group", { name: /proteína/ })).toBeVisible();

    const adicionar = page.getByRole("button", { name: /adicionar ao pedido/i });
    await expect(adicionar).toBeDisabled();

    await page.getByRole("checkbox", { name: /Frango/ }).check();
    await expect(adicionar).toBeEnabled();
    await adicionar.click();

    await page.getByRole("link", { name: /Ver o pedido/ }).click();
    await expect(page).toHaveURL(/\/bh\/carrinho$/);
    await expect(page.getByRole("heading", { name: "Bowl" })).toBeVisible();
    await expect(page.getByTestId("subtotal")).toContainText("32,00");
    await page.goBack();
    await expect(page.getByRole("heading", { name: "Bowl", level: 1 })).toBeVisible();
    await page.getByRole("link", { name: "Voltar ao cardápio", exact: true }).click();
    await expect(page).toHaveURL(/\/bh$/);
    await expect(page.getByRole("heading", { name: "Cafés" })).toBeVisible();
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
