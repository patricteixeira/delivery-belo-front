import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

import { historicoBh, pedidoHistorico } from "../src/testes/historico";

const consulta = "inicio=2026-09-01&fim=2026-09-06&pagina=1";
const caminho = "/administracao/bh/historico";

async function preparar(page: Page) {
  let revogado = false;
  let leiturasDetalhe = 0;
  let mutacoes = 0;
  await page.addInitScript(() => {
    let impressoes = 0;
    window.print = () =>
      document.documentElement.setAttribute(
        "data-impressoes-teste",
        String(++impressoes),
      );
  });
  const pedidos = Array.from({ length: 21 }, (_, indice) => ({
    ...historicoBh.pedidos[0],
    id: 42 - indice,
    numero: `BH-${String(42 - indice).padStart(3, "0")}`,
    estado: indice % 2 ? "concluido" : "cancelado",
  }));
  await page.route("http://127.0.0.1:8000/api/**", async (rota) => {
    const requisicao = rota.request();
    const url = new URL(requisicao.url());
    const headers = {
      "Access-Control-Allow-Origin": `http://127.0.0.1:${process.env.PORTA_E2E ?? "3100"}`,
      "Access-Control-Allow-Credentials": "true",
      "Cache-Control": "no-store",
    };
    if (requisicao.method() !== "GET") mutacoes++;
    if (url.pathname === "/api/autenticacao/sessao/")
      return rota.fulfill({
        headers,
        json: {
          usuario: {
            id: 7,
            nome_usuario: "teste",
            nome_completo: "Atendimento Teste",
            email: "teste@example.com",
          },
          unidades: [
            { id: 1, slug: "bh", nome: "Belô Café BH", papel: "atendente" },
          ],
        },
      });
    if (revogado)
      return rota.fulfill({
        status: 403,
        headers,
        json: {
          erro: { codigo: "SEM_PERMISSAO", mensagem: "Acesso revogado" },
        },
      });
    if (url.pathname.endsWith("/pedidos/historico/")) {
      const estado = url.searchParams.get("estado");
      const numero = url.searchParams.get("numero")?.toLowerCase();
      const pagina = Number(url.searchParams.get("pagina") ?? "1");
      const selecionados = pedidos.filter(
        (pedido) =>
          (!estado || pedido.estado === estado) &&
          (!numero || pedido.numero.toLowerCase().includes(numero)),
      );
      return rota.fulfill({
        headers,
        json: {
          ...historicoBh,
          pedidos: selecionados.slice((pagina - 1) * 20, pagina * 20),
          paginacao: {
            pagina,
            por_pagina: 20,
            total: selecionados.length,
            paginas: Math.max(1, Math.ceil(selecionados.length / 20)),
          },
        },
      });
    }
    if (url.pathname.endsWith("/pedidos/historico/42/")) {
      leiturasDetalhe++;
      return rota.fulfill({ headers, json: pedidoHistorico });
    }
    return rota.fulfill({
      status: 404,
      headers,
      json: { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Não encontrado" } },
    });
  });
  return {
    revogar: () => {
      revogado = true;
    },
    leituras: () => leiturasDetalhe,
    mutacoes: () => mutacoes,
  };
}

async function conferirAcessibilidade(page: Page) {
  const resultado = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(resultado.violations).toEqual([]);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > window.innerWidth,
    ),
  ).toBe(false);
}

