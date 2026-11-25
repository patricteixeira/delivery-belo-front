import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";

const origemApi = "http://127.0.0.1:8000";

async function prepararImpressao(page: Page, slug: "bh" | "sp", longo = false, cozinha = false) {
  const nomeUnidade = slug === "bh" ? "Belô Café BH" : "Belô Café SP";
  const pedido: PedidoAdministrativo = {
    id: 42, numero: `${slug.toUpperCase()}-042`, estado: "confirmado", aceito_em: cozinha ? "2026-09-29T12:00:00-03:00" : null,
    tipo_entrega: "entrega", cliente: { nome: "Cliente de teste", telefone: "+5531999999999" },
    endereco: { logradouro: "Rua de Teste", numero: "100", complemento: "Portaria B", bairro: "Centro", cidade: slug === "bh" ? "Belo Horizonte" : "São Paulo", cep: "30110-000" },
    observacoes: "Entregar na recepção. Não tocar a campainha.",
    valores: { subtotal: "30.00", desconto: "2.00", taxa_entrega: "5.00", total: "33.00" },
    tempo_estimado_min: 30,
    itens: [{ id: 81, nome: "Pão de queijo recheado", preco_unitario: "12.00", quantidade: 2, observacao: "Sem cebola", adicionais: [{ id: 95, nome: "Queijo extra", acrescimo_preco: "3.00" }] }],
    criado_em: "2026-09-06T12:30:00-03:00", atualizado_em: "2026-09-06T12:31:00-03:00",
  };
  if (longo) {
    pedido.valores = { subtotal: "540.00", desconto: "2.00", taxa_entrega: "5.00", total: "543.00" };
    pedido.itens = Array.from({ length: 18 }, (_, indice) => ({ ...pedido.itens[0]!, id: 81 + indice,
      nome: `${indice + 1}. Sanduíche de cogumelos com pão de fermentação natural e acompanhamento`,
      observacao: `Preparar separadamente. ${"ObservacaoSemEspacos".repeat(8)}`,
    }));
  }
  const pedidos = [pedido];
  let alteracoes = 0;
  let comandaEnviada = false;
  await page.addInitScript(() => {
    window.print = () => {
      document.documentElement.dataset.impressoesTeste = String(Number(document.documentElement.dataset.impressoesTeste ?? "0") + 1);
    };
  });
  await page.context().addCookies([{ name: "csrftoken", value: "csrf-teste", domain: "127.0.0.1", path: "/" }]);
  await page.route(`${origemApi}/api/**`, async (rota) => {
    const requisicao = rota.request();
    const caminho = new URL(requisicao.url()).pathname;
    const headers = { "Access-Control-Allow-Origin": `http://127.0.0.1:${process.env.PORTA_E2E ?? "3100"}`, "Access-Control-Allow-Credentials": "true", "Access-Control-Allow-Headers": "Content-Type, X-CSRFToken", "Access-Control-Allow-Methods": "GET, POST, PATCH, OPTIONS", "Cache-Control": "no-store" };
    if (requisicao.method() === "OPTIONS") return rota.fulfill({ status: 204, headers });
    if (caminho === "/api/autenticacao/sessao/") return rota.fulfill({ headers, json: { usuario: { id: 7, nome_usuario: "teste", nome_completo: "Operação Teste", email: "teste@example.com" }, unidades: [{ id: slug === "bh" ? 1 : 2, slug, nome: nomeUnidade, papel: cozinha ? "gerente_unidade" : "atendente" }] } });
    if (caminho === `/api/administracao/unidades/${slug}/configuracao-producao/`) return rota.fulfill({ headers, json: { aceite_automatico: cozinha, impressao_automatica: cozinha } });
    if (caminho === `/api/administracao/unidades/${slug}/impressao/reservar/`) return comandaEnviada ? rota.fulfill({ status: 204, headers }) : rota.fulfill({ headers, json: { id: 1, reserva: "reserva-de-teste", pedido } });
    if (caminho === `/api/administracao/unidades/${slug}/impressao/1/enviar/`) { comandaEnviada = true; return rota.fulfill({ headers, json: { solicitada: true } }); }
    if (caminho === `/api/administracao/unidades/${slug}/impressao/1/registrar-disparo/`) {
      expect(await page.locator("html").getAttribute("data-impressoes-teste")).toBe("1");
      expect(pedido.estado).toBe("confirmado");
      pedido.estado = "em_preparo";
      return rota.fulfill({ headers, json: { registrada: true } });
    }
    if (caminho === `/api/administracao/unidades/${slug}/pedidos/`) return rota.fulfill({ headers, json: { unidade: { id: slug === "bh" ? 1 : 2, nome: nomeUnidade, slug }, pedidos } });
    if (caminho === `/api/administracao/unidades/${slug}/pedidos/42/estado/` && requisicao.method() === "PATCH") {
      expect(requisicao.headers()["x-csrftoken"]).toBe("csrf-teste");
      alteracoes += 1;
      pedido.estado = requisicao.postDataJSON().estado;
      return rota.fulfill({ headers, json: pedido });
    }
    return rota.fulfill({ status: 404, headers, json: { erro: { codigo: "NAO_ENCONTRADO", mensagem: "Não encontrado" } } });
  });
  await page.goto(`/administracao/${slug}/${cozinha ? "cozinha" : "pedidos"}`);
  await expect(page.locator(".modulo-fila").getByText(pedido.numero, { exact: true })).toBeVisible();
  return {
    numero: pedido.numero,
    nomeUnidade,
    obterAlteracoes: () => alteracoes,
    adicionarPedidoConfirmado: () => {
      pedidos.push({ ...pedido, id: 43, numero: `${slug.toUpperCase()}-043`, estado: "confirmado", aceito_em: null });
    },
  };
}

