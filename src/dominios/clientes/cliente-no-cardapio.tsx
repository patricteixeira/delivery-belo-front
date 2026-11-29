"use client";

import { useEffect, useRef, useState } from "react";
import { consultarCliente, entrarPorLink } from "./api-cliente";
import { consumirCodigoCliente } from "./codigo-cliente";

export function ClienteNoCardapio() {
  const entrada = useRef<Promise<void> | null>(null);
  const [mensagem, definirMensagem] = useState("");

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
      const cliente = await consultarCliente(signal).catch(() => null);
      const primeiroNome = cliente?.nome.trim().split(/\s+/, 1)[0];
      if (!signal.aborted) definirMensagem(primeiroNome ? `Olá, ${primeiroNome}.` : aviso);
    }

    void atualizar();
    window.addEventListener("hashchange", atualizar);
    return () => {
      consulta?.abort();
      window.removeEventListener("hashchange", atualizar);
    };
  }, []);

  return mensagem ? <p className="publico-linha-fina" role="status">{mensagem}</p> : null;
}
