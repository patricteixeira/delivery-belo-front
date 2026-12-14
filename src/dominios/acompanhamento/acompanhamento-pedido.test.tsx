import { act, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { consultarPedidoBh } from "./api-acompanhamento";
import { AcompanhamentoPedido } from "./acompanhamento-pedido";

vi.mock("./api-acompanhamento", () => ({ consultarPedidoBh: vi.fn(), solicitarVinculoWhatsapp: vi.fn() }));
const consultar = vi.mocked(consultarPedidoBh);
const codigo = "a".repeat(24);
const pedido = {
  numero: "BH-001", estado: "confirmado" as const, tipo_entrega: "retirada" as const,
  subtotal: "20.00", taxa_entrega: "0.00", total: "20.00", tempo_estimado_min: 30,
  pagamento: { estado: "aprovado" as const }, whatsapp_vinculado: false,
};
async function montar() {
  const resultado = render(<AcompanhamentoPedido codigoPublico={codigo} />);
  await act(async () => {});
  return resultado;
}

beforeEach(() => {
  vi.useFakeTimers(); consultar.mockReset(); consultar.mockResolvedValue(pedido);
  vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
  vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
});
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); });

describe("acompanhamento do pedido", () => {
  it("oferece o rastreio do iFood assim que a corrida é solicitada", async () => {
    const link = "https://meupedido.ifood.com.br/951c3667-8361-4ff7-bc9b-1349328b4030";
    consultar.mockResolvedValue({
      ...pedido, estado: "em_preparo", tipo_entrega: "entrega", link_rastreio_ifood: link,
    });
    await montar();
    expect(screen.getByRole("link", { name: "Acompanhar entrega no iFood" }))
      .toHaveAttribute("href", link);
    expect(screen.getByText(/Só informe o código ao entregador quando receber o pedido/)).toBeVisible();
  });
  it("explica o total pago com o cupom de primeira compra", async () => {
    consultar.mockResolvedValue({ ...pedido, desconto: "2.00", cupom_codigo: "BELO10", total: "18.00" });
    await montar();
    expect(screen.getByText("Desconto · BELO10")).toBeVisible();
    expect(screen.getByText(/R\$\s*2,00/)).toBeVisible();
  });

  it("mostra o Pix pendente do PagBank para copiar", async () => {
    consultar.mockResolvedValue({
      ...pedido, estado: "criado",
      pagamento: { estado: "pendente", pix: "000201-pix-pagbank", expira_em: "2026-11-10T10:00:00Z" },
    });
    await montar();
    expect(screen.getByLabelText("Pix Copia e Cola")).toHaveValue("000201-pix-pagbank");
    expect(screen.queryByRole("button", { name: "Simular pagamento" })).not.toBeInTheDocument();
  });

  it("oferece receber no WhatsApp enquanto o pedido não está ligado", async () => {
    await montar();
    expect(screen.getByRole("button", { name: "Receber no WhatsApp" })).toBeVisible();
  });

  it("não mostra o botão quando o pedido já está ligado", async () => {
    consultar.mockResolvedValue({ ...pedido, whatsapp_vinculado: true });
    await montar();
    expect(screen.queryByRole("button", { name: "Receber no WhatsApp" })).not.toBeInTheDocument();
  });

  it.each(["concluido", "cancelado"] as const)("não mostra o botão em pedido %s", async (estado) => {
    consultar.mockResolvedValue({ ...pedido, estado });
    await montar();
    expect(screen.queryByRole("button", { name: "Receber no WhatsApp" })).not.toBeInTheDocument();
  });

  it("permite repetir uma atualização manual interrompida em pedido concluído", async () => {
    consultar.mockResolvedValue({ ...pedido, estado: "concluido" });
    await montar();
    consultar.mockImplementation(() => new Promise(() => {}));
    act(() => { fireEvent.click(screen.getByRole("button", { name: "Atualizar pedido" })); });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(screen.getByRole("button", { name: "Atualizar pedido" })).toBeEnabled();
  });

  it("explica falha na primeira consulta sem sugerir que já existem dados", async () => {
    consultar.mockRejectedValue(new Error("rede"));
    await montar();
    expect(screen.getByRole("alert")).toHaveTextContent("Não foi possível consultar seu pedido");
    expect(screen.getByRole("alert")).not.toHaveTextContent("última consulta");
  });

  it("libera nova tentativa quando a consulta excede dez segundos", async () => {
    consultar.mockImplementation((_codigo, sinal) => new Promise((_resolver, rejeitar) => {
      sinal.addEventListener("abort", () => rejeitar(new DOMException("Cancelado", "AbortError")));
    }));
    await montar();
    await act(async () => { await vi.advanceTimersByTimeAsync(10_000); });
    expect(screen.getByRole("alert")).toBeVisible();
    expect(screen.getByRole("button", { name: "Atualizar pedido" })).toBeEnabled();
  });

  it("mostra dados confirmados, retirada e previsão sem inventar contagem regressiva", async () => {
    await montar();
    expect(screen.getByRole("heading", { name: "Pedido BH-001" })).toBeVisible();
    expect(screen.getByRole("status")).toHaveTextContent("Pedido confirmado");
    expect(screen.getByText("Retirada na loja")).toBeVisible();
    expect(screen.getByText(/30 minutos/)).toBeVisible();
    expect(screen.getByText(/estimativa informada na criação/i)).toBeVisible();
    expect(screen.queryByText(codigo)).not.toBeInTheDocument();
  });

  it.each([
    ["criado", "Aguardando pagamento"], ["confirmado", "Pedido confirmado"],
    ["em_preparo", "Em preparo"], ["pronto", "Pronto para retirada"],
    ["concluido", "Pedido concluído"], ["cancelado", "Pedido cancelado"],
    ["saiu_para_entrega", "Saiu para entrega"],
  ] as const)("traduz o estado %s", async (estado, texto) => {
    consultar.mockResolvedValue({ ...pedido, estado });
    await montar();
    expect(screen.getByRole("status")).toHaveTextContent(texto);
  });

  it("não confunde preparo concluído com saída para entrega", async () => {
    consultar.mockResolvedValue({ ...pedido, tipo_entrega: "entrega", estado: "pronto", taxa_entrega: "7.00", total: "27.00" });
    await montar();
    expect(screen.getByRole("status")).toHaveTextContent("Pedido pronto");
    expect(screen.getByText("Entrega")).toBeVisible();
    expect(screen.queryByText(/saiu para entrega/i)).not.toBeInTheDocument();
  });

  it("atualiza a cada 15 segundos e para ao concluir", async () => {
    await montar();
    consultar.mockResolvedValue({ ...pedido, estado: "concluido" });
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(screen.getByRole("status")).toHaveTextContent("Pedido concluído");
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it("preserva o último estado e avisa quando falha; permite recuperar", async () => {
    await montar(); consultar.mockRejectedValue(new Error("rede"));
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(screen.getByRole("status")).toHaveTextContent("Pedido confirmado");
    expect(screen.getByRole("alert")).toHaveTextContent(/última consulta bem-sucedida/i);
    consultar.mockResolvedValue({ ...pedido, estado: "em_preparo" });
    await act(async () => { fireEvent.click(screen.getByRole("button", { name: "Atualizar pedido" })); });
    expect(screen.getByRole("status")).toHaveTextContent("Em preparo");
    expect(screen.queryByRole("alert")).not.toBeInTheDocument();
  });

  it("retira dados anteriores e interrompe consultas em um 404", async () => {
    await montar();
    consultar.mockRejectedValue(new ErroApi({ status: 404, codigo: "NAO_ENCONTRADO", mensagem: "privado" }));
    await act(async () => { await vi.advanceTimersByTimeAsync(15_000); });
    expect(screen.getByRole("alert")).toHaveTextContent("Pedido não encontrado");
    expect(screen.queryByText("Pedido BH-001")).not.toBeInTheDocument();
    expect(screen.queryByText(/atualização automática/i)).not.toBeInTheDocument();
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it("pausa sem conexão e retoma ao reconectar", async () => {
    await montar(); vi.spyOn(navigator, "onLine", "get").mockReturnValue(false);
    act(() => { window.dispatchEvent(new Event("offline")); });
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(consultar).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("alert")).toHaveTextContent(/sem conexão/i);
    vi.spyOn(navigator, "onLine", "get").mockReturnValue(true);
    await act(async () => { window.dispatchEvent(new Event("online")); });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it("pausa em aba oculta e retoma ao voltar", async () => {
    await montar(); vi.spyOn(document, "visibilityState", "get").mockReturnValue("hidden");
    act(() => { document.dispatchEvent(new Event("visibilitychange")); });
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(consultar).toHaveBeenCalledTimes(1);
    vi.spyOn(document, "visibilityState", "get").mockReturnValue("visible");
    await act(async () => { document.dispatchEvent(new Event("visibilitychange")); });
    expect(consultar).toHaveBeenCalledTimes(2);
  });

  it("cancela leitura ao sair e não acumula pedidos concorrentes", async () => {
    consultar.mockImplementation(() => new Promise(() => {}));
    const tela = await montar();
    const sinal = consultar.mock.calls[0]![1];
    expect(screen.getByRole("button", { name: /consultando/i })).toBeDisabled();
    await act(async () => { await vi.advanceTimersByTimeAsync(60_000); });
    expect(consultar).toHaveBeenCalledTimes(1);
    tela.unmount();
    expect(sinal.aborted).toBe(true);
  });

  it("consulta outro código sem mostrar os dados do pedido anterior", async () => {
    const tela = await montar();
    consultar.mockImplementation(() => new Promise(() => {}));
    tela.rerender(<AcompanhamentoPedido codigoPublico={"b".repeat(24)} />);
    expect(screen.queryByText("Pedido BH-001")).not.toBeInTheDocument();
  });
});
