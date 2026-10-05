import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";
import { DisponibilidadeCardapio } from "./disponibilidade-cardapio";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
beforeEach(() => { document.cookie = "csrftoken=token-publico-do-teste"; });
const origem = "http://127.0.0.1:8000/api/administracao/unidades/bh";

it("a cozinha bloqueia e libera item após a confirmação do servidor", async () => {
  let disponivel = true;
  const alterar = vi.fn(async ({ request }: { request: Request }) => {
    expect(await request.json()).toEqual({ disponivel: !disponivel });
    disponivel = !disponivel;
    return HttpResponse.json({ id: 10, disponivel });
  });
  servidor.use(
    http.get(`${origem}/disponibilidade-cardapio/`, () => HttpResponse.json({
      categorias: [{ id: 1, nome: "Cafés", ativo: true, produtos: [{ id: 10, nome: "Espresso", ativo: true, disponivel }] }],
    })),
    http.patch(`${origem}/produtos/10/disponibilidade/`, alterar),
  );
  render(<QueryClientProvider client={criarClienteConsultas()}><ProvedorUnidadeAtual unidade={{ id: 1, nome: "BH", slug: "bh", papel: "atendente" }}><DisponibilidadeCardapio /></ProvedorUnidadeAtual></QueryClientProvider>);
  await userEvent.click(await screen.findByRole("button", { name: "Bloquear Espresso" }));
  await screen.findByRole("button", { name: "Liberar Espresso" });
  await userEvent.click(screen.getByRole("button", { name: "Liberar Espresso" }));
  await waitFor(() => expect(alterar).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("button", { name: /Editar|Excluir/ })).not.toBeInTheDocument();
});

it("falha ao bloquear mantém o estado confirmado e permite tentar novamente", async () => {
  servidor.use(
    http.get(`${origem}/disponibilidade-cardapio/`, () => HttpResponse.json({ categorias: [{ id: 1, nome: "Cafés", ativo: true, produtos: [{ id: 10, nome: "Espresso", ativo: true, disponivel: true }] }] })),
    http.patch(`${origem}/produtos/10/disponibilidade/`, () => HttpResponse.json({ erro: { codigo: "VALIDACAO", mensagem: "Tente novamente." } }, { status: 400 })),
  );
  render(<QueryClientProvider client={criarClienteConsultas()}><ProvedorUnidadeAtual unidade={{ id: 1, nome: "BH", slug: "bh", papel: "atendente" }}><DisponibilidadeCardapio /></ProvedorUnidadeAtual></QueryClientProvider>);
  await userEvent.click(await screen.findByRole("button", { name: "Bloquear Espresso" }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Tente novamente.");
  expect(screen.getByRole("button", { name: "Bloquear Espresso" })).toBeEnabled();
});
