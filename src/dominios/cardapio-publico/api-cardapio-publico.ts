import type {
  CardapioPublico,
  InformacoesUnidade,
  ProdutoDetalhePublico,
  UnidadePublica,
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

// No carrinho, uma resposta antiga pode invalidar um preço que o cliente acabou
// de conferir ao incluir uma sugestão. Usa o mesmo contrato, sempre atualizado.
export function lerCardapioParaCarrinho(slugUnidade: string): Promise<CardapioPublico> {
  const consulta = slugUnidade === "bh" ? "?incluir_opcoes=1" : "";
  return lerRecursoPublico<CardapioPublico>(`${caminhoUnidade(slugUnidade)}/cardapio/${consulta}`);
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

// Sem revalidação: a resposta carrega `aberto_agora`, que muda com o relógio. Duplicar
// a regra de expediente no navegador para poder cachear faria as duas divergirem, e o
// custo de uma leitura fresca é irrelevante a este volume.
export function lerInformacoesUnidade(
  slugUnidade: string,
): Promise<InformacoesUnidade> {
  return lerRecursoPublico<InformacoesUnidade>(
    `${caminhoUnidade(slugUnidade)}/informacoes/`,
  );
}

export function listarUnidadesPublicas(): Promise<UnidadePublica[]> {
  return lerRecursoPublico<{ unidades: UnidadePublica[] }>("/api/unidades/").then(
    (resposta) => resposta.unidades,
  );
}
