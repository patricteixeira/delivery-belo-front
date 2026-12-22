import { act, render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinalizarPedido } from "./finalizar-pedido";
import { cotarPedidoBh, criarPedidoBh } from "./checkout";
import { consultarCliente, esquecerCliente } from "@/dominios/clientes/api-cliente";
import { ProvedorCarrinho, useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import type { InformacoesUnidade, CardapioPublico } from "@/dominios/cardapio-publico/tipos";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

const navegar = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: navegar }) }));
vi.mock("next/script", () => ({ default: () => null }));
vi.mock("@/dominios/clientes/api-cliente", () => ({ consultarCliente: vi.fn(), esquecerCliente: vi.fn() }));
vi.mock("./checkout", async (original) => ({
  ...await original<typeof import("./checkout")>(), criarPedidoBh: vi.fn(), cotarPedidoBh: vi.fn(),
}));

const informacoes: InformacoesUnidade = {
  nome: "BH", slug: "bh", endereco: {}, horarios_funcionamento: [], aberto_agora: true,
  atendimento: { aceita_retirada: true, aceita_entrega: true, tempo_estimado_retirada_min: 20, tempo_estimado_entrega_min: 40 },
  frete: { modo: "fixo", valor: "5.00", faixas: [] },
};
const cardapio: CardapioPublico = { unidade: { nome: "BH", slug: "bh" }, categorias: [
  { id: 1, nome: "Café", ordem: 0, produtos: [{ id: 1, nome: "Espresso", preco: "10.00", descricao: "", ordem: 0, chave_foto: "", grupos_adicionais: [] }] },
] };
const enderecoCasa = { cep: "30130-174", logradouro: "Rua Sergipe", numero: "1329", bairro: "Savassi", cidade: "Belo Horizonte", complemento: "Portaria" };
const enderecoTrabalho = { ...enderecoCasa, logradouro: "Rua da Bahia", numero: "400", complemento: "Recepção" };
const idCasa = "6a743bcb-c52d-4544-bf11-9dc37752ee07";
const idTrabalho = "f2e6f64b-03cc-40c8-87d0-d7f7919f88ef";
function lembrarDoisEnderecos() {
  vi.mocked(consultarCliente).mockResolvedValue({
    nome: "Cliente recorrente", telefone: "+5531999990000", tipo_entrega: "entrega", endereco: enderecoCasa,
    enderecos: [{ id: idCasa, endereco: enderecoCasa }, { id: idTrabalho, endereco: enderecoTrabalho }],
  });
}
function Quantidade() { return <span data-testid="quantidade">{useCarrinho().quantidadeTotal}</span>; }
function montar(info = informacoes, card = cardapio) {
  gravarCarrinhoArmazenado("bh", [{
    linha_id: "1||", produto_id: 1, quantidade: 2, adicionais_ids: [], observacao: "Sem açúcar",
    exibicao: { nome: "Espresso", preco: "10.00", adicionais: [] },
  }]);
  return render(<ProvedorCarrinho slugUnidade="bh">
    <FinalizarPedido informacoes={info} cardapio={card} /><Quantidade />
  </ProvedorCarrinho>);
}
async function preencher() {
  await usuario.type(screen.getByLabelText("Seu nome"), "Pessoa Teste");
  await usuario.type(screen.getByLabelText("Telefone"), "31999990000");
}
beforeEach(() => {
  localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks();
  vi.mocked(consultarCliente).mockResolvedValue(null);
  vi.mocked(esquecerCliente).mockResolvedValue(undefined);
});