for (const slug of ["bh", "sp"] as const) {
  test(`comanda térmica de ${slug} imprime apenas o pedido e a unidade corretos`, async ({ page }, informacao) => {
    const cenario = await prepararImpressao(page, slug);
    const auditoria = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(auditoria.violations).toEqual([]);
    await page.getByRole("button", { name: `Imprimir pedido ${cenario.numero}` }).click();
    await expect(page.locator("html")).toHaveAttribute("data-impressoes-teste", "1");
    const comanda = page.locator(".comanda-termica");
    await expect(comanda).toBeHidden();
    await page.emulateMedia({ media: "print" });
    await expect(comanda).toBeVisible();
    await expect(comanda).toContainText(cenario.nomeUnidade);
    await expect(comanda).toContainText("Sem cebola");
    await expect(comanda).toContainText("Queijo extra");
    await expect(comanda).toContainText("Portaria B");
    await expect(comanda.locator(".item-comanda h3")).toHaveText(/^R\$\s*30,00\s+2 × Pão de queijo recheado$/);
    const tamanhoFonte = await comanda.evaluate(elemento => Number.parseFloat(getComputedStyle(elemento).fontSize));
    expect(tamanhoFonte).toBeCloseTo(10 * 96 / 72, 1);
    await expect(page.getByRole("heading", { name: "Fila de pedidos" })).toBeHidden();
    expect((await comanda.boundingBox())!.width).toBeCloseTo(72 * 96 / 25.4, 0);
    expect(cenario.obterAlteracoes()).toBe(0);
    if (informacao.project.name === "chromium-desktop") {
      await comanda.screenshot({ path: informacao.outputPath(`comanda-${slug}.png`) });
      await page.pdf({ path: informacao.outputPath(`comanda-${slug}-80mm.pdf`), width: "80mm", height: "240mm", displayHeaderFooter: false });
    }
    await page.emulateMedia({ media: "screen" });
    await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
    await expect(page.locator(".comanda-termica")).toHaveCount(0);
    await page.getByRole("button", { name: `Imprimir pedido ${cenario.numero}` }).click();
    await expect(page.locator("html")).toHaveAttribute("data-impressoes-teste", "2");
    expect(cenario.obterAlteracoes()).toBe(0);
  });
}

test("cozinha imprime sem clique e atualização da fila ou próxima etapa não repetem", async ({ page }) => {
  await prepararImpressao(page, "bh", false, true);
  await expect(page.locator("html")).toHaveAttribute("data-impressoes-teste", "1");
  await page.evaluate(() => window.dispatchEvent(new Event("afterprint")));
  await page.getByRole("button", { name: "Atualizar agora" }).click();
  await page.getByRole("button", { name: "Marcar como pronto o pedido BH-042" }).click();
  await expect(page.getByText("BH-042 avançou para Prontos.")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-impressoes-teste", "1");
});

test("cozinha toca o arquivo de aviso ao detectar um pedido na atualização automática", async ({ page }, informacao) => {
  test.skip(informacao.project.name !== "chromium-desktop", "O navegador é o mesmo nos outros tamanhos de tela.");
  const cenario = await prepararImpressao(page, "bh", false, true);
  const audio = page.locator("audio");
  await audio.evaluate((elemento) => {
    elemento.dataset.toquesConcluidos = "0";
    elemento.addEventListener("ended", () => {
      elemento.dataset.toquesConcluidos = String(Number(elemento.dataset.toquesConcluidos) + 1);
    });
  });

  await expect(page.getByRole("button", { name: "Silenciar novos pedidos" })).toBeEnabled();
  // Uma interação comum com a página satisfaz a política de reprodução do navegador.
  await page.getByRole("heading", { name: "Fila de pedidos" }).click();
  cenario.adicionarPedidoConfirmado();
  await expect(page.getByText("BH-043", { exact: true })).toBeVisible({ timeout: 15_000 });
  await expect(audio).toHaveAttribute("data-toques-concluidos", "1");
});

test("comanda extensa preserva texto e quebra páginas sem exceder o papel", async ({ page }, informacao) => {
  test.skip(informacao.project.name !== "chromium-desktop", "Paginação PDF usa o mesmo motor em todos os tamanhos de tela.");
  await prepararImpressao(page, "bh", true);
  await page.getByRole("button", { name: "Imprimir pedido BH-042" }).click();
  await expect(page.locator("html")).toHaveAttribute("data-impressoes-teste", "1");
  await page.emulateMedia({ media: "print" });
  const excedentes = await page.locator(".comanda-termica").evaluate((comanda) => {
    const limite = comanda.getBoundingClientRect();
    return [...comanda.querySelectorAll("*")].filter((elemento) => {
      const caixa = elemento.getBoundingClientRect();
      return caixa.right > limite.right + 1 || caixa.left < limite.left - 1;
    }).map((elemento) => elemento.tagName);
  });
  expect(excedentes).toEqual([]);
  await expect(page.locator(".item-comanda")).toHaveCount(18);
  await page.pdf({ path: informacao.outputPath("comanda-extensa-80mm.pdf"), width: "80mm", height: "240mm", displayHeaderFooter: false });
});
