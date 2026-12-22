import type { PapelUnidade, UnidadeSessao } from "@/dominios/autenticacao/tipos";

export const nomesPapeis: Record<PapelUnidade, string> = {
  admin_geral: "Administração geral",
  gerente_unidade: "Gerente de unidade",
  atendente: "Atendimento",
  marketing: "Marketing",
};

export function podeAdministrarUnidade(papel: PapelUnidade): boolean {
  return papel === "admin_geral" || papel === "gerente_unidade";
}

export function podeAcessarMarketing(papel: PapelUnidade): boolean {
  return papel === "marketing" || podeAdministrarUnidade(papel);
}

export function inicioDaUnidade(unidade: UnidadeSessao): string {
  const pagina = unidade.papel === "marketing" ? "marketing" : "pedidos";
  return `/administracao/${unidade.slug}/${pagina}`;
}
