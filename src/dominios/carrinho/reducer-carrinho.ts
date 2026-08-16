import type {
  AcaoCarrinho,
  EstadoCarrinho,
  ItemParaAdicionar,
  LinhaCarrinho,
} from "@/dominios/carrinho/tipos";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";

/**
 * Identidade local da linha. Mesmo produto com conjuntos diferentes de adicionais
 * ou observações diferentes são linhas distintas; a ordem em que a pessoa marcou
 * os adicionais é irrelevante.
 */
export function montarChaveLinha(
  produtoId: number,
  adicionaisIds: number[],
  observacao: string,
): string {
  const adicionais = [...adicionaisIds].sort((um, outro) => um - outro).join("-");

  return `${produtoId}|${adicionais}|${observacao.trim()}`;
}

function criarLinha(item: ItemParaAdicionar): LinhaCarrinho {
  return {
    linha_id: montarChaveLinha(item.produto_id, item.adicionais_ids, item.observacao),
    produto_id: item.produto_id,
    quantidade: item.quantidade,
    adicionais_ids: [...item.adicionais_ids].sort((um, outro) => um - outro),
    observacao: item.observacao.trim(),
    exibicao: item.exibicao,
  };
}

export function subtotalDaLinhaEmCentavos(linha: LinhaCarrinho): number {
  const acrescimos = linha.exibicao.adicionais.reduce(
    (soma, adicional) => soma + paraCentavos(adicional.acrescimo_preco),
    0,
  );

  return (paraCentavos(linha.exibicao.preco) + acrescimos) * linha.quantidade;
}

export function reducerCarrinho(
  estado: EstadoCarrinho,
  acao: AcaoCarrinho,
): EstadoCarrinho {
  switch (acao.tipo) {
    case "restaurar":
      return { linhas: acao.linhas, unidade_restaurada: acao.slug_unidade };

    case "adicionar": {
      const nova = criarLinha(acao.item);
      const jaExiste = estado.linhas.some((linha) => linha.linha_id === nova.linha_id);

      if (!jaExiste) {
        return { ...estado, linhas: [...estado.linhas, nova] };
      }

      return {
        ...estado,
        linhas: estado.linhas.map((linha) =>
          linha.linha_id === nova.linha_id
            ? { ...linha, quantidade: linha.quantidade + nova.quantidade }
            : linha,
        ),
      };
    }

    case "alterar_quantidade": {
      if (acao.quantidade <= 0) {
        return {
          ...estado,
          linhas: estado.linhas.filter((linha) => linha.linha_id !== acao.linha_id),
        };
      }

      return {
        ...estado,
        linhas: estado.linhas.map((linha) =>
          linha.linha_id === acao.linha_id
            ? { ...linha, quantidade: acao.quantidade }
            : linha,
        ),
      };
    }

    case "remover":
      return {
        ...estado,
        linhas: estado.linhas.filter((linha) => linha.linha_id !== acao.linha_id),
      };

    case "limpar":
      return { ...estado, linhas: [] };
  }
}
