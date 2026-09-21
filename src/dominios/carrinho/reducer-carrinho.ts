import type {
  AcaoCarrinho,
  EstadoCarrinho,
  ItemParaAdicionar,
  LinhaCarrinho,
} from "@/dominios/carrinho/tipos";
import { paraCentavos } from "@/dominios/dinheiro/dinheiro";

export const QUANTIDADE_MAXIMA = 32767;

export function quantidadeValida(quantidade: number): boolean {
  return Number.isInteger(quantidade) && quantidade >= 1 && quantidade <= QUANTIDADE_MAXIMA;
}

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
      if (!quantidadeValida(acao.item.quantidade)) return estado;
      const nova = criarLinha(acao.item);
      const jaExiste = estado.linhas.some((linha) => linha.linha_id === nova.linha_id);

      if (!jaExiste) {
        return { ...estado, linhas: [...estado.linhas, nova] };
      }

      if (estado.linhas.some(linha => linha.linha_id === nova.linha_id &&
        !quantidadeValida(linha.quantidade + nova.quantidade))) return estado;

      return {
        ...estado,
        linhas: estado.linhas.map((linha) =>
          linha.linha_id === nova.linha_id
            ? { ...linha, quantidade: linha.quantidade + nova.quantidade }
            : linha,
        ),
      };
    }

    case "substituir": {
      const original = estado.linhas.find(linha => linha.linha_id === acao.linha_id);
      if (!original || original.produto_id !== acao.item.produto_id || !quantidadeValida(acao.item.quantidade)) return estado;
      const nova = criarLinha(acao.item);
      const igual = estado.linhas.find(linha => linha.linha_id !== acao.linha_id && linha.linha_id === nova.linha_id);
      if (igual && !quantidadeValida(igual.quantidade + nova.quantidade)) return estado;
      return { ...estado, linhas: igual
        ? estado.linhas.filter(linha => linha.linha_id !== acao.linha_id).map(linha =>
          linha.linha_id === igual.linha_id ? { ...nova, quantidade: igual.quantidade + nova.quantidade } : linha)
        : estado.linhas.map(linha => linha.linha_id === acao.linha_id ? nova : linha),
      };
    }

    case "alterar_quantidade": {
      if (acao.quantidade <= 0) {
        return {
          ...estado,
          linhas: estado.linhas.filter((linha) => linha.linha_id !== acao.linha_id),
        };
      }

      if (!quantidadeValida(acao.quantidade)) return estado;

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
