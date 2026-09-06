import { PainelFinanceiro } from "@/dominios/financeiro/painel-financeiro";
import { obterAtalhoSelecionado } from "@/dominios/financeiro/atalhos-periodo";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

interface Propriedades {
  params: Promise<{ slug_unidade: string }>;
  searchParams: Promise<{
    inicio?: string;
    fim?: string;
    visao?: string;
    atalho?: string | string[];
  }>;
}

export default async function PaginaFinanceiro({
  params,
  searchParams,
}: Propriedades) {
  const { slug_unidade: slugUnidade } = await params;
  const filtros = await searchParams;
  // As duas casas usam America/Sao_Paulo; o backend resolve o fuso de cada relatório.
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const periodo = {
    inicio: filtros.inicio ?? `${hoje.slice(0, 7)}-01`,
    fim: filtros.fim ?? hoje,
  };
  const atalho = obterAtalhoSelecionado(
    filtros.atalho ??
      (filtros.inicio === undefined && filtros.fim === undefined
        ? "mes"
        : undefined),
    periodo,
  );
  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <PainelFinanceiro
        periodo={periodo}
        comparativo={filtros.visao === "comparativo"}
        hoje={hoje}
        atalho={atalho}
      />
    </ShellAdministrativo>
  );
}
