import { describe, expect, it } from "vitest";

import {
  calcularPeriodoRapido,
  obterAtalhoSelecionado,
} from "@/dominios/financeiro/atalhos-periodo";

describe("atalhos do calendário financeiro", () => {
  it.each([
    ["dia", "2026-09-06"],
    ["semana", "2026-08-31"],
    ["mes", "2026-09-01"],
    ["bimestre", "2026-09-01"],
    ["trimestre", "2026-07-01"],
    ["semestre", "2026-07-01"],
    ["ano", "2026-01-01"],
  ] as const)(
    "%s vai do início do período até a data de referência",
    (atalho, inicio) => {
      expect(calcularPeriodoRapido(atalho, "2026-09-06")).toEqual({
        inicio,
        fim: "2026-09-06",
      });
    },
  );

  it.each([
    ["semana", "2026-01-01", "2025-12-29"],
    ["semana", "2026-09-07", "2026-09-07"],
    ["semana", "2024-03-03", "2024-02-26"],
    ["mes", "2024-02-29", "2024-02-01"],
    ["bimestre", "2026-02-20", "2026-01-01"],
    ["bimestre", "2026-12-31", "2026-11-01"],
    ["trimestre", "2026-04-01", "2026-04-01"],
    ["trimestre", "2026-12-31", "2026-10-01"],
    ["semestre", "2026-06-30", "2026-01-01"],
    ["semestre", "2026-07-01", "2026-07-01"],
    ["ano", "2024-12-31", "2024-01-01"],
  ] as const)(
    "%s em %s respeita as viradas do calendário",
    (atalho, hoje, inicio) => {
      expect(calcularPeriodoRapido(atalho, hoje)).toEqual({
        inicio,
        fim: hoje,
      });
    },
  );

  it("mantém a seleção histórica da URL sem trocar suas datas pelo dia atual", () => {
    expect(
      obterAtalhoSelecionado("trimestre", {
        inicio: "2024-01-01",
        fim: "2024-03-31",
      }),
    ).toBe("trimestre");
  });

  it.each([undefined, "inventado", "constructor", ["ano", "dia"]])(
    "trata atalho desconhecido %s como personalizado",
    (atalho) => {
      expect(
        obterAtalhoSelecionado(atalho, {
          inicio: "2026-01-01",
          fim: "2026-09-06",
        }),
      ).toBeUndefined();
    },
  );

  it("não rotula um intervalo manual incompatível como ano", () => {
    expect(
      obterAtalhoSelecionado("ano", {
        inicio: "2026-09-01",
        fim: "2026-09-06",
      }),
    ).toBeUndefined();
    expect(
      obterAtalhoSelecionado("ano", { inicio: "inválida", fim: "2026-09-06" }),
    ).toBeUndefined();
  });
});
