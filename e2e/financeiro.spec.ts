import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { financeiroBh, financeiroComparativo } from "../src/testes/financeiro";

async function preparar(page: Page, papel = "admin_geral") {
  await page.route("http://127.0.0.1:8000/api/**", async (rota) => {
    const url = new URL(rota.request().url());
    const headers = {
      "Access-Control-Allow-Origin": `http://127.0.0.1:${process.env.PORTA_E2E ?? "3100"}`,
      "Access-Control-Allow-Credentials": "true",
      "Cache-Control": "no-store",
    };
    if (url.pathname === "/api/autenticacao/sessao/")
      return rota.fulfill({
        headers,
        json: {
          usuario: {
            id: 7,
            nome_usuario: "teste",
            nome_completo: "Gestão Teste",
            email: "teste@example.com",
          },
          unidades: [{ id: 1, slug: "bh", nome: "Belô Café BH", papel }],
        },
      });
    const periodo = {
      inicio: url.searchParams.get("inicio"),
      fim: url.searchParams.get("fim"),
    };
    if (url.pathname.endsWith("/comparativo/"))
      return rota.fulfill({
        headers,
        json: { ...financeiroComparativo, periodo },
      });
    if (url.pathname.endsWith("/relatorios/financeiro/"))
      return rota.fulfill({
        headers,
        json: {
          ...financeiroBh,
          periodo: { ...financeiroBh.periodo, ...periodo },
        },
      });
    return rota.fulfill({
      status: 404,
      headers,
      json: { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Não encontrado" } },
    });
  });
}

test("financeiro apresenta cálculos, gráfico acessível e tabelas sem exceder a tela", async ({
  page,
}, informacao) => {
  await preparar(page);
  await page.goto(
    "/administracao/bh/financeiro?inicio=2026-09-01&fim=2026-09-02",
  );
  await expect(
    page.getByRole("link", { name: "Financeiro", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page.getByRole("region", { name: "Resumo financeiro" }),
  ).toContainText("73,00");
  await page.getByText("Ver valores por dia", { exact: true }).click();
  await expect(
    page.getByRole("table", { name: "Vendas por dia" }),
  ).toContainText("01/09/2026");
  const auditoria = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(auditoria.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    path: informacao.outputPath("financeiro.png"),
    fullPage: true,
  });
});

test("período sobrevive a atualização e comparação preserva as datas", async ({
  page,
}) => {
  await preparar(page);
  await page.goto(
    "/administracao/bh/financeiro?inicio=2026-09-01&fim=2026-09-02",
  );
  await page.getByLabel("Até", { exact: true }).fill("2026-09-06");
  await page.getByRole("button", { name: "Aplicar período" }).click();
  await expect(page).toHaveURL(/inicio=2026-09-01&fim=2026-09-06$/);
  await page.reload();
  await expect(page.getByLabel("Até", { exact: true })).toHaveValue(
    "2026-09-06",
  );
  await page.getByRole("link", { name: "Comparar unidades" }).click();
  await expect(
    page.getByRole("table", { name: "Comparativo entre unidades" }),
  ).toContainText("Belô Café BH");
  await expect(page).toHaveURL(
    /inicio=2026-09-01&fim=2026-09-06&visao=comparativo$/,
  );
  const auditoria = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(auditoria.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
});

test("acesso direto do atendente mantém relatório restrito", async ({
  page,
}) => {
  await preparar(page, "atendente");
  await page.goto("/administracao/bh/financeiro");
  await expect(
    page.getByRole("heading", { name: "Financeiro reservado à gestão" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Financeiro", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("region", { name: "Resumo financeiro" }),
  ).toHaveCount(0);
});

test("atalhos aplicam datas na API e sobrevivem à recarga e ao comparativo", async ({
  page,
}, informacao) => {
  await preparar(page);
  await page.goto("/administracao/bh/financeiro");
  await expect(
    page.getByRole("button", { name: "Mês", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const hoje = await page.getByLabel("Até", { exact: true }).inputValue();
  const inicioAno = `${hoje.slice(0, 4)}-01-01`;
  const resposta = page.waitForRequest((requisicao) => {
    const url = new URL(requisicao.url());
    return (
      url.pathname.endsWith("/relatorios/financeiro/") &&
      url.searchParams.get("inicio") === inicioAno &&
      url.searchParams.get("fim") === hoje
    );
  });
  await page.getByRole("button", { name: "Ano", exact: true }).focus();
  await page.keyboard.press("Enter");
  await resposta;
  await expect(page).toHaveURL(
    new RegExp(`inicio=${inicioAno}&fim=${hoje}&atalho=ano$`),
  );
  await expect(page.getByLabel("De", { exact: true })).toHaveValue(inicioAno);
  await expect(
    page.getByRole("button", { name: "Ano", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Ano", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page
    .getByLabel("De", { exact: true })
    .fill(`${hoje.slice(0, 4)}-12-31`);
  await page.getByLabel("Até", { exact: true }).fill(inicioAno);
  await page.getByRole("button", { name: "Aplicar período" }).click();
  const erroPeriodo = page.getByRole("alert").filter({ hasText: "1 a 366 dias" });
  await expect(erroPeriodo).toBeVisible();
  await page.getByRole("button", { name: "Ano", exact: true }).click();
  await expect(page.getByLabel("De", { exact: true })).toHaveValue(inicioAno);
  await expect(page.getByLabel("Até", { exact: true })).toHaveValue(hoje);
  await expect(erroPeriodo).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Ano", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("link", { name: "Comparar unidades" }).click();
  await expect(page).toHaveURL(new RegExp(`atalho=ano&visao=comparativo$`));
  await expect(
    page.getByRole("button", { name: "Ano", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(
    page.getByRole("table", { name: "Comparativo entre unidades" }),
  ).toBeVisible();
  const auditoria = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(auditoria.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    path: informacao.outputPath("atalhos-financeiro.png"),
    fullPage: true,
  });
});

test("datas personalizadas retiram o atalho e URLs antigas mantêm o período salvo", async ({
  page,
}) => {
  await preparar(page);
  await page.goto(
    "/administracao/bh/financeiro?inicio=2024-01-01&fim=2024-03-31&atalho=trimestre",
  );
  await expect(
    page.getByRole("button", { name: "Trimestre", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("Até", { exact: true })).toHaveValue(
    "2024-03-31",
  );
  await page.getByRole("button", { name: "Personalizado" }).click();
  await expect(page.getByLabel("De", { exact: true })).toBeFocused();
  await page.getByLabel("De", { exact: true }).fill("2024-02-01");
  await page.getByRole("button", { name: "Aplicar período" }).click();
  await expect(page).toHaveURL(/inicio=2024-02-01&fim=2024-03-31$/);
  await expect(
    page.getByRole("button", { name: "Personalizado" }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.goto(
    "/administracao/bh/financeiro?inicio=2024-02-01&fim=2024-03-31&atalho=ano",
  );
  await expect(
    page.getByRole("button", { name: "Personalizado" }),
  ).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByLabel("De", { exact: true })).toHaveValue(
    "2024-02-01",
  );
});
