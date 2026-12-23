"use client";

import { useEffect, useId, useRef, useState } from "react";
import { MontagemProduto } from "@/dominios/cardapio-publico/montagem-produto";
import type { InformacoesUnidade, ProdutoDetalhePublico } from "@/dominios/cardapio-publico/tipos";
import { useCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { montarChaveLinha, quantidadeValida } from "@/dominios/carrinho/reducer-carrinho";
import type { ItemParaAdicionar, LinhaCarrinho } from "@/dominios/carrinho/tipos";
import { criarClienteApi, ErroApi } from "@/infraestrutura/api/cliente-api";

class ImpedimentoEdicao extends Error {}

async function consultarProduto(slug: string, produtoId: number, sinal: AbortSignal) {
  const cliente = criarClienteApi({ buscar: (url, opcoes) => fetch(url, { ...opcoes, cache: "no-store" }) });
  const caminho = `/api/unidades/${encodeURIComponent(slug)}`;
  const [produto, casa] = await Promise.all([
    cliente.solicitar<ProdutoDetalhePublico>(`${caminho}/produtos/${produtoId}/`, { sinal }),
    cliente.solicitar<InformacoesUnidade>(`${caminho}/informacoes/`, { sinal }),
  ]);
  if (produto.id !== produtoId || casa.slug !== slug) throw new Error("Resposta fora do contexto.");
  if (!casa.aberto_agora) throw new ImpedimentoEdicao("Esta casa fechou e não aceita alterações agora. Seu pedido foi preservado.");
  if (produto.venda_avulsa === false) throw new ImpedimentoEdicao("Este item não está mais disponível para venda avulsa. Seu pedido foi preservado.");
  return produto;
}

function mensagemDaFalha(erro: unknown): string {
  if (erro instanceof ImpedimentoEdicao) return erro.message;
  if (erro instanceof ErroApi && erro.status === 404) return "Este item não está mais disponível nesta casa. Seu pedido foi preservado.";
  return "Não foi possível conferir este item agora. Seu pedido foi preservado; tente novamente.";
}

interface PropriedadesEdicaoItem {
  linha: LinhaCarrinho;
  aoCancelar(): void;
  aoSalvar(produto: ProdutoDetalhePublico): void;
}

export function EdicaoItem({ linha, aoCancelar, aoSalvar }: PropriedadesEdicaoItem) {
  const { slugUnidade, linhas, substituir } = useCarrinho();
  const [produto, definirProduto] = useState<ProdutoDetalhePublico | null>(null);
  const [inicial, definirInicial] = useState<ItemParaAdicionar>(linha);
  const [revisao, definirRevisao] = useState(0);
  const [tentativa, definirTentativa] = useState(0);
  const [conferindo, definirConferindo] = useState(true);
  const [mensagem, definirMensagem] = useState("");
  const consulta = useRef<AbortController | null>(null);
  const titulo = useRef<HTMLHeadingElement>(null);
  const identificador = useId();

  useEffect(() => {
    const controle = new AbortController();
    consulta.current = controle;
    titulo.current?.focus({ preventScroll: true });
    void consultarProduto(slugUnidade, linha.produto_id, controle.signal).then((atual) => {
      if (controle.signal.aborted) return;
      definirProduto(atual);
      const idsAtuais = new Set(atual.grupos_adicionais.flatMap((grupo) => grupo.adicionais.map((adicional) => adicional.id)));
      if (linha.adicionais_ids.some((id) => !idsAtuais.has(id))) {
        definirMensagem("Uma opção anterior não está mais disponível. Confira a montagem antes de salvar.");
      }
    }).catch((erro: unknown) => {
      if (!controle.signal.aborted) definirMensagem(mensagemDaFalha(erro));
    }).finally(() => {
      if (!controle.signal.aborted) { consulta.current = null; definirConferindo(false); }
    });
    return () => { controle.abort(); consulta.current?.abort(); };
  }, [linha, slugUnidade, tentativa]);

  async function salvar(item: ItemParaAdicionar) {
    if (consulta.current || !produto) return;
    const controle = new AbortController();
    consulta.current = controle;
    definirConferindo(true);
    definirMensagem("");
    try {
      const atual = await consultarProduto(slugUnidade, linha.produto_id, controle.signal);
      if (controle.signal.aborted) return;
      if (atual.preco !== produto.preco || JSON.stringify(atual.grupos_adicionais) !== JSON.stringify(produto.grupos_adicionais)) {
        definirProduto(atual);
        definirInicial(item);
        definirRevisao((valor) => valor + 1);
        definirMensagem("O cardápio mudou durante a edição. Confira os valores e as opções atualizados e salve novamente se desejar.");
        return;
      }
      const chave = montarChaveLinha(item.produto_id, item.adicionais_ids, item.observacao);
      const igual = linhas.find((outra) => outra.linha_id !== linha.linha_id && outra.linha_id === chave);
      if (!quantidadeValida(item.quantidade + (igual?.quantidade ?? 0))) {
        definirMensagem("A soma com o item igual no carrinho ultrapassa o limite de quantidade. Reduza a quantidade para salvar.");
        return;
      }
      substituir(linha.linha_id, { ...item, exibicao: { ...item.exibicao, nome: atual.nome } });
      aoSalvar(atual);
    } catch (erro) {
      if (!controle.signal.aborted) definirMensagem(mensagemDaFalha(erro));
    } finally {
      if (!controle.signal.aborted) { consulta.current = null; definirConferindo(false); }
    }
  }

  return <section className="publico-edicao-item" aria-labelledby={identificador} aria-busy={conferindo}>
    <h3 id={identificador} ref={titulo} tabIndex={-1}>Editar {linha.exibicao.nome}</h3>
    <p className="publico-nota">Confira o valor antes de salvar. Montagens iguais serão reunidas, somando as quantidades pelo preço conferido.</p>
    <p role="status">{mensagem || (conferindo ? "Conferindo item e funcionamento da casa…" : "")}</p>
    {produto ? <MontagemProduto key={revisao} produto={produto} abertoAgora
      itemInicial={inicial} aoConfirmar={(item) => void salvar(item)}
      rotuloConfirmacao="Salvar alterações" conferindo={conferindo} /> : null}
    {!produto && !conferindo ? <button type="button" onClick={() => {
      definirMensagem(""); definirConferindo(true); definirTentativa((valor) => valor + 1);
    }}>Tentar novamente</button> : null}
    <button type="button" data-acao-visita="cancelar_edicao" className="publico-cancelar-edicao" onClick={() => {
      consulta.current?.abort(); aoCancelar();
    }}>Cancelar edição</button>
  </section>;
}
