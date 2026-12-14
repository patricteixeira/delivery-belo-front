import { render, screen } from "@testing-library/react";
import { expect, it, vi } from "vitest";
import { CartaoPedido } from "./cartao-pedido";
import { ComandaTermica } from "./comanda-termica";
import type { PedidoAdministrativo } from "./tipos";

const pedido: PedidoAdministrativo = {
  id: 42, numero: "BH-042", estado: "em_preparo", tipo_entrega: "retirada",
  cliente: { nome: "Maria", telefone: "31999990000" }, endereco: null,
  observacoes: "", valores: { subtotal: "30.00", desconto: "0.00", taxa_entrega: "0.00", total: "30.00" },
  tempo_estimado_min: 20,
  itens: [{ id: 1, nome: "Café", preco_unitario: "12.00", quantidade: 2, observacao: "", adicionais: [{ id: 2, nome: "Leite", acrescimo_preco: "3.00" }] }],
  criado_em: "2026-10-05T12:00:00-03:00", atualizado_em: "2026-10-05T12:00:00-03:00",
};

it("a cozinha também marca pronto", () => {
  render(<CartaoPedido pedido={pedido} papel="atendente" online emMutacao={false}
    alterarEstado={vi.fn()} imprimir={vi.fn()} imprimindo={false} impressaoAutomatica reenviarComanda={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Marcar como pronto o pedido BH-042" })).toBeInTheDocument();
  expect(screen.queryByText(/A gerência confirma quando estiver pronto/)).not.toBeInTheDocument();
});

it("a gerência dispara pronto", () => {
  render(<CartaoPedido pedido={pedido} papel="gerente_unidade" online emMutacao={false}
    alterarEstado={vi.fn()} imprimir={vi.fn()} imprimindo={false} impressaoAutomatica reenviarComanda={vi.fn()} />);
  expect(screen.getByRole("button", { name: "Marcar como pronto o pedido BH-042" })).toBeInTheDocument();
});

it("a comanda traz o total da linha com adicionais antes do nome do produto", () => {
  render(<ComandaTermica pedido={pedido} nomeUnidade="Belô Café BH" />);
  expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent(/^R\$\s*30,00\s+2 × Café$/);
});

it("a composição informa o item original substituído", () => {
  render(<CartaoPedido pedido={{ ...pedido, itens: [{ ...pedido.itens[0]!, ajuste: {
    tipo: "troca", nome_original: "Espresso", motivo: "Troca acordada por telefone",
    devolucao_estado: null, valor_devolucao: "0.00", dados_simulados: true,
  } }] }} papel="atendente" online emMutacao={false} alterarEstado={vi.fn()}
    imprimir={vi.fn()} imprimindo={false} impressaoAutomatica reenviarComanda={vi.fn()} />);
  expect(screen.getByText("Substitui Espresso")).toBeInTheDocument();
});

it("a segunda via de pedido cancelado preserva os itens históricos", () => {
  render(<ComandaTermica pedido={{ ...pedido, estado: "cancelado" }} nomeUnidade="Belô Café BH" segundaVia />);
  expect(screen.getByRole("heading", { level: 3 })).toHaveTextContent("2 × Café");
  expect(screen.getByText("NÃO INICIAR PREPARO")).toBeInTheDocument();
});

it("aguarda a saída informada pelo iFood sem oferecer saída manual", () => {
  render(<CartaoPedido pedido={{ ...pedido, estado: "pronto", tipo_entrega: "entrega",
    entrega_ifood: { estado: "solicitada", ocorrencia: "" } }} papel="atendente" online
    emMutacao={false} alterarEstado={vi.fn()} imprimir={vi.fn()} imprimindo={false}
    impressaoAutomatica reenviarComanda={vi.fn()} />);
  expect(screen.queryByRole("button", { name: /Marcar saída/ })).toBeNull();
});
