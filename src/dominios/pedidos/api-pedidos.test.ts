import { HttpResponse, http } from "msw";
import { describe, expect, it } from "vitest";

import { criarApiPedidos } from "@/dominios/pedidos/api-pedidos";
import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";
import { criarClienteApi } from "@/infraestrutura/api/cliente-api";
import { servidor } from "@/testes/msw/servidor";

const origemApi = "https://api.belo.test";

const pedido: PedidoAdministrativo = {
  id: 42,
  numero: "BH-042",
  estado: "confirmado",
  tipo_entrega: "entrega",
  cliente: { nome: "Maria Silva", telefone: "+5531999999999" },
  endereco: {
    cep: "30110-000",
    logradouro: "Rua da Bahia",
    numero: "100",
    complemento: "Sala 2",
    bairro: "Centro",
    cidade: "Belo Horizonte",
  },
  observacoes: "Entregar na recepção",
  valores: {
    subtotal: "30.00",
    desconto: "0.00",
    taxa_entrega: "0.00",
    total: "30.00",
  },
  tempo_estimado_min: 20,
  itens: [
    {
      id: 81,
      nome: "Pão de queijo recheado",
      preco_unitario: "12.00",
      quantidade: 2,
      observacao: "Sem cebola",
      adicionais: [
        { id: 95, nome: "Queijo extra", acrescimo_preco: "3.00" },
      ],
    },
  ],
  criado_em: "2026-07-14T12:30:00-03:00",
  atualizado_em: "2026-07-14T12:31:00-03:00",
};

describe("API administrativa de pedidos", () => {
  it("consulta a fila da unidade sem misturar filtros na rota", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        ({ request }) => {
          expect(new URL(request.url).search).toBe("");
          return HttpResponse.json({
            unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
            pedidos: [pedido],
          });
        },
      ),
    );
    const api = criarApiPedidos(criarClienteApi({ origem: origemApi }));

    await expect(api.consultarFila("bh")).resolves.toMatchObject({
      pedidos: [{ id: 42, estado: "confirmado" }],
    });
  });

  it("consulta pedidos criados pelo filtro explícito", async () => {
    servidor.use(
      http.get(
        `${origemApi}/api/administracao/unidades/bh/pedidos/`,
        ({ request }) => {
          expect(new URL(request.url).searchParams.get("estado")).toBe("criado");
          return HttpResponse.json({
            unidade: { id: 1, nome: "Belô Café BH", slug: "bh" },
            pedidos: [{ ...pedido, estado: "criado" }],
          });
        },
      ),
    );
    const api = criarApiPedidos(criarClienteApi({ origem: origemApi }));

    await expect(api.consultarFila("bh", "criado")).resolves.toMatchObject({
      pedidos: [{ estado: "criado" }],
    });
  });

  it("altera o estado com CSRF e devolve o snapshot confirmado pelo servidor", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    servidor.use(
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(request.headers.get("X-CSRFToken")).toBe("token-atual");
          expect(await request.json()).toEqual({ estado: "em_preparo" });
          return HttpResponse.json({ ...pedido, estado: "em_preparo" });
        },
      ),
    );
    const api = criarApiPedidos(criarClienteApi({ origem: origemApi }));

    await expect(
      api.alterarEstado("bh", 42, { estado: "em_preparo" }),
    ).resolves.toMatchObject({ id: 42, estado: "em_preparo" });
  });

  it("envia o motivo ao cancelar um pedido criado", async () => {
    document.cookie = "csrftoken=token-atual; path=/";
    servidor.use(
      http.patch(
        `${origemApi}/api/administracao/unidades/bh/pedidos/42/estado/`,
        async ({ request }) => {
          expect(await request.json()).toEqual({
            estado: "cancelado",
            motivo: "Cliente desistiu",
          });
          return HttpResponse.json({ ...pedido, estado: "cancelado" });
        },
      ),
    );
    const api = criarApiPedidos(criarClienteApi({ origem: origemApi }));

    await api.alterarEstado("bh", 42, {
      estado: "cancelado",
      motivo: "Cliente desistiu",
    });
  });
});
