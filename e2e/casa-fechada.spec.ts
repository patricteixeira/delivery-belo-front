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

  test("o cardápio avisa e informa a reabertura", async ({ page }) => {
    await page.goto("/bh");

    await expect(page.getByText(/Fechada agora, abre/)).toBeVisible();
  });

  test("adicionar fica bloqueado com a razão em texto", async ({ page }) => {
    await page.goto("/bh/produto/10");

    await expect(page.getByRole("button", { name: /adicionar/i })).toBeDisabled();
    await expect(
      page.getByText(/fechada agora e não aceita novos itens/i),
    ).toBeVisible();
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
