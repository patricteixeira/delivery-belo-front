import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";
import { QuadroPedidos } from "@/dominios/pedidos/quadro-pedidos";

interface PropriedadesPaginaPedidos {
  params: Promise<{ slug_unidade: string }>;
}

export default async function PaginaPedidos({ params }: PropriedadesPaginaPedidos) {
  const { slug_unidade: slugUnidade } = await params;

  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <QuadroPedidos />
    </ShellAdministrativo>
  );
}
