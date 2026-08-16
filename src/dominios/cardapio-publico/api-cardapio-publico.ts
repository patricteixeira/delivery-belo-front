import type {
  CardapioPublico,
  InformacoesUnidade,
  ProdutoDetalhePublico,
} from "@/dominios/cardapio-publico/tipos";
import { lerRecursoPublico } from "@/infraestrutura/api/leitor-publico";

// Defasagem tolerada enquanto não existe checkout: o servidor revalida o cardápio
// no momento da compra, que é a autoridade real sobre preço e disponibilidade.
const REVALIDACAO_PUBLICA_SEGUNDOS = 60;

function caminhoUnidade(slugUnidade: string): string {
  return `/api/unidades/${encodeURIComponent(slugUnidade)}`;
}

export function lerCardapioPublico(slugUnidade: string): Promise<CardapioPublico> {
  return lerRecursoPublico<CardapioPublico>(`${caminhoUnidade(slugUnidade)}/cardapio/`, {
    revalidarSegundos: REVALIDACAO_PUBLICA_SEGUNDOS,
  });
}

export function lerProdutoPublico(
  slugUnidade: string,
  produtoId: number,
): Promise<ProdutoDetalhePublico> {
  return lerRecursoPublico<ProdutoDetalhePublico>(
    `${caminhoUnidade(slugUnidade)}/produtos/${produtoId}/`,
    { revalidarSegundos: REVALIDACAO_PUBLICA_SEGUNDOS },
  );
}

export function lerInformacoesUnidade(
  slugUnidade: string,
): Promise<InformacoesUnidade> {
  return lerRecursoPublico<InformacoesUnidade>(
    `${caminhoUnidade(slugUnidade)}/informacoes/`,
    { revalidarSegundos: REVALIDACAO_PUBLICA_SEGUNDOS },
  );
}
