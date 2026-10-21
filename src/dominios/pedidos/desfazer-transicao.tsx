"use client";

import { useEffect, useState } from "react";

interface PropriedadesDesfazer {
  numero: string;
  expiraEm: string;
  aoDesfazer: () => void;
  desabilitado: boolean;
  // Sem WhatsApp ligado ou fora da janela de 24 h, nenhum aviso sairá.
  avisaCliente: boolean;
}

function segundosRestantes(expiraEm: string) {
  return Math.ceil((Date.parse(expiraEm) - Date.now()) / 1000);
}

// Pronto (retirada) e saída avisam o cliente pelo WhatsApp depois deste prazo; o
// relógio segue o prazo calculado no servidor, não o horário do toque.
export function DesfazerTransicao({
  numero,
  expiraEm,
  aoDesfazer,
  desabilitado,
  avisaCliente,
}: PropriedadesDesfazer) {
  const [restantes, definirRestantes] = useState(() => segundosRestantes(expiraEm));

  useEffect(() => {
    const intervalo = window.setInterval(
      () => definirRestantes(segundosRestantes(expiraEm)),
      1000,
    );
    return () => window.clearInterval(intervalo);
  }, [expiraEm]);

  if (restantes <= 0) return null;

  return (
    <div className="desfazer-transicao">
      <p role="status">
        {avisaCliente
          ? `Aviso ao cliente em ${restantes} s`
          : `Desfazer disponível por ${restantes} s`}
      </p>
      <button
        type="button"
        className="acao-secundaria-pedido"
        aria-label={`Desfazer ${numero}`}
        disabled={desabilitado}
        onClick={aoDesfazer}
      >
        Desfazer
      </button>
    </div>
  );
}
