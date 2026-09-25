import { render, screen, waitFor } from "@testing-library/react";
import usuario from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FinalizarPedido } from "./finalizar-pedido";
import { criarPedidoBh } from "./checkout";
import { ProvedorCarrinho, useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { gravarCarrinhoArmazenado } from "@/dominios/carrinho/armazenamento-carrinho";
import type { InformacoesUnidade, CardapioPublico } from "@/dominios/cardapio-publico/tipos";

const navegar = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push: navegar }) }));
vi.mock("./checkout", async (original) => ({
  ...await original<typeof import("./checkout")>(), criarPedidoBh: vi.fn(),
}));

const informacoes: InformacoesUnidade = {
  nome: "BH", slug: "bh", endereco: {}, horarios_funcionamento: [], aberto_agora: true,
  atendimento: { aceita_retirada: true, aceita_entrega: true, tempo_estimado_retirada_min: 20, tempo_estimado_entrega_min: 40 },
  frete: { modo: "fixo", valor: "5.00", faixas: [] },
};
const cardapio: CardapioPublico = { unidade: { nome: "BH", slug: "bh" }, categorias: [
  { id: 1, nome: "Café", ordem: 0, produtos: [{ id: 1, nome: "Espresso", preco: "10.00", descricao: "", ordem: 0, chave_foto: "", grupos_adicionais: [] }] },
] };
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
beforeEach(() => { localStorage.clear(); sessionStorage.clear(); vi.clearAllMocks(); });

describe("finalização do pedido", () => {
  it("cria retirada, limpa somente após sucesso e abre o acompanhamento", async () => {
    vi.mocked(criarPedidoBh).mockResolvedValue({ codigo_publico: "a".repeat(24) });
    montar();
    await preencher();
    await usuario.click(screen.getByRole("button", { name: "Criar pedido de teste" }));
    await waitFor(() => expect(navegar).toHaveBeenCalledWith("/bh/pedido/" + "a".repeat(24)));
    expect(criarPedidoBh).toHaveBeenCalledWith(expect.objectContaining({
      cliente_nome: "Pessoa Teste", cliente_telefone: "31999990000",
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
