import type { HorarioFuncionamento } from "@/dominios/perfil-publico/tipos";

// Índice 0 é segunda, seguindo a convenção date.weekday() usada pelo backend.
export const NOMES_DIAS = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
  "Domingo",
] as const;

const PADRAO_HORA = /^([01]\d|2[0-3]):([0-5]\d)$/;

/**
 * Antecipa o erro útil antes de gastar uma requisição. O backend continua sendo a
 * autoridade e revalida as mesmas regras.
 */
export function validarExpediente(horarios: HorarioFuncionamento[]): string[] {
  const erros = horarios.flatMap((horario) => {
    const dia = NOMES_DIAS[horario.dia_semana] ?? "Dia inválido";

    if (!PADRAO_HORA.test(horario.abre) || !PADRAO_HORA.test(horario.fecha)) {
      return [`${dia}: use o formato HH:MM.`];
    }

    // Comparação textual é exata porque o padrão exige HH:MM com zero à esquerda.
    if (horario.abre >= horario.fecha) {
      return [`${dia}: o fechamento deve ser posterior à abertura.`];
    }

    return [];
  });

  const dias = horarios.map((horario) => horario.dia_semana);
  if (dias.length !== new Set(dias).size) {
    erros.push("Cada dia aceita apenas um intervalo.");
  }

  return erros;
}

export interface ResumoExpediente {
  dias: number;
  titulo: string;
  detalhe: string;
}

/**
 * Traduz o expediente para a mesma frase que a pessoa lê no site público, para que a
 * conferência antes de salvar não dependa de somar sete linhas de formulário na cabeça.
 */
export function resumirExpediente(
  horarios: HorarioFuncionamento[],
): ResumoExpediente {
  const [primeiro] = horarios;

  if (primeiro === undefined) {
    return {
      dias: 0,
      titulo: "fechada",
      detalhe: "Nenhum dia aberto. A casa não recebe pedidos.",
    };
  }

  const titulo =
    horarios.length === NOMES_DIAS.length
      ? "todo dia"
      : `${horarios.length} ${horarios.length === 1 ? "dia" : "dias"}`;

  const mesmoHorario = horarios.every(
    (horario) => horario.abre === primeiro.abre && horario.fecha === primeiro.fecha,
  );

  return {
    dias: horarios.length,
    titulo,
    detalhe: mesmoHorario
      ? `${primeiro.abre} às ${primeiro.fecha}`
      : "Horários variam por dia.",
  };
}
