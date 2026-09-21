import { obterOrigemApi } from "@/infraestrutura/ambiente/origem-api";

/**
 * Seam entre a chave devolvida pelo backend e a URL pública da imagem.
 *
 * Enquanto o storage não existir, `NEXT_PUBLIC_BASE_FOTOS` fica ausente e a função
 * devolve vazio: a interface renderiza o slot vazio desenhado. Quando o storage
 * existir, basta configurar a base — layout e tipos não mudam.
 */
export function resolverUrlFoto(
  chaveFoto: string,
  base: string | undefined = process.env.NEXT_PUBLIC_BASE_FOTOS,
): string {
  const chave = chaveFoto.trim().replace(/^\/+/, "");
  const raiz = base?.trim().replace(/\/+$/, "") ?? "";

  if (chave.startsWith("envios/")) {
    const partes = /^envios\/(bh)\/([a-f0-9]{32}\.webp)$/.exec(chave);
    return partes ? new URL(`/api/unidades/${partes[1]}/fotos/${partes[2]}`, obterOrigemApi()).href : "";
  }

  if (!chave || !raiz) {
    return "";
  }

  return `${raiz}/${chave}`;
}
