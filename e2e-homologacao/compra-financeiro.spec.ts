import { expect, test } from "@playwright/test";
import { paraCentavos } from "../src/dominios/dinheiro/dinheiro";

interface Produto {
  id: number; nome: string; chave_foto: string; preco: string; venda_avulsa?: boolean;
  grupos_adicionais?: { minimo_selecoes: number }[];
}

test("compra simulada percorre checkout, confirmação, fila e financeiro", async ({ page, context }) => {
  const api = context.request;
  expect((await api.get("/api/autenticacao/csrf/")).status()).toBe(200);
  let csrf = (await context.cookies()).find((cookie) => cookie.name === "csrftoken")!.value;
  const entrada = await api.post("/api/autenticacao/entrar/", {
    headers: { "X-CSRFToken": csrf, Origin: process.env.ORIGEM_HOMOLOGACAO! },
    data: { identificador: process.env.USUARIO_PAINEL_HOMOLOGACAO, senha: process.env.SENHA_PAINEL_HOMOLOGACAO },
  });
  expect(entrada.status()).toBe(200);
  csrf = (await context.cookies()).find((cookie) => cookie.name === "csrftoken")!.value;
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  const urlFinanceiro = `/api/administracao/unidades/bh/relatorios/financeiro/?inicio=${dia}&fim=${dia}`;
  const anterior = await api.get(urlFinanceiro);
  expect(anterior.status()).toBe(200);
  const resumoAnterior = (await anterior.json()).resumo;
  const catalogo = await (await api.get("/api/unidades/bh/cardapio/?incluir_opcoes=1")).json();
  const produtos: Produto[] = catalogo.categorias.flatMap((categoria: { produtos: Produto[] }) => categoria.produtos);
  const produto = produtos.find((item) => item.venda_avulsa !== false && paraCentavos(item.preco) > 0
    && (item.grupos_adicionais ?? []).every((grupo) => grupo.minimo_selecoes === 0));
  expect(produto).toBeTruthy();

  await page.goto(`/bh/produto/${produto!.id}`);
  if (produto!.chave_foto) {
    const foto = page.getByRole("img", { name: produto!.nome, exact: true });
    await expect(foto).toBeVisible();
    await expect.poll(() => foto.evaluate((imagem: HTMLImageElement) => imagem.naturalWidth)).toBeGreaterThan(0);
  }
  await page.getByRole("button", { name: /Adicionar ao pedido/ }).click();
  await page.getByRole("link", { name: /Ver o pedido/ }).click();
  await page.getByRole("link", { name: "Finalizar pedido", exact: true }).click();
  await page.getByLabel("Seu nome").fill("Teste automatizado de homologação");
  await page.getByLabel("Telefone", { exact: true }).fill("31999990000");
  await page.getByLabel("Observação para a loja").fill("Pedido simulado para conferir fila e financeiro.");
  await page.getByRole("button", { name: "Criar pedido de teste" }).click();
  await expect(page).toHaveURL(/\/bh\/pedido\/[A-Za-z0-9_-]{24,64}$/);
  const codigo = new URL(page.url()).pathname.split("/").at(-1)!;
  const acompanhamento = page.getByRole("region", { name: "Acompanhamento do pedido" });
  await expect(acompanhamento.getByText("Aguardando pagamento", { exact: true })).toBeVisible();

  const pendente = await api.get(urlFinanceiro);
  expect((await pendente.json()).resumo).toEqual(resumoAnterior);
  await acompanhamento.getByRole("button", { name: "Simular pagamento aprovado" }).click();
  await expect(acompanhamento.getByText("Pedido confirmado", { exact: true })).toBeVisible();
  // Disparo simulado pelo navegador; não comprova papel na Epson física.
  const cozinha = await context.newPage();
  await cozinha.addInitScript(() => {
    window.print = () => window.dispatchEvent(new Event("afterprint"));
  });
  await cozinha.goto("/administracao/bh/cozinha");
  await expect.poll(async () => (await (await api.get(`/api/unidades/bh/pedidos/${codigo}/`)).json()).estado, { timeout: 120_000 }).toBe("em_preparo");
  await cozinha.close();
  await acompanhamento.getByRole("button", { name: "Atualizar pedido" }).click();
  await expect(acompanhamento.getByText("Em preparo", { exact: true })).toBeVisible();
  const pedido = await (await api.get(`/api/unidades/bh/pedidos/${codigo}/`)).json();
  expect(pedido.pagamento.estado).toBe("aprovado");

  const financeiro = await (await api.get(urlFinanceiro)).json();
  expect(financeiro.dados_simulados).toBe(true);
  expect(financeiro.resumo.pedidos_validos).toBe(resumoAnterior.pedidos_validos + 1);
  expect(paraCentavos(financeiro.resumo.faturamento_confirmado)).toBe(
    paraCentavos(resumoAnterior.faturamento_confirmado) + paraCentavos(pedido.total),
  );
  const repetida = await api.post(`/api/unidades/bh/pedidos/${codigo}/simular-pagamento/`, { data: {} });
  expect(repetida.status()).toBe(200);
  expect((await (await api.get(urlFinanceiro)).json()).resumo).toEqual(financeiro.resumo);

  const fila = await (await api.get("/api/administracao/unidades/bh/pedidos/")).json();
  const operacional = fila.pedidos.find((item: { numero: string }) => item.numero === pedido.numero);
  expect(operacional.estado).toBe("em_preparo");
  for (const estado of ["pronto", "concluido"]) {
    const alteracao = await api.patch(`/api/administracao/unidades/bh/pedidos/${operacional.id}/estado/`, {
      headers: { "X-CSRFToken": csrf, Origin: process.env.ORIGEM_HOMOLOGACAO! }, data: { estado },
    });
    expect(alteracao.status()).toBe(200);
  }
  await acompanhamento.getByRole("button", { name: "Atualizar pedido" }).click();
  await expect(acompanhamento.getByText("Pedido concluído", { exact: true })).toBeVisible();
  await page.goto("/administracao/bh/financeiro");
  await expect(page.getByText("Ambiente de testes: os valores são simulados.")).toBeVisible();
  console.log("Compra simulada confirmada, contabilizada uma vez e concluída na fila.");
});

test("todas as fotos cadastradas estão disponíveis no ambiente", async ({ request }) => {
  test.setTimeout(240_000);
  const resposta = await request.get("/api/unidades/bh/cardapio/");
  expect(resposta.status()).toBe(200);
  const catalogo = await resposta.json();
  const produtos: Produto[] = catalogo.categorias.flatMap((categoria: { produtos: Produto[] }) => categoria.produtos);
  const fotos = [...new Set(produtos.map((produto) => produto.chave_foto).filter(Boolean))];
  expect(fotos.length).toBeGreaterThan(0);
  for (const chave of fotos) {
    const caminho = chave.startsWith("envios/")
      ? `/api/unidades/bh/fotos/${chave.split("/").at(-1)}` : `/cardapio/${chave}`;
    const foto = await request.get(caminho, { timeout: 15_000 });
    expect(foto.status(), caminho).toBe(200);
    expect(foto.headers()["content-type"], caminho).toMatch(/^image\//);
    await foto.dispose();
  }
  console.log(`${fotos.length} fotos cadastradas conferidas via HTTPS.`);
});
