import { Fragment } from "react";

// Marcações do WhatsApp (*negrito*, _itálico_) e links viram elementos React; o
// texto nunca é inserido como HTML.
const PADRAO = /(\*[^*\n]+\*|_[^_\n]+_|https?:\/\/\S+|(?<=^|\s)\/[A-Za-z][\w\-./#=&?%]*)/g;

function formatarTrecho(trecho: string, chave: number) {
  if (/^\*[^*\n]+\*$/.test(trecho)) return <strong key={chave}>{trecho.slice(1, -1)}</strong>;
  if (/^_[^_\n]+_$/.test(trecho)) return <em key={chave}>{trecho.slice(1, -1)}</em>;
  if (/^(https?:\/\/|\/)/.test(trecho)) return <a key={chave} href={trecho}>{trecho}</a>;
  return <Fragment key={chave}>{trecho}</Fragment>;
}

export function FormatarMensagem({ texto }: { texto: string }) {
  const linhas = texto.split("\n");
  return (
    <>
      {linhas.map((linha, indice) => (
        <Fragment key={indice}>
          {linha.split(PADRAO).filter(Boolean).map(formatarTrecho)}
          {indice < linhas.length - 1 ? <br /> : null}
        </Fragment>
      ))}
    </>
  );
}
