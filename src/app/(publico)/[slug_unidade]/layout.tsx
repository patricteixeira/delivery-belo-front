import { notFound } from "next/navigation";

import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";
import { ehSlugDeCasa } from "@/dominios/unidades-publicas/conteudo-casas";

interface PropriedadesLayoutUnidade {
  children: React.ReactNode;
  sobreposicao: React.ReactNode;
  params: Promise<{ slug_unidade: string }>;
}

export default async function LayoutUnidade({
  children,
  sobreposicao,
  params,
}: PropriedadesLayoutUnidade) {
  const { slug_unidade } = await params;

  if (!ehSlugDeCasa(slug_unidade)) {
    notFound();
  }

  return (
    <ProvedorCarrinho slugUnidade={slug_unidade}>
      {children}
      {sobreposicao}
    </ProvedorCarrinho>
  );
}