test("histórico apresenta a lista acessível ao atendente e pagina sem perder o período", async ({
  page,
}, informacao) => {
  const cenario = await preparar(page);
  await page.goto(`${caminho}?${consulta}`);
  await expect(
    page.getByRole("link", { name: "Histórico", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await expect(
    page
      .getByRole("list", { name: "Pedidos encontrados" })
      .getByRole("article"),
  ).toHaveCount(20);
  await expect(
    page.getByRole("link", { name: "Ver pedido BH-042" }),
  ).toBeVisible();
  expect(cenario.leituras()).toBe(0);
  // Reserva espaço para a data completa e o controle nativo do calendário.
  for (const rotulo of ["De", "Até"]) {
    const campo = page.getByLabel(rotulo, { exact: true });
    expect((await campo.boundingBox())!.width).toBeGreaterThanOrEqual(140);
  }
  await conferirAcessibilidade(page);
  await page.screenshot({
    path: informacao.outputPath("historico-lista.png"),
  });
  await page.getByRole("link", { name: "Próxima página" }).click();
  await expect(page).toHaveURL(/inicio=2026-09-01&fim=2026-09-06&pagina=2$/);
  await expect(
    page
      .getByRole("list", { name: "Pedidos encontrados" })
      .getByRole("article"),
  ).toHaveCount(1);
  await page.reload();
  await expect(page.getByText("Página 2 de 2")).toBeVisible();
  await page.getByRole("link", { name: "Página anterior" }).click();
  await expect(
    page.getByRole("link", { name: "Ver pedido BH-042" }),
  ).toBeVisible();
});

test("filtros e detalhes sobrevivem à recarga e ao retorno para a lista", async ({
  page,
}) => {
  await preparar(page);
  await page.goto(`${caminho}?${consulta.replace("pagina=1", "pagina=2")}`);
  await page
    .getByRole("combobox", { name: "Estado", exact: true })
    .selectOption("cancelado");
  await page.getByLabel("Número do pedido").fill("bh-042");
  await page.getByRole("button", { name: "Aplicar filtros" }).click();
  await expect(page).toHaveURL(/estado=cancelado&numero=bh-042&pagina=1$/);
  await expect(
    page
      .getByRole("list", { name: "Pedidos encontrados" })
      .getByRole("article"),
  ).toHaveCount(1);
  await page.getByRole("link", { name: "Ver pedido BH-042" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("heading", { name: "Pedido BH-042" }),
  ).toBeFocused();
  await expect(page.getByText("Cliente desistiu")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Café original", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Voltar à lista" }).click();
  await expect(page.getByLabel("Número do pedido")).toHaveValue("bh-042");
  await expect(
    page.getByRole("combobox", { name: "Estado", exact: true }),
  ).toHaveValue("cancelado");
  await expect(page).toHaveURL(/estado=cancelado&numero=bh-042&pagina=1$/);
});

test("segunda via identifica estado e histórico sem disparar alteração do pedido", async ({
  page,
}, informacao) => {
  const cenario = await preparar(page);
  await page.goto(`${caminho}?${consulta}&pedido=42`);
  await expect(
    page.getByRole("heading", { name: "Pedido BH-042" }),
  ).toBeVisible();
  await conferirAcessibilidade(page);
  await page.screenshot({
    path: informacao.outputPath("historico-detalhe.png"),
    fullPage: true,
  });
  await page.getByRole("button", { name: "Reimprimir comanda" }).click();
  await expect(page.locator("html")).toHaveAttribute(
    "data-impressoes-teste",
    "1",
  );
  expect(cenario.leituras()).toBeGreaterThanOrEqual(2);
  expect(cenario.mutacoes()).toBe(0);
  await expect(
    page.getByRole("button", { name: "Reimprimir comanda" }),
  ).toBeDisabled();
  await page.emulateMedia({ media: "print" });
  const comanda = page.locator(".comanda-termica");
  await expect(comanda).toBeVisible();
  await expect(comanda).toContainText("SEGUNDA VIA · HISTÓRICO");
  await expect(comanda).toContainText("Cancelado");
  await expect(comanda).toContainText("NÃO INICIAR PREPARO");
  await expect(
    page.getByRole("heading", { name: "Histórico", exact: true }),
  ).toBeHidden();
  expect((await comanda.boundingBox())!.width).toBeCloseTo((72 * 96) / 25.4, 0);
  if (informacao.project.name === "chromium-desktop") {
    await comanda.screenshot({
      path: informacao.outputPath("segunda-via-historico.png"),
    });
    await page.pdf({
      path: informacao.outputPath("segunda-via-80mm.pdf"),
      width: "80mm",
      height: "260mm",
      displayHeaderFooter: false,
    });
  }
  await page.emulateMedia({ media: "screen" });
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await expect(comanda).toHaveCount(0);
});

test("acesso revogado impede a impressão de detalhes previamente carregados", async ({
  page,
}) => {
  const cenario = await preparar(page);
  await page.goto(`${caminho}?${consulta}&pedido=42`);
  await expect(page.getByText("Café original", { exact: true })).toBeVisible();
  cenario.revogar();
  await page.getByRole("button", { name: "Reimprimir comanda" }).click();
  await expect(
    page.getByRole("heading", { name: "Acesso ao pedido indisponível" }),
  ).toBeVisible();
  await expect(page.getByText("Café original", { exact: true })).toHaveCount(0);
  await expect(page.locator(".comanda-termica")).toHaveCount(0);
  await expect(page.locator("html")).not.toHaveAttribute(
    "data-impressoes-teste",
    /.+/,
  );
});

test("sem conexão a reimpressão fica bloqueada", async ({ page }) => {
  await preparar(page);
  await page.goto(`${caminho}?${consulta}&pedido=42`);
  await expect(
    page.getByRole("heading", { name: "Pedido BH-042" }),
  ).toBeVisible();
  await page.context().setOffline(true);
  await expect(
    page.getByRole("button", { name: "Reimprimir comanda" }),
  ).toBeDisabled();
  await expect(page.getByText(/Sem conexão. Reconecte/)).toBeVisible();
  await page.context().setOffline(false);
  await expect(
    page.getByRole("button", { name: "Reimprimir comanda" }),
  ).toBeEnabled();
});
