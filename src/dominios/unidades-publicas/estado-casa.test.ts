import { describe, expect, it } from "vitest";

import type { HorarioFuncionamentoPublico } from "@/dominios/cardapio-publico/tipos";
import { descreverEstado } from "@/dominios/unidades-publicas/estado-casa";

const SEMANA_INTEIRA: HorarioFuncionamentoPublico[] = Array.from(
  { length: 7 },
  (_, dia_semana) => ({ dia_semana, abre: "08:00", fecha: "22:00" }),
);

// 17 de agosto de 2026 é uma segunda-feira.
function segunda(hora: number, minuto = 0): Date {
  return new Date(2026, 7, 17, hora, minuto);
}

describe("descrição do estado da casa", () => {
  it("confirma que a data de referência é segunda-feira", () => {
    expect(segunda(12).getDay()).toBe(1);
  });

  it("informa até quando fica aberta", () => {
    expect(
      descreverEstado(
        { aberto_agora: true, horarios_funcionamento: SEMANA_INTEIRA },
        segunda(12),
      ),
    ).toBe("Aberta agora, até 22:00");
  });

  it("informa a reabertura no mesmo dia quando ainda não abriu", () => {
    expect(
      descreverEstado(
        { aberto_agora: false, horarios_funcionamento: SEMANA_INTEIRA },
        segunda(6),
      ),
    ).toBe("Fechada agora, abre hoje às 08:00");
  });

  it("informa a reabertura no dia seguinte quando já fechou", () => {
    expect(
      descreverEstado(
        { aberto_agora: false, horarios_funcionamento: SEMANA_INTEIRA },
        segunda(23),
      ),
    ).toBe("Fechada agora, abre terça às 08:00");
  });

  it("atravessa a virada da semana para achar o próximo dia aberto", () => {
    const somenteSegunda: HorarioFuncionamentoPublico[] = [
      { dia_semana: 0, abre: "08:00", fecha: "22:00" },
    ];

    expect(
      descreverEstado(
        { aberto_agora: false, horarios_funcionamento: somenteSegunda },
        segunda(23),
      ),
    ).toBe("Fechada agora, abre segunda às 08:00");
  });

  it("não promete reabertura quando não há expediente", () => {
    expect(
      descreverEstado(
        { aberto_agora: false, horarios_funcionamento: [] },
        segunda(12),
      ),
    ).toBe("Fechada, sem horário de atendimento definido");
  });
});
