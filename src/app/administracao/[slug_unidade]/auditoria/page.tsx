import { PainelAuditoria } from "@/dominios/auditoria/painel-auditoria";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

export default async function PaginaAuditoria({ params }: { params: Promise<{ slug_unidade: string }> }) {
  const { slug_unidade: slugUnidade } = await params;
  return <ShellAdministrativo slugUnidade={slugUnidade}><PainelAuditoria /></ShellAdministrativo>;
}
