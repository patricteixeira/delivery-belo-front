import { describe, expect, it } from "vitest";

import {
  NOMES_DIAS,
  resumirExpediente,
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

describe("resumo do expediente", () => {
  it("descreve a casa fechada quando nenhum dia está aberto", () => {
    expect(resumirExpediente([])).toEqual({
      dias: 0,
      titulo: "fechada",
      detalhe: "Nenhum dia aberto. A casa não recebe pedidos.",
    });
  });

  it("chama de todo dia a semana inteira com o mesmo horário", () => {
    const semana = NOMES_DIAS.map((_, dia) => horario({ dia_semana: dia }));

    expect(resumirExpediente(semana)).toEqual({
      dias: 7,
      titulo: "todo dia",
      detalhe: "08:00 às 22:00",
    });
  });

  it("conta os dias quando o horário é o mesmo mas a semana não é inteira", () => {
    const uteis = [0, 1, 2].map((dia) => horario({ dia_semana: dia }));

    expect(resumirExpediente(uteis)).toEqual({
      dias: 3,
      titulo: "3 dias",
      detalhe: "08:00 às 22:00",
    });
  });

  it("avisa que os horários variam quando os dias divergem", () => {
    const variados = [
      horario({ dia_semana: 0 }),
      horario({ dia_semana: 1, fecha: "18:00" }),
    ];

    expect(resumirExpediente(variados)).toEqual({
      dias: 2,
      titulo: "2 dias",
      detalhe: "Horários variam por dia.",
    });
  });

  it("fala no singular quando só um dia está aberto", () => {
    expect(resumirExpediente([horario({ dia_semana: 5 })])).toEqual({
      dias: 1,
      titulo: "1 dia",
      detalhe: "08:00 às 22:00",
    });
  });
});
