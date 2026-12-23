"use client";

import { useId, useRef, useState } from "react";

import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";

interface PropriedadesFotoProduto {
  chaveFoto: string;
  nome: string;
}

export function FotoProduto({ chaveFoto, nome }: PropriedadesFotoProduto) {
  const url = resolverUrlFoto(chaveFoto);
  const dialogo = useRef<HTMLDialogElement>(null);
  const titulo = useId();
  const [aberta, definirAberta] = useState(false);

  if (!url) {
    return (
      <div
        aria-hidden="true"
        className="publico-foto publico-foto-vazia"
        data-testid="slot-foto"
      />
    );
  }

  function ampliar() {
    dialogo.current?.showModal();
    definirAberta(true);
  }

  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-label={`Ampliar foto de ${nome}`}
        data-acao-visita="ampliar_foto" className="publico-foto-ampliar"
        onClick={ampliar}
        type="button"
      >
        {/* As fotos podem vir da API ou dos arquivos estáticos do cardápio. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img alt={nome} className="publico-foto" data-testid="slot-foto" loading="lazy" decoding="async"
          src={chaveFoto.startsWith("envios/") ? url + "?miniatura=1" : url} />
        <span aria-hidden="true" className="publico-foto-mais">+</span>
      </button>
      <dialog
        aria-labelledby={titulo}
        className="publico-foto-dialogo"
        onCancel={(evento) => evento.stopPropagation()}
        onClick={(evento) => {
          if (evento.target === evento.currentTarget) evento.currentTarget.close();
        }}
        onClose={() => definirAberta(false)}
        ref={dialogo}
      >
        <figure className="publico-foto-figura">
          <figcaption className="publico-foto-legenda" id={titulo}>{nome}</figcaption>
          <button
            data-acao-visita="fechar_foto" className="publico-foto-fechar"
            onClick={() => dialogo.current?.close()}
            type="button"
          >
            Fechar
          </button>
          {aberta ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img alt={nome} className="publico-foto-inteira" src={url} />
          ) : null}
        </figure>
      </dialog>
    </>
  );
}
