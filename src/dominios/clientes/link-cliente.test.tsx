import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { expect, it, vi } from "vitest";
import { LinkCliente } from "./link-cliente";
import { clienteApi } from "@/infraestrutura/api/cliente-api";
vi.mock("@/infraestrutura/api/cliente-api", () => ({ clienteApi: { solicitar: vi.fn() } }));
it("gera link privado para a equipe copiar e mostra validade sem enviar mensagem", async () => {
  vi.mocked(clienteApi.solicitar).mockResolvedValue({ caminho: "/bh/identificar#cliente=" + "b".repeat(43), validade_minutos: 15 });
  render(<LinkCliente pedidoId={42} telefone="+5531999990000" />);
  await userEvent.click(screen.getByRole("button", { name: "Gerar link pessoal para nova compra" }));
  const campo = await screen.findByLabelText("Link pessoal do cliente");
  expect(campo).toHaveValue(window.location.origin + "/bh/identificar#cliente=" + "b".repeat(43));
  expect(screen.getByText(/15 minutos/)).toBeInTheDocument();
  expect(clienteApi.solicitar).toHaveBeenCalledWith("/api/administracao/unidades/bh/pedidos/42/link-cliente/", { metodo: "POST" });
});
it("não apresenta um destino externo recebido da API", async () => {
  vi.mocked(clienteApi.solicitar).mockResolvedValue({ caminho: "https://outro.example", validade_minutos: 15 });
  render(<LinkCliente pedidoId={42} telefone="+5531999990000" />);
  await userEvent.click(screen.getByRole("button", { name: "Gerar link pessoal para nova compra" }));
  await waitFor(() => expect(screen.getByRole("alert")).toBeInTheDocument());
  expect(screen.queryByLabelText("Link pessoal do cliente")).not.toBeInTheDocument();
});
