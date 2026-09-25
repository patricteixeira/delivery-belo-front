"use client";

import { useRef, useState } from "react";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { simularPagamentoBh } from "./checkout";

export function SimulacaoPagamento({ codigoPublico, aoConfirmar }: {
  codigoPublico: string; aoConfirmar: () => void;
}) {
  const [enviando, definirEnviando] = useState(false);
  const [confirmado, definirConfirmado] = useState(false);
  const [erro, definirErro] = useState("");
  const ocupado = useRef(false);
  async function confirmar() {
    if (ocupado.current) return;
    ocupado.current = true; definirEnviando(true); definirErro("");
    try {
      await simularPagamentoBh(codigoPublico);
      definirConfirmado(true); aoConfirmar();
    } catch (causa) {
      definirErro(causa instanceof ErroApi ? causa.message : "Não foi possível confirmar. Tente novamente.");
    } finally {
      ocupado.current = false; definirEnviando(false);
    }
  }
  if (confirmado) return <p role="status">Pagamento simulado confirmado, sem movimentar dinheiro.</p>;
  return <div>
    <p>Teste de pagamento: a confirmação libera o pedido para a cozinha e registra o valor no financeiro deste ambiente.</p>
    {erro ? <p role="alert">{erro}</p> : null}
    <button className="publico-entrar" type="button" disabled={enviando} onClick={() => void confirmar()}>
      {enviando ? "Confirmando…" : "Simular pagamento aprovado"}
    </button>
  </div>;
}
