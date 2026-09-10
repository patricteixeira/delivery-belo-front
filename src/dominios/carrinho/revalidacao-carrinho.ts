import type {
  CardapioPublico,
  ProdutoResumoPublico,
} from "@/dominios/cardapio-publico/tipos";
import type { LinhaCarrinho } from "@/dominios/carrinho/tipos";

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

    const divergencias: Divergencia[] =
      produto.preco === linha.exibicao.preco ? [] : ["preco_alterado"];

    return { linha, divergencias, precoAtual: produto.preco };
  });
}
