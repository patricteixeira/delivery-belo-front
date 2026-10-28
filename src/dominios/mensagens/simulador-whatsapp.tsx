"use client";

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useUnidadeAtual } from "@/dominios/unidades/contexto-unidade";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import {
  consultarConversaSimulada,
  enviarMensagemSimulada,
  type ConversaSimulada,
} from "./api-simulador";
import { FormatarMensagem } from "./formatar-mensagem";
import estilos from "./simulador-whatsapp.module.css";

const NUMERO_PADRAO = "+55 31 99999-0001";

// O botão "Receber no WhatsApp" da homologação traz o código no fragmento da URL.
function mensagemDoFragmento() {
  if (typeof window === "undefined") return "";
  const parametros = new URLSearchParams(window.location.hash.slice(1));
  const codigo = parametros.get("codigo") ?? "";
  const pedido = parametros.get("pedido") ?? "";
  if (!/^[A-Z0-9]{8}$/.test(codigo) || !/^[A-Z]{2}-\d{3,}$/.test(pedido)) return "";
  return `Quero acompanhar o pedido ${pedido} · código ${codigo}`;
}

export function SimuladorWhatsapp() {
  const unidade = useUnidadeAtual();
  if (unidade.slug !== "bh" || unidade.papel === "atendente") {
    return (
      <section role="alert">
        <h2>Simulador restrito</h2>
        <p>Somente a gestão de BH usa o simulador.</p>
      </section>
    );
  }
  return <Conversa slugUnidade={unidade.slug} />;
}

function Conversa({ slugUnidade }: { slugUnidade: string }) {
  const [numero, definirNumero] = useState(NUMERO_PADRAO);
  const [texto, definirTexto] = useState(mensagemDoFragmento);
  const clienteConsultas = useQueryClient();
  const chave = ["whatsapp-simulado", slugUnidade, numero] as const;
  const conversa = useQuery({
    queryKey: chave,
    queryFn: ({ signal }) => consultarConversaSimulada(slugUnidade, numero, signal),
    refetchInterval: 2_000,
    retry: false,
  });
  const envio = useMutation({
    mutationFn: () => enviarMensagemSimulada(slugUnidade, numero, texto),
    onSuccess: (resposta) => {
      clienteConsultas.setQueryData<ConversaSimulada>(chave, resposta);
      definirTexto("");
    },
  });

  return (
    <section className={estilos.simulador} aria-labelledby="titulo-simulador">
      <header>
        <p className="rotulo-marco">Homologação · nada sai deste servidor</p>
        <h2 id="titulo-simulador">Simulador do WhatsApp</h2>
        <p>Escreva como cliente e veja o que o bot responde pelo +55 31 99097-1329.</p>
      </header>

      <label className={estilos.campo}>
        Número do cliente
        <input
          value={numero}
          onChange={(evento) => definirNumero(evento.target.value)}
          inputMode="tel"
        />
      </label>

      <ol className={estilos.conversa} aria-label="Conversa">
        {(conversa.data?.mensagens ?? []).map((mensagem) => (
          <li
            key={`${mensagem.direcao}-${mensagem.momento}-${mensagem.texto.length}`}
            className={mensagem.direcao === "bot" ? estilos.bot : estilos.cliente}
          >
            {mensagem.estado === "fora_da_janela" ? (
              <>
                <s>
                  <FormatarMensagem texto={mensagem.texto} />
                </s>
                <small>fora da janela de 24 h · não enviada</small>
              </>
            ) : (
              <FormatarMensagem texto={mensagem.texto || "(mensagem sem texto)"} />
            )}
          </li>
        ))}
      </ol>
      {conversa.isError ? <p role="alert">Não foi possível carregar a conversa.</p> : null}

      <form
        className={estilos.envio}
        onSubmit={(evento) => {
          evento.preventDefault();
          envio.mutate();
        }}
      >
        <label className={estilos.campo}>
          Mensagem do cliente
          <textarea
            value={texto}
            onChange={(evento) => definirTexto(evento.target.value)}
            rows={2}
          />
        </label>
        <button type="submit" disabled={envio.isPending}>
          {envio.isPending ? "Enviando…" : "Enviar"}
        </button>
      </form>
      {envio.isError ? (
        <p role="alert">
          {envio.error instanceof ErroApi ? envio.error.mensagem : "Não foi possível enviar."}
        </p>
      ) : null}
    </section>
  );
}
