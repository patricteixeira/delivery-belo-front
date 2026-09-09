"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

import { ComandaTermica } from "@/dominios/pedidos/comanda-termica";
import type { PedidoAdministrativo } from "@/dominios/pedidos/tipos";

interface SolicitacaoImpressao {
  sequencia: number;
  pedido: PedidoAdministrativo;
  segundaVia: boolean;
}

function ImpressaoPedido({ solicitacao, nomeUnidade, finalizar }: {
  solicitacao: SolicitacaoImpressao;
  nomeUnidade: string;
  finalizar: (sequencia: number, erro?: string) => void;
}) {
  useEffect(() => {
    let ativo = true;
    let quadro: number | undefined;
    const encerrar = () => finalizar(solicitacao.sequencia);
    window.addEventListener("afterprint", encerrar);

    // A impressão começa somente após o DOM e a fonte local estarem disponíveis.
    // O cancelamento também protege a montagem dupla do Strict Mode e a saída da sessão.
    void Promise.resolve(document.fonts?.ready).then(() => {
      if (!ativo) return;
      quadro = window.requestAnimationFrame(() => {
        if (!ativo) return;
        try {
          window.print();
        } catch {
          finalizar(solicitacao.sequencia, `Não foi possível abrir a impressão de ${solicitacao.pedido.numero}. O pedido foi preservado. Use Imprimir para tentar novamente.`);
        }
      });
    });

    return () => {
      ativo = false;
      if (quadro !== undefined) window.cancelAnimationFrame(quadro);
      window.removeEventListener("afterprint", encerrar);
    };
  }, [solicitacao, finalizar]);

  return createPortal(
    <div className="superficie-comanda">
      {/* Esta regra existe apenas enquanto há uma comanda, sem alterar outras páginas. */}
      <style media="print">{"@page { size: auto; margin: 0; }"}</style>
      <ComandaTermica pedido={solicitacao.pedido} nomeUnidade={nomeUnidade} segundaVia={solicitacao.segundaVia} />
    </div>,
    document.body,
  );
}

export function useImpressaoPedidos(nomeUnidade: string) {
  const [automatica, definirAutomatica] = useState(false);
  const [fila, definirFila] = useState<SolicitacaoImpressao[]>([]);
  const [erro, definirErro] = useState<string>();
  const sequencia = useRef(0);
  const solicitar = useCallback((pedido: PedidoAdministrativo, segundaVia = false) => {
    if (!segundaVia && !["confirmado", "em_preparo", "pronto"].includes(pedido.estado)) return;
    const solicitacao = { sequencia: ++sequencia.current, pedido, segundaVia };
    definirErro(undefined);
    definirFila((atual) => [...atual, solicitacao]);
  }, []);
  const finalizar = useCallback((sequenciaConcluida: number, mensagemErro?: string) => {
    definirFila((atual) => atual.filter((item) => item.sequencia !== sequenciaConcluida));
    if (mensagemErro) definirErro(mensagemErro);
  }, []);
  const cancelarPendentes = useCallback(() => definirFila([]), []);
  const atual = fila[0];

  return {
    automatica,
    definirAutomatica,
    solicitar,
    cancelarPendentes,
    emAndamento: Boolean(atual),
    erro,
    controles: <section className="controle-impressao" aria-label="Impressão da cozinha">
      <label>
        <input type="checkbox" checked={automatica} onChange={(evento) => definirAutomatica(evento.target.checked)} />
        Imprimir ao iniciar preparo nesta estação
      </label>
      <p>Ative no computador configurado com a Epson de 80 mm. Reative ao abrir o painel novamente.</p>
      <p>A saída sem diálogo depende da configuração do navegador. Confira a comanda na impressora.</p>
      {erro ? <p role="alert">{erro}</p> : null}
    </section>,
    comanda: atual ? <ImpressaoPedido key={atual.sequencia} solicitacao={atual} nomeUnidade={nomeUnidade} finalizar={finalizar} /> : null,
  };
}
