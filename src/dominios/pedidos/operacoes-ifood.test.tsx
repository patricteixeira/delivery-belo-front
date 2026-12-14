import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, expect, it, vi } from "vitest";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
import { OperacoesIfood } from "./operacoes-ifood";

const rota = "/api/administracao/unidades/bh/pedidos/42/entrega-ifood/";
const entrega = { estado: "solicitada", ocorrencia: "", coleta: "pendente" } as const;
const dados = { entrega, pedidoId: 42, slug: "bh", papel: "gerente_unidade", online: true, aoAtualizar: vi.fn() } as const;
afterEach(() => { vi.restoreAllMocks(); });

it("pede motivo e confirmação antes de cancelar apenas a corrida", async () => {
  const api = vi.spyOn(clienteApi, "solicitar")
    .mockResolvedValueOnce({ motivos: [{ codigo: 817, descricao: "Cliente solicitou" }] })
    .mockResolvedValueOnce({ mensagem: "Aguardando confirmação" });
  render(<OperacoesIfood {...dados} />);
  fireEvent.click(screen.getByRole("button", { name: "Cancelar corrida" }));
  fireEvent.change(await screen.findByLabelText("Motivo do cancelamento"), { target: { value: "817" } });
  expect(api).toHaveBeenCalledTimes(1);
  expect(screen.getByText(/pedido e o pagamento continuam ativos/)).toBeVisible();
  fireEvent.click(screen.getByRole("button", { name: "Confirmar cancelamento da corrida" }));
  expect(await screen.findByText("Aguardando confirmação")).toBeVisible();
  expect(api).toHaveBeenLastCalledWith(rota, { metodo: "POST", corpo: { acao: "cancelar", motivo: 817 } });
  expect(dados.aoAtualizar).toHaveBeenCalled();
});

it("atendente valida a coleta preservando zeros e sem acesso ao cancelamento", async () => {
  const api = vi.spyOn(clienteApi, "solicitar").mockResolvedValue({ mensagem: "Código confirmado" });
  render(<OperacoesIfood {...dados} papel="atendente" />);
  expect(screen.queryByText("Cancelar corrida")).toBeNull();
  const campo = screen.getByLabelText("Código de coleta");
  fireEvent.change(campo, { target: { value: "0012" } });
  fireEvent.click(screen.getByText("Validar coleta"));
  await waitFor(() => expect(campo).toHaveValue(""));
  expect(api).toHaveBeenCalledWith(rota, { metodo: "POST", corpo: { acao: "validar_coleta", codigo: "0012" } });
});

it("vincula a resposta ao endereço exibido e bloqueia ações sem conexão", async () => {
  const api = vi.spyOn(clienteApi, "solicitar").mockResolvedValue({ mensagem: "Resposta enviada" });
  const mudanca = { evento: "ev1", vence_em: new Date(Date.now() + 600_000).toISOString(),
    endereco: { logradouro: "Rua A", numero: "42", cidade: "Belo Horizonte" } };
  const props = { ...dados, entrega: { ...entrega, mudanca } };
  const tela = render(<OperacoesIfood {...props} online={false} />);
  expect(screen.getByText(/Rua A, 42/)).toBeVisible();
  expect(screen.getByText("Aceitar endereço")).toBeDisabled();
  tela.rerender(<OperacoesIfood {...props} />);
  fireEvent.click(screen.getByText("Aceitar endereço"));
  await screen.findByText("Resposta enviada");
  expect(api).toHaveBeenCalledWith(rota, { metodo: "POST", corpo: { acao: "aceitar_endereco", evento: "ev1" } });
});

it("não oferece um novo cancelamento enquanto o iFood decide", () => {
  render(<OperacoesIfood {...dados} entrega={{ ...entrega, operacao_pendente: "cancelar" }} />);
  expect(screen.queryByText("Cancelar corrida")).toBeNull();
  expect(screen.getByText(/Aguardando confirmação/)).toBeVisible();
});

it("distingue a conferência local da confirmação de coleta pelo iFood", () => {
  render(<OperacoesIfood {...dados} entrega={{ ...entrega, coleta: "conferida" }} />);
  expect(screen.getByRole("alert")).toHaveTextContent(/Confira no aplicativo antes de entregar/);
  expect(screen.queryByText("Código confirmado pelo iFood.")).toBeNull();
  expect(screen.queryByText("Validar coleta")).toBeNull();
});
