import Link from "next/link";
import { notFound } from "next/navigation";
import { PrivacidadeVisitas } from "@/dominios/marketing/privacidade-visitas";

import {
  lerInformacoesUnidade,
  lerProdutoPublico,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { FotoProduto } from "@/dominios/cardapio-publico/foto-produto";
import { MontagemProduto } from "@/dominios/cardapio-publico/montagem-produto";
import { AtalhoCarrinho } from "@/dominios/carrinho/atalho-carrinho";
import { CardapioInativo } from "@/dominios/unidades-publicas/cardapio-inativo";
import { InformacoesProduto, PrecoProduto, SelosProduto } from "@/dominios/cardapio-publico/apresentacao-produto";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesPaginaProduto {
  params: Promise<{ slug_unidade: string; produto_id: string }>;
}

// A busca fica isolada da renderização: JSX construído dentro de try/catch daria a
// impressão falsa de que erros de renderização seriam capturados aqui.
async function carregarProduto(
  slugUnidade: string,
  produtoId: number,
) {
  try {
    const informacoes = await lerInformacoesUnidade(slugUnidade);
    const produto = informacoes.aberto_agora ? await lerProdutoPublico(slugUnidade, produtoId) : null;
    return { informacoes, produto };
  } catch (causa) {
    if (causa instanceof ErroApi && causa.status === 404) {
      notFound();
    }

    throw causa;
  }
}

export default async function PaginaProduto({ params }: PropriedadesPaginaProduto) {
  const { slug_unidade, produto_id } = await params;
  const identificador = Number(produto_id);

  if (!Number.isInteger(identificador) || identificador <= 0) {
    notFound();
  }

  const { produto, informacoes } = await carregarProduto(slug_unidade, identificador);
  if (!produto) return <CardapioInativo unidade={informacoes} />;

  return (
    <main className="publico-secao publico-secao-produto" id="conteudo-principal">
      <Link data-acao-visita="voltar" className="publico-voltar" href={`/${slug_unidade}`}>
        <span className="publico-seta" aria-hidden="true">←</span>
        Voltar ao cardápio
      </Link>

      {slug_unidade === "bh" && <PrivacidadeVisitas produto={identificador} />}
      <article className="publico-detalhe">
        <header className="publico-detalhe-identidade">
          <p className="publico-categoria-etiqueta">{produto.categoria.nome}</p>
          <h1 className="publico-titulo publico-titulo-produto">{produto.nome}</h1>
          <SelosProduto selos={produto.selos} />
          {produto.descricao ? <p className="publico-linha-fina">{produto.descricao}</p> : null}
          <PrecoProduto produto={produto} classe="publico-preco-detalhe" />
        </header>

        <div className="publico-detalhe-midia">
          <FotoProduto chaveFoto={produto.chave_foto} nome={produto.nome} />
        </div>

        <div className="publico-detalhe-pedido">
          <InformacoesProduto informacoes={produto.informacoes} />

          {produto.venda_avulsa === false ? null : <MontagemProduto
            produto={produto}
            abertoAgora
          />}
          <AtalhoCarrinho />
        </div>
      </article>
    </main>
  );
}
