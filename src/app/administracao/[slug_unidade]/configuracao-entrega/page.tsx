import { FormularioConfiguracaoEntrega } from "@/dominios/configuracao-entrega/formulario-configuracao-entrega";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

interface PropriedadesPaginaConfiguracaoEntrega {
  params: Promise<{ slug_unidade: string }>;
}

export default async function PaginaConfiguracaoEntrega({
  params,
}: PropriedadesPaginaConfiguracaoEntrega) {
  const { slug_unidade: slugUnidade } = await params;

  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <FormularioConfiguracaoEntrega />
    </ShellAdministrativo>
  );
}
