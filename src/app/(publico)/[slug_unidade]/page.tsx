import { notFound } from "next/navigation";

import {
  lerCardapioPublico,
  lerInformacoesUnidade,
} from "@/dominios/cardapio-publico/api-cardapio-publico";
import { ListaCardapio } from "@/dominios/cardapio-publico/lista-cardapio";
import type {
  CardapioPublico,
  InformacoesUnidade,
} from "@/dominios/cardapio-publico/tipos";
import { AtalhoCarrinho } from "@/dominios/carrinho/atalho-carrinho";
import { ClienteNoCardapio } from "@/dominios/clientes/cliente-no-cardapio";
import { descreverEstado } from "@/dominios/unidades-publicas/estado-casa";
import { ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesPaginaCardapio {
  params: Promise<{ slug_unidade: string }>;
}

// A busca fica isolada da renderização: JSX construído dentro de try/catch daria a
// impressão falsa de que erros de renderização seriam capturados aqui.
async function carregarCasa(
  slugUnidade: string,
): Promise<[CardapioPublico, InformacoesUnidade]> {
  try {
    return await Promise.all([
      lerCardapioPublico(slugUnidade),
      lerInformacoesUnidade(slugUnidade),
    ]);
  } catch (causa) {
    if (causa instanceof ErroApi && causa.status === 404) {
      notFound();
    }

    throw causa;
  }
}

export default async function PaginaCardapio({ params }: PropriedadesPaginaCardapio) {
  const { slug_unidade } = await params;
  const [cardapio, informacoes] = await carregarCasa(slug_unidade);

  return (
    <main className="publico-secao" id="conteudo-principal">
      <h1 className="publico-titulo">{cardapio.unidade.nome}</h1>

      {slug_unidade === "bh" ? <ClienteNoCardapio abertoAgora={informacoes.aberto_agora} /> : null}

      <p className="publico-linha-fina" data-testid="estimativas">
        Retirada em cerca de {informacoes.atendimento.tempo_estimado_retirada_min}{" "}
        minutos · Entrega em cerca de{" "}
        {informacoes.atendimento.tempo_estimado_entrega_min} minutos.
      </p>

      {informacoes.aberto_agora ? null : (
        <p className="publico-aviso-fechada">
          {descreverEstado(informacoes, new Date())}
        </p>
      )}

      <ListaCardapio slugUnidade={slug_unidade} categorias={cardapio.categorias} />

      <AtalhoCarrinho />
    </main>
  );
}
