import type { GrupoAdicionalPublico } from "@/dominios/cardapio-publico/tipos";

// O frontend antecipa o erro útil; o backend continua sendo a autoridade e
// revalidará os mesmos limites no checkout.

function selecionadosNoGrupo(
  grupo: GrupoAdicionalPublico,
  selecionados: number[],
): number[] {
  const idsDoGrupo = new Set(grupo.adicionais.map((adicional) => adicional.id));

  return selecionados.filter((id) => idsDoGrupo.has(id));
}

export function grupoAtingiuMaximo(
  grupo: GrupoAdicionalPublico,
  selecionados: number[],
): boolean {
  return selecionadosNoGrupo(grupo, selecionados).length >= grupo.maximo_selecoes;
}

/**
 * Devolve o que falta, em texto acionável. Um controle apenas esmaecido não explica
 * a razão; a mensagem diz qual grupo e quantas opções.
 */
export function pendenciasDaSelecao(
  grupos: GrupoAdicionalPublico[],
  selecionados: number[],
): string[] {
  return grupos.flatMap((grupo) => {
    const escolhidos = selecionadosNoGrupo(grupo, selecionados).length;

    if (escolhidos > grupo.maximo_selecoes) {
      return [`${grupo.nome}: selecione no máximo ${grupo.maximo_selecoes} ${grupo.maximo_selecoes === 1 ? "opção" : "opções"}.`];
    }

    if (escolhidos >= grupo.minimo_selecoes) {
      return [];
    }

    const substantivo = grupo.minimo_selecoes === 1 ? "opção" : "opções";

    return [`${grupo.nome}: selecione ${grupo.minimo_selecoes} ${substantivo}.`];
  });
}
