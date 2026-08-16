import PaginaProduto from "@/app/(publico)/[slug_unidade]/produto/[produto_id]/page";
import { DialogoProduto } from "@/dominios/cardapio-publico/dialogo-produto";

interface PropriedadesSobreposicaoProduto {
  params: Promise<{ slug_unidade: string; produto_id: string }>;
}

export default async function SobreposicaoProduto({
  params,
}: PropriedadesSobreposicaoProduto) {
  return <DialogoProduto>{await PaginaProduto({ params })}</DialogoProduto>;
}
