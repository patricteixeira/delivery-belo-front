import type {
  CardapioPublico,
  ProdutoResumoPublico,
} from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { precoComDescontoPercentual, precoDosItensAvulsos } from "@/dominios/cardapio-publico/preco-combo";
import { deCentavos, paraCentavos } from "@/dominios/dinheiro/dinheiro";

/**
 * Confere o carrinho guardado contra o cardápio corrente da unidade.
 *
 * Divergências são expostas para a pessoa decidir; nada é corrigido em silêncio,
 * porque corrigir preço calado é como se perde confiança. O backend continua sendo
 * a autoridade final e revalidará tudo no checkout.
 */

export type Divergencia =
  | "produto_indisponivel"
  | "adicional_indisponivel"
  | "selecao_invalida"
  | "preco_alterado";

export interface LinhaConferida {
  linha: LinhaCarrinho;
  divergencias: Divergencia[];
  precoAtual: string;
}

function indexarProdutos(cardapio: CardapioPublico): Map<number, ProdutoResumoPublico> {
  return new Map(
    cardapio.categorias.flatMap((categoria) =>
      categoria.produtos.map((produto) => [produto.id, produto] as const),
    ),
  );
}

export function conferirLinhas(
  linhas: LinhaCarrinho[],
  cardapio: CardapioPublico,
): LinhaConferida[] {
  const produtos = indexarProdutos(cardapio);

  return linhas.map((linha) => {
    const produto = produtos.get(linha.produto_id);

    if (!produto || produto.venda_avulsa === false) {
      const divergencias: Divergencia[] = ["produto_indisponivel"];

      if (linha.adicionais_ids.length > 0) {
        divergencias.push("adicional_indisponivel");
      }

      return { linha, divergencias, precoAtual: linha.exibicao.preco };
    }

    const percentual = produto.percentual_desconto_combo;
    const divergencias: Divergencia[] =
      percentual || produto.preco === linha.exibicao.preco ? [] : ["preco_alterado"];

    let precoAtual = paraCentavos(produto.preco);
    if (produto.grupos_adicionais) {
      const adicionais = new Map(produto.grupos_adicionais.flatMap(grupo =>
        grupo.adicionais.map(adicional => [adicional.id, adicional] as const)));
      const selecionados = linha.adicionais_ids.flatMap(id => {
        const opcao = adicionais.get(id);
        return opcao ? [opcao] : [];
      });
      if (percentual) {
        precoAtual = precoComDescontoPercentual(precoDosItensAvulsos(selecionados), percentual);
        if (deCentavos(precoAtual) !== linha.exibicao.preco) divergencias.push("preco_alterado");
      }
      for (const id of linha.adicionais_ids) {
        const atual = adicionais.get(id);
        if (!atual) {
          if (!divergencias.includes("adicional_indisponivel")) divergencias.push("adicional_indisponivel");
          continue;
        }
        precoAtual += paraCentavos(atual.acrescimo_preco);
        const anterior = linha.exibicao.adicionais.find(adicional => adicional.id === id);
        if (anterior?.acrescimo_preco !== atual.acrescimo_preco && !divergencias.includes("preco_alterado")) {
          divergencias.push("preco_alterado");
        }
      }
      const invalida = new Set(linha.adicionais_ids).size !== linha.adicionais_ids.length ||
        (percentual && !selecionados.some((opcao) => opcao.preco_avulso !== undefined)) ||
        produto.grupos_adicionais.some(grupo => {
          const quantidade = grupo.adicionais.filter(adicional => linha.adicionais_ids.includes(adicional.id)).length;
          return quantidade < grupo.minimo_selecoes || quantidade > grupo.maximo_selecoes;
        });
      if (invalida) divergencias.push("selecao_invalida");
    }
    return { linha, divergencias, precoAtual: deCentavos(precoAtual) };
  });
}
