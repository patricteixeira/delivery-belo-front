import { randomUUID } from "node:crypto";
import { expect, test } from "@playwright/test";
import { abrirEstacaoHomologacao } from "./estacao-cozinha";
import { entrarNoPainel } from "./autenticacao";

test("segunda compra lembra endereço e link pessoal funciona em outro aparelho", async ({ page, context, browser }) => {
  test.setTimeout(180_000);
  const api = context.request;
  const origem = process.env.ORIGEM_HOMOLOGACAO!;
  await api.get("/api/autenticacao/csrf/");
  const csrf = () => context.cookies().then((cookies) => cookies.find((cookie) => cookie.name === "csrftoken")!.value);
  const catalogo = await (await api.get("/api/unidades/bh/cardapio/?incluir_opcoes=1")).json();
  const produto = catalogo.categorias.flatMap((categoria: { produtos: unknown[] }) => categoria.produtos)
    .find((item: { venda_avulsa?: boolean; preco: string; grupos_adicionais?: { minimo_selecoes: number }[] }) => item.venda_avulsa !== false
      && Number(item.preco) > 0 && (item.grupos_adicionais ?? []).every((grupo) => grupo.minimo_selecoes === 0));
  const nomeClienteTeste = `Cliente de teste recorrente ${randomUUID().slice(0, 8)}`;
  const endereco = { cep: "30130-174", logradouro: "Rua de Teste", numero: "100", bairro: "Savassi", cidade: "Belo Horizonte", complemento: "Portaria de teste" };
  const primeira = await api.post("/api/pedidos/", { headers: { "X-CSRFToken": await csrf(), Origin: origem }, data: {
    slug_unidade: "bh", tipo_entrega: "entrega", cliente_nome: nomeClienteTeste, cliente_telefone: "31988880000",
    endereco, lembrar_cliente: true, chave_checkout: randomUUID(), itens: [{ produto_id: produto.id, quantidade: 1 }],
  } });
  expect(primeira.status()).toBe(201);
  const primeiroPedido = await primeira.json();
  expect((await api.post(`/api/unidades/bh/pedidos/${primeiroPedido.codigo_publico}/simular-pagamento/`)).status()).toBe(200);
  const cookie = (await context.cookies()).find((item) => item.name === "belo_cliente_bh")!;
  expect(cookie.httpOnly).toBe(true); expect(cookie.secure).toBe(true);

  await page.goto("/bh");
  await expect(page.getByText("Olá, Cliente.")).toBeVisible();
  await page.goto(`/bh/produto/${produto.id}`);
  await page.getByRole("button", { name: /Adicionar ao pedido/ }).click();
  await page.getByRole("link", { name: /Ver o pedido/ }).click();
  await page.getByRole("link", { name: "Finalizar pedido", exact: true }).click();
  await expect(page.getByLabel("Seu nome")).toHaveValue(nomeClienteTeste);
  await expect(page.getByLabel("Telefone", { exact: true })).toHaveValue("+55 31 988880000");
  await page.getByRole("button", { name: "Editar endereço" }).click();
  await expect(page.getByLabel("Rua ou avenida")).toHaveValue("Rua de Teste");
  await expect(page.getByLabel("Número", { exact: true })).toHaveValue("100");
  await page.getByLabel("Número", { exact: true }).fill("102");
  await page.getByRole("button", { name: "Criar pedido de teste" }).click();
  await expect(page).toHaveURL(/\/bh\/pedido\/[A-Za-z0-9_-]{24,64}$/);
  const segundoCodigo = new URL(page.url()).pathname.split("/").at(-1)!;
  await page.getByRole("button", { name: "Simular pagamento aprovado" }).click();
  await expect(page.getByText("Pedido confirmado", { exact: true })).toBeVisible();
  expect((await (await api.get("/api/unidades/bh/cliente/")).json()).cliente.endereco.numero).toBe("102");
  expect(await page.evaluate(() => JSON.stringify({ ...localStorage, ...sessionStorage }))).not.toMatch(/Rua de Teste|31988880000|Cliente de teste/);

  await entrarNoPainel(context, process.env.USUARIO_PAINEL_HOMOLOGACAO!, process.env.SENHA_PAINEL_HOMOLOGACAO!);
  const cozinha = await abrirEstacaoHomologacao(context);
  try {
    for (const codigo of [primeiroPedido.codigo_publico, segundoCodigo]) {
      await expect.poll(async () => (await (await api.get(`/api/unidades/bh/pedidos/${codigo}/`)).json()).estado, { timeout: 120_000 }).toBe("em_preparo");
    }
  } finally { await cozinha.close(); }
  await page.getByRole("button", { name: "Atualizar pedido" }).click();
  await expect(page.getByText("Em preparo", { exact: true })).toBeVisible();
  const fila = (await (await api.get("/api/administracao/unidades/bh/pedidos/")).json()).pedidos;
  const segundo = await (await api.get(`/api/unidades/bh/pedidos/${segundoCodigo}/`)).json();
  const pedidos = [primeiroPedido, segundo].map((pedido) => fila.find((item: { numero: string; cliente: { nome: string } }) =>
    item.numero === pedido.numero && item.cliente.nome === nomeClienteTeste));
  expect(pedidos[0].endereco.numero).toBe("100");
  for (const pedido of pedidos) for (const estado of ["pronto", "concluido"]) {
    expect((await api.patch(`/api/administracao/unidades/bh/pedidos/${pedido.id}/estado/`, {
      headers: { "X-CSRFToken": await csrf(), Origin: origem }, data: { estado },
    })).status()).toBe(200);
  }
  const dia = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(new Date());
  await page.goto(`/administracao/bh/historico?inicio=${dia}&fim=${dia}&pedido=${pedidos[1].id}`);
  await page.getByRole("button", { name: "Gerar link pessoal para nova compra" }).click();
  const campo = page.getByLabel("Link pessoal do cliente");
  await expect(campo).toBeVisible();
  const link = await campo.inputValue();
  console.log(`::add-mask::${link}`);
  console.log(`::add-mask::${link.split("#cliente=")[1]}`);
  const outro = await browser.newContext({ baseURL: origem, httpCredentials: { username: "testes", password: process.env.SENHA_ACESSO_HOMOLOGACAO!, origin: origem, send: "always" } });
  try {
    expect((await (await outro.request.get("/api/unidades/bh/cliente/?telefone=31988880000")).json()).cliente).toBeNull();
    const novaPagina = await outro.newPage();
    await novaPagina.goto(link);
    await expect(novaPagina).toHaveURL(origem + "/bh");
    await novaPagina.goto(`/bh/produto/${produto.id}`);
    await novaPagina.getByRole("button", { name: /Adicionar ao pedido/ }).click();
    await novaPagina.getByRole("link", { name: /Ver o pedido/ }).click();
    await novaPagina.getByRole("link", { name: "Finalizar pedido", exact: true }).click();
    await novaPagina.getByRole("button", { name: "Editar endereço" }).click();
    await expect(novaPagina.getByLabel("Número", { exact: true })).toHaveValue("102");
    await novaPagina.getByRole("button", { name: "Esquecer meus dados neste dispositivo" }).click();
    await expect(novaPagina.getByLabel("Seu nome")).toHaveValue("");
    await novaPagina.reload();
    await expect(novaPagina.getByLabel("Telefone", { exact: true })).toHaveValue("");
    await novaPagina.goto(link);
    await expect(novaPagina.getByRole("alert").filter({ hasText: "expirou ou já foi usado" })).toBeVisible();
  } finally { await outro.close(); }
  console.log("Cliente lembrado na segunda compra, endereço editável, link de uso único e esquecimento conferidos.");
});
