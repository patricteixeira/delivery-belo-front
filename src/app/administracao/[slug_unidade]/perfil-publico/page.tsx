import { FormularioPerfilPublico } from "@/dominios/perfil-publico/formulario-perfil-publico";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

interface PropriedadesPaginaPerfilPublico {
  params: Promise<{ slug_unidade: string }>;
}

export default async function PaginaPerfilPublico({
  params,
}: PropriedadesPaginaPerfilPublico) {
  const { slug_unidade: slugUnidade } = await params;

  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <FormularioPerfilPublico />
    </ShellAdministrativo>
  );
}
