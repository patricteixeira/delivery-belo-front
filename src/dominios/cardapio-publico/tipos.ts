import type { RegraFreteGratisCondicionado } from "@/dominios/configuracao-entrega/tipos";

// O contrato público não expõe `ativo`, `disponivel` nem `categoria_id`: o backend
// filtra itens ocultos/indisponíveis. Componentes informativos publicados usam
// `venda_avulsa: false` para impedir compra independente.

export interface AdicionalPublico {
  id: number;
  nome: string;
  acrescimo_preco: string;
  preco_avulso?: string;
  chave_foto?: string;
}

export interface GrupoAdicionalPublico {
  id: number;
  nome: string;
  minimo_selecoes: number;
  maximo_selecoes: number;
  adicionais: AdicionalPublico[];
}

export interface GrupoComPrecoPendente {
  id: number;
  nome: string;
  adicionais: Pick<AdicionalPublico, "id" | "nome">[];
}

export interface ProdutoResumoPublico {
  id: number;
  nome: string;
  descricao: string;
  preco: string;
  preco_regular?: string;
  selos?: string[];
  eh_combo?: boolean;
  itens_combo?: { id: number; nome: string; chave_foto: string }[];
  percentual_desconto_combo?: number;
  chave_foto: string;
  ordem: number;
  preco_minimo?: string | null;
  venda_avulsa?: boolean;
  informacoes?: Record<string, string>;
  grupos_adicionais?: GrupoAdicionalPublico[];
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
  preco_regular?: string;
  selos?: string[];
  eh_combo?: boolean;
  percentual_desconto_combo?: number;
  chave_foto: string;
  categoria: {
    id: number;
    nome: string;
  };
  grupos_adicionais: GrupoAdicionalPublico[];
  grupos_com_preco_pendente?: GrupoComPrecoPendente[];
  preco_minimo?: string | null;
  venda_avulsa?: boolean;
  informacoes?: Record<string, string>;
}

export interface HorarioFuncionamentoPublico {
  dia_semana: number;
  abre: string;
  fecha: string;
}

export interface EnderecoPublico {
  cep: string;
  logradouro: string;
  numero: string;
  bairro: string;
  cidade: string;
  complemento: string;
}

/** Objeto vazio significa endereço não informado, conforme o contrato. */
export type EnderecoPublicoOuVazio = EnderecoPublico | Record<string, never>;

export type EstadoCardapio = "aberto" | "pausado" | "fechado";

export interface UnidadePublica {
  nome: string;
  slug: string;
  endereco: EnderecoPublicoOuVazio;
  horarios_funcionamento: HorarioFuncionamentoPublico[];
  horarios_especiais?: import("../perfil-publico/tipos").HorarioEspecial[];
  aberto_agora: boolean;
  estado_cardapio?: EstadoCardapio;
}

export interface InformacoesUnidade {
  cupom_primeira_compra_disponivel?: boolean;
  cupom_promocional_disponivel?: boolean;
  desconto_primeira_compra_automatico?: boolean;
  pagamento?: { provedor: "pagbank"; chave_publica_cartao: string; sandbox: boolean } | null;
  nome: string;
  slug: string;
  endereco: EnderecoPublicoOuVazio;
  horarios_funcionamento: HorarioFuncionamentoPublico[];
  horarios_especiais?: import("../perfil-publico/tipos").HorarioEspecial[];
  aberto_agora: boolean;
  estado_cardapio?: EstadoCardapio;
  atendimento: {
    aceita_retirada: boolean;
    aceita_entrega: boolean;
    tempo_estimado_retirada_min: number;
    tempo_estimado_entrega_min: number;
  };
  frete: {
    modo: "fixo" | "por_faixa" | "gratis" | "por_distancia";
    valor: string;
    faixas: { ate_subtotal: string; valor: string }[];
    frete_gratis_condicionado?: RegraFreteGratisCondicionado;
  };
}
