import { resolverUrlFoto } from "@/dominios/cardapio-publico/resolver-foto";

export function MiniaturaItemCardapio({ chaveFoto, nome }: { chaveFoto?: string; nome: string }) {
  const url = resolverUrlFoto(chaveFoto ?? "");
  if (!url) return null;

  // O nome do item já está visível ao lado da foto.
  // eslint-disable-next-line @next/next/no-img-element
  return <img alt={nome} aria-hidden="true" className="miniatura-item-cardapio" loading="lazy" src={url} />;
}
