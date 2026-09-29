export type EstadoPedido =
  | "criado"
  | "confirmado"
  | "em_preparo"
  | "pronto"
  | "concluido"
  | "cancelado";

export type EstadoFila = "criado" | "confirmado" | "em_preparo" | "pronto";

export interface EnderecoPedido {
  cep?: string;
  logradouro?: string;
  numero?: string;
  complemento?: string;
  bairro?: string;
  cidade?: string;
}

export interface AdicionalPedido {
  id: number;
  nome: string;
  acrescimo_preco: string;
}

export interface ItemPedido {
  id: number;
  nome: string;
  preco_unitario: string;
  quantidade: number;
  observacao: string;
  adicionais: AdicionalPedido[];
}

export interface PedidoAdministrativo {
  id: number;
  numero: string;
  estado: EstadoPedido;
  aceito_em?: string | null;
  tipo_entrega: "entrega" | "retirada";
  cliente: {
    nome: string;
    telefone: string;
  };
  endereco: EnderecoPedido | null;
  observacoes: string;
  valores: {
    subtotal: string;
    desconto: string;
    taxa_entrega: string;
    total: string;
  };
  tempo_estimado_min: number;
  itens: ItemPedido[];
  criado_em: string;
  atualizado_em: string;
}

export interface RespostaFilaPedidos {
  unidade: {
    id: number;
    nome: string;
    slug: string;
  };
  pedidos: PedidoAdministrativo[];
}

export interface AlteracaoEstadoPedido {
  estado: EstadoPedido;
  motivo?: string;
}
