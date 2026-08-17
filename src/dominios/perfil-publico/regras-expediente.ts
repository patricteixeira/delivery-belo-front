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
