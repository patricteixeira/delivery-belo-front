import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("redireciona a raiz e apresenta a fundação sem operação fictícia", async ({
  page,
}) => {
  await page.goto("/");

  await expect(page).toHaveURL(/\/administracao$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Painel administrativo" }),
  ).toBeVisible();
  await expect(
    page.getByText(
      "A fundação técnica está pronta. As operações serão construídas por TDD.",
    ),
  ).toBeVisible();
  await expect(page.getByRole("main").getByRole("button")).toHaveCount(0);
});

test("mantém a fundação sem violações automáticas e sem rolagem horizontal", async ({
  page,
}) => {
  await page.goto("/administracao");

  const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
  const possuiRolagemHorizontal = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  const palavraAdministrativo = page.getByText("administrativo", { exact: true });
  const trilhaMarcos = page.getByRole("list", { name: "Evolução do painel" });
  const [caixaPalavra, caixaTrilha] = await Promise.all([
    palavraAdministrativo.evaluate((elemento) => {
      const intervaloTexto = document.createRange();
      intervaloTexto.selectNodeContents(elemento);
      const caixaTexto = intervaloTexto.getBoundingClientRect();

      return {
        x: caixaTexto.x,
        y: caixaTexto.y,
        width: caixaTexto.width,
        height: caixaTexto.height,
      };
    }),
    trilhaMarcos.boundingBox(),
  ]);
  const larguraJanela = page.viewportSize()!.width;

  expect(resultadoAcessibilidade.violations).toEqual([]);
  expect(possuiRolagemHorizontal).toBe(false);
  expect(caixaPalavra).not.toBeNull();
  expect(caixaTrilha).not.toBeNull();
  expect(caixaPalavra!.x).toBeGreaterThanOrEqual(0);
  expect(caixaPalavra!.x + caixaPalavra!.width).toBeLessThanOrEqual(larguraJanela);
  expect(caixaPalavra!.y + caixaPalavra!.height).toBeLessThanOrEqual(
    caixaTrilha!.y,
  );
});
