import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

/**
 * Este arquivo só é significativo com a API falsa em `CASA_ABERTA=0`:
 *
 * ```bash
 * CASA_ABERTA=0 npx playwright test casa-fechada
 * ```
 *
 * Com as casas abertas, os testes se declaram pulados em vez de falharem, para que
 * `npm run verify` continue verde sem esconder o cenário.
 */

const CASA_FECHADA = process.env.CASA_ABERTA === "0";

test.describe("casa fechada", () => {
  test.skip(
    !CASA_FECHADA,
    "Requer a API falsa em CASA_ABERTA=0; veja o cabeçalho do arquivo.",
  );

  test("a entrada indica que a casa está fechada", async ({ page }) => {
    await page.goto("/");

    await expect(page.getByRole("article", { name: /Savassi/ })).toContainText(
      "Fechada agora",
    );
  });

  test("o link do WhatsApp mostra o aviso e o expediente completo", async ({ page }) => {
    await page.goto(`/bh#cliente=${"a".repeat(43)}`);

    await expect(page.getByRole("heading", { name: "Estamos fechados agora." })).toBeVisible();
    await expect(
      page.getByRole("list", { name: "Horários de funcionamento" }).getByRole("listitem"),
    ).toHaveCount(7);
  });

  test("as rotas diretas de produto e carrinho mostram o cardápio inativo", async ({ page }) => {
    for (const rota of ["/bh/produto/10", "/bh/carrinho"]) {
      await page.goto(rota);
      await expect(page.getByRole("heading", { name: "Estamos fechados agora." })).toBeVisible();
      await expect(page.getByRole("button", { name: /adicionar/i })).toHaveCount(0);
    }
  });

  test("não acusa violação de acessibilidade com a casa fechada", async ({ page }) => {
    for (const rota of ["/", "/bh", "/bh/produto/10"]) {
      await page.goto(rota);

      const resultado = await new AxeBuilder({ page })
        .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
        .analyze();

      expect(resultado.violations, `violações em ${rota}`).toEqual([]);
    }
  });
});
