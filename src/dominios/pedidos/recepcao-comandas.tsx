"use client";

import { useEffect, useRef, useState } from "react";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { autorizarEnvioComanda, reservarComanda } from "./api-producao";
import { useConfiguracaoProducao } from "./configuracao-producao";
import type { useImpressaoPedidos } from "./usar-impressao-pedidos";

export const INTERVALO_IMPRESSAO_MS = 5_000;

export function RecepcaoComandas({ slug, habilitada, impressao }: {
  slug: string;
  habilitada: boolean;
  impressao: ReturnType<typeof useImpressaoPedidos>;
}) {
  const configuracao = useConfiguracaoProducao(slug);
  const [erro, definirErro] = useState<string>();
  const ocupada = useRef(false);
  const processadas = useRef(new Set<string>());
  const { solicitar, emAndamento } = impressao;
  const ativa = habilitada && !configuracao.isError && configuracao.data?.impressao_automatica === true;
  useEffect(() => { ocupada.current = emAndamento; }, [emAndamento]);

  useEffect(() => {
    if (!ativa) return;
    let ativaLocalmente = true;
    let temporizador: ReturnType<typeof setTimeout>;
    // Só o identificador da estação fica no navegador; comandas e clientes ficam em memória.
    const chave = `belo-estacao-cozinha-${slug}`;
    let estacao: string;
    try {
      estacao = sessionStorage.getItem(chave) ?? crypto.randomUUID();
      sessionStorage.setItem(chave, estacao);
    } catch {
      estacao = crypto.randomUUID();
    }

    async function receber() {
      try {
        if (!ocupada.current && navigator.onLine) {
          const comanda = await reservarComanda(slug, estacao);
          if (!ativaLocalmente) return;
          definirErro(undefined);
          if (comanda && !ocupada.current && !processadas.current.has(comanda.reserva)) {
            processadas.current.add(comanda.reserva);
            ocupada.current = true;
            solicitar(comanda.pedido, false, () => autorizarEnvioComanda(slug, estacao, comanda));
          }
        }
      } catch (falha) {
        if (!ativaLocalmente) return;
        definirErro(falha instanceof ErroApi && falha.status === 409
          ? "Outra estação da cozinha está recebendo as comandas. Esta estação está em espera."
          : "Não foi possível receber comandas. Verifique a conexão e o acesso da estação.");
      } finally {
        if (ativaLocalmente) temporizador = setTimeout(() => void receber(), INTERVALO_IMPRESSAO_MS);
      }
    }
    void receber();
    return () => { ativaLocalmente = false; clearTimeout(temporizador); };
  }, [ativa, slug, solicitar]);

  return <section className="controle-impressao" aria-label="Estação da cozinha">
    <h3>Estação da cozinha</h3>
    <p role="status">{configuracao.data?.impressao_automatica === false
      ? "Impressão automática desativada pela gestão."
      : ativa ? "Recebendo comandas automaticamente." : "Aguardando acesso à fila da cozinha."}</p>
    <p>Deixe esta página aberta no computador da Epson. A saída sem diálogo usa o perfil de impressão configurado da loja.</p>
    {erro ? <p role="alert">{erro}</p> : null}
  </section>;
}
