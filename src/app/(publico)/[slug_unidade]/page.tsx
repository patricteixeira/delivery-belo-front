import { notFound } from "next/navigation";
import { PrivacidadeVisitas } from "@/dominios/marketing/privacidade-visitas";

import {
  lerCardapioPublico,
  lerInformacoesUnidade,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { ListaCardapio } from "@/dominios/cardapio-publico/lista-cardapio";
import { AtalhoCarrinho } from "@/dominios/carrinho/atalho-carrinho";
import { ClienteNoCardapio } from "@/dominios/clientes/cliente-no-cardapio";
import { CardapioInativo } from "@/dominios/unidades-publicas/cardapio-inativo";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesPaginaCardapio {
  params: Promise<{ slug_unidade: string }>;
}

// A busca fica isolada da renderização: JSX construído dentro de try/catch daria a
// impressão falsa de que erros de renderização seriam capturados aqui.
async function carregarCasa(slugUnidade: string) {
  try {
    const informacoes = await lerInformacoesUnidade(slugUnidade);
    const cardapio = informacoes.aberto_agora ? await lerCardapioPublico(slugUnidade) : null;
    return { informacoes, cardapio };
  } catch (causa) {
    if (causa instanceof ErroApi && causa.status === 404) {
      notFound();
    }

    throw causa;
  }
}

export default async function PaginaCardapio({ params }: PropriedadesPaginaCardapio) {
  const { slug_unidade } = await params;
  const { cardapio, informacoes } = await carregarCasa(slug_unidade);
  if (!cardapio) return <CardapioInativo unidade={informacoes} />;

  return (
    <main className="publico-secao publico-secao-cardapio" id="conteudo-principal">
      <header className="publico-abertura">
        <div>
          <p className="publico-abertura-casa">{cardapio.unidade.nome}</p>
          <h1 className="publico-titulo">Cardápio.</h1>
          <dl className="publico-estimativas" data-testid="estimativas">
            <div>
              <dt>Retirada</dt>
              <dd>Cerca de {informacoes.atendimento.tempo_estimado_retirada_min} minutos</dd>
            </div>
            <div>
              <dt>Entrega</dt>
              <dd>Cerca de {informacoes.atendimento.tempo_estimado_entrega_min} minutos</dd>
            </div>
          </dl>

        </div>
        <figure className="publico-abertura-enquadramento">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            className="publico-abertura-foto"
            src="/cardapio/identidade/cafe-e-bolo.webp"
            width="760"
            height="740"
            fetchPriority="high"
            alt="Xícara de café e bolinho servidos no Belô."
          />
        </figure>
      </header>

      {slug_unidade === "bh" ? <ClienteNoCardapio abertoAgora /> : null}

      {slug_unidade === "bh" && <PrivacidadeVisitas />}
      <ListaCardapio slugUnidade={slug_unidade} categorias={cardapio.categorias} />

      <a data-acao-visita="ofertas" className="publico-entrar" href={`/${slug_unidade}/novidades`}>Receber ofertas da Belô</a>
      <AtalhoCarrinho />
    </main>
  );
}
