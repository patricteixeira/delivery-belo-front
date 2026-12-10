"use client";

import { useEffect, useRef, useState } from "react";
import { consultarCliente, entrarPorLink, type DadosCliente } from "./api-cliente";
import { consumirCodigoCliente } from "./codigo-cliente";
import { PedidosRecentes } from "./pedidos-recentes";

export function ClienteNoCardapio({ abertoAgora }: { abertoAgora: boolean }) {
  const entrada = useRef<Promise<void> | null>(null);
  const [mensagem, definirMensagem] = useState("");
  const [cliente, definirCliente] = useState<DadosCliente | null>(null);

  useEffect(() => {
    let consulta: AbortController | undefined;

    async function atualizar(navegacao?: HashChangeEvent) {
      const codigo = consumirCodigoCliente();
      if (codigo !== null) entrada.current = entrarPorLink(codigo);
      else if (navegacao) return;

      consulta?.abort();
      consulta = new AbortController();
      const { signal } = consulta;
      let aviso = "";
      try {
        await entrada.current;
      } catch {
        aviso = "Não conseguimos abrir seu cadastro por este link. Continue pelo cardápio.";
      }
      if (signal.aborted) return;
      const dados = await consultarCliente(signal, undefined, { incluirPedidos: true }).catch(() => null);
      if (!signal.aborted) {
        definirCliente(dados);
        definirMensagem(aviso);
      }
    }

    void atualizar();
    window.addEventListener("hashchange", atualizar);
    return () => {
      consulta?.abort();
      window.removeEventListener("hashchange", atualizar);
    };
  }, []);

  const primeiroNome = cliente?.nome.trim().split(/\s+/, 1)[0];
  const saudacao = primeiroNome ? `Olá, ${primeiroNome}.` : mensagem;

  return <>
    {saudacao ? <p className="publico-linha-fina" role="status">{saudacao}</p> : null}
    {cliente?.pedidos_recentes?.length ? <PedidosRecentes pedidos={cliente.pedidos_recentes} abertoAgora={abertoAgora} /> : null}
  </>;
}
