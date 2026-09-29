import type { ComponentType } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, render, screen, waitFor } from "@testing-library/react";
import { http, HttpResponse } from "msw";
import { afterEach, beforeEach, expect, it, vi, type Mock } from "vitest";

import { QuadroPedidos } from "./quadro-pedidos";
import { ProvedorUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { criarClienteConsultas } from "@/infraestrutura/consultas/cliente-consultas";
import { servidor } from "@/testes/msw/servidor";
import type { PedidoAdministrativo } from "./tipos";

const substitutos = vi.hoisted(() => ({ substituirRota: vi.fn() }));
vi.mock("next/navigation", () => ({ useRouter: () => ({ replace: substitutos.substituirRota }) }));
const origem = "http://127.0.0.1:8000/api/administracao/unidades/bh";
const pedido: PedidoAdministrativo = {
  id: 42, numero: "BH-042", estado: "em_preparo", tipo_entrega: "retirada",
  cliente: { nome: "Maria", telefone: "31999990000" }, endereco: null,
  observacoes: "Sem açúcar", valores: { subtotal: "10.00", desconto: "0.00", taxa_entrega: "0.00", total: "10.00" }, tempo_estimado_min: 20,
  itens: [{ id: 1, nome: "Café", preco_unitario: "10.00", quantidade: 1, observacao: "", adicionais: [] }],
  criado_em: "2026-09-28T12:00:00-03:00", atualizado_em: "2026-09-28T12:00:00-03:00",
};
const reserva = { id: 1, reserva: "reserva-42", pedido };
let imprimir: ReturnType<typeof vi.spyOn>;
let reservar: Mock<() => Response | Promise<Response>>;
let enviar: Mock<() => Response | Promise<Response>>;

beforeEach(() => {
  substitutos.substituirRota.mockReset();
  process.env.NEXT_PUBLIC_ORIGEM_API = "http://127.0.0.1:8000";
  document.cookie = "csrftoken=token-publico-do-teste";
  sessionStorage.clear();
  imprimir = vi.spyOn(window, "print").mockImplementation(() => {});
  reservar = vi.fn(() => HttpResponse.json(reserva));
  enviar = vi.fn(() => HttpResponse.json({ solicitada: true }));
  servidor.use(
    http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [pedido] })),
    http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: true })),
    http.post(`${origem}/impressao/reservar/`, reservar),
    http.post(`${origem}/impressao/1/enviar/`, enviar),
  );
});
afterEach(() => imprimir.mockRestore());

function abrir(cozinha = true) {
  const Quadro = QuadroPedidos as ComponentType<{ estacaoCozinha?: boolean }>;
  return render(<QueryClientProvider client={criarClienteConsultas()}><ProvedorUnidadeAtual unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel: "atendente" }}><Quadro estacaoCozinha={cozinha} /></ProvedorUnidadeAtual></QueryClientProvider>);
}

it("recebe e imprime o pedido em preparo sem clique do cozinheiro", async () => {
  abrir();
  await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
  expect(enviar).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("article", { name: "Comanda BH-042" })).toHaveTextContent("Sem açúcar");
  act(() => window.dispatchEvent(new Event("afterprint")));
  expect(screen.queryByText(/impresso com sucesso/i)).not.toBeInTheDocument();
});

it("aguarda autorização do servidor antes de abrir a impressão", async () => {
  let liberar!: () => void;
  const espera = new Promise<void>((resolver) => { liberar = resolver; });
  enviar.mockImplementation(async () => { await espera; return HttpResponse.json({ solicitada: true }); });
  abrir();
  await waitFor(() => expect(enviar).toHaveBeenCalledTimes(1));
  expect(imprimir).not.toHaveBeenCalled();
  liberar();
  await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
});

it("os demais painéis acompanham o preparo sem disputar a impressora", async () => {
  abrir(false);
  await screen.findByText("Pedidos pagos entram diretamente em preparo.");
  expect(reservar).not.toHaveBeenCalled();
  expect(imprimir).not.toHaveBeenCalled();
});

it("respeita impressão automática desativada pela gestão", async () => {
  servidor.use(http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: false })));
  abrir();
  expect(await screen.findByText("Impressão automática desativada pela gestão.")).toBeInTheDocument();
  expect(reservar).not.toHaveBeenCalled();
  expect(imprimir).not.toHaveBeenCalled();
});

it("não imprime uma reserva já consumida por outro painel", async () => {
  enviar.mockImplementation(() => HttpResponse.json({ erro: { codigo: "IMPRESSAO_INDISPONIVEL", mensagem: "Confira a impressora antes de reimprimir." } }, { status: 409 }));
  abrir();
  expect(await screen.findByText(/Confira a impressora antes de reimprimir/)).toBeInTheDocument();
  expect(imprimir).not.toHaveBeenCalled();
});

it("sair da estação durante a autorização cancela a impressão local", async () => {
  let liberar!: () => void;
  const espera = new Promise<void>((resolver) => { liberar = resolver; });
  enviar.mockImplementation(async () => { await espera; return HttpResponse.json({ solicitada: true }); });
  const { unmount } = abrir();
  await waitFor(() => expect(enviar).toHaveBeenCalledTimes(1));
  unmount();
  await act(async () => { liberar(); await espera; });
  expect(imprimir).not.toHaveBeenCalled();
});

it("retoma a estação da cozinha após renovar a sessão", async () => {
  servidor.use(http.get(`${origem}/pedidos/`, () => HttpResponse.json({ erro: { codigo: "NAO_AUTENTICADO", mensagem: "Sessão expirada" } }, { status: 401 })));
  abrir();
  await waitFor(() => expect(substitutos.substituirRota).toHaveBeenCalledWith("/administracao/entrar?retorno=%2Fadministracao%2Fbh%2Fcozinha"));
  expect(imprimir).not.toHaveBeenCalled();
});
