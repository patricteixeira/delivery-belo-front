export type PapelUnidade =
  | "admin_geral"
  | "gerente_unidade"
  | "atendente"
  | "marketing";

export interface UsuarioSessao {
  id: number;
  nome_usuario: string;
  nome_completo: string;
  email: string;
}

export interface UnidadeSessao {
  id: number;
  nome: string;
  slug: string;
  papel: PapelUnidade;
}

export interface ContextoSessao {
  usuario: UsuarioSessao;
  unidades: UnidadeSessao[];
}

export interface CredenciaisEntrada {
  identificador: string;
  senha: string;
}
