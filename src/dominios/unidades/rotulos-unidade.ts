import type { PapelUnidade } from "@/dominios/autenticacao/tipos";

export const nomesPapeis: Record<PapelUnidade, string> = {
  admin_geral: "Administração geral",
  gerente_unidade: "Gerente de unidade",
  atendente: "Atendimento",
};

export function podeAdministrarUnidade(papel: PapelUnidade): boolean {
  return papel === "admin_geral" || papel === "gerente_unidade";
}

export function podeAcessarFinanceiro(papel: PapelUnidade, slugUnidade: string): boolean {
  return slugUnidade === "bh" ? papel === "admin_geral" : podeAdministrarUnidade(papel);
}
