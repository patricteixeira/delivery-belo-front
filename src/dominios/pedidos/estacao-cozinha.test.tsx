import type { ComponentType } from "react";
import { QueryClientProvider } from "@tanstack/react-query";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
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
  id: 42, numero: "BH-042", estado: "confirmado", tipo_entrega: "retirada",
  cliente: { nome: "Maria", telefone: "31999990000" }, endereco: null,
  observacoes: "Sem açúcar", valores: { subtotal: "10.00", desconto: "0.00", taxa_entrega: "0.00", total: "10.00" }, tempo_estimado_min: 20,
  itens: [{ id: 1, nome: "Café", preco_unitario: "10.00", quantidade: 1, observacao: "", adicionais: [] }],
  criado_em: "2026-09-28T12:00:00-03:00", atualizado_em: "2026-09-28T12:00:00-03:00",
};
const reserva = { id: 1, reserva: "reserva-42", pedido };
let imprimir: ReturnType<typeof vi.spyOn>;
let reservar: Mock<() => Response | Promise<Response>>;
let enviar: Mock<() => Response | Promise<Response>>;
let registrarDisparo: Mock<() => Response | Promise<Response>>;

beforeEach(() => {
  substitutos.substituirRota.mockReset();
  process.env.NEXT_PUBLIC_ORIGEM_API = "http://127.0.0.1:8000";
  document.cookie = "csrftoken=token-publico-do-teste";
  sessionStorage.clear();
  imprimir = vi.spyOn(window, "print").mockImplementation(() => {});
  reservar = vi.fn(() => HttpResponse.json(reserva));
  enviar = vi.fn(() => HttpResponse.json({ solicitada: true }));
  registrarDisparo = vi.fn(() => HttpResponse.json({ registrada: true }));
  servidor.use(
    http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [pedido] })),
    http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: true })),
    http.post(`${origem}/impressao/reservar/`, reservar),
    http.post(`${origem}/impressao/1/enviar/`, enviar),
    http.post(`${origem}/impressao/1/registrar-disparo/`, registrarDisparo),
  );
});
afterEach(() => vi.restoreAllMocks());

function abrir(cozinha = true, papel: "atendente" | "gerente_unidade" = "atendente") {
  const Quadro = QuadroPedidos as ComponentType<{ estacaoCozinha?: boolean }>;
  const consultas = criarClienteConsultas();
  const tela = render(<QueryClientProvider client={consultas}><ProvedorUnidadeAtual unidade={{ id: 1, nome: "Belô Café BH", slug: "bh", papel }}><Quadro estacaoCozinha={cozinha} /></ProvedorUnidadeAtual></QueryClientProvider>);
  return { ...tela, consultas };
}

function simularFilaSemImpressao() {
  let pedidos = [pedido];
  servidor.use(
    http.get(`${origem}/pedidos/`, ({ request }) => {
      const estado = new URL(request.url).searchParams.get("estado");
      return HttpResponse.json({
        unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
        pedidos: pedidos.filter((item) => estado ? item.estado === estado : item.estado !== "criado"),
      });
    }),
    http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: false })),
  );
  return (fila: PedidoAdministrativo[]) => { pedidos = fila; };
}

it("avisa por padrão uma vez por pedido que entra na fila operacional, inclusive durante a visão de criados", async () => {
  const atualizarFila = simularFilaSemImpressao();
  const tocar = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const { consultas } = abrir();
  await screen.findByText("BH-042");
  expect(tocar).not.toHaveBeenCalled();

  expect(screen.getByRole("button", { name: "Silenciar novos pedidos" })).toBeEnabled();

  const novo = { ...pedido, id: 43, numero: "BH-043", estado: "criado" } as const;
  atualizarFila([pedido, novo]);
  await userEvent.click(screen.getByRole("button", { name: "Pedidos criados" }));
  await screen.findByText("BH-043");
  expect(tocar).not.toHaveBeenCalled();

  atualizarFila([pedido, { ...novo, estado: "em_preparo" }, { ...novo, id: 44, numero: "BH-044", estado: "confirmado" }]);
  await act(() => consultas.invalidateQueries({ queryKey: ["pedidos", "bh"] }));
  await waitFor(() => expect(tocar).toHaveBeenCalledTimes(1));
  const audio = tocar.mock.contexts[0] as HTMLAudioElement;
  fireEvent.ended(audio);
  expect(tocar).toHaveBeenCalledTimes(2);
  fireEvent.ended(audio);

  await userEvent.click(screen.getByRole("button", { name: "Em operação" }));
  await screen.findByText("BH-044");
  await act(() => consultas.invalidateQueries({ queryKey: ["pedidos", "bh"] }));
  expect(tocar).toHaveBeenCalledTimes(2);
  expect(imprimir).not.toHaveBeenCalled();
});

