import { PainelHistorico } from "@/dominios/pedidos/painel-historico";
import type { FiltrosHistorico } from "@/dominios/pedidos/api-historico";
import { ShellAdministrativo } from "@/dominios/unidades/shell-administrativo";

export default async function PaginaHistorico({
  params,
  searchParams,
}: {
  params: Promise<{ slug_unidade: string }>;
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { slug_unidade: slugUnidade } = await params;
  const consulta = await searchParams;
  const texto = (valor: string | string[] | undefined) =>
    typeof valor === "string" ? valor : "";
  const hoje = new Intl.DateTimeFormat("en-CA", {
    timeZone: "America/Sao_Paulo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
  const filtros: FiltrosHistorico = {
    inicio:
      consulta.inicio === undefined
        ? `${hoje.slice(0, 7)}-01`
        : texto(consulta.inicio),
    fim: consulta.fim === undefined ? hoje : texto(consulta.fim),
    estado: texto(consulta.estado) as FiltrosHistorico["estado"],
    numero: texto(consulta.numero),
    pagina: consulta.pagina === undefined ? 1 : Number(texto(consulta.pagina)),
  };
  return (
    <ShellAdministrativo slugUnidade={slugUnidade}>
      <PainelHistorico
        filtros={filtros}
        pedidoId={
          consulta.pedido === undefined
            ? undefined
            : Number(texto(consulta.pedido))
        }
      />
    </ShellAdministrativo>
  );
}
