import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";

export const pedidoHistorico: PedidoAdministrativo & {
  eventos: {
    id: number;
    tipo: string;
    de_estado: string;
    para_estado: string;
    motivo: string;
    criado_em: string;
  }[];
} = {
  id: 42,
  numero: "BH-042",
  estado: "cancelado",
  tipo_entrega: "entrega",
  cliente: { nome: "Maria do teste", telefone: "+5531999999999" },
  endereco: {
    logradouro: "Rua do teste",
    numero: "100",
    bairro: "Centro",
    cidade: "Belo Horizonte",
    cep: "30110-000",
  },
  observacoes: "Entregar na portaria",
  tempo_estimado_min: 20,
  valores: {
    subtotal: "30.00",
    desconto: "2.00",
    taxa_entrega: "5.00",
    total: "33.00",
  },
  itens: [
    {
      id: 81,
      nome: "Café original",
      preco_unitario: "12.00",
      quantidade: 2,
      observacao: "Bem quente",
      adicionais: [{ id: 95, nome: "Leite original", acrescimo_preco: "3.00" }],
    },
  ],
  criado_em: "2026-09-01T15:00:00-03:00",
  atualizado_em: "2026-09-01T15:10:00-03:00",
  eventos: [
    {
      id: 1,
      tipo: "pedido_cancelado",
      de_estado: "criado",
      para_estado: "cancelado",
      motivo: "Cliente desistiu",
      criado_em: "2026-09-01T15:10:00-03:00",
    },
  ],
};

export const historicoBh = {
  unidade: { id: 1, slug: "bh", nome: "Belô Café BH" },
  pedidos: [
    {
      id: 42,
      numero: "BH-042",
      estado: "cancelado",
      tipo_entrega: "entrega",
      cliente_nome: "Maria do teste",
      total: "33.00",
      criado_em: "2026-09-01T15:00:00-03:00",
    },
  ],
  paginacao: { pagina: 1, por_pagina: 20, total: 21, paginas: 2 },
};
