import { z } from "zod";

import { clienteApi } from "@/infraestrutura/api/cliente-api";

const dinheiro = z.string().regex(/^\d+\.\d{2}$/);
const quantidade = z.number().int().nonnegative();
const unidade = z.object({ slug: z.string(), nome: z.string() });
const periodo = z.object({ inicio: z.iso.date(), fim: z.iso.date() });
const resumo = z.object({
  faturamento_confirmado: dinheiro,
  pedidos_validos: quantidade,
  ticket_medio: dinheiro,
  subtotal_itens: dinheiro,
  descontos: dinheiro,
  taxas_entrega: dinheiro,
  valor_estornado: dinheiro,
  devolucoes_parciais: dinheiro.default("0.00"),
  pedidos_estornados: quantidade,
});
const grupo = z.object({ nome: z.string(), quantidade, valor_itens: dinheiro });
const relatorio = z.object({
  unidade,
  periodo: periodo.extend({ fuso_horario: z.string() }),
  dados_simulados: z.boolean(),
  resumo,
  dias: z.array(resumo.extend({ data: z.iso.date() })),
  produtos: z.array(grupo),
  categorias: z.array(grupo),
});
const comparativo = z.object({
  periodo,
  dados_simulados: z.boolean(),
  resumo,
  unidades: z.array(z.object({ unidade, fuso_horario: z.string(), resumo })),
});

export type PeriodoFinanceiro = z.infer<typeof periodo>;
export type ResumoFinanceiro = z.infer<typeof resumo>;
export type RelatorioFinanceiro = z.infer<typeof relatorio>;
export type ComparativoFinanceiro = z.infer<typeof comparativo>;
export type GrupoFinanceiro = z.infer<typeof grupo>;

export async function consultarFinanceiro(
  slugUnidade: string,
  intervalo: PeriodoFinanceiro,
  comparar: boolean,
  sinal: AbortSignal,
) {
  const caminho = comparar
    ? "/api/administracao/relatorios/financeiro/comparativo/"
    : `/api/administracao/unidades/${encodeURIComponent(slugUnidade)}/relatorios/financeiro/`;
  const resposta = await clienteApi.solicitar(
    `${caminho}?${new URLSearchParams(intervalo)}`,
    { sinal },
  );
  return comparar ? comparativo.parse(resposta) : relatorio.parse(resposta);
}

export function periodoValido(intervalo: PeriodoFinanceiro) {
  if (!periodo.safeParse(intervalo).success || intervalo.fim === "9999-12-31")
    return false;
  const dias =
    (Date.parse(intervalo.fim) - Date.parse(intervalo.inicio)) / 86_400_000;
  return dias >= 0 && dias < 366;
}
