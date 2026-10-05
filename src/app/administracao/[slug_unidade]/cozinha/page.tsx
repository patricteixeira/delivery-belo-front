import { QuadroPedidos } from "@/dominios/pedidos/quadro-pedidos";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";
import { DisponibilidadeCardapio } from "@/dominios/cardapio/disponibilidade-cardapio";

export default async function PaginaCozinha({ params }: {
  params: Promise<{ slug_unidade: string }>;
}) {
  const { slug_unidade: slugUnidade } = await params;

  return <ShellAdministrativo slugUnidade={slugUnidade}>
    <details className="acesso-cardapio-cozinha"><summary>Bloquear ou liberar itens do cardápio</summary><DisponibilidadeCardapio /></details>
    <QuadroPedidos estacaoCozinha />
  </ShellAdministrativo>;
}
