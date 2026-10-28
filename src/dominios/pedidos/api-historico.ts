import { z } from "zod";

import type { EstadoPedido } from "@/dominios/pedidos/tipos";
import { clienteApi } from "@/infraestrutura/api/cliente-api";

export const estadosHistorico: Record<EstadoPedido, string> = {
  criado: "Criado",
  confirmado: "Confirmado",
  em_preparo: "Em preparo",
  pronto: "Pronto",
  saiu_para_entrega: "Saiu para entrega",
  concluido: "Concluído",
  cancelado: "Cancelado",
};
const estado = z.enum([
  "criado",
  "confirmado",
  "em_preparo",
  "pronto",
  "saiu_para_entrega",
  "concluido",
  "cancelado",
]);
const dinheiro = z.string().regex(/^\d+\.\d{2}$/);
const identificador = z.number().int().positive();
const dataHora = z.iso.datetime({ offset: true });
const filtros = z
  .object({
    inicio: z.iso.date(),
    fim: z.iso.date(),
    estado: z.union([estado, z.literal("")]),
    numero: z.string().trim().max(32),
    pagina: z.number().int().min(1).max(100000),
  })
  .refine((valor) => {
    const dias =
      (Date.parse(valor.fim) - Date.parse(valor.inicio)) / 86_400_000;
    return dias >= 0 && dias < 366;
  });
const resumoPedido = z.object({
  id: identificador,
  numero: z.string(),
  estado,
  tipo_entrega: z.enum(["retirada", "entrega"]),
  cliente_nome: z.string(),
  total: dinheiro,
  criado_em: dataHora,
});
const historico = z.object({
  unidade: z.object({ id: identificador, slug: z.string(), nome: z.string() }),
  pedidos: z.array(resumoPedido).max(20),
  paginacao: z.object({
    pagina: identificador,
    por_pagina: z.literal(20),
    total: z.number().int().nonnegative(),
    paginas: identificador,
  }),
});
const detalhePedido = z.object({
  id: identificador,
  numero: z.string(),
  estado,
  tipo_entrega: z.enum(["retirada", "entrega"]),
  cliente: z.object({ nome: z.string(), telefone: z.string() }),
  endereco: z
    .object({
      cep: z.string().optional(),
      logradouro: z.string().optional(),
      numero: z.string().optional(),
      complemento: z.string().optional(),
      bairro: z.string().optional(),
      cidade: z.string().optional(),
    })
    .nullable(),
  observacoes: z.string(),
  tempo_estimado_min: z.number().int().nonnegative(),
  valores: z.object({
    subtotal: dinheiro,
    desconto: dinheiro,
    taxa_entrega: dinheiro,
    total: dinheiro,
  }),
  itens: z.array(
    z.object({
      id: identificador,
      nome: z.string(),
      preco_unitario: dinheiro,
      quantidade: identificador,
      observacao: z.string(),
      ajuste: z.object({
        tipo: z.enum(["troca", "devolucao"]),
        nome_original: z.string(),
        motivo: z.string(),
        devolucao_estado: z.enum(["pendente", "concluida"]).nullable(),
        valor_devolucao: dinheiro,
        dados_simulados: z.boolean(),
      }).optional(),
      adicionais: z.array(
        z.object({
          id: identificador,
          nome: z.string(),
          acrescimo_preco: dinheiro,
        }),
      ),
    }),
  ),
  criado_em: dataHora,
  atualizado_em: dataHora,
  revisao_comanda: identificador.optional(),
  impressao_pendente: z.boolean().optional(),
  devolucoes: z.array(z.object({
    id: identificador, valor: dinheiro,
    estado: z.enum(["pendente", "concluida"]), dados_simulados: z.boolean(),
  })).optional(),
  eventos: z.array(
    z.object({
      id: identificador,
      tipo: z.string(),
      de_estado: z.union([estado, z.literal("")]),
      para_estado: z.union([estado, z.literal("")]),
      motivo: z.string(),
      criado_em: dataHora,
    }),
  ),
});

export type FiltrosHistorico = z.infer<typeof filtros>;
export type HistoricoPedidos = z.infer<typeof historico>;
export type DetalhePedidoHistorico = z.infer<typeof detalhePedido>;

export function validarFiltrosHistorico(
  valor: unknown,
): valor is FiltrosHistorico {
  return filtros.safeParse(valor).success;
}

export function parametrosHistorico(valor: FiltrosHistorico) {
  const parametros = new URLSearchParams({
    inicio: valor.inicio,
    fim: valor.fim,
  });
  if (valor.estado) parametros.set("estado", valor.estado);
  if (valor.numero.trim()) parametros.set("numero", valor.numero.trim());
  parametros.set("pagina", String(valor.pagina));
  return parametros;
}

const caminhoHistorico = (unidade: string) =>
  `/api/administracao/unidades/${encodeURIComponent(unidade)}/pedidos/historico/`;

export async function consultarHistorico(
  unidade: string,
  selecao: FiltrosHistorico,
  sinal: AbortSignal,
) {
  const resposta = historico.parse(
    await clienteApi.solicitar(
      `${caminhoHistorico(unidade)}?${parametrosHistorico(selecao)}`,
      { sinal },
    ),
  );
  if (resposta.unidade.slug !== unidade)
    throw new Error("Unidade divergente na resposta do histórico.");
  return resposta;
}

export async function consultarPedidoHistorico(
  unidade: string,
  pedidoId: number,
  sinal: AbortSignal,
) {
  const resposta = detalhePedido.parse(
    await clienteApi.solicitar(`${caminhoHistorico(unidade)}${pedidoId}/`, {
      sinal,
    }),
  );
  if (resposta.id !== pedidoId)
    throw new Error("Pedido divergente na resposta do histórico.");
  return resposta;
}