describe("finalização do pedido", () => {
  it("confirma o cupom de frete grátis junto com a primeira compra", async () => {
    lembrarDoisEnderecos();
    vi.mocked(cotarPedidoBh).mockResolvedValue({
      subtotal: "20.00", taxa_entrega: "0.00", desconto: "2.00", total: "18.00",
      tempo_estimado_min: 25, cupom_codigo: "VEMBELO", cupom_frete_gratis: true, desconto_primeira_compra: true,
    });
    montar({ ...informacoes, cupom_promocional_disponivel: true, frete: { ...informacoes.frete, modo: "por_distancia" } });
    await screen.findByLabelText("Endereço de entrega");
    await usuario.type(screen.getByLabelText("Código do cupom"), "vembelo");
    await usuario.click(screen.getByRole("button", { name: "Aplicar cupom" }));
    expect(await screen.findByText("Frete grátis com o cupom VEMBELO.")).toBeInTheDocument();
    expect(screen.getByTestId("total-checkout")).toHaveTextContent("18,00");
    expect(screen.getByText(/Desconto de primeira compra/)).toBeInTheDocument();
  });

  it("confere o frete por trajeto e invalida a cotação ao mudar de endereço", async () => {
    lembrarDoisEnderecos();
    vi.mocked(cotarPedidoBh).mockResolvedValue({
      subtotal: "20.00", taxa_entrega: "7.99", desconto: "0.00", total: "27.99", tempo_estimado_min: 23, cupom_codigo: "",
    });
    montar({ ...informacoes, frete: { ...informacoes.frete, modo: "por_distancia" } });
    expect(await screen.findByLabelText("Endereço de entrega")).toHaveValue(idCasa);
    await usuario.click(screen.getByRole("button", { name: "Calcular entrega" }));
    expect(await screen.findByTestId("total-checkout")).toHaveTextContent("27,99");
    expect(screen.getByText(/prazo previsto: 23 minutos/i)).toBeInTheDocument();
    await usuario.selectOptions(screen.getByLabelText("Endereço de entrega"), idTrabalho);
    expect(screen.queryByTestId("total-checkout")).not.toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Criar pedido de teste" })).toBeDisabled();
  });

  it("aplica automaticamente o desconto aos produtos ao informar o telefone", async () => {
    vi.mocked(cotarPedidoBh).mockResolvedValue({
      subtotal: "20.00", taxa_entrega: "0.00", desconto: "2.00", total: "18.00",
      tempo_estimado_min: 20, cupom_codigo: "", desconto_primeira_compra: true,
    });
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "c".repeat(24) });
    montar({ ...informacoes, desconto_primeira_compra_automatico: true });
    await preencher();
    expect(screen.queryByLabelText("Código do cupom")).not.toBeInTheDocument();
    await waitFor(() => expect(screen.getByTestId("total-checkout")).toHaveTextContent("18,00"));
    expect(screen.getByText(/desconto de primeira compra/i)).toBeInTheDocument();
    expect(vi.mocked(cotarPedidoBh).mock.calls[0]?.[0]).not.toHaveProperty("cupom_codigo");
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      total_conferido: "18.00",
    })));
    expect(vi.mocked(criarPedidoBh).mock.calls[0]?.[0]).not.toHaveProperty("cupom_codigo");
  });

  it("aplica o cupom pelo servidor e confere o total com desconto ao pagar", async () => {
    vi.mocked(cotarPedidoBh).mockResolvedValue({
      subtotal: "20.00", taxa_entrega: "0.00", desconto: "2.00", total: "18.00", tempo_estimado_min: 20, cupom_codigo: "BELO10",
    });
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "c".repeat(24) });
    montar({ ...informacoes, cupom_primeira_compra_disponivel: true });
    await preencher();
    await usuario.type(screen.getByLabelText("Código do cupom"), "belo10");
    await usuario.click(screen.getByRole("button", { name: "Aplicar cupom" }));
    await waitFor(() => expect(screen.getByTestId("total-checkout")).toHaveTextContent("18,00"));
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      cupom_codigo: "BELO10", total_conferido: "18.00",
    })));
  });

  it("envia somente o cartão criptografado ao pagar com PagBank", async () => {
    const encryptCard = vi.fn().mockReturnValue({ encryptedCard: "cartao-criptografado" });
    vi.stubGlobal("PagSeguro", { encryptCard });
    try {
      vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "p".repeat(24) });
      montar({ ...informacoes, pagamento: { provedor: "pagbank", chave_publica_cartao: "chave", sandbox: true } });
      await preencher();
      await usuario.type(screen.getByLabelText("CPF"), "52998224725");
      await usuario.type(screen.getByLabelText("E-mail"), "teste@example.com");
      await usuario.click(screen.getByLabelText("Cartão de crédito"));
      await usuario.type(screen.getByLabelText("Nome no cartão"), "Pessoa Teste");
      await usuario.type(screen.getByLabelText("Número do cartão"), "4111111111111111");
      await usuario.type(screen.getByLabelText("Validade (MM/AAAA)"), "12/2030");
      await usuario.type(screen.getByLabelText("Código de segurança"), "123");
      await usuario.click(screen.getByRole("button", { name: "Pagar pedido" }));
      await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledOnce());
      const entrada = vi.mocked(criarPedidoBh).mock.calls[0]?.[0];
      expect(entrada?.dados_pagamento).toEqual({
        metodo: "cartao_credito", cpf: "52998224725", email: "teste@example.com",
        cartao_criptografado: "cartao-criptografado",
      });
      expect(JSON.stringify(entrada)).not.toContain("4111111111111111");
      expect(JSON.stringify(sessionStorage)).not.toContain("cartao-criptografado");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("mantém a chave de cobrança do PagBank após um limite de tentativas", async () => {
    vi.mocked(criarPedidoBh).mockRejectedValueOnce(new TypeError("resposta perdida"))
      .mockRejectedValueOnce(new ErroApi({ status: 429, codigo: "LIMITE", mensagem: "Aguarde." }))
      .mockResolvedValueOnce({ codigo_publico: "a".repeat(24) });
    montar({ ...informacoes, pagamento: { provedor: "pagbank", chave_publica_cartao: "chave", sandbox: true } });
    await preencher();
    await usuario.type(screen.getByLabelText("CPF"), "52998224725");
    await usuario.type(screen.getByLabelText("E-mail"), "teste@example.com");
    await usuario.click(screen.getByRole("button", { name: "Pagar pedido" }));
    await usuario.click(await screen.findByRole("button", { name: "Tentar novamente" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Aguarde.");
    await usuario.click(screen.getByRole("button", { name: "Tentar novamente" }));
    const chaves = vi.mocked(criarPedidoBh).mock.calls.map(([entrada]) => entrada.chave_checkout);
    expect(chaves).toHaveLength(3);
    expect(new Set(chaves).size).toBe(1);
  });

  it.each([
    ["31993086505", "+55 31 993086505"],
    ["(31) 99308-6505", "+55 31 993086505"],
    ["+5531993086505", "+55 31 993086505"],
    ["5531993086505", "+55 31 993086505"],
    ["+55 31 993086505", "+55 31 993086505"],
    ["55993086505", "+55 55 993086505"],
    ["3132221234", "+55 31 32221234"],
    ["31993", "31993"],
    ["+1 202 555 0123", "+1 202 555 0123"],
  ])("formata o telefone %s ao sair do campo sem alterar seus dígitos", async (entrada, esperado) => {
    montar();
    const telefone = screen.getByLabelText("Telefone");
    await usuario.type(telefone, entrada);
    await usuario.tab();
    expect(telefone).toHaveValue(esperado);
    await usuario.clear(telefone);
    await usuario.tab();
    expect(telefone).toHaveValue("");
  });

  it("preenche os dados lembrados, permite corrigir e não grava dados pessoais no navegador", async () => {
    vi.mocked(consultarCliente).mockResolvedValue({ nome: "Cliente recorrente", telefone: "+5531999990000", tipo_entrega: "entrega", endereco: {
      cep: "30130-174", logradouro: "Rua Sergipe", numero: "1329", bairro: "Savassi", cidade: "Belo Horizonte", complemento: "Portaria",
    } });
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();
    await waitFor(() => expect(screen.getByLabelText("Seu nome")).toHaveValue("Cliente recorrente"));
    expect(screen.getByLabelText("Telefone")).toHaveValue("+55 31 999990000");
    expect(screen.getByLabelText("Rua ou avenida")).toHaveValue("Rua Sergipe");
    await usuario.clear(screen.getByLabelText("Número"));
    await usuario.type(screen.getByLabelText("Número"), "1331");
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({ lembrar_cliente: true, endereco: expect.objectContaining({ numero: "1331" }) })));
    expect(JSON.stringify(localStorage)).not.toMatch(/Sergipe|recorrente|31999990000/);
    expect(JSON.stringify(sessionStorage)).not.toMatch(/Sergipe|recorrente|31999990000/);
  });

  it("usa o endereço habitual com um clique, sem abrir o formulário do endereço", async () => {
    lembrarDoisEnderecos();
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();

    expect(await screen.findByLabelText("Endereço de entrega")).toHaveValue(idCasa);
    expect(screen.queryByLabelText("CEP")).not.toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));

    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      lembrar_cliente: true, endereco: enderecoCasa, endereco_salvo_id: idCasa,
    })));
  });

  it("permite escolher e editar outro endereço, mantendo o endereço habitual disponível", async () => {
    lembrarDoisEnderecos();
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();

    const enderecos = await screen.findByLabelText("Endereço de entrega");
    await usuario.selectOptions(enderecos, idTrabalho);
    expect(screen.getByRole("option", { name: /Rua Sergipe/ })).toBeInTheDocument();
    await usuario.click(screen.getByRole("button", { name: "Editar endereço" }));
    expect(screen.getByLabelText("Rua ou avenida")).toHaveValue("Rua da Bahia");
    expect(screen.getByLabelText("Número")).toHaveValue("400");
    await usuario.clear(screen.getByLabelText("Número"));
    await usuario.type(screen.getByLabelText("Número"), "402");
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));

    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      endereco: { ...enderecoTrabalho, numero: "402" }, endereco_salvo_id: idTrabalho,
    })));
  });

  it("permite adicionar um endereço novo sem gerar uma edição no endereço habitual", async () => {
    lembrarDoisEnderecos();
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();

    await usuario.click(await screen.findByRole("button", { name: "Adicionar endereço" }));
    expect(screen.getByLabelText("Rua ou avenida")).toHaveValue("");
    expect(screen.getByLabelText("Endereço de entrega")).toHaveValue("");
    for (const [rotulo, valor] of [
      ["CEP", "30130-011"], ["Rua ou avenida", "Avenida Afonso Pena"], ["Número", "700"],
      ["Bairro", "Centro"], ["Cidade", "Belo Horizonte"],
    ]) await usuario.type(screen.getByLabelText(rotulo!), valor!);
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));

    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      endereco: expect.objectContaining({ logradouro: "Avenida Afonso Pena", numero: "700" }),
    })));
    expect(vi.mocked(criarPedidoBh).mock.calls[0]?.[0]).not.toHaveProperty("endereco_salvo_id");
  });

  it("aceita o cadastro vindo do bot, só com o telefone do WhatsApp", async () => {
    vi.mocked(consultarCliente).mockResolvedValue({ nome: "", telefone: "+5531999990000", tipo_entrega: "entrega", endereco: {} });
    montar();
    await waitFor(() => expect(screen.getByLabelText("Telefone")).toHaveValue("+55 31 999990000"));
    expect(screen.getByLabelText("Seu nome")).toHaveValue("");
    expect(screen.getByLabelText(/Lembrar meus dados/)).not.toBeChecked();
  });

  it("guarda os dados de uma primeira compra somente quando a pessoa escolhe lembrar", async () => {
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();

    const lembrar = screen.getByLabelText(/Lembrar meus dados/);
    expect(lembrar).not.toBeChecked();
    await usuario.click(lembrar);
    await preencher();
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));

    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({ lembrar_cliente: true })));
  });

  it("continua sem atualizar endereço salvo quando a pessoa desmarca a opção de lembrar", async () => {
    lembrarDoisEnderecos();
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "d".repeat(24) });
    montar();

    expect(await screen.findByLabelText("Endereço de entrega")).toHaveValue(idCasa);
    await usuario.click(screen.getByLabelText(/Lembrar meus dados/));
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));

    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      lembrar_cliente: false, endereco: enderecoCasa,
    })));
    expect(vi.mocked(criarPedidoBh).mock.calls[0]?.[0]).not.toHaveProperty("endereco_salvo_id");
  });

  it("esquece o dispositivo e limpa os dados preenchidos", async () => {
    vi.mocked(consultarCliente).mockResolvedValue({ nome: "Cliente recorrente", telefone: "+5531999990000", tipo_entrega: "retirada", endereco: {} });
    montar();
    await usuario.click(await screen.findByRole("button", { name: "Esquecer meus dados neste dispositivo" }));
    await waitFor(() => expect(esquecerCliente).toHaveBeenCalledOnce());
    expect(screen.getByLabelText("Seu nome")).toHaveValue("");
    expect(screen.getByLabelText("Telefone")).toHaveValue("");
    expect(screen.getByLabelText(/Lembrar meus dados/)).not.toBeChecked();
  });

  it("não substitui o que o cliente já digitou quando a consulta demora", async () => {
    let resolver!: (valor: Awaited<ReturnType<typeof consultarCliente>>) => void;
    vi.mocked(consultarCliente).mockReturnValue(new Promise((resolve) => { resolver = resolve; }));
    montar();
    await usuario.type(screen.getByLabelText("Seu nome"), "Nome digitado");
    await act(async () => { resolver({ nome: "Nome antigo", telefone: "+5531999990000", tipo_entrega: "entrega", endereco: {} }); });
    await waitFor(() => expect(consultarCliente).toHaveBeenCalled());
    expect(screen.getByLabelText("Seu nome")).toHaveValue("Nome digitado");
  });

  it("cria retirada, limpa somente após sucesso e abre o acompanhamento", async () => {
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "a".repeat(24) });
    montar();
    await preencher();
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(navegar).toHaveBeenCalledWith("/bh/pedido/" + "a".repeat(24)));
    expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      cliente_nome: "Pessoa Teste", cliente_telefone: "+55 31 999990000",
      tipo_entrega: "retirada", total_conferido: "20.00",
      itens: [{ produto_id: 1, quantidade: 2, adicionais_ids: [], observacao: "Sem açúcar" }],
    }));
    expect(screen.getByTestId("quantidade")).toHaveTextContent("0");
  });

  it("preserva carrinho e a mesma tentativa quando a resposta se perde", async () => {
    vi.mocked(criarPedidoBh).mockRejectedValueOnce(new TypeError("rede"))
      .mockResolvedValueOnce({ codigo_publico: "b".repeat(24) });
    montar();
    await preencher();
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    expect(await screen.findByRole("alert")).toHaveTextContent("mesma tentativa");
    expect(screen.getByTestId("quantidade")).toHaveTextContent("2");
    await usuario.click(screen.getByRole("button", { name: "Tentar novamente" }));
    await waitFor(() => expect(navegar).toHaveBeenCalled());
    expect(vi.mocked(criarPedidoBh).mock.calls[1]![0]).toEqual(vi.mocked(criarPedidoBh).mock.calls[0]![0]);
  });

  it("exige endereço na entrega e inclui o frete no total conferido", async () => {
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "c".repeat(24) });
    montar();
    await preencher();
    await usuario.click(screen.getByLabelText("Entrega"));
    expect(screen.getByTestId("total-checkout")).toHaveTextContent("25,00");
    for (const [rotulo, valor] of [
      ["CEP", "30130-174"], ["Rua ou avenida", "Rua Sergipe"], ["Número", "1329"],
      ["Bairro", "Savassi"], ["Cidade", "Belo Horizonte"],
    ]) await usuario.type(screen.getByLabelText(rotulo!), valor!);
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(criarPedidoBh).toHaveBeenCalled());
    expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      tipo_entrega: "entrega", total_conferido: "25.00",
      endereco: expect.objectContaining({ cep: "30130-174", numero: "1329" }),
    }));
  });

  it("impede envio quando a casa está fechada", () => {
    montar({ ...informacoes, aberto_agora: false });
    expect(screen.getByRole("button", { name: "Criar pedido de teste" })).toBeDisabled();
    expect(screen.getByText(/fechada para novos pedidos/i)).toBeInTheDocument();
  });

  it("exige voltar ao carrinho quando preço ou opções mudaram", () => {
    montar(informacoes, { ...cardapio, categorias: [] });
    expect(screen.getByRole("button", { name: "Criar pedido de teste" })).toBeDisabled();
    expect(screen.getByText(/confira os itens no carrinho/i)).toBeInTheDocument();
  });
});

it("mantém a inscrição em ofertas opcional e fora do pagamento", async () => {
  montar();
  const cadastro = await screen.findByRole("link", {name:/Receber ofertas da Belô/});
  expect(cadastro).toHaveAttribute("href","/bh/novidades");
  expect(cadastro).toHaveAttribute("target","_blank");
});
