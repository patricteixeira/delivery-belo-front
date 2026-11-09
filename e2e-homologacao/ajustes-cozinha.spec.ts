import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { abrirEstacaoHomologacao } from "./estacao-cozinha";
import { entrarNoPainel } from "./autenticacao";

interface ProdutoSimples {
  id: number;
  nome: string;
  preco: string;
  venda_avulsa?: boolean;
  grupos_adicionais?: { minimo_selecoes: number }[];
}

test("cozinha bloqueia itens; gerência troca e solicita Pix com comanda corrigida", async ({ page, context }) => {
  test.setTimeout(240_000);
  const api = context.request;
  const origem = process.env.ORIGEM_HOMOLOGACAO!;
  await api.get("/api/autenticacao/csrf/");
  const cabecalhos = async () => ({
    "X-CSRFToken": (await context.cookies()).find(cookie => cookie.name === "csrftoken")!.value,
    Origin: origem,
  });
  const entrar = (identificador: string, senha: string) => entrarNoPainel(context, identificador, senha);
  await entrar("cozinha", process.env.SENHA_COZINHA_HOMOLOGACAO!);
  const publico = await (await api.get("/api/unidades/bh/cardapio/?incluir_opcoes=1")).json();
  expect(publico.categorias.map((categoria: { nome: string }) => categoria.nome))
    .not.toEqual(expect.arrayContaining(["Entrada", "PRATOS", "SOBREMESA", "Drinks clássicos"]));
  for (const nome of ["Entrada", "PRATOS", "SOBREMESA", "Drinks clássicos"]) {
    expect(publico.categorias.some((categoria: { nome: string }) => categoria.nome === nome)).toBe(false);
  }
  const simples: ProdutoSimples[] = publico.categorias
    .flatMap((categoria: { produtos: ProdutoSimples[] }) => categoria.produtos)
    .filter((produto: ProdutoSimples) => produto.venda_avulsa !== false && Number(produto.preco) > 0
      && (produto.grupos_adicionais ?? []).every(grupo => grupo.minimo_selecoes === 0));
  const original = simples.find(produto => simples.some(outro => outro.id !== produto.id && outro.preco === produto.preco))!;
  expect(original).toBeTruthy();
  const substituto = simples.find(produto => produto.id !== original.id && produto.preco === original.preco)!;

  await page.goto("/administracao/bh/disponibilidade-cardapio");
  await page.getByLabel("Buscar produto").fill(original.nome);
  try {
    await page.getByRole("button", { name: `Bloquear ${original.nome}`, exact: true }).click();
    await expect(page.getByRole("button", { name: `Liberar ${original.nome}`, exact: true })).toBeVisible();
    const bloqueado = await (await api.get("/api/unidades/bh/cardapio/")).json();
    expect(bloqueado.categorias.flatMap((categoria: { produtos: { id: number }[] }) => categoria.produtos)
      .some((produto: { id: number }) => produto.id === original.id)).toBe(false);
  } finally {
    expect((await api.patch(`/api/administracao/unidades/bh/produtos/${original.id}/disponibilidade/`, {
      headers: await cabecalhos(), data: { disponivel: true },
    })).status()).toBe(200);
  }
  const nomeClienteTeste = `Teste de troca e Pix ${randomUUID().slice(0, 8)}`;
  const compra = await api.post("/api/pedidos/", {
    headers: await cabecalhos(), data: {
      slug_unidade: "bh", tipo_entrega: "retirada", cliente_nome: nomeClienteTeste,
      cliente_telefone: "31999990000", chave_checkout: randomUUID(),
      itens: [1, 2].map(() => ({ produto_id: original.id, quantidade: 1 })),
    },
  });
  expect(compra.status()).toBe(201);
  const criado = await compra.json();
  expect((await api.post(`/api/unidades/bh/pedidos/${criado.codigo_publico}/simular-pagamento/`)).status()).toBe(200);
  const fila = (await (await api.get("/api/administracao/unidades/bh/pedidos/")).json()).pedidos;
  const pedidoId = fila.find((pedido: { numero: string; cliente: { nome: string } }) =>
    pedido.numero === criado.numero && pedido.cliente.nome === nomeClienteTeste).id;
  const estacao = await abrirEstacaoHomologacao(context);
  const consultar = async () => (await (await api.get(`/api/administracao/unidades/bh/pedidos/historico/${pedidoId}/`)).json());
  try {
    await expect.poll(async () => (await consultar()).estado, { timeout: 120_000 }).toBe("em_preparo");
    expect((await api.patch(`/api/administracao/unidades/bh/pedidos/${pedidoId}/estado/`, {
      headers: await cabecalhos(), data: { estado: "pronto" },
    })).status()).toBe(403);
    await api.post("/api/autenticacao/sair/", { headers: await cabecalhos() });
    await entrar("gerencia", process.env.SENHA_GERENCIA_HOMOLOGACAO!);
    await page.goto("/administracao/bh/pedidos");
    const cartao = page.locator(".cartao-pedido").filter({ has: page.locator(`#cliente-${pedidoId}`) });
    await cartao.getByRole("button", { name: "Trocar item ou devolver pagamento" }).click();
    await cartao.getByLabel("Produto substituto").selectOption(String(substituto.id));
    await cartao.getByLabel("Motivo e acordo com o cliente").fill("Troca combinada no cenário de teste");
    await cartao.getByLabel("Conversei com o cliente e confirmei esta solução").check();
    await cartao.getByRole("button", { name: "Confirmar troca", exact: true }).click();
    await expect.poll(async () => {
      const pedido = await consultar();
      return pedido.revisao_comanda >= 2 && !pedido.impressao_pendente && pedido.itens[0].nome === substituto.nome;
    }, { timeout: 120_000 }).toBe(true);

    await cartao.getByRole("button", { name: "Trocar item ou devolver pagamento" }).click();
    await cartao.getByLabel("Devolver no meio de pagamento original", { exact: true }).check();
    await cartao.getByLabel("Motivo e acordo com o cliente").fill("Cliente de teste preferiu devolução");
    await cartao.getByLabel("Conversei com o cliente e confirmei esta solução").check();
    await cartao.getByRole("button", { name: "Solicitar devolução", exact: true }).click();
    await expect.poll(async () => (await consultar()).devolucoes[0]?.estado, { timeout: 60_000 }).toBe("concluida");
    await expect.poll(async () => (await consultar()).impressao_pendente, { timeout: 60_000 }).toBe(false);
    await expect(cartao).toContainText("simulação, sem transferência real");
    // A segunda linha restante é retirada; o saldo integral deve voltar sem duplicação.
    await cartao.getByRole("button", { name: "Trocar item ou devolver pagamento" }).click();
    await cartao.getByLabel("Motivo e acordo com o cliente").fill("Último item indisponível no teste");
    await cartao.getByLabel("Conversei com o cliente e confirmei esta solução").check();
    await cartao.getByRole("button", { name: "Solicitar devolução", exact: true }).click();
    await expect.poll(async () => {
      const pedido = await consultar();
      return pedido.estado === "cancelado" && pedido.devolucoes.length === 2
        && pedido.devolucoes.every((devolucao: { estado: string }) => devolucao.estado === "concluida")
        && !pedido.impressao_pendente;
    }, { timeout: 120_000 }).toBe(true);
    const final = await consultar();
    expect(final.devolucoes.reduce((soma: number, devolucao: { valor: string }) => soma + Math.round(Number(devolucao.valor) * 100), 0))
      .toBe(Math.round(Number(final.valores.total) * 100));
    expect(final.eventos.filter((evento: { tipo: string }) => evento.tipo === "preparo_iniciado")).toHaveLength(1);
    const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
    await page.goto(`/administracao/bh/historico?inicio=${dia}&fim=${dia}&pedido=${pedidoId}`);
    await expect(page.getByRole("region", { name: "Devoluções Pix" })).toContainText("confirmada pelo provedor");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth + 1)).toBe(true);
  } finally { await estacao.close(); }
  console.log("Bloqueio, permissão de pronto, troca, comandas corrigidas e devolução simulada integral conferidos online.");
});
