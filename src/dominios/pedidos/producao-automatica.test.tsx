import { QueryClientProvider } from "@tanstack/react-query";
import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { http, HttpResponse } from "msw";
import { beforeEach, expect, it, vi } from "vitest";

import { QuadroPedidos } from "@/dominios/pedidos/quadro-pedidos";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import type { PapelUnidade } from "@/dominios/autenticacao/tipos";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";

vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: vi.fn() }) }));
const origem = "http://127.0.0.1:8000";
const rota = `${origem}/api/administracao/unidades/bh/configuracao-producao/`;

beforeEach(() => {
  process.env.NEXT_PUBLIC_ORIGEM_API = origem;
  document.cookie = "csrftoken=token-publico-exclusivo-do-teste";
  servidor.use(
    http.get(`${origem}/api/administracao/unidades/bh/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [] })),
    http.get(rota, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: true })),
  );
});

function abrir(papel: PapelUnidade = "gerente_unidade") {
  render(<QueryClientProvider client={criarClienteConsultas()}><ProvedorUnidadeAtual unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}><QuadroPedidos /></ProvedorUnidadeAtual></QueryClientProvider>);
}

it("começa com aceite e impressão automáticos e oferece a estação da cozinha", async () => {
  abrir();
  expect(await screen.findByRole("checkbox", { name: "Exigir aceite manual" })).not.toBeChecked();
  expect(screen.getByRole("checkbox", { name: "Imprimir automaticamente na cozinha" })).toBeChecked();
  expect(screen.getByRole("link", { name: "Abrir estação da cozinha" })).toHaveAttribute("href", "/administracao/bh/cozinha");
});

it("permite à gestão salvar aceite manual mantendo impressão automática", async () => {
  const salvar = vi.fn(async ({ request }: { request: Request }) => {
    const dados = await request.json();
    expect(dados).toEqual({ aceite_automatico: false });
    return HttpResponse.json({ impressao_automatica: true, ...dados });
  });
  servidor.use(http.patch(rota, salvar));
  abrir();
  await userEvent.click(await screen.findByRole("checkbox", { name: "Exigir aceite manual" }));
  await userEvent.click(screen.getByRole("button", { name: "Salvar operação da cozinha" }));
  expect(await screen.findByText("Operação da cozinha atualizada.")).toBeInTheDocument();
  expect(salvar).toHaveBeenCalledTimes(1);
});

it("permite ao atendente desligar a impressão sem alterar o aceite", async () => {
  const salvar = vi.fn(async ({ request }: { request: Request }) => {
    const dados = await request.json();
    expect(dados).toEqual({ impressao_automatica: false });
    return HttpResponse.json({ aceite_automatico: true, ...dados });
  });
  servidor.use(http.patch(rota, salvar));
  abrir("atendente");
  expect(await screen.findByText("Pagamento aprovado → aceite automático → impressão automática → preparo.")).toBeInTheDocument();
  expect(screen.queryByRole("checkbox", { name: "Exigir aceite manual" })).not.toBeInTheDocument();
  const caixa = screen.getByRole("checkbox", { name: "Imprimir automaticamente na cozinha" });
  expect(caixa).toBeChecked();
  await userEvent.click(caixa);
  await userEvent.click(screen.getByRole("button", { name: "Salvar operação da cozinha" }));
  expect(await screen.findByText("Operação da cozinha atualizada.")).toBeInTheDocument();
  expect(salvar).toHaveBeenCalledTimes(1);
});

it("permite ao atendente desligar e ligar o cardápio diretamente na fila", async () => {
  const rotaPausa = `${origem}/api/administracao/unidades/bh/pausa-cardapio/`;
  const salvarPausa = vi.fn(async ({ request }: { request: Request }) => {
    expect(request.headers.get("x-csrftoken")).toBe("token-publico-exclusivo-do-teste");
    const dados = (await request.json()) as { cardapio_pausado: boolean };
    return HttpResponse.json({
      ...dados,
      estado_cardapio: dados.cardapio_pausado ? "pausado" : "fechado",
    });
  });
  servidor.use(
    http.get(rotaPausa, () => HttpResponse.json({
      cardapio_pausado: false, estado_cardapio: "aberto",
    })),
    http.patch(rotaPausa, salvarPausa),
  );
  abrir("atendente");

  await userEvent.click(await screen.findByRole("button", { name: "Desligar cardápio" }));
  expect(await screen.findByText("Cardápio desligado")).toBeVisible();
  await userEvent.click(screen.getByRole("button", { name: "Ligar cardápio" }));
  expect(await screen.findByText("Ligado · fora do expediente")).toBeVisible();
  expect(salvarPausa).toHaveBeenCalledTimes(2);
  expect(screen.getByRole("heading", { name: "Fila de pedidos" })).toBeVisible();
});
