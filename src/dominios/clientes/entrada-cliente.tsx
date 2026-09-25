"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { entrarPorLink } from "./api-cliente";

export function EntradaCliente() {
  const { replace } = useRouter();
  const tentativa = useRef<Promise<void> | null>(null);
  const [erro, definirErro] = useState("");
  useEffect(() => {
    if (!tentativa.current) {
      const codigo = new URLSearchParams(window.location.hash.slice(1)).get("cliente") ?? "";
      // O fragmento não chega ao servidor; removê-lo também do histórico antes da troca.
      window.history.replaceState(window.history.state, "", window.location.pathname);
      tentativa.current = entrarPorLink(codigo);
    }
    let ativo = true;
    void tentativa.current.then(() => { if (ativo) replace("/bh"); }).catch((causa: unknown) => {
      if (ativo) definirErro(causa instanceof Error ? causa.message : "Não foi possível recuperar o cadastro. Solicite um novo link à loja.");
    });
    return () => { ativo = false; };
  }, [replace]);
  return <div>
    {erro ? <p role="alert">{erro}</p> : <p role="status">Recuperando seus dados para a próxima compra…</p>}
    {erro ? <Link href="/bh">Continuar sem recuperar cadastro</Link> : null}
  </div>;
}
