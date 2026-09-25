"use client";

import { useRef, useState } from "react";
import { clienteApi } from "@/infraestrutura/api/cliente-api";

export function LinkCliente({ pedidoId, telefone }: { pedidoId: number; telefone: string }) {
  const [link, definirLink] = useState("");
  const [erro, definirErro] = useState("");
  const [ocupado, definirOcupado] = useState(false);
  const [copiado, definirCopiado] = useState(false);
  const enviando = useRef(false);
  async function gerar() {
    if (enviando.current) return;
    enviando.current = true; definirOcupado(true); definirErro(""); definirLink(""); definirCopiado(false);
    try {
      const resposta = await clienteApi.solicitar<{ caminho: string }>(`/api/administracao/unidades/bh/pedidos/${pedidoId}/link-cliente/`, { metodo: "POST" });
      if (!/^\/bh\/identificar#cliente=[A-Za-z0-9_-]{43}$/.test(resposta.caminho)) throw new Error("Resposta inválida");
      definirLink(window.location.origin + resposta.caminho);
    } catch { definirErro("Não foi possível gerar o link. Confira o acesso e se o pedido possui pagamento aprovado."); }
    finally { enviando.current = false; definirOcupado(false); }
  }
  return <section aria-label="Link pessoal para nova compra">
    <button type="button" disabled={ocupado} onClick={() => void gerar()}>{ocupado ? "Gerando link…" : "Gerar link pessoal para nova compra"}</button>
    {erro ? <p role="alert">{erro}</p> : null}
    {link ? <>
      <p>Envie somente para o cliente no telefone {telefone}. Válido por 15 minutos e um único uso.</p>
      <label>Link pessoal do cliente<input readOnly value={link} onFocus={(evento) => evento.target.select()} /></label>
      <button type="button" onClick={() => { void navigator.clipboard.writeText(link).then(() => definirCopiado(true)).catch(() => definirErro("Selecione o link e copie manualmente.")); }}>Copiar link</button>
      {copiado ? <p role="status">Link copiado. Nenhuma mensagem foi enviada automaticamente.</p> : null}
    </> : null}
  </section>;
}
