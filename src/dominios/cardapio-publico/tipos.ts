// O contrato público não expõe `ativo`, `disponivel` nem `categoria_id`: o backend
// já filtra o que não pode ser comprado antes de publicar.

export interface AdicionalPublico {
  id: number;
  nome: string;
  acrescimo_preco: string;
}

export interface GrupoAdicionalPublico {
  id: number;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
  adicionais: AdicionalPublico[];
}

export interface ProdutoResumoPublico {
  id: number;
  nome: string;
  descricao: string;
  preco: string;
  chave_foto: string;
  ordem: number;
}

export interface CategoriaPublica {
  id: number;
  nome: string;
  ordem: number;
  produtos: ProdutoResumoPublico[];
}

export interface CardapioPublico {
  unidade: {
    nome: string;
    slug: string;
  };
  categorias: CategoriaPublica[];
}

export interface ProdutoDetalhePublico {
  id: number;
  nome: string;
  descricao: string;
  preco: string;
  chave_foto: string;
  categoria: {
    id: number;
    nome: string;
  };
  grupos_adicionais: GrupoAdicionalPublico[];
}

export interface InformacoesUnidade {
  nome: string;
  slug: string;
  atendimento: {
    aceita_retirada: boolean;
    aceita_entrega: boolean;
    tempo_estimado_retirada_min: number;
    tempo_estimado_entrega_min: number;
  };
  frete: {
    modo: "fixo" | "por_faixa" | "gratis";
    valor: string;
    faixas: { ate_subtotal: string; valor: string }[];
  };
}
