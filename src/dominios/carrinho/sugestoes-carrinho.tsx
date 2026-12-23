"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import { FotoProduto } from "@/dominios/cardapio-publico/foto-produto";
import { descreverPrecoProduto } from "@/dominios/cardapio-publico/apresentacao-produto";
import type {
  CardapioPublico,
  InformacoesUnidade,
  ProdutoDetalhePublico,
  ProdutoResumoPublico,
} from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { sugerirComplementos } from "@/dominios/carrinho/sugerir-complementos";
import { formatarReais, paraCentavos } from "@/dominios/dinheiro/dinheiro";
import { criarClienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";

interface PropriedadesSugestoesCarrinho {
  cardapio: CardapioPublico;
  aoConferirProduto(produto: ProdutoDetalhePublico): void;
}

export function SugestoesCarrinho({
  cardapio,
  aoConferirProduto,
}: PropriedadesSugestoesCarrinho) {
  const { slugUnidade, linhas, adicionar } = useCarrinho();
  const [consultando, definirConsultando] = useState<number | null>(null);
  const [mensagem, definirMensagem] = useState("");
  const [casaFechou, definirCasaFechou] = useState(false);
  const [comOpcoes, definirComOpcoes] = useState<number[]>([]);
  const [indisponiveis, definirIndisponiveis] = useState<number[]>([]);
  const consulta = useRef<AbortController | null>(null);
  const aviso = useRef<HTMLParagraphElement>(null);
  const titulo = useId();

  useEffect(() => () => {
    consulta.current?.abort();
  }, []);

  const sugestoes = sugerirComplementos(cardapio, linhas, slugUnidade);
  if (sugestoes.length === 0 && !mensagem) return null;

  async function incluir(produto: ProdutoResumoPublico) {
    if (consulta.current || casaFechou || indisponiveis.includes(produto.id)) return;
    const controle = new AbortController();
    consulta.current = controle;
    definirConsultando(produto.id);
    definirMensagem("");
    const caminho = `/api/unidades/${encodeURIComponent(slugUnidade)}`;
    try {
      const cliente = criarClienteApi({
        buscar: (url, opcoes) => fetch(url, { ...opcoes, cache: "no-store" }),
      });
      const [atual, casa] = await Promise.all([
        cliente.solicitar<ProdutoDetalhePublico>(`${caminho}/produtos/${produto.id}/`, { sinal: controle.signal }),
        cliente.solicitar<InformacoesUnidade>(`${caminho}/informacoes/`, { sinal: controle.signal }),
      ]);
      if (controle.signal.aborted) return;
      if (casa.slug !== slugUnidade || atual.id !== produto.id) {
        throw new Error("Resposta de outra unidade ou produto.");
      }
      if (!casa.aberto_agora) {
        definirCasaFechou(true);
        definirMensagem("Esta casa fechou e não aceita novos itens agora. Seu pedido foi preservado.");
        return;
      }
      aoConferirProduto(atual);
      if (atual.venda_avulsa === false) {
        definirIndisponiveis((anteriores) => [...anteriores, produto.id]);
        definirMensagem("Este item não está mais disponível para venda avulsa. Seu pedido foi preservado.");
        return;
      }
      if (atual.grupos_adicionais.length > 0) {
        definirComOpcoes((anteriores) => [...anteriores, produto.id]);
        definirMensagem(`${atual.nome} tem opções. Abra o produto para escolher antes de adicionar.`);
        return;
      }
      if (paraCentavos(atual.preco) <= 0) {
        definirIndisponiveis((anteriores) => [...anteriores, produto.id]);
        definirMensagem("Este item não está mais disponível para inclusão rápida. Confira o cardápio.");
        return;
      }
      if (atual.preco !== produto.preco) {
        definirMensagem(`O preço mudou: ${atual.nome} agora custa ${formatarReais(paraCentavos(atual.preco))}. Confira e toque em adicionar novamente se desejar.`);
        return;
      }
      adicionar({
        produto_id: atual.id,
        quantidade: 1,
        adicionais_ids: [],
        observacao: "",
        exibicao: { nome: atual.nome, preco: atual.preco, adicionais: [] },
      });
      definirMensagem(`Adicionado ao pedido: ${atual.nome}.`);
      // O botão acionado sai da lista quando o contexto muda. Mantém um destino
      // de foco estável e anuncia a inclusão, sem deslocar a página.
      aviso.current?.focus({ preventScroll: true });
    } catch (erro) {
      if (controle.signal.aborted) return;
      if (erro instanceof ErroApi && erro.status === 404) {
        definirIndisponiveis((anteriores) => [...anteriores, produto.id]);
        definirMensagem(`${produto.nome} não está mais disponível nesta casa.`);
      } else {
        definirMensagem("Não foi possível conferir este item agora. Seu pedido foi preservado; tente novamente.");
      }
    } finally {
      if (!controle.signal.aborted) {
        consulta.current = null;
        definirConsultando(null);
      }
    }
  }

  return (
    <section aria-labelledby={titulo} className="publico-sugestoes">
      <h2 id={titulo}>Adicionar mais alguma coisa?</h2>
      <p className="publico-nota">Algumas combinações para acompanhar seu pedido.</p>
      <p className="publico-sugestoes-aviso" role="status" ref={aviso} tabIndex={-1}>
        {mensagem}
      </p>
      <ul className="publico-sugestoes-lista">
        {sugestoes.map((produto) => {
          const temOpcoes = comOpcoes.includes(produto.id);
          const indisponivel = indisponiveis.includes(produto.id);
          return (
            <li key={produto.id} data-produto-visita={produto.id}>
              <article className="publico-sugestao" aria-label={produto.nome}>
                <FotoProduto chaveFoto={produto.chave_foto} nome={produto.nome} />
                <div className="publico-sugestao-conteudo">
                  <h3>
                    <Link data-acao-visita="abrir_produto" href={`/${slugUnidade}/produto/${produto.id}`}>{produto.nome}</Link>
                  </h3>
                  <p className="publico-sugestao-preco">
                    {descreverPrecoProduto(produto)}
                  </p>
                  {temOpcoes ? (
                    <Link data-acao-visita="abrir_produto" className="publico-sugestao-acao"
                      href={`/${slugUnidade}/produto/${produto.id}`}
                      aria-label={`Escolher opções de ${produto.nome}`}>
                      Escolher opções
                    </Link>
                  ) : (
                    <button data-acao-visita="sugestao" className="publico-sugestao-acao" type="button" aria-label={`Adicionar ${produto.nome}`}
                      disabled={consultando !== null || casaFechou || indisponivel} onClick={() => void incluir(produto)}>
                      {consultando === produto.id ? "Conferindo…" : indisponivel ? "Indisponível" : "Adicionar"}
                    </button>
                  )}
                </div>
              </article>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
