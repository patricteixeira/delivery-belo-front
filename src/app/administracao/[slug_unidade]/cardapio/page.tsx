import { GestaoCardapio } from "@/dominios/cardapio/gestao-cardapio";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

interface PropriedadesPaginaCardapio {
  params: Promise<{ slug_unidade: string }>;
}

export default async function PaginaCardapio({
  params,
}: PropriedadesPaginaCardapio) {
  const { slug_unidade: slugUnidade } = await params;

  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <GestaoCardapio />
    </ShellAdministrativo>
  );
}
