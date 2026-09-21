// A linha espelha `pedidos.servicos.ItemSolicitado` do backend — produto,
// quantidade, adicionais e observação por item — mais `exibicao`, que existe
// apenas para desenhar a tela sem nova consulta e nunca é autoridade.

export interface AdicionalExibicao {
  id: number;
  nome: string;
  acrescimo_preco: string;
}

export interface ExibicaoLinha {
  nome: string;
  preco: string;
  adicionais: AdicionalExibicao[];
}

export interface LinhaCarrinho {
  linha_id: string;
  produto_id: number;
  quantidade: number;
  adicionais_ids: number[];
  observacao: string;
  exibicao: ExibicaoLinha;
}

export interface ItemParaAdicionar {
  produto_id: number;
  quantidade: number;
  adicionais_ids: number[];
  observacao: string;
  exibicao: ExibicaoLinha;
}

export interface EstadoCarrinho {
  linhas: LinhaCarrinho[];
  // De qual unidade estas linhas foram restauradas. `null` significa que a
  // restauração ainda não ocorreu, o que distingue "carrinho vazio" de "ainda não
  // lido" e impede gravar por cima do que está guardado.
  unidade_restaurada: string | null;
}

export type AcaoCarrinho =
  | { tipo: "restaurar"; slug_unidade: string; linhas: LinhaCarrinho[] }
  | { tipo: "adicionar"; item: ItemParaAdicionar }
  | { tipo: "substituir"; linha_id: string; item: ItemParaAdicionar }
  | { tipo: "alterar_quantidade"; linha_id: string; quantidade: number }
  | { tipo: "remover"; linha_id: string }
  | { tipo: "limpar" };
