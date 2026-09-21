import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

const codigo = "a".repeat(24);
const caminho = `/bh/pedido/${codigo}`;
const pedido = {
  codigo_publico: codigo, numero: "BH-001", estado: "confirmado", tipo_entrega: "retirada",
  subtotal: "20.00", taxa_entrega: "0.00", total: "20.00", tempo_estimado_min: 30,
  pagamento: { estado: "aprovado", valor: "20.00", copia_e_cola: "nao-exibir", expira_em: "2026-09-21T20:00:00Z" },
};

async function simularConsulta(page: Page, estado: { situacao: string; status: number }) {
  const requisicoes: Record<string, string>[] = [];
  await page.route(`http://127.0.0.1:8000/api/unidades/bh/pedidos/${codigo}/`, async (rota) => {
    const requisicao = rota.request();
    const headers = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Methods": "GET", "Cache-Control": "no-store" };
    if (requisicao.method() === "OPTIONS") {
      await rota.fulfill({ status: 204, headers }); return;
    }
    requisicoes.push(await requisicao.allHeaders());
    expect(requisicao.method()).toBe("GET");
    await rota.fulfill({
      status: estado.status, headers,
      json: estado.status === 200 ? { ...pedido, estado: estado.situacao } : { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Recurso não encontrado." } },
    });
  });
  return requisicoes;
}

test("acompanha estados de BH, preserva privacidade e continua após recarregar", async ({ page, context }) => {
  await context.addCookies([{ name: "sessionid", value: "sessao-da-equipe", domain: "127.0.0.1", path: "/" }]);
  const estado = { situacao: "confirmado", status: 200 };
  const requisicoes = await simularConsulta(page, estado);
  const resposta = await page.goto(caminho);
  expect(resposta?.headers()["referrer-policy"]).toBe("no-referrer");
  expect(resposta?.headers()["x-robots-tag"]).toContain("noindex");
  // Next dev exige revalidação, mas só a build dinâmica usa no-store no HTML.
  expect(resposta?.headers()["cache-control"]).toContain(process.env.E2E_PRODUCAO === "1" ? "no-store" : "no-cache");
  await expect(page.getByRole("heading", { name: "Pedido BH-001" })).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("Pedido confirmado");
  expect((await new AxeBuilder({ page }).analyze()).violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  expect(requisicoes[0]).not.toHaveProperty("cookie");
  expect(requisicoes[0]).not.toHaveProperty("referer");
  expect(requisicoes[0]).not.toHaveProperty("x-csrftoken");
  await expect(page.getByText("nao-exibir", { exact: true })).toHaveCount(0);
  for (const [situacao, texto] of [["em_preparo", "Em preparo"], ["pronto", "Pronto para retirada"], ["concluido", "Pedido concluído"]]) {
    estado.situacao = situacao!;
    await page.getByRole("button", { name: "Atualizar pedido" }).click();
    await expect(page.getByRole("status")).toHaveText(texto!);
  }
  await page.reload();
  await expect(page.getByRole("status")).toHaveText("Pedido concluído");
  await expect(page.getByText("A atualização automática foi encerrada.")).toBeVisible();
  expect(await page.evaluate(() => Object.values(localStorage).join(" "))).not.toContain(codigo);
});

test("recupera falha de consulta, retira pedido indisponível e não ativa SP", async ({ page }) => {
  const estado = { situacao: "confirmado", status: 503 };
  const requisicoes = await simularConsulta(page, estado);
  await page.goto(caminho);
  const acompanhamento = page.getByRole("region", { name: "Acompanhamento do pedido" });
  await expect(acompanhamento.getByRole("alert")).toContainText("Não foi possível consultar seu pedido");
  estado.status = 200;
  await page.getByRole("button", { name: "Atualizar pedido" }).click();
  await expect(page.getByRole("status")).toHaveText("Pedido confirmado");
  estado.status = 404;
  await page.getByRole("button", { name: "Atualizar pedido" }).click();
  await expect(acompanhamento.getByRole("alert")).toContainText("Pedido não encontrado");
  await expect(page.getByRole("heading", { name: "Pedido BH-001" })).toHaveCount(0);
  const quantidade = requisicoes.length;
  await page.goto(`/sp/pedido/${codigo}`);
  await expect(page.getByRole("heading", { name: "404", exact: true })).toBeVisible();
  expect(requisicoes).toHaveLength(quantidade);
});
