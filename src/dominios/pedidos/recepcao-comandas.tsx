"use client";

import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { autorizarEnvioComanda, registrarDisparoComanda, reservarComanda } from "./api-producao";
import { useConfiguracaoProducao } from "./configuracao-producao";
import type { useImpressaoPedidos } from "./usar-impressao-pedidos";

export const INTERVALO_IMPRESSAO_MS = 5_000;
type DisparoPendente = { id: number; reserva: string; estacao: string };

export function RecepcaoComandas({ slug, habilitada, impressao }: {
  slug: string;
  habilitada: boolean;
  impressao: ReturnType<typeof useImpressaoPedidos>;
}) {
  const configuracao = useConfiguracaoProducao(slug);
  const consultas = useQueryClient();
  const [erro, definirErro] = useState<string>();
  const ocupada = useRef(false);
  const processadas = useRef(new Set<string>());
  const recuperacaoAtual = useRef<{ slug: string; registros: DisparoPendente[] } | null>(null);
  const { solicitar, emAndamento } = impressao;
  const ativa = habilitada && !configuracao.isError && configuracao.data?.impressao_automatica === true;
  useEffect(() => { ocupada.current = emAndamento; }, [emAndamento]);

  useEffect(() => {
    if (!ativa) return;
    let ativaLocalmente = true;
    let temporizador: ReturnType<typeof setTimeout>;
    // Recuperação contém apenas recibos do disparo, sem dados do pedido ou cliente.
    const chavePendentes = `belo-disparos-pendentes-${slug}`;
    // O mesmo recibo sobrevive ao reinício da recepção por conexão ou configuração.
    if (recuperacaoAtual.current?.slug !== slug) {
      let registros: DisparoPendente[] = [];
      try {
        const salvos: unknown = JSON.parse(sessionStorage.getItem(chavePendentes) ?? "[]");
        if (Array.isArray(salvos)) registros = salvos.filter((item) => item && Number.isInteger(item.id) && typeof item.reserva === "string" && typeof item.estacao === "string");
      } catch { /* Mantém a recuperação em memória quando o armazenamento está bloqueado. */ }
      recuperacaoAtual.current = { slug, registros };
    }
    const recuperacao = recuperacaoAtual.current;
    function salvarPendentes() {
      try { sessionStorage.setItem(chavePendentes, JSON.stringify(recuperacao.registros)); } catch { /* Sem dados pessoais no armazenamento. */ }
    }
    async function registrar(pendente: DisparoPendente) {
      try { await registrarDisparoComanda(slug, pendente.estacao, pendente); }
      catch (falha) {
        if (!(falha instanceof ErroApi && falha.status === 409)) throw falha;
        // Pedido cancelado ou comanda rearmada: o recibo antigo não deve travar a fila.
        definirErro("Este registro de impressão não está mais disponível. Confira o pedido na fila.");
      }
      recuperacao.registros = recuperacao.registros.filter((item) => item.reserva !== pendente.reserva);
      salvarPendentes();
      void consultas.invalidateQueries({ queryKey: ["pedidos", slug] });
    }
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
        if (navigator.onLine) {
          for (const pendente of [...recuperacao.registros]) await registrar(pendente);
        }
        if (!ocupada.current && navigator.onLine) {
          const comanda = await reservarComanda(slug, estacao);
          if (!ativaLocalmente) return;
          definirErro(undefined);
          if (comanda && !ocupada.current && !processadas.current.has(comanda.reserva)) {
            processadas.current.add(comanda.reserva);
            ocupada.current = true;
            solicitar(comanda.pedido, false,
              () => autorizarEnvioComanda(slug, estacao, comanda),
              async () => {
                const pendente = { id: comanda.id, reserva: comanda.reserva, estacao };
                recuperacao.registros.push(pendente);
                salvarPendentes();
                try { await registrar(pendente); }
                catch {
                  definirErro("Impressão disparada. Aguardando conexão para liberar o preparo, sem imprimir outra via.");
                }
              });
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
  }, [ativa, slug, solicitar, consultas]);

  return <section className="controle-impressao" aria-label="Estação da cozinha">
    <h3>Estação da cozinha</h3>
    <p role="status">{configuracao.data?.impressao_automatica === false
      ? "Impressão automática desativada pela gestão."
      : ativa ? "Recebendo comandas automaticamente." : "Aguardando acesso à fila da cozinha."}</p>
    <p>Deixe esta página aberta no computador da Epson. A saída sem diálogo usa o perfil de impressão configurado da loja.</p>
    {erro ? <p role="alert">{erro}</p> : null}
  </section>;
}
