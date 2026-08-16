import Link from "next/link";
import { notFound } from "next/navigation";

import { lerCardapioPublico } from "@/dominios/cardapio-publico/api-cardapio-publico";
import type { CardapioPublico } from "@/dominios/cardapio-publico/tipos";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesPaginaCarrinho {
  params: Promise<{ slug_unidade: string }>;
}

// A busca fica isolada da renderização: JSX construído dentro de try/catch daria a
// impressão falsa de que erros de renderização seriam capturados aqui.
async function carregarCardapio(slugUnidade: string): Promise<CardapioPublico> {
  try {
    return await lerCardapioPublico(slugUnidade);
  } catch (causa) {
    if (causa instanceof ErroApi && causa.status === 404) {
      notFound();
    }

    throw causa;
  }
}

export default async function PaginaCarrinho({ params }: PropriedadesPaginaCarrinho) {
  const { slug_unidade } = await params;
  const cardapio = await carregarCardapio(slug_unidade);

  return (
    <main className="publico-secao" id="conteudo-principal">
      <Link className="publico-voltar" href={`/${slug_unidade}`}>
        Voltar ao cardápio
      </Link>

      <h1 className="publico-titulo publico-titulo-produto">Seu pedido</h1>

      <PainelCarrinho cardapio={cardapio} />
    </main>
  );
}
