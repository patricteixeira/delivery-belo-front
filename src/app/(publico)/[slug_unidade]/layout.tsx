import { ProvedorCarrinho } from "@/dominios/carrinho/provedor-carrinho";

interface PropriedadesLayoutUnidade {
  children: React.ReactNode;
  sobreposicao: React.ReactNode;
  params: Promise<{ slug_unidade: string }>;
}

// O slug não é mais conferido contra uma lista no frontend: o backend devolve 404
// uniforme para unidade inexistente ou inativa, e as páginas traduzem esse erro em
// notFound(). Uma lista local seria uma segunda fonte de verdade sobre quais casas
// existem.
export default async function LayoutUnidade({
  children,
  sobreposicao,
  params,
}: PropriedadesLayoutUnidade) {
  const { slug_unidade } = await params;

  return (
    <ProvedorCarrinho slugUnidade={slug_unidade}>
      {children}
      {sobreposicao}
    </ProvedorCarrinho>
  );
}
