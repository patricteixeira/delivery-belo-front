import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const executarIntegracao = process.env.TESTE_INTEGRADO_DJANGO === "true";
const usuario = process.env.USUARIO_INTEGRACAO_DJANGO ?? "";
const senha = process.env.SENHA_INTEGRACAO_DJANGO ?? "";

test.describe("aceite integrado com o Django real", () => {
  test.skip(
    !executarIntegracao,
    "Defina TESTE_INTEGRADO_DJANGO=true e as credenciais locais para executar.",
  );

  test("opera entrega e cardápio com sessão e CSRF reais", async ({ page }) => {
    expect(usuario).not.toBe("");
    expect(senha).not.toBe("");

    await page.goto("/administracao/entrar");
    await page.getByRole("textbox", { name: "Identificador" }).fill(usuario);
    await page.getByLabel("Senha").fill(senha);
    await page.getByRole("button", { name: "Entrar" }).click();

    await expect(page).toHaveURL(/\/administracao\/integracao-m7\/pedidos$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Belô Café Integração M7" }),
    ).toBeVisible();

    await page.getByRole("link", { name: "Entrega" }).click();
    await expect(
      page.getByRole("heading", { level: 2, name: "Configuração de entrega" }),
    ).toBeVisible();
    await page.getByRole("radio", { name: "Frete grátis" }).click();
    await page.getByRole("button", { name: "Salvar configuração" }).click();
    await expect(page.getByRole("status")).toHaveText("Configuração salva");
    await page.reload();
    await expect(page.getByRole("radio", { name: "Frete grátis" })).toBeChecked();

    await page.getByRole("radio", { name: "Frete fixo" }).click();
    await page.getByRole("textbox", { name: "Valor do frete fixo" }).fill("7,50");
    await page.getByRole("button", { name: "Salvar configuração" }).click();
    await expect(page.getByRole("status")).toHaveText("Configuração salva");

    await page.getByRole("link", { name: "Cardápio" }).click();
    await expect(page.getByText("Espresso M7", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "Pausar Espresso M7" }).click();
    await expect(
      page.getByRole("button", { name: "Disponibilizar Espresso M7" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Disponibilizar Espresso M7" }).click();
    await expect(page.getByRole("button", { name: "Pausar Espresso M7" })).toBeVisible();

    await page.getByRole("button", { name: "Nova categoria" }).click();
    const editor = page.getByRole("dialog", { name: "Nova categoria" });
    await editor.getByLabel("Nome").fill("Categoria temporária M7");
    await editor.getByLabel("Ordem").fill("99");
    await editor.getByRole("button", { name: "Criar categoria" }).click();
    await expect(page.getByText("Categoria temporária M7", { exact: true })).toBeVisible();
    await page
      .getByRole("button", { name: "Excluir categoria Categoria temporária M7" })
      .click();
    await page.getByRole("button", { name: "Confirmar exclusão" }).click();
    await expect(page.getByText("Categoria temporária M7", { exact: true })).toHaveCount(0);

    const resultadoAcessibilidade = await new AxeBuilder({ page }).analyze();
    const possuiRolagemHorizontal = await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    );
    expect(resultadoAcessibilidade.violations).toEqual([]);
    expect(possuiRolagemHorizontal).toBe(false);

    await page.getByRole("button", { name: "Sair" }).click();
    await expect(page).toHaveURL(/\/administracao\/entrar\?saida=confirmada$/);
  });
});
