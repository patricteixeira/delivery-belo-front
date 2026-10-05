import { DisponibilidadeCardapio } from "@/dominios/cardapio/disponibilidade-cardapio";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

export default async function PaginaDisponibilidade({ params }: { params: Promise<{ slug_unidade: string }> }) {
  const { slug_unidade: slugUnidade } = await params;
  return <ShellAdministrativo slugUnidade={slugUnidade}><DisponibilidadeCardapio /></ShellAdministrativo>;
}
