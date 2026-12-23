import Link from "next/link";
import { notFound } from "next/navigation";

import {
  lerCardapioParaCarrinho,
  lerInformacoesUnidade,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { CardapioInativo } from "@/dominios/unidades-publicas/cardapio-inativo";
import { PrivacidadeVisitas } from "@/dominios/marketing/privacidade-visitas";
import { PainelCarrinho } from "@/dominios/carrinho/painel-carrinho";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesPaginaCarrinho {
  params: Promise<{ slug_unidade: string }>;
}

// A busca fica isolada da renderização: JSX construído dentro de try/catch daria a
// impressão falsa de que erros de renderização seriam capturados aqui.
async function carregarCardapio(slugUnidade: string) {
  try {
    const informacoes = await lerInformacoesUnidade(slugUnidade);
    const cardapio = informacoes.aberto_agora ? await lerCardapioParaCarrinho(slugUnidade) : null;
    return { informacoes, cardapio };
  } catch (causa) {
    if (causa instanceof ErroApi && causa.status === 404) {
      notFound();
    }

    throw causa;
  }
}

export default async function PaginaCarrinho({ params }: PropriedadesPaginaCarrinho) {
  const { slug_unidade } = await params;
  const { cardapio, informacoes } = await carregarCardapio(slug_unidade);
  if (!cardapio) return <CardapioInativo unidade={informacoes} />;

  return (
    <main className="publico-secao" id="conteudo-principal">
      <Link data-acao-visita="voltar" className="publico-voltar" href={`/${slug_unidade}`}>
        Voltar ao cardápio
      </Link>

      <h1 className="publico-titulo publico-titulo-produto">Seu pedido</h1>

      {slug_unidade === "bh" && <PrivacidadeVisitas />}
      <PainelCarrinho
        key={slug_unidade}
        cardapio={cardapio}
        abertoAgora
        pagbankReal={informacoes.pagamento?.provedor === "pagbank" && !informacoes.pagamento.sandbox}
      />
    </main>
  );
}
