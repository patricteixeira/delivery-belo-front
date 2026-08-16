import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";

interface PropriedadesFotoProduto {
  chaveFoto: string;
  nome: string;
}

/**
 * O slot mantém proporção fixa para que a chegada das fotos não desloque o layout.
 * Enquanto não há storage, o vazio é desenhado deliberadamente — parte da linguagem
 * visual, não um retângulo quebrado.
 */
export function FotoProduto({ chaveFoto, nome }: PropriedadesFotoProduto) {
  const url = resolverUrlFoto(chaveFoto);

  if (!url) {
    return (
      <div
        aria-hidden="true"
        className="publico-foto publico-foto-vazia"
        data-testid="slot-foto"
      />
    );
  }

  // `next/image` exige `remotePatterns` da origem de mídia, que só existirá quando o
  // storage for decidido. Até lá, a tag nativa mantém o seam honesto e sem
  // configuração especulativa.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={nome} className="publico-foto" data-testid="slot-foto" src={url} />;
}
