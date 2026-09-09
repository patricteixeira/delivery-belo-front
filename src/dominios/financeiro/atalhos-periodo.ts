import { z } from "zod";

import type { PeriodoFinanceiro } from "@/dominios/financeiro/api-financeiro";

export const atalhosFinanceiros = [
  { valor: "dia", rotulo: "Dia" },
  { valor: "semana", rotulo: "Semana" },
  { valor: "mes", rotulo: "Mês" },
  { valor: "bimestre", rotulo: "Bimestre" },
  { valor: "trimestre", rotulo: "Trimestre" },
  { valor: "semestre", rotulo: "Semestre" },
  { valor: "ano", rotulo: "Ano" },
] as const;

export type AtalhoFinanceiro = (typeof atalhosFinanceiros)[number]["valor"];

const dataIso = z.iso.date();
const mesesPorPeriodo = {
  mes: 1,
  bimestre: 2,
  trimestre: 3,
  semestre: 6,
  ano: 12,
};

export function calcularPeriodoRapido(
  atalho: AtalhoFinanceiro,
  referencia: string,
): PeriodoFinanceiro {
  dataIso.parse(referencia);
  if (atalho === "dia") return { inicio: referencia, fim: referencia };
  if (atalho === "semana") {
    // A referência já é uma data no fuso das casas; UTC serve só à aritmética civil.
    const segunda = new Date(`${referencia}T12:00:00Z`);
    segunda.setUTCDate(segunda.getUTCDate() - ((segunda.getUTCDay() + 6) % 7));
    return { inicio: segunda.toISOString().slice(0, 10), fim: referencia };
  }
  const mes = Number(referencia.slice(5, 7));
  const tamanho = mesesPorPeriodo[atalho];
  const primeiroMes = Math.floor((mes - 1) / tamanho) * tamanho + 1;
  return {
    inicio: `${referencia.slice(0, 4)}-${String(primeiroMes).padStart(2, "0")}-01`,
    fim: referencia,
  };
}

export function obterAtalhoSelecionado(
  atalho: unknown,
  periodo: PeriodoFinanceiro,
): AtalhoFinanceiro | undefined {
  const conhecido = atalhosFinanceiros.find((opcao) => opcao.valor === atalho);
  if (!conhecido || !dataIso.safeParse(periodo.fim).success) return undefined;
  const esperado = calcularPeriodoRapido(conhecido.valor, periodo.fim);
  return esperado.inicio === periodo.inicio ? conhecido.valor : undefined;
}
