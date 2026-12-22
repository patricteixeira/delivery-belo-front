import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";
import { PainelMarketing } from "@/dominios/marketing/painel-marketing";

export default async function PaginaMarketing({
  params,
}: {
  params: Promise<{ slug_unidade: string }>;
}) {
  const { slug_unidade } = await params;
  return (
    <ShellAdministrativo slugUnidade={slug_unidade}>
      <PainelMarketing />
    </ShellAdministrativo>
  );
}
