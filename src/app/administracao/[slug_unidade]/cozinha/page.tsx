import { QuadroPedidos } from "@/dominios/pedidos/quadro-pedidos";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

export default async function PaginaCozinha({ params }: {
  params: Promise<{ slug_unidade: string }>;
}) {
  const { slug_unidade: slugUnidade } = await params;

  return <ShellAdministrativo slugUnidade={slugUnidade}>
    <QuadroPedidos estacaoCozinha />
  </ShellAdministrativo>;
}