it("recupera o aviso bloqueado pelo navegador e permite silenciar novos pedidos", async () => {
  const atualizarFila = simularFilaSemImpressao();
  const tocar = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue()
    .mockRejectedValueOnce(new DOMException("Reprodução bloqueada", "NotAllowedError"));
  vi.spyOn(HTMLMediaElement.prototype, "pause").mockImplementation(() => {});
  const { consultas } = abrir();
  await screen.findByText("BH-042");

  const novo = { ...pedido, id: 43, numero: "BH-043" };
  atualizarFila([pedido, novo]);
  await act(() => consultas.invalidateQueries({ queryKey: ["pedidos", "bh"] }));
  expect(await screen.findByRole("alert")).toHaveTextContent("Não foi possível tocar o aviso");
  expect(tocar).toHaveBeenCalledTimes(1);
  await userEvent.click(screen.getByRole("button", { name: "Liberar som de novos pedidos" }));
  expect(tocar).toHaveBeenCalledTimes(2);
  await waitFor(() => expect(screen.queryByRole("alert")).not.toBeInTheDocument());
  await userEvent.click(screen.getByRole("button", { name: "Silenciar novos pedidos" }));

  atualizarFila([pedido, novo, { ...pedido, id: 44, numero: "BH-044" }]);
  await act(() => consultas.invalidateQueries({ queryKey: ["pedidos", "bh"] }));
  expect(await screen.findByText("BH-044")).toBeInTheDocument();
  expect(tocar).toHaveBeenCalledTimes(2);
});

it("avisa sobre comanda inicial aguardando impressão sem repetir as que já foram disparadas", async () => {
  const tocar = vi.spyOn(HTMLMediaElement.prototype, "play").mockResolvedValue();
  const atualizarFila = simularFilaSemImpressao();
  const pendente = { ...pedido, id: 43, numero: "BH-043", impressao_pendente: true };
  atualizarFila([{ ...pedido, impressao_pendente: false }, pendente]);
  const { consultas } = abrir();
  await screen.findByText("BH-043");
  await waitFor(() => expect(tocar).toHaveBeenCalledTimes(1));
  fireEvent.ended(tocar.mock.contexts[0] as HTMLAudioElement);

  await act(() => consultas.invalidateQueries({ queryKey: ["pedidos", "bh"] }));
  expect(tocar).toHaveBeenCalledTimes(1);
});

it("imprime o pedido aceito e só então libera preparo sem clique do cozinheiro", async () => {
  abrir();
  await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
  expect(enviar).toHaveBeenCalledTimes(1);
  await waitFor(() => expect(registrarDisparo).toHaveBeenCalledTimes(1));
  expect(imprimir.mock.invocationCallOrder[0]!).toBeLessThan(registrarDisparo.mock.invocationCallOrder[0]!);
  expect(screen.getByRole("article", { name: "Comanda BH-042" })).toHaveTextContent("Sem açúcar");
  act(() => window.dispatchEvent(new Event("afterprint")));
  expect(screen.queryByText(/impresso com sucesso/i)).not.toBeInTheDocument();
});

it("imprime a correção de cancelamento sem pedir interação da cozinha", async () => {
  reservar.mockImplementation(() => HttpResponse.json({ ...reserva, pedido: { ...pedido, estado: "cancelado", revisao_comanda: 2 } }));
  abrir();
  await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(registrarDisparo).toHaveBeenCalledTimes(1));
  expect(screen.getByRole("article", { name: "Comanda BH-042" })).toHaveTextContent("CANCELADO · NÃO PREPARAR");
});

it("não libera preparo quando o disparo da impressão falha", async () => {
  imprimir.mockImplementation(() => { throw new Error("Impressora indisponível"); });
  abrir();
  await screen.findByText(/Não foi possível abrir a impressão/);
  expect(registrarDisparo).not.toHaveBeenCalled();
});

it("pedido aceito aguarda impressão sem oferecer início manual do preparo", async () => {
  servidor.use(http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [{ ...pedido, aceito_em: "2026-09-29T12:00:00-03:00" }] })));
  abrir(false);
  expect(await screen.findByText("Aceito · aguardando impressão da comanda")).toBeInTheDocument();
  expect(screen.queryByRole("button", { name: /Iniciar preparo|Aceitar pedido|Imprimir pedido/ })).not.toBeInTheDocument();
});

it("permite iniciar o preparo de um pedido já aceito quando a impressão estiver desligada", async () => {
  const aceito = { ...pedido, aceito_em: "2026-09-29T12:00:00-03:00", impressao_pendente: true };
  const preparar = vi.fn(() => HttpResponse.json({ ...aceito, estado: "em_preparo" }));
  servidor.use(
    http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: false })),
    http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [aceito] })),
    http.patch(`${origem}/pedidos/42/estado/`, preparar),
  );
  abrir(false);
  await userEvent.click(await screen.findByRole("button", { name: "Iniciar preparo do pedido BH-042" }));
  expect(preparar).toHaveBeenCalledTimes(1);
  expect(imprimir).not.toHaveBeenCalled();
});

