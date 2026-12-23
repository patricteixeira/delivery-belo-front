"use client";

import { useCallback, useEffect, useRef, useState } from "react";

import type { PedidoAdministrativo, RespostaFilaPedidos } from "./tipos";

type EstadoAviso = "ativo" | "silenciado" | "falha";

export function AvisoSonoroPedidos({ pedidos, alertas }: {
  pedidos: PedidoAdministrativo[] | undefined;
  alertas?: RespostaFilaPedidos["alertas"];
}) {
  const avisosAnteriores = useRef(new Set<string>());
  const audio = useRef<HTMLAudioElement>(null);
  const pedidosVistos = useRef(new Set<number>());
  const filaInicial = useRef(true);
  const fila = useRef({ pendentes: 0, tocando: null as symbol | null });
  const [estado, definirEstado] = useState<EstadoAviso>("ativo");

  const tocarProximoAviso = useCallback(() => {
    const elemento = audio.current;
    const reproducao = fila.current;
    if (!elemento || reproducao.tocando || !reproducao.pendentes) return;

    const aviso = Symbol();
    reproducao.tocando = aviso;
    reproducao.pendentes -= 1;
    elemento.currentTime = 0;
    void elemento.play().then(() => {
      if (reproducao.tocando === aviso) definirEstado("ativo");
    }).catch(() => {
      if (reproducao.tocando !== aviso) return;
      reproducao.tocando = null;
      reproducao.pendentes += 1;
      definirEstado("falha");
    });
  }, []);

  useEffect(() => {
    if (!pedidos) return;
    for (const { id, estado: estadoPedido, impressao_pendente } of pedidos) {
      if (pedidosVistos.current.has(id)) continue;
      pedidosVistos.current.add(id);
      if (estado === "silenciado" || estadoPedido === "criado" || estadoPedido === "cancelado") continue;
      // Na retomada, sinalize apenas pedidos ainda esperando a primeira comanda.
      if (!filaInicial.current || (estadoPedido === "confirmado" && impressao_pendente)) {
        fila.current.pendentes += 1;
      }
    }
    const atuais = new Set((alertas ?? []).map(({ mensagem }) => mensagem));
    if (!filaInicial.current && estado !== "silenciado" &&
      [...atuais].some((mensagem) => !avisosAnteriores.current.has(mensagem))) {
      fila.current.pendentes += 1;
    }
    avisosAnteriores.current = atuais;
    filaInicial.current = false;
    if (estado === "ativo") tocarProximoAviso();
  }, [pedidos, alertas, estado, tocarProximoAviso]);

  useEffect(() => {
    const elemento = audio.current;
    const reproducao = fila.current;
    return () => {
      if (reproducao.tocando) elemento?.pause();
      reproducao.tocando = null;
      reproducao.pendentes = 0;
    };
  }, []);

  function alternarAviso() {
    if (estado !== "silenciado") {
      fila.current.pendentes = 0;
      if (fila.current.tocando) audio.current?.pause();
      fila.current.tocando = null;
      definirEstado("silenciado");
      return;
    }

    definirEstado("ativo");
    // A reativação manual toca uma amostra para conferir o volume.
    fila.current.pendentes = 1;
    tocarProximoAviso();
  }

  return (
    <>
      <button type="button" onClick={alternarAviso}>
        {estado === "silenciado" ? "Ativar som de novos pedidos" : "Silenciar novos pedidos"}
      </button>
      {estado === "falha" ? (
        <>
          <span className="erro-aviso-sonoro" role="alert">Não foi possível tocar o aviso.</span>
          <button type="button" onClick={tocarProximoAviso}>Liberar som de novos pedidos</button>
        </>
      ) : null}
      <audio
        ref={audio}
        src="/sons/novo-pedido.wav"
        preload="auto"
        onEnded={() => {
          fila.current.tocando = null;
          tocarProximoAviso();
        }}
      />
    </>
  );
}
