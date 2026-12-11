import Link from "next/link";
import { notFound } from "next/navigation";

import {
  lerInformacoesUnidade,
  lerProdutoPublico,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { FotoProduto } from "@/dominios/cardapio-publico/foto-produto";
import { MontagemProduto } from "@/dominios/cardapio-publico/montagem-produto";
import { AtalhoCarrinho } from "@/dominios/carrinho/atalho-carrinho";
import type {
  InformacoesUnidade,
  ProdutoDetalhePublico,
} from "@/dominios/cardapio-publico/tipos";
import { descreverEstado } from "@/dominios/unidades-publicas/estado-casa";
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
): Promise<[ProdutoDetalhePublico, InformacoesUnidade]> {
  try {
    return await Promise.all([
      lerProdutoPublico(slugUnidade, produtoId),
      lerInformacoesUnidade(slugUnidade),
    ]);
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

  const [produto, informacoes] = await carregarProduto(slug_unidade, identificador);

  return (
    <main className="publico-secao publico-secao-produto" id="conteudo-principal">
      <Link className="publico-voltar" href={`/${slug_unidade}`}>
        <span className="publico-seta" aria-hidden="true">←</span>
        Voltar ao cardápio
      </Link>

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

          {informacoes.aberto_agora ? null : (
            <p className="publico-aviso-fechada">
              {descreverEstado(informacoes, new Date())}
            </p>
          )}

          {produto.venda_avulsa === false ? null : <MontagemProduto
            produto={produto}
            abertoAgora={informacoes.aberto_agora}
          />}
          <AtalhoCarrinho />
        </div>
      </article>
    </main>
  );
}