it("aceite manual confirma o pedido e aguarda a impressão automática", async () => {
  let aceito = false;
  const aceitar = vi.fn(() => { aceito = true; return HttpResponse.json({ ...pedido, aceito_em: "2026-09-29T12:00:00-03:00" }); });
  servidor.use(
    http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: false, impressao_automatica: true })),
    http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [{ ...pedido, aceito_em: aceito ? "2026-09-29T12:00:00-03:00" : null }] })),
    http.post(`${origem}/pedidos/42/aceitar/`, aceitar),
  );
  abrir(false);
  await userEvent.click(await screen.findByRole("button", { name: "Aceitar pedido BH-042" }));
  expect(aceitar).toHaveBeenCalledTimes(1);
  expect(await screen.findByText("Aceito · aguardando impressão da comanda")).toBeInTheDocument();
  expect(imprimir).not.toHaveBeenCalled();
});

it("recupera registro pendente depois de recarregar sem imprimir outra via", async () => {
  sessionStorage.setItem("belo-disparos-pendentes-bh", JSON.stringify([{ id: 1, reserva: "reserva-42", estacao: "estacao-42" }]));
  reservar.mockImplementation(() => new HttpResponse(null, { status: 204 }));
  abrir();
  await waitFor(() => expect(registrarDisparo).toHaveBeenCalledTimes(1));
  expect(imprimir).not.toHaveBeenCalled();
  await waitFor(() => expect(sessionStorage.getItem("belo-disparos-pendentes-bh")).toBe("[]"));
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
  await screen.findByText("Pagamento aprovado → aceite automático → impressão automática → preparo.");
  expect(reservar).not.toHaveBeenCalled();
  expect(imprimir).not.toHaveBeenCalled();
});

it("respeita impressão automática desativada na unidade", async () => {
  servidor.use(http.get(`${origem}/configuracao-producao/`, () => HttpResponse.json({ aceite_automatico: true, impressao_automatica: false })));
  abrir();
  expect(await screen.findByText("Impressão automática desativada.")).toBeInTheDocument();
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

it("gestão confirma conferência da impressora antes de reenviar comanda pendente", async () => {
  const reenviar = vi.fn(() => HttpResponse.json({ ...pedido, aceito_em: "2026-09-29T12:00:00-03:00" }));
  servidor.use(
    http.get(`${origem}/pedidos/`, () => HttpResponse.json({ unidade: { id: 1, nome: "Belô Café BH", slug: "bh" }, pedidos: [{ ...pedido, aceito_em: "2026-09-29T12:00:00-03:00" }] })),
    http.post(`${origem}/pedidos/42/reenviar-comanda/`, reenviar),
  );
  abrir(false, "gerente_unidade");
  await userEvent.click(await screen.findByRole("button", { name: "Recuperar impressão do pedido BH-042" }));
  expect(reenviar).not.toHaveBeenCalled();
  await userEvent.click(screen.getByRole("button", { name: "Conferi a impressora; reenviar comanda" }));
  await waitFor(() => expect(reenviar).toHaveBeenCalledTimes(1));
  expect(imprimir).not.toHaveBeenCalled();
});

it("remove registro recusado de pedido cancelado sem bloquear novas comandas", async () => {
  sessionStorage.setItem("belo-disparos-pendentes-bh", JSON.stringify([{ id: 1, reserva: "reserva-42", estacao: "estacao-42" }]));
  registrarDisparo.mockImplementation(() => HttpResponse.json({ erro: { codigo: "IMPRESSAO_INDISPONIVEL", mensagem: "O pedido não aguarda esta impressão." } }, { status: 409 }));
  reservar.mockImplementation(() => new HttpResponse(null, { status: 204 }));
  abrir();
  await waitFor(() => expect(registrarDisparo).toHaveBeenCalledTimes(1));
  await waitFor(() => expect(sessionStorage.getItem("belo-disparos-pendentes-bh")).toBe("[]"));
  expect(imprimir).not.toHaveBeenCalled();
});

it("recupera registro mesmo se a conexão reiniciar durante a autorização", async () => {
  let liberar!: () => void;
  const espera = new Promise<void>((resolver) => { liberar = resolver; });
  enviar.mockImplementation(async () => { await espera; return HttpResponse.json({ solicitada: true }); });
  registrarDisparo.mockImplementationOnce(() => new HttpResponse(null, { status: 500 }));
  abrir();
  await waitFor(() => expect(enviar).toHaveBeenCalledTimes(1));
  act(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: false });
    window.dispatchEvent(new Event("offline"));
  });
  act(() => {
    Object.defineProperty(navigator, "onLine", { configurable: true, value: true });
    window.dispatchEvent(new Event("online"));
  });
  liberar();
  await waitFor(() => expect(imprimir).toHaveBeenCalledTimes(1));
  act(() => window.dispatchEvent(new Event("afterprint")));
  await waitFor(() => expect(registrarDisparo).toHaveBeenCalledTimes(2), { timeout: 7_000 });
  expect(imprimir).toHaveBeenCalledTimes(1);
}, 10_000);
