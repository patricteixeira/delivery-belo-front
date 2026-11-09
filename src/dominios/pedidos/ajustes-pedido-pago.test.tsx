import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { AjustesPedidoPago } from "./ajustes-pedido-pago";
import type { PedidoAdministrativo } from "./tipos";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
const origem = "http://127.0.0.1:8000/api/administracao/unidades/bh";
const pedido: PedidoAdministrativo = {
  id: 42, numero: "BH-042", estado: "em_preparo", tipo_entrega: "retirada", cliente: { nome: "Maria", telefone: "31999990000" }, endereco: null,
  observacoes: "", valores: { subtotal: "10.00", desconto: "0.00", taxa_entrega: "0.00", total: "10.00" }, tempo_estimado_min: 20,
  itens: [{ id: 81, nome: "Espresso", preco_unitario: "10.00", quantidade: 1, observacao: "", adicionais: [] }],
  criado_em: "2026-10-05T12:00:00-03:00", atualizado_em: "2026-10-05T12:00:00-03:00",
};
beforeEach(() => {
  document.cookie = "csrftoken=token-publico-do-teste";
  servidor.use(http.get(`${origem}/disponibilidade-cardapio/`, () => HttpResponse.json({ categorias: [{ id: 1, nome: "Cafés", ativo: true,
    produtos: [{ id: 10, nome: "Café coado", preco: "10.00", ativo: true, disponivel: true, grupos_adicionais: [] }] }] })));
});

function abrir(aoAtualizar = vi.fn()) {
  render(<QueryClientProvider client={criarClienteConsultas()}><AjustesPedidoPago pedido={pedido} slug="bh" online aoAtualizar={aoAtualizar} /></QueryClientProvider>);
  return aoAtualizar;
}

it("troca exige confirmar o acordo com o cliente e envia uma autorização sem preço do navegador", async () => {
  const enviar = vi.fn(async ({ request }: { request: Request }) => {
    const entrada = await request.json();
    expect(entrada).toMatchObject({ tipo: "troca", produto_id: 10, motivo: "Combinado por telefone", contato_confirmado: true, adicionais_ids: [] });
    expect(entrada).not.toHaveProperty("preco");
    expect(entrada.chave).toMatch(/^[a-f0-9-]{36}$/);
    return HttpResponse.json(pedido);
  });
  servidor.use(http.post(`${origem}/pedidos/42/itens/81/ajustar/`, enviar));
  const atualizar = abrir();
  await userEvent.click(screen.getByRole("button", { name: "Trocar item ou devolver pagamento" }));
  await userEvent.selectOptions(await screen.findByLabelText("Produto substituto"), "10");
  await userEvent.type(screen.getByLabelText("Motivo e acordo com o cliente"), "Combinado por telefone");
  await userEvent.click(screen.getByRole("button", { name: "Confirmar troca" }));
  expect(enviar).not.toHaveBeenCalled();
  expect(screen.getByRole("alert")).toHaveTextContent("Confirme o acordo com o cliente");
  await userEvent.click(screen.getByLabelText("Conversei com o cliente e confirmei esta solução"));
  await userEvent.click(screen.getByRole("button", { name: "Confirmar troca" }));
  await waitFor(() => expect(atualizar).toHaveBeenCalledWith(pedido));
});

it("solicita devolução e preserva o formulário quando o servidor rejeita", async () => {
  const enviar = vi.fn(async ({ request }: { request: Request }) => {
    expect(await request.json()).toMatchObject({ tipo: "devolucao", contato_confirmado: true });
    return HttpResponse.json({ erro: { codigo: "TRANSICAO_INVALIDA", mensagem: "A comanda está em envio." } }, { status: 409 });
  });
  servidor.use(http.post(`${origem}/pedidos/42/itens/81/ajustar/`, enviar));
  abrir();
  await userEvent.click(screen.getByRole("button", { name: "Trocar item ou devolver pagamento" }));
  await userEvent.click(screen.getByLabelText("Devolver no meio de pagamento original"));
  await userEvent.type(screen.getByLabelText("Motivo e acordo com o cliente"), "Cliente preferiu a devolução");
  await userEvent.click(screen.getByLabelText("Conversei com o cliente e confirmei esta solução"));
  await userEvent.click(screen.getByRole("button", { name: "Solicitar devolução" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("A comanda está em envio.");
  expect(screen.getByLabelText("Motivo e acordo com o cliente")).toHaveValue("Cliente preferiu a devolução");
  expect(screen.queryByText(/Devolução concluída/)).not.toBeInTheDocument();
});

it("ao reabrir seleciona um item restante após a devolução do primeiro", async () => {
  const segundo = { ...pedido.itens[0]!, id: 82, nome: "Bolo" };
  const cliente = criarClienteConsultas();
  const atualizado: PedidoAdministrativo = {
    ...pedido, itens: [{ ...pedido.itens[0]!, ajuste: {
      tipo: "devolucao", nome_original: "Espresso", motivo: "Acabou",
      devolucao_estado: "pendente", valor_devolucao: "10.00", dados_simulados: true,
    } }, segundo],
  };
  const painel = (dados: PedidoAdministrativo) => <QueryClientProvider client={cliente}><AjustesPedidoPago pedido={dados} slug="bh" online aoAtualizar={vi.fn()} /></QueryClientProvider>;
  const { rerender } = render(painel({ ...pedido, itens: [...pedido.itens, segundo] }));
  await userEvent.click(screen.getByRole("button", { name: "Trocar item ou devolver pagamento" }));
  await userEvent.click(screen.getByRole("button", { name: "Voltar sem alterar" }));
  rerender(painel(atualizado));
  await userEvent.click(screen.getByRole("button", { name: "Trocar item ou devolver pagamento" }));
  expect(screen.getByLabelText("Item do pedido")).toHaveValue("82");
  let itemEnviado: unknown;
  const enviado = vi.fn(({ params }) => {
    itemEnviado = params.item;
    return HttpResponse.json(atualizado);
  });
  servidor.use(http.post(`${origem}/pedidos/42/itens/:item/ajustar/`, enviado));
  await userEvent.click(screen.getByLabelText("Devolver no meio de pagamento original"));
  await userEvent.type(screen.getByLabelText("Motivo e acordo com o cliente"), "Bolo acabou também");
  await userEvent.click(screen.getByLabelText("Conversei com o cliente e confirmei esta solução"));
  await userEvent.click(screen.getByRole("button", { name: "Solicitar devolução" }));
  await waitFor(() => expect(enviado).toHaveBeenCalled());
  expect(itemEnviado).toBe("82");
});
