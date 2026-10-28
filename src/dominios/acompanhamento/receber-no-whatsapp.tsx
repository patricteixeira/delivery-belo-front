"use client";

import { useState } from "react";
import { ErroApi } from "@/infraestrutura/api/cliente-api";
import { solicitarVinculoWhatsapp } from "./api-acompanhamento";

interface PropriedadesReceber {
  codigoPublico: string;
  navegar?: (url: string) => void;
}

// O cliente que comprou direto pelo site prova o próprio número mandando o código
// pelo WhatsApp; nada é enviado ao telefone digitado no checkout.
export function ReceberNoWhatsapp({
  codigoPublico,
  navegar = (url) => window.location.assign(url),
}: PropriedadesReceber) {
  const [abrindo, definirAbrindo] = useState(false);
  const [erro, definirErro] = useState("");

  async function abrir() {
    definirAbrindo(true);
    definirErro("");
    try {
      const { url } = await solicitarVinculoWhatsapp(codigoPublico);
      navegar(url);
    } catch (falha) {
      definirErro(
        falha instanceof ErroApi
          ? falha.mensagem
          : "Não foi possível abrir o WhatsApp agora. Tente novamente.",
      );
    } finally {
      definirAbrindo(false);
    }
  }

  return (
    <div>
      <p>Comprovante e avisos do pedido chegam no seu WhatsApp.</p>
      <button type="button" onClick={() => void abrir()} disabled={abrindo}>
        {abrindo ? "Abrindo o WhatsApp…" : "Receber no WhatsApp"}
      </button>
      {erro ? <p role="alert">{erro}</p> : null}
    </div>
  );
}
