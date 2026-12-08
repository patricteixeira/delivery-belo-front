export type ModoFrete = "fixo" | "gratis" | "por_faixa" | "por_distancia";

export interface FaixaFrete {
  ate_subtotal: string;
  valor: string;
}

export interface FaixaDistancia {
  ate_km: string;
  valor: string;
  tempo_minutos: number;
}

export interface ConfiguracaoEntrega {
  aceita_retirada: boolean;
  aceita_entrega: boolean;
  modo_frete: ModoFrete;
  valor_frete: string;
  faixas_frete: FaixaFrete[];
  faixas_distancia?: FaixaDistancia[];
  frete_gratis_distancia?: boolean;
  tempo_estimado_retirada_min: number;
  tempo_estimado_entrega_min: number;
}

export type AlteracoesConfiguracaoEntrega = Partial<ConfiguracaoEntrega>;
