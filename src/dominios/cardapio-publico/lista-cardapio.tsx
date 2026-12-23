import Link from "next/link";

import { FotoProduto } from "@/dominios/cardapio-publico/foto-produto";
import type { CategoriaPublica } from "@/dominios/cardapio-publico/tipos";
import { PrecoProduto, SelosProduto } from "@/dominios/cardapio-publico/apresentacao-produto";

interface PropriedadesListaCardapio {
  slugUnidade: string;
  categorias: CategoriaPublica[];
}

export function ListaCardapio({ slugUnidade, categorias }: PropriedadesListaCardapio) {
  if (categorias.length === 0) {
    return (
      <p className="publico-vazio">
        Esta casa está sem nenhum item disponível no momento. Tente novamente mais
        tarde.
      </p>
    );
  }

  return (
    <div className="publico-cardapio">
      {categorias.map((categoria) => (
        <section key={categoria.id} aria-labelledby={`categoria-${categoria.id}`}>
          {categoria.produtos[0]?.informacoes?.secao ? <p className="publico-categoria-etiqueta">{categoria.produtos[0].informacoes.secao}</p> : null}
          <h2 className="publico-categoria" id={`categoria-${categoria.id}`}>
            {categoria.nome}
          </h2>

          <ul className="publico-produtos">
            {categoria.produtos.map((produto) => {
              const acao = produto.venda_avulsa === false ? "Ver" : "Montar";
              return (
                <li key={produto.id} data-produto-visita={produto.id}>
                  <article aria-label={produto.nome} className="publico-produto">
                    {produto.itens_combo?.length ? (
                      <ul className="publico-fotos-combo" aria-label="Fotos dos pratos do combo">
                        {produto.itens_combo.map((item) => (
                          <li key={item.id}>
                            <FotoProduto chaveFoto={item.chave_foto} nome={item.nome} />
                            <span>{item.nome}</span>
                          </li>
                        ))}
                      </ul>
                    ) : <FotoProduto chaveFoto={produto.chave_foto} nome={produto.nome} />}

                    <div className="publico-produto-texto">
                      <h3>{produto.nome}</h3>
                      <SelosProduto selos={produto.selos} />
                      <p>{produto.descricao}</p>
                      {produto.informacoes?.volume ? <p className="publico-nota">{produto.informacoes.volume}</p> : null}
                      <div className="publico-produto-rodape">
                        <PrecoProduto produto={produto} classe="publico-preco" />
                        <Link
                          data-acao-visita="abrir_produto" className="publico-abrir-produto"
                          href={`/${slugUnidade}/produto/${produto.id}`}
                          aria-label={`${acao} ${produto.nome}`}
                        >
                          {acao}
                          <span className="publico-seta" aria-hidden="true">→</span>
                        </Link>
                      </div>
                    </div>
                  </article>
                </li>
              );
            })}
          </ul>
        </section>
      ))}
    </div>
  );
}
