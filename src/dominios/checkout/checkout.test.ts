import { describe, expect, it, vi } from "vitest";
import { calcularFrete, criarPedidoBh, simularPagamentoBh } from "./checkout";

describe("checkout de BH", () => {
  it("calcula retirada e as modalidades de frete em centavos", () => {
    expect(calcularFrete("retirada", 2000, { modo: "fixo", valor: "5.50", faixas: [] })).toBe(0);
    expect(calcularFrete("entrega", 2000, { modo: "gratis", valor: "0.00", faixas: [] })).toBe(0);
    expect(calcularFrete("entrega", 2000, { modo: "fixo", valor: "5.50", faixas: [] })).toBe(550);
    const faixa = { modo: "por_faixa" as const, valor: "0.00", faixas: [
      { ate_subtotal: "50.00", valor: "3.00" }, { ate_subtotal: "20.00", valor: "5.00" },
    ] };
    expect(calcularFrete("entrega", 2000, faixa)).toBe(500);
    expect(calcularFrete("entrega", 2001, faixa)).toBe(300);
    expect(calcularFrete("entrega", 5001, faixa)).toBeNull();
  });

  it("envia montagem, chave e total conferido sem incluir preços individuais", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      codigo_publico: "a".repeat(24),
    }, { status: 201 }));
    const entrada = {
      chave_checkout: "11111111-1111-4111-8111-111111111111", total_conferido: "20.00",
      tipo_entrega: "retirada" as const, cliente_nome: "Pessoa Teste",
      cliente_telefone: "31999990000", observacoes: "",
      itens: [{ produto_id: 1, quantidade: 2, adicionais_ids: [], observacao: "" }],
    };
    const pedido = await criarPedidoBh(entrada, buscar);
    expect(pedido.codigo_publico).toHaveLength(24);
    const [url, opcoes] = buscar.mock.calls[0]!;
    expect(String(url)).toContain("/api/pedidos/");
    expect(opcoes).toMatchObject({ method: "POST", cache: "no-store", credentials: "same-origin" });
    expect(JSON.parse(opcoes!.body as string)).toEqual({ ...entrada, slug_unidade: "bh" });
  });

  it("preserva a mensagem de alteração de preço e nunca repete POST automaticamente", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({
      erro: { codigo: "VALIDACAO", mensagem: "Confira o preço atualizado." },
    }, { status: 400 }));
    await expect(simularPagamentoBh("a".repeat(24), buscar)).rejects.toThrow("Confira o preço atualizado.");
    expect(buscar).toHaveBeenCalledTimes(1);
  });

  it("recusa resposta sem código válido antes de limpar o carrinho", async () => {
    const buscar = vi.fn<typeof fetch>().mockResolvedValue(Response.json({ codigo_publico: "../outro" }));
    await expect(simularPagamentoBh("a".repeat(24), buscar)).rejects.toThrow();
  });
});
