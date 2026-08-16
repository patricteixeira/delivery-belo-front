"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, type ReactNode } from "react";

interface PropriedadesDialogoProduto {
  children: ReactNode;
}

/**
 * Sobreposição do produto quando a navegação vem do cardápio. A URL continua sendo
 * a do produto, então compartilhar o link e recarregar levam à página inteira;
 * fechar volta na história, o que faz o botão voltar do celular funcionar sozinho.
 */
export function DialogoProduto({ children }: PropriedadesDialogoProduto) {
  const referencia = useRef<HTMLDialogElement>(null);
  const roteador = useRouter();

  useEffect(() => {
    referencia.current?.showModal();
  }, []);

  function fechar() {
    roteador.back();
  }

  return (
    <dialog
      aria-label="Detalhe do produto"
      className="publico-dialogo"
      onCancel={(evento) => {
        evento.preventDefault();
        fechar();
      }}
      ref={referencia}
    >
      <button className="publico-dialogo-fechar" onClick={fechar} type="button">
        Fechar
      </button>
      {children}
    </dialog>
  );
}
