import { describe, expect, it } from "vitest";

import {
  agruparFilaOperacional,
  obterProximaAcao,
  podeCancelarPedidoCriado,
  substituirPedidoPreservandoFila,
} from "@/dominios/pedidos/regras-fila";
import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";

function criarPedido(
  id: number,
  estado: PedidoAdministrativo["estado"],
): PedidoAdministrativo {
  return {
    id,
    numero: `BH-${id}`,
    estado,
    tipo_entrega: "retirada",
    cliente: { nome: `Cliente ${id}`, telefone: "31999999999" },
    endereco: null,
    observacoes: "",
    valores: {
      subtotal: "10.00",
      desconto: "0.00",
      taxa_entrega: "0.00",
      total: "10.00",
    },
    tempo_estimado_min: 20,
    itens: [],
    criado_em: `2026-07-14T12:${String(id).padStart(2, "0")}:00-03:00`,
    atualizado_em: `2026-07-14T12:${String(id).padStart(2, "0")}:00-03:00`,
  };
}

describe("regras observáveis da fila", () => {
  it("agrupa as três raias sem alterar a ordem FIFO recebida", () => {
    const pedidos = [
      criarPedido(1, "confirmado"),
      criarPedido(2, "em_preparo"),
      criarPedido(3, "confirmado"),
      criarPedido(4, "pronto"),
    ];

    expect(agruparFilaOperacional(pedidos)).toEqual({
      confirmado: [pedidos[0], pedidos[2]],
      em_preparo: [pedidos[1]],
      pronto: [pedidos[3]],
      saiu_para_entrega: [],
    });
  });

  it.each([
    ["confirmado", "retirada", "Iniciar preparo", "em_preparo", false],
    ["em_preparo", "retirada", "Marcar como pronto", "pronto", false],
    ["pronto", "retirada", "Concluir pedido", "concluido", true],
    ["pronto", "entrega", "Saiu para entrega", "saiu_para_entrega", false],
    ["saiu_para_entrega", "entrega", "Entregue", "concluido", true],
  ] as const)(
    "traduz %s (%s) em uma única próxima ação humana",
    (estado, tipoEntrega, rotulo, destino, exigeConfirmacao) => {
      expect(obterProximaAcao(estado, tipoEntrega)).toEqual({
        rotulo,
        destino,
        exigeConfirmacao,
      });
    },
  );

  it("não inventa ação operacional para pedido criado, concluído ou cancelado", () => {
    expect(obterProximaAcao("criado", "entrega")).toBeNull();
    expect(obterProximaAcao("concluido", "entrega")).toBeNull();
    expect(obterProximaAcao("cancelado", "retirada")).toBeNull();
  });

  it("restringe cancelamento de criado a gerente e administração", () => {
    expect(podeCancelarPedidoCriado("gerente_unidade")).toBe(true);
    expect(podeCancelarPedidoCriado("admin_geral")).toBe(true);
    expect(podeCancelarPedidoCriado("atendente")).toBe(false);
  });

  it("recoloca o snapshot atualizado na ordem FIFO da fila", () => {
    const maisAntigo = criarPedido(1, "confirmado");
    const atualizado = criarPedido(2, "em_preparo");
    const maisNovo = criarPedido(3, "em_preparo");

    expect(
      substituirPedidoPreservandoFila(
        [maisAntigo, criarPedido(2, "confirmado"), maisNovo],
        atualizado,
      ).map((pedido) => pedido.id),
    ).toEqual([1, 2, 3]);
  });
});
