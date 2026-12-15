import type { HorarioFuncionamento } from "@/dominios/perfil-publico/tipos";

export interface AdicionalCardapio {
  id: number;
  grupo_id: number;
  nome: string;
  acrescimo_preco: string;
  disponivel: boolean;
  produto_componente_id?: number;
}

export interface GrupoAdicionalCardapio {
  id: number;
  produto_id: number | null;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
  ordem?: number;
  adicionais: AdicionalCardapio[];
}

export interface ProdutoCardapio {
  id: number;
  categoria_id: number;
  nome: string;
  descricao: string;
  preco: string;
  chave_foto: string;
  ordem: number;
  ativo: boolean;
  disponivel: boolean;
  grupos_adicionais: GrupoAdicionalCardapio[];
  eh_combo?: boolean;
  percentual_desconto_combo?: number | null;
  selos?: string[];
  horarios_disponibilidade?: HorarioFuncionamento[];
  preco_promocional?: string | null;
  horarios_promocao?: HorarioFuncionamento[];
}

export interface CategoriaCardapio {
  id: number;
  nome: string;
  ordem: number;
  ativo: boolean;
  produtos: ProdutoCardapio[];
}

export interface CardapioAdministrativo {
  unidade: {
    id: number;
    nome: string;
    slug: string;
  };
  categorias: CategoriaCardapio[];
  modelos_adicionais?: GrupoAdicionalCardapio[];
}

export interface DadosCategoriaCardapio {
  nome: string;
  ordem: number;
  ativo: boolean;
}

export interface DadosProdutoCardapio {
  produtos_combo_ids?: number[];
  categoria_id: number;
  nome: string;
  descricao: string;
  preco: string;
  chave_foto?: string;
  ordem: number;
  ativo: boolean;
  disponivel: boolean;
  eh_combo?: boolean;
  percentual_desconto_combo?: number | null;
  selos?: string[];
  horarios_disponibilidade?: HorarioFuncionamento[];
  preco_promocional?: string | null;
  horarios_promocao?: HorarioFuncionamento[];
}

export interface DadosGrupoAdicionalCardapio {
  produto_id: number | null;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
  ordem?: number;
}

export interface DadosAdicionalCardapio {
  grupo_id: number;
  nome?: string;
  acrescimo_preco: string;
  disponivel: boolean;
  produto_componente_id?: number | null;
}

export interface DadosPorTipoCardapio {
  categoria: DadosCategoriaCardapio;
  produto: DadosProdutoCardapio;
  grupo: DadosGrupoAdicionalCardapio;
  adicional: DadosAdicionalCardapio;
}

export type TipoRecursoCardapio = keyof DadosPorTipoCardapio;

export interface ReferenciaRecursoCardapio<Tipo extends TipoRecursoCardapio = TipoRecursoCardapio> {
  tipo: Tipo;
  id: number;
}
