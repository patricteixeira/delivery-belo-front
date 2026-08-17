import { describe, expect, it } from "vitest";

import {
  NOMES_DIAS,
  validarExpediente,
} from "@/dominios/perfil-publico/regras-expediente";
import type { HorarioFuncionamento } from "@/dominios/perfil-publico/tipos";

function horario(
  sobrescritas: Partial<HorarioFuncionamento> = {},
): HorarioFuncionamento {
  return { dia_semana: 0, abre: "08:00", fecha: "22:00", ...sobrescritas };
}

describe("regras do expediente", () => {
  it("nomeia os dias começando na segunda, como o backend", () => {
    expect(NOMES_DIAS).toHaveLength(7);
    expect(NOMES_DIAS[0]).toBe("Segunda");
    expect(NOMES_DIAS[6]).toBe("Domingo");
  });

  it("não aponta erro em expediente coerente", () => {
    expect(validarExpediente([horario(), horario({ dia_semana: 1 })])).toEqual([]);
  });

  it("aceita expediente vazio", () => {
    expect(validarExpediente([])).toEqual([]);
  });

  it("aponta fechamento anterior à abertura", () => {
    expect(validarExpediente([horario({ abre: "22:00", fecha: "08:00" })])).toEqual([
      "Segunda: o fechamento deve ser posterior à abertura.",
    ]);
  });

  it("aponta fechamento igual à abertura", () => {
    expect(validarExpediente([horario({ fecha: "08:00" })])).toHaveLength(1);
  });

  it("aponta formato de hora inválido", () => {
    expect(validarExpediente([horario({ abre: "8:00" })])).toEqual([
      "Segunda: use o formato HH:MM.",
    ]);
    expect(validarExpediente([horario({ fecha: "24:00" })])).toHaveLength(1);
  });

  it("aponta dia repetido", () => {
    expect(validarExpediente([horario(), horario()])).toContain(
      "Cada dia aceita apenas um intervalo.",
    );
  });

  it("acumula erros de dias diferentes", () => {
    expect(
      validarExpediente([
        horario({ abre: "22:00", fecha: "08:00" }),
        horario({ dia_semana: 1, abre: "8:00" }),
      ]),
    ).toHaveLength(2);
  });
});
