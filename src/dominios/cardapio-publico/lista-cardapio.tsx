import Link from "next/link";

import { FotoProduto } from "@/dominios/cardapio-publico/foto-produto";
import type { CategoriaPublica } from "@/dominios/cardapio-publico/tipos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";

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
          <h2 className="publico-categoria" id={`categoria-${categoria.id}`}>
            {categoria.nome}
          </h2>

          <ul className="publico-produtos">
            {categoria.produtos.map((produto) => (
              <li key={produto.id}>
                <article aria-label={produto.nome} className="publico-produto">
                  <FotoProduto chaveFoto={produto.chave_foto} nome={produto.nome} />

                  <div className="publico-produto-texto">
                    <h3>{produto.nome}</h3>
                    <p>{produto.descricao}</p>
                    <p className="publico-preco">
                      {formatarReais(paraCentavos(produto.preco))}
                    </p>
                    <Link
                      className="publico-abrir-produto"
                      href={`/${slugUnidade}/produto/${produto.id}`}
                    >
                      Montar {produto.nome}
                    </Link>
                  </div>
                </article>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
