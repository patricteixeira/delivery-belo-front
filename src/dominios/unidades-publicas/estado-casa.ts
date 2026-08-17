import type { HorarioFuncionamentoPublico } from "@/dominios/cardapio-publico/tipos";

/**
 * Traduz o estado operacional em uma frase acionável.
 *
 * `aberto_agora` vem do servidor, que é a autoridade — aqui só decidimos o texto e,
 * quando fechada, qual é o próximo dia com expediente. O dia da semana do JavaScript
 * começa no domingo; o contrato começa na segunda, e a conversão fica isolada nesta
 * função para não vazar por aí.
 */

const NOMES_DIAS = [
  "segunda",
  "terça",
  "quarta",
  "quinta",
  "sexta",
  "sábado",
  "domingo",
] as const;

interface EstadoDaCasa {
  aberto_agora: boolean;
  horarios_funcionamento: HorarioFuncionamentoPublico[];
}

function diaDoContrato(momento: Date): number {
  // getDay(): 0 é domingo. Contrato: 0 é segunda.
  return (momento.getDay() + 6) % 7;
}

function horaCorrente(momento: Date): string {
  return `${String(momento.getHours()).padStart(2, "0")}:${String(
    momento.getMinutes(),
  ).padStart(2, "0")}`;
}

export function descreverEstado(estado: EstadoDaCasa, momento: Date): string {
  const hoje = diaDoContrato(momento);
  const expedienteDeHoje = estado.horarios_funcionamento.find(
    (horario) => horario.dia_semana === hoje,
  );

  if (estado.aberto_agora) {
    return expedienteDeHoje
      ? `Aberta agora, até ${expedienteDeHoje.fecha}`
      : "Aberta agora";
  }

  if (estado.horarios_funcionamento.length === 0) {
    return "Fechada, sem horário de atendimento definido";
  }

  if (expedienteDeHoje && horaCorrente(momento) < expedienteDeHoje.abre) {
    return `Fechada agora, abre hoje às ${expedienteDeHoje.abre}`;
  }

  // Procura o próximo dia com expediente, atravessando a virada da semana.
  for (let avanco = 1; avanco <= 7; avanco += 1) {
    const dia = (hoje + avanco) % 7;
    const proximo = estado.horarios_funcionamento.find(
      (horario) => horario.dia_semana === dia,
    );

    if (proximo) {
      return `Fechada agora, abre ${NOMES_DIAS[dia]} às ${proximo.abre}`;
    }
  }

  return "Fechada, sem horário de atendimento definido";
}
