export type EstadoPedido =
  | "criado"
  | "confirmado"
  | "em_preparo"
  | "pronto"
  | "saiu_para_entrega"
  | "concluido"
  | "cancelado";

export type EstadoFila =
  | "criado"
  | "confirmado"
  | "em_preparo"
  | "pronto"
  | "saiu_para_entrega";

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
  ajuste?: { tipo: "troca" | "devolucao"; nome_original: string; motivo: string; devolucao_estado: "pendente" | "concluida" | null; valor_devolucao: string; dados_simulados: boolean };
  id: number;
  nome: string;
  preco_unitario: string;
  quantidade: number;
  observacao: string;
  adicionais: AdicionalPedido[];
}

export interface PedidoAdministrativo {
  revisao_comanda?: number;
  impressao_pendente?: boolean;
  entrega_ifood?: {
    estado: "pendente" | "enviando" | "solicitada" | "em_transito" | "concluida" | "cancelada" | "falhou" | "incerto";
    ocorrencia: string;
    coleta?: "aguardando" | "pendente" | "dispensada" | "validada" | "conferida" | "indisponivel";
    operacao_pendente?: "" | "cancelar" | "validar_coleta" | "aceitar_endereco" | "recusar_endereco";
    mudanca?: { evento: string; vence_em: string; endereco: EnderecoPedido & { referencia?: string } } | null;
  } | null;
  devolucoes?: { id: number; valor: string; estado: "pendente" | "concluida"; dados_simulados: boolean }[];
  id: number;
  numero: string;
  estado: EstadoPedido;
  aceito_em?: string | null;
  // Pronto (retirada) ou saída que ainda pode ser desfeita antes do aviso.
  transicao_desfazivel?: {
    evento_id: number;
    expira_em: string;
    avisa_cliente: boolean;
  } | null;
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
  alertas?: { codigo: string; mensagem: string }[];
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
